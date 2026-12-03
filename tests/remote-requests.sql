-- Prueba aislada: las filas, enlaces y revisiones se revierten al terminar.
begin;
select set_config('request.jwt.claim.sub',(select user_id::text from public.team_members where active and role='admin' order by user_id limit 1),true);
select set_config('ozama.test_admin',current_setting('request.jwt.claim.sub'),true);
set local role authenticated;
do $$ declare v_id uuid; v_token text; begin
 insert into public.ministries(name,slug) values('Prueba aislada de solicitudes','prueba-'||replace(gen_random_uuid()::text,'-','')) returning id into v_id;
 v_token:=public.rotate_form_link(v_id);
 perform set_config('ozama.test_ministry',v_id::text,true);
 perform set_config('ozama.test_token',v_token,true);
 perform set_config('ozama.test_key',gen_random_uuid()::text,true);
end $$;
reset role;
set local role anon;
do $$ declare payload jsonb:='{"title":"Prueba aislada","starts_at":"2027-01-02T09:30:00-04:00","location":"Templo piloto","contact_name":"Prueba sintética","contact_email":"pilot@example.test"}'; id uuid; begin
 id:=public.submit_activity_request(current_setting('ozama.test_token'),payload,current_setting('ozama.test_key')::uuid);
 if id<>public.submit_activity_request(current_setting('ozama.test_token'),payload,current_setting('ozama.test_key')::uuid) then raise exception 'Reintento duplicado'; end if;
 perform set_config('ozama.test_request',id::text,true);
 begin perform public.submit_activity_request(current_setting('ozama.test_token'),payload||'{"title":"Otro dato"}',current_setting('ozama.test_key')::uuid); raise exception 'Aceptó payload diferente'; exception when raise_exception then if sqlerrm<>'Código de envío ya utilizado' then raise;end if;end;
 begin perform 1 from public.requests;raise exception 'Acceso anónimo a solicitudes';exception when insufficient_privilege then null;end;
 begin perform public.review_request(id,'aprobada','pendiente');raise exception 'Revisión anónima';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin
 if (select count(*) from private.notification_outbox where request_id=current_setting('ozama.test_request')::uuid)<>1 then raise exception 'Outbox duplicada';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
do $$ begin
 begin perform public.review_request(current_setting('ozama.test_request')::uuid,'aprobada','pendiente');raise exception 'Revisión externa';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('ozama.test_admin'),true);
do $$ declare receipt public.requests;begin
 receipt:=public.review_request(current_setting('ozama.test_request')::uuid,'aprobada','pendiente');
 if receipt.status<>'aprobada' or receipt.reviewed_at is null or receipt.reviewed_by<>auth.uid() then raise exception 'Revisión incompleta';end if;
 begin perform public.review_request(receipt.id,'rechazada','pendiente');raise exception 'Perdió control de concurrencia';exception when serialization_failure then null;end;
 perform public.review_request(receipt.id,'pendiente','aprobada');
 receipt:=public.review_request(receipt.id,'rechazada','pendiente');
 if receipt.status<>'rechazada' then raise exception 'Rechazo no persistido';end if;
 update public.form_links set revoked_at=now() where ministry_id=current_setting('ozama.test_ministry')::uuid;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.submit_activity_request(current_setting('ozama.test_token'),'{}',current_setting('ozama.test_key')::uuid);raise exception 'Aceptó enlace revocado';exception when raise_exception then if sqlerrm<>'Enlace no disponible' then raise;end if;end;
end $$;
reset role;
rollback;
select 'PASS: recepción idempotente, acceso anónimo restringido, revisión con identidad y concurrencia, rechazo, reapertura y revocación. Todas las filas de prueba revertidas.' as workflow_verification;
