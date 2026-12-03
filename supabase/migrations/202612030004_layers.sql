begin;
-- Nulo mantiene las diapositivas anteriores en su composición original.
alter table public.carousel_slides add column scene jsonb;
-- El invocador de save_carousel valida únicamente el formato privado conocido.
-- Las fotos usan identificadores; se rechazan propiedades arbitrarias de recursos.
create function private.validate_scene(p_scene jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare
 v_element jsonb;v_kind text;v_id uuid;v_seen uuid[]:=array[]::uuid[];v_keys text[];
 v_x numeric;v_y numeric;v_width numeric;v_height numeric;v_opacity numeric;
begin
 if p_scene is null or p_scene='null'::jsonb then return;end if;
 if jsonb_typeof(p_scene) is distinct from 'object' then raise exception 'Escena no válida';end if;
 if p_scene-array['version','background','elements']<>'{}'::jsonb
  or jsonb_typeof(p_scene->'version') is distinct from 'number' or p_scene->'version'<>'1'::jsonb
  or jsonb_typeof(p_scene->'background') is distinct from 'string' or p_scene->>'background' !~ '^#[0-9a-fA-F]{6}$'
  or jsonb_typeof(p_scene->'elements') is distinct from 'array' then raise exception 'Escena no válida';end if;
 if jsonb_array_length(p_scene->'elements')>100 then raise exception 'La escena admite hasta cien capas';end if;
 for v_element in select value from jsonb_array_elements(p_scene->'elements') loop
  if jsonb_typeof(v_element) is distinct from 'object' then raise exception 'Capa no válida';end if;
  v_kind:=v_element->>'type';
  if jsonb_typeof(v_element->'id') is distinct from 'string'
   or jsonb_typeof(v_element->'type') is distinct from 'string' or v_kind not in ('text','logo','photo','shape')
   or jsonb_typeof(v_element->'name') is distinct from 'string' or length(v_element->>'name')>80
   or jsonb_typeof(v_element->'x') is distinct from 'number' or jsonb_typeof(v_element->'y') is distinct from 'number'
   or jsonb_typeof(v_element->'width') is distinct from 'number' or jsonb_typeof(v_element->'height') is distinct from 'number'
   or jsonb_typeof(v_element->'opacity') is distinct from 'number'
   or jsonb_typeof(v_element->'locked') is distinct from 'boolean' or jsonb_typeof(v_element->'hidden') is distinct from 'boolean' then raise exception 'Capa no válida';end if;
  v_id:=(v_element->>'id')::uuid;
  if v_id=any(v_seen) then raise exception 'Identificadores de capa duplicados';end if;
  v_seen:=array_append(v_seen,v_id);
  v_keys:=array['id','type','name','x','y','width','height','opacity','locked','hidden'];
  if v_kind='text' then
   v_keys:=v_keys||array['text','fontSize','fontFamily','weight','italic','align','color','lineHeight'];
   if jsonb_typeof(v_element->'text') is distinct from 'string' or length(v_element->>'text')>4000
    or jsonb_typeof(v_element->'fontSize') is distinct from 'number'
    or jsonb_typeof(v_element->'fontFamily') is distinct from 'string' or v_element->>'fontFamily' not in ('system-ui','serif','monospace')
    or jsonb_typeof(v_element->'weight') is distinct from 'string' or v_element->>'weight' not in ('normal','bold')
    or jsonb_typeof(v_element->'italic') is distinct from 'boolean'
    or jsonb_typeof(v_element->'align') is distinct from 'string' or v_element->>'align' not in ('left','center','right','justify')
    or jsonb_typeof(v_element->'color') is distinct from 'string' or v_element->>'color' !~ '^#[0-9a-fA-F]{6}$'
    or jsonb_typeof(v_element->'lineHeight') is distinct from 'number' then raise exception 'Texto de capa no válido';end if;
   if (v_element->>'fontSize')::numeric not between 12 and 200 or (v_element->>'lineHeight')::numeric not between 1 and 2 then raise exception 'Formato de texto no válido';end if;
  elsif v_kind='photo' then
   v_keys:=v_keys||array['photo_id'];
   if jsonb_typeof(v_element->'photo_id') is distinct from 'string' then raise exception 'Fotografía de capa no válida';end if;
   if not exists(select 1 from public.photos where id=(v_element->>'photo_id')::uuid) then raise exception 'Fotografía no disponible';end if;
  elsif v_kind='shape' then
   v_keys:=v_keys||array['color'];
   if jsonb_typeof(v_element->'color') is distinct from 'string' or v_element->>'color' !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Color de capa no válido';end if;
  end if;
  if v_element-v_keys<>'{}'::jsonb then raise exception 'Propiedad de capa no válida';end if;
  v_x:=(v_element->>'x')::numeric;v_y:=(v_element->>'y')::numeric;
  v_width:=(v_element->>'width')::numeric;v_height:=(v_element->>'height')::numeric;v_opacity:=(v_element->>'opacity')::numeric;
  if v_x<0 or v_y<0 or v_width<20 or v_height<20 or v_x+v_width>1080 or v_y+v_height>1440 or v_opacity not between 0 and 1 then raise exception 'Posición, tamaño u opacidad de capa no válida';end if;
 end loop;
end $$;
revoke all on function private.validate_scene(jsonb) from public,anon,authenticated;
create or replace function public.save_carousel(p_document jsonb,p_expected_revision integer,p_save_key uuid)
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
  if coalesce(v_slide->>'layout','editorial') not in ('editorial','centrado','retrato') then raise exception 'Plantilla no válida';end if;
  if v_slide->>'photo_id' is not null and not exists(select 1 from public.photos where id=(v_slide->>'photo_id')::uuid) then raise exception 'Fotografía no disponible';end if;
  perform private.validate_scene(v_slide->'scene');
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
  insert into public.carousel_slides(id,carousel_id,position,kind,title,body,footer,theme,photo_id,layout,scene)
  select (value->>'id')::uuid,v_id,(ordinality-1)::integer,value->>'kind',trim(value->>'title'),value->>'body',value->>'footer',value->>'theme',(value->>'photo_id')::uuid,coalesce(value->>'layout','editorial'),nullif(value->'scene','null'::jsonb)
  from jsonb_array_elements(p_document->'slides') with ordinality;
 end if;
 select jsonb_build_object('id',c.id,'title',c.title,'revision',c.revision,'updated_at',c.updated_at,'slides',(select jsonb_agg(jsonb_build_object('id',s.id,'kind',s.kind,'title',s.title,'body',s.body,'footer',s.footer,'theme',s.theme,'photo_id',s.photo_id,'layout',s.layout,'scene',s.scene) order by s.position) from public.carousel_slides s where s.carousel_id=c.id)) into v_result from public.carousels c where c.id=v_id;
 return v_result;
end $$;
revoke all on function public.save_carousel(jsonb,integer,uuid) from public,anon,authenticated;
grant execute on function public.save_carousel(jsonb,integer,uuid) to authenticated;
-- Un único JSON evita truncar las diapositivas por el límite de filas de PostgREST.
create or replace function public.get_carousel(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_result jsonb;
begin
 if not private.is_team() then raise exception 'Acceso denegado' using errcode='42501';end if;
 select jsonb_build_object('id',c.id,'title',c.title,'revision',c.revision,'updated_at',c.updated_at,'slides',(select jsonb_agg(jsonb_build_object('id',s.id,'kind',s.kind,'title',s.title,'body',s.body,'footer',s.footer,'theme',s.theme,'photo_id',s.photo_id,'layout',s.layout,'scene',s.scene) order by s.position) from public.carousel_slides s where s.carousel_id=c.id)) into v_result from public.carousels c where c.id=p_id;
 if v_result is null then raise exception 'Carrusel no disponible' using errcode='P0002';end if;
 return v_result;
end $$;
revoke all on function public.get_carousel(uuid) from public,anon,authenticated;
grant execute on function public.get_carousel(uuid) to authenticated;
commit;
