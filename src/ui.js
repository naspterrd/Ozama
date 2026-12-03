import {mountPhotoLibrary} from './photo-library.js';
import {mountCarousels} from './carousel-ui.js';
import {mountLinkManager} from './link-manager.js';
import {mountRequestInbox} from './request-inbox.js';
import {filterMinistries,ministryInput,ministryStatus,friendlyError} from './domain.js';

export function mountApp(root,api,{window:w=window}={}){
 const d=w.document;
 let child=null;
 const replaceRoot=(...nodes)=>{child?.destroy();child=null;root.replaceChildren(...nodes);};
 let epoch=0,identity=null,rows=[],members=[],mode='loading',note='',loadError=false,destroyed=false;
 const filters=new URL(w.location.href).searchParams;
 let view=['solicitudes','carruseles','fototeca'].includes(filters.get('vista'))?filters.get('vista'):'ministerios';
 let selectedMinistry=filters.get('ministerio')||'',status=['todos','activos','inactivos','archivados'].includes(filters.get('estado'))?filters.get('estado'):'todos';
 const el=(tag,attrs={},...children)=>{
  const n=d.createElement(tag);
  for(const [key,val]of Object.entries(attrs)){
   if(key.startsWith('on'))n.addEventListener(key.slice(2).toLowerCase(),val);
   else if(key==='class')n.className=val;
   else if(key==='value')n.value=val;
   else if(val!==false&&val!==null)n.setAttribute(key,val===true?'':String(val));
  }
  for(const child of children.flat())if(child!==null&&child!==undefined)n.append(typeof child==='string'?d.createTextNode(child):child);
  return n;
 };
 const button=(text,fn,attrs={})=>el('button',{type:'button',onClick:fn,...attrs},text);
 const valid=t=>!destroyed&&t===epoch;
 const theme=()=>{
  const dark=d.documentElement.dataset.mode==='dark';d.documentElement.dataset.mode=dark?'light':'dark';
  try{w.localStorage.setItem('ozama-theme',dark?'light':'dark');}catch{}
  root.querySelectorAll('[data-theme]').forEach(b=>{b.textContent=dark?'Modo oscuro':'Modo claro';b.setAttribute('aria-pressed',String(!dark));});
 };
 const themeButton=()=>button(d.documentElement.dataset.mode==='dark'?'Modo claro':'Modo oscuro',theme,{'data-theme':'','aria-pressed':String(d.documentElement.dataset.mode==='dark'),class:'quiet theme'});
 const brand=(large=false)=>el('div',{class:large?'brand brand-large':'brand'},el('span',{class:'brand-seal'},el('img',{src:'/assets/logo.png',alt:'Iglesia Adventista del Séptimo Día',width:'44',height:'44'})),el('span',{},'OZAMA STUDIO'));
 const busy=(b,yes,text)=>{b.disabled=yes;b.setAttribute('aria-busy',String(yes));b.textContent=text;};
 function renderLogin(message=''){
  const error=el('p',{class:'feedback error',role:'alert',id:'login-error'},message);
  const email=el('input',{name:'email',id:'email',type:'email',autocomplete:'username',required:true,maxlength:'254','aria-describedby':'login-error'});
  const password=el('input',{name:'password',id:'password',type:'password',autocomplete:'current-password',required:true,'aria-describedby':'login-error'});
  const show=button('Mostrar',()=>{const showing=password.type==='text';password.type=showing?'password':'text';show.textContent=showing?'Mostrar':'Ocultar';show.setAttribute('aria-pressed',String(!showing));},{class:'password-toggle','aria-label':'Mostrar u ocultar contraseña','aria-pressed':'false'});
  const submit=el('button',{type:'submit',class:'primary'},'Iniciar sesión');
  const form=el('form',{id:'login-form',onSubmit:async e=>{
   e.preventDefault();if(submit.disabled)return;if(!form.reportValidity())return;
   const t=epoch;error.textContent='';email.removeAttribute('aria-invalid');password.removeAttribute('aria-invalid');
   busy(submit,true,'Entrando…');
   try{await api.login(email.value,password.value);if(valid(t))await load();}
   catch(err){if(valid(t)){error.textContent=friendlyError(err);email.setAttribute('aria-invalid','true');password.setAttribute('aria-invalid','true');password.focus();}}
   finally{password.value='';password.type='password';show.textContent='Mostrar';show.setAttribute('aria-pressed','false');busy(submit,false,'Iniciar sesión');}
  }},el('div',{class:'field'},el('label',{for:'email'},'Correo electrónico'),email),el('div',{class:'field'},el('label',{for:'password'},'Contraseña'),el('div',{class:'password-wrap'},password,show)),error,submit);
  replaceRoot(el('main',{class:'login-layout',id:'main-content'},el('section',{class:'welcome','aria-label':'OZAMA STUDIO'},brand(true),el('div',{class:'welcome-copy'},el('h1',{},'Un espacio para servir mejor.'),el('p',{},'La comunicación de nuestra iglesia, organizada en un solo lugar.')),el('p',{class:'family'},'Somos Ozama, somos familia.')),el('section',{class:'login-side'},el('div',{class:'login-top'},themeButton()),el('div',{class:'login-box'},el('h2',{},'Bienvenido a Ozama Studio'),el('p',{class:'muted intro'},'Entra con tu cuenta del equipo de Comunicaciones.'),form,el('p',{class:'access-note'},'¿Necesitas acceso? Comunícate con la administración de Comunicaciones.')),el('footer',{},'IASD Ozama'))));
 }
 function render(){
  if(mode==='login'){renderLogin(note);return;}
  if(mode==='loading'||mode==='signingout'){
   replaceRoot(el('main',{class:'center-state',id:'main-content','aria-busy':'true'},brand(),el('p',{role:'status'},mode==='signingout'?'Cerrando sesión…':'Comprobando tu acceso…')));return;
  }
  if(mode==='denied'||mode==='logout-error'||mode==='auth-error'){
   replaceRoot(el('main',{class:'center-state',id:'main-content'},brand(),el('h1',{},mode==='denied'?'Cuenta sin acceso':mode==='logout-error'?'No se pudo cerrar la sesión':'No pudimos comprobar tu acceso'),el('p',{role:'alert'},mode==='denied'?'Tu cuenta no pertenece a un equipo activo. Contacta a la administración.':friendlyError({})),el('div',{class:'row-actions'},mode==='auth-error'?button('Reintentar',load,{class:'primary'}):null,button('Cerrar sesión',logout,{class:'quiet'}))));return;
  }
  if(view==='fototeca')renderPhotoLibrary();else if(view==='carruseles')renderCarousels();else if(view==='solicitudes')renderInbox();else renderPanel();
 }
 function shell(content,active='ministerios'){
  return el('div',{class:'workspace'},el('header',{class:'topbar'},brand(),el('div',{class:'account-tools'},themeButton(),el('div',{class:'account'},el('strong',{},identity.member.display_name),el('span',{},identity.member.role==='admin'?'Administración':'Equipo de Comunicaciones')),button('Salir',logout,{class:'quiet'}))),el('main',{class:'main-content',id:'main-content'},el('nav',{class:'module-nav','aria-label':'Secciones de Ozama Studio'},button('Ministerios',()=>navigate(renderPanel),{class:'quiet','aria-current':active==='ministerios'?'page':null}),button('Solicitudes',()=>navigate(renderInbox),{class:'quiet',id:'nav-requests','aria-current':active==='solicitudes'?'page':null}),button('Carruseles',()=>navigate(renderCarousels),{class:'quiet',id:'nav-carousels','aria-current':active==='carruseles'?'page':null}),button('Fototeca',()=>navigate(renderPhotoLibrary),{class:'quiet',id:'nav-photos','aria-current':active==='fototeca'?'page':null})),content),el('footer',{class:'app-footer'},el('span',{},'Somos Ozama, somos familia.'),el('span',{},'OZAMA STUDIO')));
 }
 function renderPhotoLibrary(){if(!identity)return;view='fototeca';const url=new URL(w.location.href);url.searchParams.set('vista','fototeca');w.history.replaceState(null,'',url);const t=epoch,host=el('div');replaceRoot(shell(host,'fototeca'));child=mountPhotoLibrary(host,api,{window:w,isCurrent:()=>valid(t)});}
 function navigate(action){if(child?.canLeave&&!child.canLeave())return;action();}
 function renderCarousels(){
  if(!identity)return;view='carruseles';const url=new URL(w.location.href);url.searchParams.set('vista','carruseles');w.history.replaceState(null,'',url);
  const t=epoch,host=el('div');replaceRoot(shell(host,'carruseles'));
  child=mountCarousels(host,api,{window:w,ministries:rows,isCurrent:()=>valid(t)});
 }
 function setURL(){const url=new URL(w.location.href);url.searchParams.delete('q');selectedMinistry?url.searchParams.set('ministerio',selectedMinistry):url.searchParams.delete('ministerio');status==='todos'?url.searchParams.delete('estado'):url.searchParams.set('estado',status);w.history.replaceState(null,'',url);}
 function renderPanel(){
  view='ministerios';const url=new URL(w.location.href);url.searchParams.delete('vista');w.history.replaceState(null,'',url);
  const admin=identity.member.role==='admin';
  const list=el('div',{id:'ministry-list','aria-live':'polite'});
  const selector=el('select',{id:'ministry-select',onChange:e=>{selectedMinistry=e.target.value;setURL();drawList(list,admin);}},el('option',{value:''},'Todos los ministerios'),rows.map(row=>el('option',{value:row.id},row.name)));selector.value=selectedMinistry;
  const stateSelect=el('select',{id:'state',onChange:e=>{status=e.target.value;setURL();drawList(list,admin);}},['todos','activos','inactivos','archivados'].map((v,i)=>el('option',{value:v},['Todos los estados','Activos','Inactivos','Archivados'][i])));stateSelect.value=status;
  const content=el('div',{},el('section',{class:'section-heading'},el('div',{},el('h1',{tabindex:'-1',id:'page-title'},'Ministerios'),el('p',{class:'muted'},'Organiza los equipos que sirven a nuestra iglesia.')),admin?button('Nuevo ministerio',()=>renderEditor(),{id:'new-ministry',class:'primary'}):null),el('p',{class:'feedback',role:'status',id:'panel-note'},note),el('section',{class:'filter-bar','aria-label':'Seleccionar y filtrar ministerios'},el('div',{class:'field search-field'},el('label',{for:'ministry-select'},'Ministerio'),selector),el('div',{class:'field'},el('label',{for:'state'},'Estado'),stateSelect),button('Actualizar',load,{class:'quiet'})),!admin?el('p',{class:'read-only'},'Puedes consultar los ministerios. Los cambios los realiza la administración.'):null,list);
  replaceRoot(shell(content));drawList(list,admin);
 }
 function drawList(host,admin){
  if(loadError){host.replaceChildren(el('section',{class:'empty-state',role:'alert'},el('h2',{},'No pudimos cargar los ministerios'),el('p',{},'Comprueba la conexión y vuelve a intentarlo.'),button('Reintentar',load,{id:'retry-load',class:'primary'})));return;}
  const visible=filterMinistries(rows,'',status).filter(row=>!selectedMinistry||row.id===selectedMinistry);
  const caption=el('p',{class:'list-count'},`${visible.length} de ${rows.length} ministerios`);
  if(!visible.length){host.replaceChildren(caption,el('section',{class:'empty-state'},el('h2',{},rows.length?'No hay coincidencias':'Aún no hay ministerios'),el('p',{},rows.length?'Selecciona otro ministerio o cambia el filtro de estado.':'Agrega el primer ministerio para comenzar a organizar tu equipo.'),rows.length?button('Limpiar filtros',()=>{selectedMinistry='';status='todos';setURL();renderPanel();},{class:'quiet'}):admin?button('Nuevo ministerio',()=>renderEditor(),{class:'primary'}):null));return;}
  const table=el('table',{class:'ministries-table'},el('caption',{class:'sr-only'},'Directorio de ministerios'),el('thead',{},el('tr',{},['Ministerio','Responsable','Estado',...(admin?['Acciones']:[])].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},visible.map(row=>{
   const member=members.find(m=>m.user_id===row.responsible_user_id);
   const name=el('td',{'data-label':'Ministerio',class:'ministry-name'},el('strong',{},row.name),row.description?el('p',{},row.description):null);
   const cells=[name,el('td',{'data-label':'Responsable'},member?.display_name||(row.responsible_user_id?'Responsable no disponible':'Sin asignar')),el('td',{'data-label':'Estado'},el('span',{class:`status ${row.archived_at?'archived':row.active?'active':'inactive'}`},ministryStatus(row)))];
   if(admin){
    const actions=el('details',{class:'actions-menu'},el('summary',{'aria-label':`Acciones de ${row.name}`},'Opciones'),el('div',{class:'menu-items'},button('Editar',()=>renderEditor(row),{'data-edit':row.id}),button(row.archived_at?'Restaurar':row.active?'Desactivar':'Activar',()=>confirmAvailability(row)),button('Enlace de solicitud',()=>renderLinks(row),{'data-manage-link':row.id}),button('Archivar o eliminar',()=>confirmRemoval(row),{class:'danger-text'})));
    cells.push(el('td',{'data-label':'Acciones',class:'actions-cell'},actions));
   }
   return el('tr',{},cells);
  })));
  host.replaceChildren(caption,el('div',{class:'table-frame'},table));
 }
 function renderLinks(ministry){
  if(identity?.member.role!=='admin')return;
  const t=epoch,host=el('div');replaceRoot(shell(host));
  child=mountLinkManager(host,api,{window:w,ministry,onBack:renderPanel,isCurrent:()=>valid(t)});
 }
 function renderInbox(){
  if(!identity)return;view='solicitudes';const url=new URL(w.location.href);url.searchParams.set('vista','solicitudes');w.history.replaceState(null,'',url);
  const t=epoch,host=el('div');replaceRoot(shell(host,'solicitudes'));
  child=mountRequestInbox(host,api,{window:w,ministries:rows,members,isCurrent:()=>valid(t)});
 }
 function renderEditor(row){
  if(identity?.member.role!=='admin')return;
  const name=el('input',{id:'ministry-name',name:'name',value:row?.name||'',required:true,maxlength:'150'});
  const description=el('textarea',{id:'description',name:'description',maxlength:'2000',rows:'3'});description.value=row?.description||'';
  const responsible=el('select',{id:'responsible',name:'responsible_user_id'},el('option',{value:''},'Sin asignar'),members.map(m=>el('option',{value:m.user_id},m.display_name)));
  if(row?.responsible_user_id&&!members.some(m=>m.user_id===row.responsible_user_id))responsible.append(el('option',{value:row.responsible_user_id},'Responsable no disponible'));
  responsible.value=row?.responsible_user_id||'';
  const error=el('p',{class:'feedback error',role:'alert',id:'editor-error'});
  const save=el('button',{type:'submit',class:'primary'},'Guardar ministerio');
  const cancel=button('Cancelar',()=>{renderPanel();root.querySelector('#page-title')?.focus();},{class:'quiet'});
  const form=el('form',{id:'ministry-form',class:'editor-form',onSubmit:async e=>{
   e.preventDefault();if(save.disabled||!form.reportValidity())return;
   let data;try{data=ministryInput({name:name.value,description:description.value,responsible_user_id:responsible.value});}catch(err){error.textContent=err.message;name.setAttribute('aria-invalid','true');return;}
   const t=epoch;error.textContent='';busy(save,true,'Guardando…');cancel.disabled=true;
   try{const updated=await api.save(data,row?.id);if(!valid(t))return;
    rows=row?rows.map(r=>r.id===row.id?updated:r):[...rows,updated];rows.sort((a,b)=>a.name.localeCompare(b.name,'es'));
    note='Ministerio guardado.';renderPanel();root.querySelector('#page-title')?.focus();
   }catch(err){if(valid(t))error.textContent=friendlyError(err);}finally{busy(save,false,'Guardar ministerio');cancel.disabled=false;}
  }},el('div',{class:'field'},el('label',{for:'ministry-name'},'Nombre del ministerio (obligatorio)'),name,el('span',{class:'helper'},'Máximo 150 caracteres.')),el('div',{class:'field'},el('label',{for:'description'},'Descripción'),description),el('div',{class:'field'},el('label',{for:'responsible'},'Responsable'),responsible,el('span',{class:'helper'},'Integrantes activos del equipo de Comunicaciones.')),error,el('div',{class:'form-actions'},save,cancel));
  replaceRoot(shell(el('section',{class:'editor-section'},el('h1',{},row?'Editar ministerio':'Nuevo ministerio'),el('p',{class:'muted'},'Conserva un nombre claro para reconocer a tu equipo.'),form)));name.focus();
 }
 function confirmation({title,description,label,run}){
  const t=epoch;const error=el('p',{class:'feedback error',role:'alert'});
  const cancel=button('Cancelar',()=>dialog.close(),{class:'quiet'});
  const yes=button(label,async()=>{
   if(yes.disabled)return;busy(yes,true,'Procesando…');cancel.disabled=true;
   try{await run();if(valid(t)){dialog.close();root.querySelector('#page-title')?.focus();}}catch(err){if(valid(t))error.textContent=friendlyError(err);}finally{busy(yes,false,label);cancel.disabled=false;}
  },{class:'primary'});
  const dialog=el('dialog',{'aria-labelledby':'confirm-title',onCancel:e=>{if(yes.disabled)e.preventDefault();},onClose:()=>dialog.remove()},el('h2',{id:'confirm-title'},title),el('p',{},description),error,el('div',{class:'form-actions'},cancel,yes));
  root.append(dialog);dialog.showModal();cancel.focus();
 }
 function confirmAvailability(row){
  const label=row.archived_at?'Restaurar ministerio':row.active?'Desactivar ministerio':'Activar ministerio';
  confirmation({title:label,description:row.active?`${row.name} dejará de recibir solicitudes. Su historial se conserva.`:`${row.name} volverá a estar disponible. Si estaba archivado, sus enlaces revocados no se reactivan.`,label,run:async()=>{
   const t=epoch;const updated=await api.availability(row);if(!valid(t))return;rows=rows.map(r=>r.id===row.id?updated:r);note=`${row.name}: ${ministryStatus(updated).toLocaleLowerCase('es')}.`;renderPanel();
  }});
 }
 function confirmRemoval(row){
  confirmation({title:'Archivar o eliminar ministerio',description:`${row.name}: si tiene solicitudes, quedará archivado y conservará su historial. Si nunca recibió solicitudes, se eliminará definitivamente.`,label:'Confirmar',run:async()=>{
   const t=epoch;const outcome=await api.remove(row.id);if(!valid(t))return;
   if(!['archivado','eliminado'].includes(outcome))throw new Error('Respuesta no confirmada');
   if(outcome==='eliminado'&&selectedMinistry===row.id){selectedMinistry='';setURL();}
   rows=outcome==='eliminado'?rows.filter(r=>r.id!==row.id):rows.map(r=>r.id===row.id?{...r,active:false,archived_at:new Date().toISOString()}:r);
   note=outcome==='archivado'?'Ministerio archivado. El historial se conserva.':'Ministerio eliminado.';renderPanel();
  }});
 }
 async function logout(){
  ++epoch;identity=null;rows=[];members=[];note='';mode='signingout';render();
  try{await api.logout();if(destroyed)return;mode='login';render();}catch{if(destroyed)return;mode='logout-error';render();}
 }
 async function load(){
  const t=++epoch;identity=null;rows=[];members=[];mode='loading';loadError=false;render();
  try{
   const current=await api.identity();if(!valid(t))return;
   if(!current){mode='denied';render();return;}
   identity=current;
   try{const [list,team]=await Promise.all([api.ministries(),api.members()]);if(!valid(t))return;rows=list;members=team;}
   catch{if(!valid(t))return;loadError=true;}
   mode='panel';render();
  }catch{if(valid(t)){mode='auth-error';render();}}
 }
 const subscription=api.watch((event,session)=>{
  if(event==='SIGNED_OUT'){++epoch;identity=null;rows=[];members=[];note='';mode='login';render();}
  else if(['SIGNED_IN','USER_UPDATED'].includes(event)&&session?.user?.id!==identity?.user?.id){const scheduledAt=epoch;w.setTimeout(()=>{if(valid(scheduledAt))load();},0);}
 });
 render();
 (async()=>{const t=epoch;try{const session=await api.session();if(!valid(t))return;if(session)await load();else{mode='login';render();}}catch{if(valid(t)){mode='auth-error';render();}}})();
 return {destroy(){destroyed=true;++epoch;subscription?.unsubscribe();replaceRoot();}};
}
