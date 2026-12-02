-- OZAMA STUDIO. Aplicar mediante migraciones o SQL Editor como postgres.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.team_members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check(length(trim(display_name)) between 1 and 150),
 role text not null check(role in ('admin','editor')),
 responsibilities text not null default '', active boolean not null default true
);
create function private.is_team() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.team_members where user_id=auth.uid() and active)
$$;
create function private.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.team_members where user_id=auth.uid() and active and role='admin')
$$;
revoke all on function private.is_team(), private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_team(), private.is_admin() to authenticated;

create table public.ministries (
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 150),
 slug text not null unique check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'), description text not null default '',
 responsible_user_id uuid references public.team_members(user_id) on delete set null,
 active boolean not null default true, archived_at timestamptz, created_at timestamptz not null default now(),
 check(archived_at is null or not active)
);
create table public.participants (
 id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 150),
 kind text not null check(kind in ('expositor','adorador','agrupacion')), professional_title text not null default '',
 notes text not null default '', archived_at timestamptz, created_at timestamptz not null default now()
);
create table public.form_links (
 ministry_id uuid primary key references public.ministries(id) on delete cascade,
 token_hash text not null unique, expires_at timestamptz not null, revoked_at timestamptz,
 required_fields text[] not null default '{}', created_at timestamptz not null default now(),
 check(array_length(required_fields,1) is null or array_length(required_fields,1)<=30)
);
create table public.requests (
 id uuid primary key default gen_random_uuid(), ministry_id uuid not null references public.ministries(id),
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 status text not null default 'pendiente' check(status in ('pendiente','aprobada','rechazada','archivada')),
 created_at timestamptz not null default now()
);
create index requests_ministry_created on public.requests(ministry_id,created_at);
create table public.request_participants (
 request_id uuid references public.requests(id) on delete cascade,
 participant_id uuid references public.participants(id), role text not null,
 primary key(request_id,participant_id,role)
);
create table public.photos (
 id uuid primary key default gen_random_uuid(), participant_id uuid not null references public.participants(id),
 object_path text not null unique check(length(object_path) between 1 and 500),
 caption text not null default '', created_at timestamptz not null default now()
);
create table private.settings (
 id boolean primary key default true check(id), notification_email text not null check(notification_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
);
create table private.notification_outbox (
 id uuid primary key default gen_random_uuid(), request_id uuid not null unique references public.requests(id) on delete cascade,
 recipient text not null, state text not null default 'pending' check(state in ('pending','sent','failed')),
 attempts int not null default 0, created_at timestamptz not null default now(), sent_at timestamptz
);
-- Ninguna tabla privada queda accesible por la API; RLS también habilitado como defensa adicional.
alter table private.settings enable row level security;
alter table private.notification_outbox enable row level security;
revoke all on all tables in schema private from anon,authenticated;

alter table public.team_members enable row level security;
create policy team_read on public.team_members for select to authenticated using(private.is_team());
create policy team_manage on public.team_members for all to authenticated using(private.is_admin()) with check(private.is_admin());

do $$ declare t text; begin
 foreach t in array array['ministries','form_links'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('create policy team_read on public.%I for select to authenticated using(private.is_team())',t);
 execute format('create policy admin_manage on public.%I for all to authenticated using(private.is_admin()) with check(private.is_admin())',t);
 end loop;
 foreach t in array array['participants','requests','request_participants','photos'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('create policy team_manage on public.%I for all to authenticated using(private.is_team()) with check(private.is_team())',t);
 end loop;
end $$;
revoke all on public.team_members,public.ministries,public.form_links,public.participants,public.requests,public.request_participants,public.photos from anon,authenticated;
grant select,insert,update,delete on public.team_members,public.ministries,public.form_links,public.participants,public.requests,public.request_participants,public.photos to authenticated;
-- La eliminación de ministerios sólo pasa por la función que protege historial.
revoke delete on public.ministries from authenticated;
-- Historial inmutable: se archivan solicitudes, no se borran ni reasignan.
revoke delete,update on public.requests from authenticated;
grant update(payload,status) on public.requests to authenticated;

create function public.remove_ministry(p_id uuid) returns text language plpgsql security definer set search_path='' as $$
begin
 if not private.is_admin() then raise exception 'Acceso denegado' using errcode='42501'; end if;
 perform 1 from public.ministries where id=p_id for update;
 if not found then raise exception 'Ministerio inexistente'; end if;
 if exists(select 1 from public.requests where ministry_id=p_id) then
 update public.ministries set active=false,archived_at=now() where id=p_id;
 update public.form_links set revoked_at=now() where ministry_id=p_id;
 return 'archivado';
 end if;
 delete from public.ministries where id=p_id;
 return 'eliminado';
end $$;

create function public.rotate_form_link(p_ministry_id uuid) returns text language plpgsql security definer set search_path='' as $$
declare v_token text := replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
begin
 if not private.is_admin() then raise exception 'Acceso denegado' using errcode='42501'; end if;
 perform 1 from public.ministries where id=p_ministry_id and active and archived_at is null for update;
 if not found then raise exception 'Ministerio no disponible'; end if;
 insert into public.form_links(ministry_id,token_hash,expires_at) values(p_ministry_id,encode(sha256(convert_to(v_token,'UTF8')),'hex'),now()+interval '180 days')
 on conflict(ministry_id) do update set token_hash=excluded.token_hash,expires_at=excluded.expires_at,revoked_at=null,created_at=now();
 return v_token;
end $$;

create function public.get_ministry_form(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_result jsonb;
begin
 if p_token is null or length(p_token)<>64 then raise exception 'Enlace no disponible'; end if;
 select jsonb_build_object('ministry',m.name,'required_fields',to_jsonb(array['title','starts_at','location','contact_name','contact_email']::text[] || f.required_fields)) into v_result
 from public.form_links f join public.ministries m on m.id=f.ministry_id
 where f.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and f.revoked_at is null and f.expires_at>now() and m.active and m.archived_at is null;
 if v_result is null then raise exception 'Enlace no disponible'; end if;
 return v_result;
end $$;

create function public.submit_request(p_token text,p_payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare v_ministry uuid; v_fields text[]; v_key text; v_id uuid; v_email text;
begin
 if p_token is null or length(p_token)<>64 then raise exception 'Enlace no disponible'; end if;
 -- Bloqueo serializa envíos, revocaciones y cambios de disponibilidad.
 select m.id,f.required_fields into v_ministry,v_fields from public.form_links f join public.ministries m on m.id=f.ministry_id
 where f.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and f.revoked_at is null and f.expires_at>now() and m.active and m.archived_at is null
 for update of m,f;
 if not found then raise exception 'Enlace no disponible'; end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>32768 then raise exception 'Formulario inválido'; end if;
 foreach v_key in array array['title','starts_at','location','contact_name','contact_email']::text[] || v_fields loop
 if jsonb_typeof(p_payload->v_key) is distinct from 'string' or length(trim(p_payload->>v_key))=0 then raise exception 'Campo obligatorio: %',v_key; end if;
 end loop;
 if exists(select 1 from jsonb_each(p_payload) e where jsonb_typeof(e.value)<>'string' or length(e.value #>> '{}')>4000) then raise exception 'Campos de texto inválidos'; end if;
 if p_payload->>'starts_at' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$' then raise exception 'Fecha con zona horaria obligatoria'; end if;
 perform (p_payload->>'starts_at')::timestamptz;
 if p_payload->>'contact_email' !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Correo inválido'; end if;
 if (select count(*) from public.requests where ministry_id=v_ministry and created_at>now()-interval '1 day')>=100 then raise exception 'Límite diario alcanzado'; end if;
 select notification_email into v_email from private.settings where id=true;
 if v_email is null then raise exception 'Configurar correo receptor antes de recibir solicitudes'; end if;
 insert into public.requests(ministry_id,payload) values(v_ministry,p_payload) returning id into v_id;
 insert into private.notification_outbox(request_id,recipient) values(v_id,v_email);
 return v_id;
end $$;

-- Notificaciones: sólo administración; el transporte queda pendiente de configuración.
create function public.set_notification_email(p_email text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not private.is_admin() then raise exception 'Acceso denegado' using errcode='42501'; end if;
 insert into private.settings(id,notification_email) values(true,trim(p_email)) on conflict(id) do update set notification_email=excluded.notification_email;
end $$;
revoke all on function public.remove_ministry(uuid),public.rotate_form_link(uuid),public.get_ministry_form(text),public.submit_request(text,jsonb),public.set_notification_email(text) from public,anon,authenticated;
grant execute on function public.remove_ministry(uuid),public.rotate_form_link(uuid),public.set_notification_email(text) to authenticated;
grant execute on function public.get_ministry_form(text),public.submit_request(text,jsonb) to anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('participant-photos','participant-photos',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy ozama_photo_read on storage.objects for select to authenticated using(bucket_id='participant-photos' and private.is_team());
create policy ozama_photo_insert on storage.objects for insert to authenticated with check(bucket_id='participant-photos' and private.is_team());
create policy ozama_photo_update on storage.objects for update to authenticated using(bucket_id='participant-photos' and private.is_team()) with check(bucket_id='participant-photos' and private.is_team());
create policy ozama_photo_delete on storage.objects for delete to authenticated using(bucket_id='participant-photos' and private.is_team());
commit;
