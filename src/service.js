import {ministryInput,makeSlug} from './domain.js';
import {reviewTransition} from './requests.js';
const result=({data,error})=>{if(error)throw error;return data;};
export function createService(client){return {
 async session(){return result(await client.auth.getSession())?.session??null;},
 async identity(){
  const {user}=result(await client.auth.getUser());if(!user)return null;
  const member=result(await client.from('team_members').select('user_id,display_name,role,active').eq('user_id',user.id).eq('active',true).maybeSingle());
  return member?{user,member}:null;
 },
 async login(email,password){return result(await client.auth.signInWithPassword({email:email.trim(),password}));},
 async logout(){return result(await client.auth.signOut({scope:'local'}));},
 watch(callback){return client.auth.onAuthStateChange((event,session)=>callback(event,session)).data.subscription;},
 async ministries(){return result(await client.from('ministries').select('id,name,description,slug,active,archived_at,responsible_user_id').order('name'));},
 async members(){return result(await client.from('team_members').select('user_id,display_name,active').eq('active',true).order('display_name'));},
 async save(values,id){const data=ministryInput(values);return id?result(await client.from('ministries').update(data).eq('id',id).select().single()):result(await client.from('ministries').insert({...data,slug:makeSlug(data.name)}).select().single());},
 async availability(row){return result(await client.from('ministries').update(row.archived_at?{active:true,archived_at:null}:{active:!row.active}).eq('id',row.id).select().single());},
 async form(token){return result(await client.rpc('get_ministry_form',{p_token:token}));},
 async submitActivity(token,payload,key){return result(await client.rpc('submit_activity_request',{p_token:token,p_payload:payload,p_submission_key:key}));},
 async linkInfo(ministryId){return result(await client.from('form_links').select('ministry_id,expires_at,revoked_at').eq('ministry_id',ministryId).maybeSingle());},
 async rotateLink(ministryId){return result(await client.rpc('rotate_form_link',{p_ministry_id:ministryId}));},
 async revokeLink(ministryId){return result(await client.from('form_links').update({revoked_at:new Date().toISOString()}).eq('ministry_id',ministryId).select('ministry_id,expires_at,revoked_at').single());},
 async requests({ministry='',status='pendiente',page=0}={}){
  let query=client.from('requests').select('id,ministry_id,payload,status,created_at,reviewed_at,reviewed_by',{count:'exact'}).order('created_at',{ascending:false}).order('id',{ascending:false});
  if(ministry)query=query.eq('ministry_id',ministry);if(status!=='todos')query=query.eq('status',status);
  const response=await query.range(page*25,page*25+24);const rows=result(response);return {rows,count:response.count||0};
 },
 async reviewRequest(id,status,expected){reviewTransition(expected,status);const data=result(await client.rpc('review_request',{p_request_id:id,p_status:status,p_expected_status:expected}));return Array.isArray(data)?data[0]:data;},
 async carousels({page=0}={}){const response=await client.from('carousels').select('id,title,revision,updated_at',{count:'exact'}).order('updated_at',{ascending:false}).order('id',{ascending:false}).range(page*25,page*25+24);return {rows:result(response),count:response.count||0};},
 async carousel(id){return result(await client.rpc('get_carousel',{p_id:id}));},
 async saveCarousel(document,revision,key){return result(await client.rpc('save_carousel',{p_document:document,p_expected_revision:revision,p_save_key:key}));},
 async participants({page=0}={}){const response=await client.from('participants').select('id,name,kind,professional_title',{count:'exact'}).is('archived_at',null).order('name').order('id').range(page*25,page*25+24);return {rows:result(response),count:response.count||0};},
 async saveParticipant(values,id,creating=false){const data={name:String(values.name||'').trim(),kind:values.kind,professional_title:String(values.professional_title||'').trim()};if(!data.name||data.name.length>150||data.professional_title.length>150||!['expositor','adorador','agrupacion'].includes(data.kind))throw new Error('Revisa nombre, tipo y título del participante.');return creating?result(await client.from('participants').upsert({id,...data},{onConflict:'id'}).select('id,name,kind,professional_title').single()):id?result(await client.from('participants').update(data).eq('id',id).select('id,name,kind,professional_title').single()):result(await client.from('participants').insert(data).select('id,name,kind,professional_title').single());},
 async photos(participantId,{page=0}={}){const response=await client.from('photos').select('id,participant_id,caption,width,height,created_at',{count:'exact'}).eq('participant_id',participantId).order('created_at',{ascending:false}).order('id').range(page*25,page*25+24);return {rows:result(response),count:response.count||0};},
 async photoBlob(id){const photo=result(await client.from('photos').select('object_path').eq('id',id).single());return result(await client.storage.from('participant-photos').download(photo.object_path));},
 async uploadPhoto(item){const extension={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[item.blob.type];if(!extension||item.blob.size>5242880||!item.blob.size)throw new Error('Selecciona una imagen válida de hasta 5 MiB.');const path=item.participant_id+'/'+item.id+'.'+extension;
 const response=await client.storage.from('participant-photos').upload(path,item.blob,{contentType:item.blob.type,upsert:false,cacheControl:'0'});if(response.error){const code=String(response.error.statusCode||response.error.status);if(code!=='409'&&!(code==='400'&&/already exists|duplicate/i.test(response.error.message||response.error.error||'')))throw response.error;}
 return result(await client.rpc('register_photo',{p_id:item.id,p_participant_id:item.participant_id,p_path:path,p_width:item.width,p_height:item.height,p_caption:item.caption}));},
 async remove(id){return result(await client.rpc('remove_ministry',{p_id:id}));}
};}
