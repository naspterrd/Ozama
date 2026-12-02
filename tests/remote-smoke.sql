-- Prueba transaccional en Supabase real como postgres. No deja datos ni tokens.
begin;
do $$ declare v_ministry uuid; v_token text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''); begin
 select id into strict v_ministry from public.ministries where slug='ancianos';
 if (select count(*) from public.ministries)<>22 then raise exception 'Esperados 22 ministerios iniciales'; end if;
 if not exists(select 1 from storage.buckets where id='participant-photos' and not public and file_size_limit=5242880) then raise exception 'Bucket no privado'; end if;
 if exists(select 1 from pg_tables where schemaname in ('public','private') and not rowsecurity) then raise exception 'Falta RLS'; end if;
 insert into public.form_links(ministry_id,token_hash,expires_at) values(v_ministry,encode(sha256(convert_to(v_token,'UTF8')),'hex'),now()+interval '1 hour');
 perform set_config('ozama.test_token',v_token,true);
end $$;
set local role anon;
do $$ declare v_id uuid; begin
 begin perform 1 from public.ministries; raise exception 'Anon pudo leer ministerios'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.team_members; raise exception 'Anon pudo leer equipo'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.requests; raise exception 'Anon pudo leer solicitudes'; exception when insufficient_privilege then null; end;
 begin perform 1 from private.settings; raise exception 'Anon pudo leer receptor'; exception when insufficient_privilege then null; end;
 if public.get_ministry_form(current_setting('ozama.test_token'))->>'ministry'<>'Ancianos' then raise exception 'Formulario incorrecto'; end if;
 begin perform public.get_ministry_form(repeat('0',64)); raise exception 'Token inválido aceptado'; exception when raise_exception then if sqlerrm<>'Enlace no disponible' then raise; end if; end;
 begin perform public.submit_request(current_setting('ozama.test_token'),'{}'); raise exception 'Formulario incompleto aceptado'; exception when raise_exception then if sqlerrm not like 'Campo obligatorio:%' then raise; end if; end;
 select public.submit_request(current_setting('ozama.test_token'),'{"title":"Prueba transaccional","starts_at":"2027-01-02T09:00:00-04:00","location":"Templo piloto","contact_name":"Prueba sintética","contact_email":"pilot@example.test"}') into v_id;
 perform set_config('ozama.test_request',v_id::text,true);
 begin perform 1 from storage.objects where bucket_id='participant-photos'; if found then raise exception 'Anon pudo ver fotos'; end if; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from private.notification_outbox where request_id=current_setting('ozama.test_request')::uuid and state='pending') then raise exception 'Sin notificación en cola'; end if;
 update public.form_links set revoked_at=now() where token_hash=encode(sha256(convert_to(current_setting('ozama.test_token'),'UTF8')),'hex');
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
do $$ begin
 if exists(select 1 from public.requests) or exists(select 1 from public.ministries) or exists(select 1 from public.team_members) then raise exception 'Usuario externo accedió a datos'; end if;
 begin perform public.rotate_form_link(gen_random_uuid()); raise exception 'Externo administró enlaces'; exception when insufficient_privilege then null; end;
 begin delete from public.requests; raise exception 'Borrado habilitado'; exception when insufficient_privilege then null; end;
 begin update public.requests set ministry_id=gen_random_uuid(); raise exception 'Reasignación habilitada'; exception when insufficient_privilege then null; end;
 begin perform public.get_ministry_form(current_setting('ozama.test_token')); raise exception 'Token revocado aceptado'; exception when raise_exception then if sqlerrm<>'Enlace no disponible' then raise; end if; end;
end $$;
reset role;
rollback;
select 'PASS: RLS real, anon/external isolation, required fields, token validation/revocation, request and outbox, private bucket. All test writes rolled back.' as remote_smoke_result;
