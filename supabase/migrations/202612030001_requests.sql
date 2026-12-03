begin;
alter table public.requests add column submission_key uuid unique;
alter table public.requests add column reviewed_at timestamptz;
alter table public.requests add column reviewed_by uuid references auth.users(id) on delete set null;
create index requests_status_created on public.requests(status,created_at desc,id);
-- El estado sólo cambia por una revisión comprobada. Payload conserva su permiso previo.
revoke update(status) on public.requests from authenticated;

create function public.submit_activity_request(p_token text,p_payload jsonb,p_submission_key uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_ministry uuid; v_previous public.requests; v_id uuid;
begin
 if p_token is null or length(p_token)<>64 or p_submission_key is null then raise exception 'Enlace o código no válido'; end if;
 select m.id into v_ministry from public.form_links f join public.ministries m on m.id=f.ministry_id
 where f.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and f.revoked_at is null and f.expires_at>now() and m.active and m.archived_at is null
 for update of m,f;
 if not found then raise exception 'Enlace no disponible'; end if;
 select * into v_previous from public.requests where submission_key=p_submission_key;
 if found then
  if v_previous.ministry_id=v_ministry and v_previous.payload=p_payload then return v_previous.id; end if;
  raise exception 'Código de envío ya utilizado';
 end if;
 v_id:=public.submit_request(p_token,p_payload);
 update public.requests set submission_key=p_submission_key where id=v_id;
 return v_id;
end $$;

create function public.review_request(p_request_id uuid,p_status text,p_expected_status text)
returns public.requests language plpgsql security definer set search_path='' as $$
declare v_result public.requests;
begin
 if not private.is_team() then raise exception 'Acceso denegado' using errcode='42501'; end if;
 if not ((p_expected_status='pendiente' and p_status in ('aprobada','rechazada')) or (p_expected_status in ('aprobada','rechazada') and p_status='pendiente')) or p_status is null or p_expected_status is null then
  raise exception 'Cambio de estado no permitido';
 end if;
 update public.requests set status=p_status,reviewed_at=now(),reviewed_by=auth.uid()
 where id=p_request_id and status=p_expected_status returning * into v_result;
 if not found then raise exception 'La solicitud cambió. Actualiza la bandeja.' using errcode='40001'; end if;
 return v_result;
end $$;
revoke all on function public.submit_activity_request(text,jsonb,uuid),public.review_request(uuid,text,text) from public,anon,authenticated;
grant execute on function public.submit_activity_request(text,jsonb,uuid) to anon,authenticated;
grant execute on function public.review_request(uuid,text,text) to authenticated;
commit;
