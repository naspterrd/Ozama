-- Ejecutar como postgres tras aplicar 0003 y 0004. Solo datos sintéticos y rollback.
-- No carga ni modifica objetos de Storage; la carga HTTP requiere sesión de usuario.
begin;
do $$ begin
 if not exists(select 1 from public.team_members where active and role='admin') then raise exception 'Falta un administrador activo para verificar permisos';end if;
end $$;
select set_config('request.jwt.claim.sub',(select user_id::text from public.team_members where active and role='admin' order by user_id limit 1),true);
set local role authenticated;
do $$
declare
 v_participant uuid:=gen_random_uuid();v_photo uuid:=gen_random_uuid();
 v_id uuid:=gen_random_uuid();v_key uuid:=gen_random_uuid();
 v_shape uuid:=gen_random_uuid();v_text uuid:=gen_random_uuid();v_logo uuid:=gen_random_uuid();
 v_scene jsonb;v_document jsonb;v_saved jsonb;v_loaded jsonb;v_retry jsonb;v_bad jsonb;
begin
 insert into public.participants(id,name,kind) values(v_participant,'Verificación sintética de capas','expositor');
 begin
  perform public.register_photo(v_photo,v_participant,v_participant::text||'/'||v_photo::text||'.png',100,100,'Prueba sintética sin archivo');
  raise exception 'Aceptó registrar una fotografía sin objeto de Storage';
 exception when raise_exception then
  if sqlerrm<>'Primero carga la fotografía' then raise;end if;
 end;
 if exists(select 1 from public.photos where id=v_photo) then raise exception 'Creó metadatos de foto sin archivo';end if;
 v_scene:=jsonb_build_object('version',1,'background','#123456','elements',jsonb_build_array(
  jsonb_build_object('id',v_shape,'type','shape','name','Fondo','x',0,'y',0,'width',1080,'height',1440,'opacity',1,'locked',true,'hidden',false,'color','#0b353c'),
  jsonb_build_object('id',v_text,'type','text','name','Título sintético','x',40.25,'y',70.5,'width',900,'height',240,'opacity',0.65,'locked',false,'hidden',false,'text','Prueba transaccional de capas','fontSize',64,'fontFamily','system-ui','weight','bold','italic',false,'align','left','color','#ffffff','lineHeight',1.2),
  jsonb_build_object('id',v_logo,'type','logo','name','Logotipo','x',900,'y',1220,'width',140,'height',140,'opacity',0.8,'locked',false,'hidden',true)
 ));
 v_document:=jsonb_build_object('id',v_id,'title','Verificación sintética de capas','slides',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'kind','libre','title','Capas sintéticas','body','Prueba ficticia','footer','Ozama','theme','petroleo','layout','editorial','scene',v_scene)));
 v_saved:=public.save_carousel(v_document,0,v_key);
 if (v_saved->>'revision')::int<>1 or v_saved->'slides'->0->'scene' is distinct from v_scene then raise exception 'Guardado perdió campos de escena';end if;
 v_retry:=public.save_carousel(v_document,0,v_key);
 if v_retry is distinct from v_saved then raise exception 'Reintento no idempotente';end if;
 v_loaded:=public.get_carousel(v_id);
 if v_loaded->'slides'->0->'scene' is distinct from v_scene
  or v_loaded->'slides'->0->'scene'->'elements'->0->>'id'<>v_shape::text
  or v_loaded->'slides'->0->'scene'->'elements'->1->>'id'<>v_text::text
  or (v_loaded->'slides'->0->'scene'->'elements'->1->>'x')::numeric<>40.25
  or (v_loaded->'slides'->0->'scene'->'elements'->1->>'y')::numeric<>70.5
  or (v_loaded->'slides'->0->'scene'->'elements'->1->>'opacity')::numeric<>0.65 then raise exception 'Lectura cambió orden, coordenadas u opacidad';end if;
 begin
  perform public.save_carousel(v_document,0,gen_random_uuid());
  raise exception 'Aceptó versión obsoleta';
 exception when serialization_failure then null;
 end;
 v_bad:=jsonb_set(v_document,'{slides,0,scene,elements,1,url}',to_jsonb('https://example.test/recurso-privado'::text));
 begin
  perform public.save_carousel(v_bad,1,gen_random_uuid());
  raise exception 'Aceptó URL desconocida en capa';
 exception when raise_exception then
  if sqlerrm<>'Propiedad de capa no válida' then raise;end if;
 end;
 if public.get_carousel(v_id) is distinct from v_saved then raise exception 'Un rechazo alteró el documento guardado';end if;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 if exists(select 1 from public.carousels) or exists(select 1 from public.carousel_slides) or exists(select 1 from public.photos) or exists(select 1 from public.participants) then raise exception 'Externo puede leer tablas privadas';end if;
 begin perform public.get_carousel(v_id);raise exception 'Externo puede leer escena';exception when insufficient_privilege then null;end;
 begin perform public.save_carousel(v_document,1,gen_random_uuid());raise exception 'Externo puede guardar escena';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.get_carousel(gen_random_uuid());raise exception 'Anónimo puede leer';exception when insufficient_privilege then null;end;
 begin perform public.save_carousel('{}'::jsonb,0,gen_random_uuid());raise exception 'Anónimo puede guardar';exception when insufficient_privilege then null;end;
 begin perform public.register_photo(gen_random_uuid(),gen_random_uuid(),'inexistente.png',100,100,'Prueba');raise exception 'Anónimo puede registrar fotos';exception when insufficient_privilege then null;end;
end $$;
rollback;
select 'PASS: capas conservan orden, coordenadas y opacidad; reintento, CAS, validación y permisos; registro sin archivo rechazado; datos sintéticos revertidos. Carga HTTP de fotos no verificada.' as verification;
