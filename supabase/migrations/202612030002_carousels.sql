begin;
create table public.carousels (
 id uuid primary key,
 title text not null check(length(trim(title)) between 1 and 150),
 revision integer not null default 0 check(revision>=0),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 created_by uuid references auth.users(id) on delete set null, updated_by uuid references auth.users(id) on delete set null,
 last_save_key uuid, last_payload_hash text
);
create table public.carousel_slides (
 id uuid primary key,
 carousel_id uuid not null references public.carousels(id) on delete cascade,
 position integer not null check(position>=0),
 kind text not null check(kind in ('portada','actividad','libre','cierre')),
 title text not null check(length(trim(title)) between 1 and 300),
 body text not null default '' check(length(body)<=2000),
 footer text not null default '' check(length(footer)<=300),
 theme text not null check(theme in ('petroleo','claro','oscuro')),
 unique(carousel_id,position)
);
create index carousels_updated on public.carousels(updated_at desc,id);
alter table public.carousels enable row level security;
alter table public.carousel_slides enable row level security;
create policy carousel_team_read on public.carousels for select to authenticated using(private.is_team());
create policy slides_team_read on public.carousel_slides for select to authenticated using(private.is_team());
revoke all on public.carousels,public.carousel_slides from public,anon,authenticated;
grant select on public.carousels,public.carousel_slides to authenticated;
-- Escritura atómica, revisión esperada y clave de reintento. Ningún cliente escribe tablas directamente.
create function public.save_carousel(p_document jsonb,p_expected_revision integer,p_save_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_slide jsonb;v_hash text;v_record public.carousels;v_result jsonb;
begin
 if not private.is_team() then raise exception 'Acceso denegado' using errcode='42501';end if;
 if jsonb_typeof(p_document) is distinct from 'object' or octet_length(p_document::text)>1048576 or p_expected_revision is null or p_expected_revision<0 or p_save_key is null then raise exception 'Documento no válido';end if;
 v_id:=(p_document->>'id')::uuid;
 if v_id is null or jsonb_typeof(p_document->'title') is distinct from 'string' or length(trim(p_document->>'title')) not between 1 and 150 then raise exception 'Nombre del carrusel no válido';end if;
 if jsonb_typeof(p_document->'slides') is distinct from 'array' then raise exception 'Añade al menos una diapositiva';end if;
 if jsonb_array_length(p_document->'slides')<1 then raise exception 'Añade al menos una diapositiva';end if;
 if (select count(distinct value->>'id') from jsonb_array_elements(p_document->'slides'))<>jsonb_array_length(p_document->'slides') then raise exception 'Identificadores de diapositiva duplicados';end if;
 for v_slide in select value from jsonb_array_elements(p_document->'slides') loop
  if jsonb_typeof(v_slide) is distinct from 'object' or v_slide->>'id' is null then raise exception 'Diapositiva no válida';end if;
  perform (v_slide->>'id')::uuid;
  if jsonb_typeof(v_slide->'title') is distinct from 'string' or length(trim(v_slide->>'title')) not between 1 and 300 or jsonb_typeof(v_slide->'body') is distinct from 'string' or length(v_slide->>'body')>2000 or jsonb_typeof(v_slide->'footer') is distinct from 'string' or length(v_slide->>'footer')>300 then raise exception 'Texto de diapositiva no válido';end if;
  if v_slide->>'kind' is null or v_slide->>'kind' not in ('portada','actividad','libre','cierre') or v_slide->>'theme' is null or v_slide->>'theme' not in ('petroleo','claro','oscuro') then raise exception 'Composición de diapositiva no válida';end if;
 end loop;
 v_hash:=encode(sha256(convert_to(p_document::text,'UTF8')),'hex');
 insert into public.carousels(id,title,created_by) values(v_id,trim(p_document->>'title'),auth.uid()) on conflict(id) do nothing;
 select * into strict v_record from public.carousels where id=v_id for update;
 if v_record.last_save_key=p_save_key then
  if v_record.last_payload_hash<>v_hash then raise exception 'Código de guardado ya utilizado';end if;
 elsif v_record.revision<>p_expected_revision then
  raise exception 'El carrusel cambió. Abre la versión guardada antes de continuar.' using errcode='40001';
 else
  update public.carousels set title=trim(p_document->>'title'),revision=revision+1,updated_at=now(),updated_by=auth.uid(),last_save_key=p_save_key,last_payload_hash=v_hash where id=v_id;
  delete from public.carousel_slides where carousel_id=v_id;
  insert into public.carousel_slides(id,carousel_id,position,kind,title,body,footer,theme)
  select (value->>'id')::uuid,v_id,(ordinality-1)::integer,value->>'kind',trim(value->>'title'),value->>'body',value->>'footer',value->>'theme'
  from jsonb_array_elements(p_document->'slides') with ordinality;
 end if;
 select jsonb_build_object('id',c.id,'title',c.title,'revision',c.revision,'updated_at',c.updated_at,'slides',(select jsonb_agg(jsonb_build_object('id',s.id,'kind',s.kind,'title',s.title,'body',s.body,'footer',s.footer,'theme',s.theme) order by s.position) from public.carousel_slides s where s.carousel_id=c.id)) into v_result from public.carousels c where c.id=v_id;
 return v_result;
end $$;
revoke all on function public.save_carousel(jsonb,integer,uuid) from public,anon,authenticated;
grant execute on function public.save_carousel(jsonb,integer,uuid) to authenticated;
-- Un único JSON evita truncar las diapositivas por el límite de filas de PostgREST.
create function public.get_carousel(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_result jsonb;
begin
 if not private.is_team() then raise exception 'Acceso denegado' using errcode='42501';end if;
 select jsonb_build_object('id',c.id,'title',c.title,'revision',c.revision,'updated_at',c.updated_at,'slides',(select jsonb_agg(jsonb_build_object('id',s.id,'kind',s.kind,'title',s.title,'body',s.body,'footer',s.footer,'theme',s.theme) order by s.position) from public.carousel_slides s where s.carousel_id=c.id)) into v_result from public.carousels c where c.id=p_id;
 if v_result is null then raise exception 'Carrusel no disponible' using errcode='P0002';end if;
 return v_result;
end $$;
revoke all on function public.get_carousel(uuid) from public,anon,authenticated;
grant execute on function public.get_carousel(uuid) to authenticated;
commit;
