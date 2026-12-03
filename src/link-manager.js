import {createDOM} from './dom.js';
import {requestError,activityDate} from './requests.js';
export function mountLinkManager(root,api,{window:w=window,ministry,onBack,isCurrent=()=>true}={}){
 const {el,button}=createDOM(w.document);let alive=true,info=null,loading=true,busy=false,failed=false,url='',message='',pending='';
 const valid=()=>alive&&isCurrent();
 const active=()=>!failed&&info&&!info.revoked_at&&(!info.expires_at||new Date(info.expires_at)>new Date());
 async function load(){loading=true;failed=false;render();try{info=await api.linkInfo(ministry.id);}catch(err){if(valid()){failed=true;message=requestError(err);}}finally{if(valid()){loading=false;render();}}}
 async function generate(){if(busy)return;busy=true;message='';pending='';url='';render();try{
  const token=await api.rotateLink(ministry.id);if(!valid())return;
  if(!/^[a-f0-9]{64}$/.test(token||''))throw new Error('invalid token');
  const target=new URL(w.location.href);target.search='';target.hash='solicitud='+token;url=target.href;info={revoked_at:null};message='Enlace creado. Cópialo y guárdalo; sólo se muestra en esta pantalla.';
  try{const fresh=await api.linkInfo(ministry.id);if(valid()&&fresh)info=fresh;}catch{/* El token ya fue creado; conservarlo aunque falle la lectura de metadatos. */}
 }catch(err){if(valid()){failed=true;url='';message=requestError(err);}}finally{if(valid()){busy=false;render();}}}
 async function revoke(){if(busy)return;busy=true;pending='';render();try{
  const updated=await api.revokeLink(ministry.id);if(!valid())return;
  if(!updated?.revoked_at)throw new Error('not revoked');info=updated;url='';message='Enlace revocado. Ya no permite enviar solicitudes.';
 }catch(err){if(valid()){failed=true;url='';message=requestError(err);}}finally{if(valid()){busy=false;render();}}}
 async function copy(){try{await w.navigator.clipboard.writeText(url);if(valid()){message='Enlace copiado. Compártelo únicamente con el responsable del ministerio.';render();}}catch{if(valid()){message='Selecciona y copia el enlace del campo.';render();const input=root.querySelector('[data-link-url]');input?.focus();input?.select();}}}
 function render(){if(!valid())return;
  const canCreate=ministry.active&&!ministry.archived_at&&!failed;
  const content=el('section',{class:'editor-section link-manager'},button('Volver a ministerios',onBack,{class:'quiet'}),el('h1',{},'Enlace de solicitud'),el('p',{class:'ministry-fixed'},ministry.name));
  if(loading)content.append(el('p',{role:'status','aria-busy':'true'},'Comprobando el estado del enlace…'));
  else{
   content.append(el('p',{class:'link-state'},failed?'No pudimos comprobar el enlace.':!info?'Aún no hay un enlace para este ministerio.':info.revoked_at?'El enlace está revocado.':active()?'El enlace está disponible.':'El enlace ha vencido.'));
   if(info?.expires_at&&!info.revoked_at)content.append(el('p',{class:'helper'},'Vence: '+activityDate(info.expires_at)));
   if(!canCreate&&!failed)content.append(el('p',{class:'helper'},'Activa o restaura el ministerio antes de generar un enlace.'));
   if(url){const input=el('input',{id:'share-link','data-link-url':'',value:url,readonly:true,type:'text',autocomplete:'off',spellcheck:'false'});content.append(el('div',{class:'share-link'},el('label',{for:'share-link'},'Enlace para compartir'),input,button('Copiar enlace',copy,{class:'quiet',disabled:busy})));}
   content.append(el('p',{class:'feedback',role:'status'},message));
   if(pending){content.append(el('div',{class:'inline-confirm'},el('p',{},pending==='rotate'?'Crear otro enlace desactiva inmediatamente el anterior.':'El enlace dejará de recibir solicitudes. El historial se conserva.'),el('div',{class:'form-actions'},button(pending==='rotate'?'Confirmar y reemplazar enlace':'Confirmar revocación',pending==='rotate'?generate:revoke,{'data-confirm-link':'',class:'primary',disabled:busy}),button('Cancelar',()=>{pending='';render();},{class:'quiet',disabled:busy}))));}
   else content.append(el('div',{class:'form-actions'},canCreate?button(busy?'Procesando…':active()?'Crear nuevo enlace':'Generar enlace',()=>{if(active()){pending='rotate';render();}else generate();},{'data-generate':'',class:'primary',disabled:busy}):null,active()?button('Revocar enlace',()=>{pending='revoke';render();},{'data-revoke':'',class:'quiet',disabled:busy}):null,failed?button('Reintentar',load,{class:'quiet'}):null));
   content.append(el('p',{class:'helper link-help'},'Quien tenga este enlace podrá enviar actividades para este ministerio. No podrá ver solicitudes, contactos ni fotografías.'));
  }
  root.replaceChildren(content);
 }
 load();return {destroy(){alive=false;url='';root.replaceChildren();}};
}
