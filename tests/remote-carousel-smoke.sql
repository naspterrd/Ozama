begin;
select set_config('request.jwt.claim.sub',(select user_id::text from public.team_members where active and role='admin' order by user_id limit 1),true);
set local role authenticated;
do $$
declare v_id uuid:=gen_random_uuid();v_key uuid:=gen_random_uuid();v_document jsonb;v_saved jsonb;v_retry jsonb;
begin
 select jsonb_build_object('id',v_id,'title','Verificación transaccional','slides',jsonb_agg(jsonb_build_object('id',gen_random_uuid(),'kind','libre','title','Diapositiva '||n,'body','Prueba ficticia','footer','Ozama','theme','petroleo') order by n)) into v_document from generate_series(1,1001) n;
 v_saved:=public.save_carousel(v_document,0,v_key);
 if (v_saved->>'revision')::int<>1 then raise exception 'Revisión inicial incorrecta';end if;
 v_retry:=public.save_carousel(v_document,0,v_key);
 if v_retry is distinct from v_saved then raise exception 'Reintento no idempotente';end if;
 v_saved:=public.get_carousel(v_id);
 if jsonb_array_length(v_saved->'slides')<>1001 or v_saved->'slides'->1000->>'title'<>'Diapositiva 1001' then raise exception 'Lectura truncada o desordenada';end if;
 begin perform public.save_carousel(v_document,0,gen_random_uuid());raise exception 'Aceptó versión obsoleta';exception when serialization_failure then null;end;
 begin update public.carousels set title='Escritura directa' where id=v_id;raise exception 'Aceptó escritura directa';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 if exists(select 1 from public.carousels) or exists(select 1 from public.carousel_slides) then raise exception 'Externo puede leer tablas';end if;
 begin perform public.get_carousel(v_id);raise exception 'Externo puede leer documento';exception when insufficient_privilege then null;end;
 begin perform public.save_carousel(v_document,1,gen_random_uuid());raise exception 'Externo puede guardar';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role anon;
do $$
begin
 begin perform public.get_carousel(gen_random_uuid());raise exception 'Anónimo puede leer';exception when insufficient_privilege then null;end;
 begin perform public.save_carousel('{}'::jsonb,0,gen_random_uuid());raise exception 'Anónimo puede guardar';exception when insufficient_privilege then null;end;
end $$;
rollback;
select 'PASS: guardado, reintento, lectura completa de 1001 diapositivas, versión obsoleta y permisos; datos de prueba revertidos' as verification;
