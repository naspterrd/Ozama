begin;
alter table public.photos add column width integer,add column height integer;
alter table public.photos add constraint photo_dimensions check(width between 1 and 1600 and height between 1 and 1600);
alter table public.photos add constraint photo_caption_length check(length(caption)<=300);
alter table public.participants add constraint participant_text_lengths check(length(professional_title)<=150 and length(notes)<=2000);
alter table public.carousel_slides add column photo_id uuid references public.photos(id),add column layout text not null default 'editorial' check(layout in ('editorial','centrado','retrato'));
create index carousel_slides_photo on public.carousel_slides(photo_id);
create index photos_participant_created on public.photos(participant_id,created_at desc,id);
revoke insert,update,delete on public.photos from authenticated;
revoke delete on public.participants from authenticated;
-- Evitar sobrescribir/eliminar fotos que ya se usan en documentos guardados.
drop policy ozama_photo_update on storage.objects;
drop policy ozama_photo_delete on storage.objects;
drop policy ozama_photo_insert on storage.objects;
create policy ozama_photo_insert on storage.objects for insert to authenticated with check(
 bucket_id='participant-photos' and private.is_team()
 and name ~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp)$'
 and exists(select 1 from public.participants p where p.id::text=split_part(storage.objects.name,'/',1) and p.archived_at is null)
);
create function public.register_photo(p_id uuid,p_participant_id uuid,p_path text,p_width integer,p_height integer,p_caption text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_metadata jsonb;v_photo public.photos;v_extension text;
begin
 if not private.is_team() then raise exception 'Acceso denegado' using errcode='42501';end if;
 if p_id is null or p_participant_id is null or p_path is null or p_width is null or p_height is null or p_width not between 1 and 1600 or p_height not between 1 and 1600 or p_caption is null or length(p_caption)>300 then raise exception 'Fotografía no válida';end if;
 v_extension:=split_part(p_path,'.',2);
 if v_extension not in ('jpg','png','webp') or p_path<>p_participant_id::text||'/'||p_id::text||'.'||v_extension then raise exception 'Ruta no válida';end if;
 perform 1 from public.participants where id=p_participant_id and archived_at is null for share;
 if not found then raise exception 'Participante no disponible';end if;
 select metadata into v_metadata from storage.objects where bucket_id='participant-photos' and name=p_path;
 if not found then raise exception 'Primero carga la fotografía';end if;
 if v_metadata->>'mimetype' is null or v_metadata->>'mimetype'<>(case v_extension when 'jpg' then 'image/jpeg' when 'png' then 'image/png' else 'image/webp' end) or coalesce((v_metadata->>'size')::bigint,0) not between 1 and 5242880 then raise exception 'Archivo no válido';end if;
 insert into public.photos(id,participant_id,object_path,caption,width,height) values(p_id,p_participant_id,p_path,p_caption,p_width,p_height) on conflict(id) do nothing;
 select * into strict v_photo from public.photos where id=p_id;
 if v_photo.participant_id<>p_participant_id or v_photo.object_path<>p_path or v_photo.width<>p_width or v_photo.height<>p_height or v_photo.caption<>p_caption then raise exception 'Identificador de fotografía ya utilizado';end if;
 return to_jsonb(v_photo);
end $$;
revoke all on function public.register_photo(uuid,uuid,text,integer,integer,text) from public,anon,authenticated;
grant execute on function public.register_photo(uuid,uuid,text,integer,integer,text) to authenticated;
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
  insert into public.carousel_slides(id,carousel_id,position,kind,title,body,footer,theme,photo_id,layout)
  select (value->>'id')::uuid,v_id,(ordinality-1)::integer,value->>'kind',trim(value->>'title'),value->>'body',value->>'footer',value->>'theme',(value->>'photo_id')::uuid,coalesce(value->>'layout','editorial')
  from jsonb_array_elements(p_document->'slides') with ordinality;
 end if;
 select jsonb_build_object('id',c.id,'title',c.title,'revision',c.revision,'updated_at',c.updated_at,'slides',(select jsonb_agg(jsonb_build_object('id',s.id,'kind',s.kind,'title',s.title,'body',s.body,'footer',s.footer,'theme',s.theme,'photo_id',s.photo_id,'layout',s.layout) order by s.position) from public.carousel_slides s where s.carousel_id=c.id)) into v_result from public.carousels c where c.id=v_id;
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
 select jsonb_build_object('id',c.id,'title',c.title,'revision',c.revision,'updated_at',c.updated_at,'slides',(select jsonb_agg(jsonb_build_object('id',s.id,'kind',s.kind,'title',s.title,'body',s.body,'footer',s.footer,'theme',s.theme,'photo_id',s.photo_id,'layout',s.layout) order by s.position) from public.carousel_slides s where s.carousel_id=c.id)) into v_result from public.carousels c where c.id=p_id;
 if v_result is null then raise exception 'Carrusel no disponible' using errcode='P0002';end if;
 return v_result;
end $$;
revoke all on function public.get_carousel(uuid) from public,anon,authenticated;
grant execute on function public.get_carousel(uuid) to authenticated;
commit;
