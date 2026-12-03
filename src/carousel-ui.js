import {mountLayerEditor} from './layer-editor.js';
import {legacyToScene} from './layers.js';
import {mountPhotoPicker} from './photo-picker.js';
import {createPhotoResources} from './photo-resources.js';
import {createDOM} from './dom.js';
import {newSlide,validateCarousel,moveSlide,duplicateSlide,slideFromRequest,slideKinds,slideLayouts,carouselError} from './carousels.js';
import {layoutSlide,renderSlide} from './slide-renderer.js';
import {exportCarousel,downloadExport} from './carousel-export.js';
import {activityDate} from './requests.js';

export function mountCarousels(root,api,{window:w=window,ministries=[],isCurrent=()=>true,previewer=renderSlide,photoResources=null}={}){
 const {el,button}=createDOM(w.document);let alive=true,sequence=0,sourceSeq=0,loading=false,error='',message='',page=0,rows=[],count=0,draft=null,revision=0,selected='',dirty=false,busy=false,pendingSave=null,conflict=false,logo=null,sourcePage=0,sources=null,sourceCount=0,sourceLoading=false;
 let photo=null,photoId='',photoSeq=0,photoMessage='',pickerOpen=false,photoPicker=null;
 let layerEditor=null;const layerHistories=new Map();
 const resources=photoResources||createPhotoResources(api,w,()=>alive&&isCurrent());
 const valid=(seq=sequence)=>alive&&isCurrent()&&seq===sequence;
 const currentSlide=()=>draft?.slides.find(s=>s.id===selected);
 function canLeave(){return !busy&&(!dirty&&!pendingSave||w.confirm('Hay cambios sin guardar. ¿Quieres salir del editor y descartarlos?'));}
 const beforeUnload=e=>{if(dirty||pendingSave){e.preventDefault();e.returnValue='';}};w.addEventListener('beforeunload',beforeUnload);
 const image=new w.Image();image.onload=()=>{logo=image;if(valid()&&draft){if(currentSlide()?.scene)renderEditor();else updatePreview();}};image.src='/assets/logo.png';
 function routeId(id){const url=new URL(w.location.href);id?url.searchParams.set('carrusel',id):url.searchParams.delete('carrusel');w.history.replaceState(null,'',url);}
 async function list(){layerHistories.clear();const seq=++sequence;draft=null;sources=null;++sourceSeq;dirty=false;pendingSave=null;loading=true;error='';routeId(null);renderList();try{
  const result=await api.carousels({page});if(!valid(seq))return;const last=Math.max(0,Math.ceil(result.count/25)-1);if(page>last){page=last;await list();return;}rows=result.rows;count=result.count;
 }catch{if(valid(seq))error='No pudimos cargar los carruseles. Comprueba la conexión.';}finally{if(valid(seq)){loading=false;renderList();}}}
 async function open(id){layerHistories.clear();const seq=++sequence;loading=true;error='';draft=null;renderList();try{
  const result=await api.carousel(id);if(!valid(seq))return;const doc=validateCarousel(result);draft=doc;revision=result.revision;selected=doc.slides[0].id;dirty=false;pendingSave=null;conflict=false;message='Guardado';sources=null;routeId(id);
 }catch{if(valid(seq))error='No pudimos abrir el carrusel. Actualiza el listado antes de volver a intentarlo.';}finally{if(valid(seq)){loading=false;draft?renderEditor():renderList();}}}
 function create(){++sequence;draft={id:w.crypto.randomUUID(),title:'Nuevo carrusel',slides:[newSlide('portada')]};revision=0;selected=draft.slides[0].id;dirty=true;error='';message='';pendingSave=null;conflict=false;sources=null;routeId(null);renderEditor();root.querySelector('#carousel-title')?.focus();}
 function change(){if(busy||pendingSave)return false;dirty=true;message='';error='';const state=root.querySelector('[data-save-state]');if(state)state.textContent='Hay cambios sin guardar';return true;}
 function add(){if(!change())return;const slide=newSlide();draft.slides.push(slide);selected=slide.id;renderEditor();root.querySelector('#slide-title')?.focus();}
 function move(direction){if(!change())return;draft.slides=moveSlide(draft.slides,selected,direction);renderEditor();root.querySelector(`[data-slide-id="${selected}"]`)?.focus();}
 function duplicate(){if(!change())return;const index=draft.slides.findIndex(s=>s.id===selected);draft.slides=duplicateSlide(draft.slides,selected);selected=draft.slides[index+1].id;renderEditor();}
 function remove(){if(busy||pendingSave||draft.slides.length<2||!w.confirm('¿Quitar esta diapositiva del carrusel? El cambio se aplicará al guardar.'))return;change();const index=draft.slides.findIndex(s=>s.id===selected);draft.slides=draft.slides.filter(s=>s.id!==selected);selected=draft.slides[Math.min(index,draft.slides.length-1)].id;renderEditor();}
 async function save(){if(busy)return;error='';conflict=false;
  if(!pendingSave){try{pendingSave={document:validateCarousel(draft),revision,key:w.crypto.randomUUID()};}catch(err){error=err.message;renderEditor();return;}}
  const seq=sequence,attempt=pendingSave;busy=true;renderEditor();
  try{const result=await api.saveCarousel(attempt.document,attempt.revision,attempt.key);if(!valid(seq))return;
   if(result.id!==attempt.document.id||result.revision!==attempt.revision+1)throw new Error('Guardado no confirmado');draft=validateCarousel(result);revision=result.revision;pendingSave=null;dirty=false;message='Guardado';routeId(draft.id);
  }catch(err){if(valid(seq)){error=carouselError(err);if(err?.code){pendingSave=null;conflict=err.code==='40001';}}}finally{if(valid(seq)){busy=false;renderEditor();}}
 }
 async function exportFiles(only){if(busy||pendingSave)return;let doc;try{doc=validateCarousel(draft);}catch(err){error=err.message;renderEditor();return;}const seq=sequence;busy=true;error='';renderEditor();try{
  const file=await exportCarousel(doc,{window:w,only,resolvePhoto:id=>resources.get(id),isCurrent:()=>valid(seq),onProgress:(n,total)=>{if(valid(seq)){const state=root.querySelector('[data-save-state]');if(state)state.textContent=`Preparando imagen ${n} de ${total}…`;}}});
  if(valid(seq)&&file){downloadExport(file,w);message='Descarga preparada. Revisa las imágenes antes de publicarlas.';}
 }catch(err){if(valid(seq))error=err.message||'No pudimos exportar las imágenes.';}finally{if(valid(seq)){busy=false;renderEditor();}}}
 async function loadSources(){if(busy||pendingSave)return;const seq=++sourceSeq;sourceLoading=true;sources=[];renderEditor();try{const result=await api.requests({status:'aprobada',page:sourcePage});if(!valid()||seq!==sourceSeq)return;sources=result.rows;sourceCount=result.count;}catch{if(valid()&&seq===sourceSeq)error='No pudimos cargar las actividades aprobadas.';}finally{if(valid()&&seq===sourceSeq){sourceLoading=false;renderEditor();}}}
 function copySource(id){const request=sources?.find(s=>s.id===id);if(!request||!change())return;try{const slide=slideFromRequest(request,ministries.find(m=>m.id===request.ministry_id)?.name);draft.slides.push(slide);selected=slide.id;sources=null;++sourceSeq;renderEditor();}catch(err){error=err.message;renderEditor();}}
 function renderList(){if(!valid())return;layerEditor?.destroy();layerEditor=null;photoPicker?.destroy();photoPicker=null;
  const content=el('section',{},el('div',{class:'section-heading'},el('div',{},el('h1',{},'Carruseles'),el('p',{class:'muted'},'Construye la agenda de nuestra iglesia, diapositiva por diapositiva.')),button('Nuevo carrusel',create,{'data-new-carousel':'',class:'primary',disabled:loading}))); 
  if(loading)content.append(el('p',{role:'status','aria-busy':'true'},'Cargando carruseles…'));
  else if(error)content.append(el('section',{class:'empty-state',role:'alert'},el('p',{},error),button('Reintentar',list,{class:'quiet'})));
  else if(!rows.length)content.append(el('section',{class:'empty-state'},el('h2',{},'Tu primer carrusel comienza aquí'),el('p',{},'Crea una portada y añade las diapositivas que necesites.')));
  else{content.append(el('p',{class:'list-count'},`${count} carruseles`),el('div',{class:'table-frame'},el('table',{class:'ministries-table'},el('thead',{},el('tr',{},['Carrusel','Último guardado','Edición'].map(s=>el('th',{scope:'col'},s)))),el('tbody',{},rows.map(row=>el('tr',{},el('td',{'data-label':'Carrusel'},row.title),el('td',{'data-label':'Último guardado'},activityDate(row.updated_at)),el('td',{'data-label':'Edición'},button('Abrir carrusel',()=>open(row.id),{'data-open-carousel':row.id,class:'quiet'}))))))));
   content.append(el('div',{class:'pagination'},button('Anterior',()=>{page--;list();},{class:'quiet',disabled:page===0}),el('span',{},`Página ${page+1} de ${Math.ceil(count/25)}`),button('Siguiente',()=>{page++;list();},{class:'quiet',disabled:(page+1)*25>=count})));
  }root.replaceChildren(content);
 }
 function updatePreview(){if(!valid()||!draft)return;const slide=currentSlide(),canvas=root.querySelector('canvas');if(!slide||!canvas||slide.scene)return;
  if(slide.photo_id&&photoId!==slide.photo_id){photo=null;photoId=slide.photo_id;photoMessage='Cargando fotografía…';const n=++photoSeq;resources.get(photoId).then(value=>{if(valid()&&n===photoSeq){photo=value;photoMessage='';updatePreview();}}).catch(()=>{if(valid()&&n===photoSeq){photoMessage='No pudimos cargar la fotografía. Reintenta antes de descargar.';updatePreview();}});}
  else if(!slide.photo_id&&photoId){photoId='';photo=null;photoMessage='';++photoSeq;}
  let layout;try{layout=previewer(canvas,slide,{logo,photo,index:draft.slides.findIndex(s=>s.id===selected),total:draft.slides.length});}catch{layout=null;}
  const caption=root.querySelector('[data-preview-note]');if(caption)caption.textContent=photoMessage|| (layout?.missingPhoto?'Selecciona una fotografía de la fototeca.':layout?.fits===false?'El texto no cabe. Acórtalo o divídelo en otra diapositiva antes de descargar.':layout?'Vista previa de la imagen exportada.':'La vista previa gráfica no está disponible en este navegador. Puedes seguir editando los textos.');
  canvas.setAttribute('aria-label',`${slide.title}. ${slide.body}`);const thumb=root.querySelector(`[data-slide-id="${selected}"] strong`);if(thumb)thumb.textContent=slide.title||'Sin título';
 }
 function renderSources(){
  const select=el('select',{id:'approved-source'},el('option',{value:''},'Selecciona una actividad aprobada'),(sources||[]).map(r=>el('option',{value:r.id},r.payload?.title||'Actividad')));
  return el('section',{class:'source-picker'},el('h2',{},'Copiar actividad aprobada'),sourceLoading?el('p',{role:'status'},'Cargando actividades…'):sources?.length?el('div',{class:'field'},el('label',{for:'approved-source'},'Actividad'),select,button('Añadir esta actividad',()=>copySource(select.value),{class:'quiet',disabled:busy})):el('p',{},'No hay actividades aprobadas en esta página.'),el('p',{class:'helper'},'Sólo se copian título, fecha, hora y lugar. Los datos de contacto permanecen privados.'),el('div',{class:'form-actions'},button('Anterior',()=>{sourcePage--;loadSources();},{class:'quiet',disabled:sourceLoading||sourcePage===0}),button('Siguiente',()=>{sourcePage++;loadSources();},{class:'quiet',disabled:sourceLoading||(sourcePage+1)*25>=sourceCount}),button('Cerrar',()=>{sources=null;++sourceSeq;renderEditor();},{class:'quiet'})));
 }
 function renderEditor(){if(!valid()||!draft)return;layerEditor?.destroy();layerEditor=null;const slide=currentSlide(),locked=busy||!!pendingSave;
  const title=el('input',{id:'carousel-title',value:draft.title,maxlength:'150',disabled:locked,onInput:e=>{if(change())draft.title=e.target.value;}});
  const controls=el('div',{class:'carousel-toolbar'},button('Volver a carruseles',()=>{if(canLeave())list();},{'data-back-carousels':'',class:'quiet',disabled:busy}),button(busy?'Procesando…':pendingSave?'Reintentar guardado':'Guardar carrusel',save,{'data-save-carousel':'',class:'primary',disabled:busy}),button('Descargar imágenes ZIP',()=>exportFiles(null),{class:'quiet',disabled:locked}));
  const content=el('section',{class:'carousel-editor'},el('h1',{},'Editor de carruseles'),controls,el('p',{'data-save-state':'',role:'status',class:'save-state'},busy?'Procesando…':message||(dirty?'Hay cambios sin guardar':'Guardado')),el('p',{role:'alert',class:'feedback error'},error),conflict?button('Abrir versión guardada',()=>{if(w.confirm('¿Descartar los cambios locales y abrir la versión guardada?'))open(draft.id);},{class:'quiet',disabled:busy}):null,el('div',{class:'field carousel-name'},el('label',{for:'carousel-title'},'Nombre del carrusel'),title));
  const rail=el('aside',{class:'slide-rail','aria-label':'Diapositivas del carrusel'},el('div',{class:'slide-rail-heading'},el('h2',{},'Diapositivas'),el('p',{class:'helper'},`${draft.slides.length} en este carrusel`)),el('ol',{class:'slide-list'},draft.slides.map((s,i)=>el('li',{},button('',()=>{selected=s.id;renderEditor();},{'data-slide-id':s.id,'aria-pressed':String(s.id===selected),class:'slide-thumbnail',disabled:busy})))));
  [...rail.querySelectorAll('[data-slide-id]')].forEach((b,i)=>{b.append(el('span',{class:'slide-number'},String(i+1)),el('span',{},el('small',{},slideKinds[draft.slides[i].kind]),el('strong',{},draft.slides[i].title||'Sin título')));});
  rail.insertBefore(button('Añadir diapositiva',add,{'data-add-slide':'',class:'primary',disabled:locked}),rail.querySelector('.slide-list'));rail.append(button('Copiar actividad aprobada',()=>{sourcePage=0;loadSources();},{class:'quiet',disabled:locked}));
  const canvas=el('canvas',{class:'slide-canvas',width:'1080',height:'1440',role:'img','aria-label':slide.title});
  const preview=el('section',{class:'slide-preview','aria-label':'Vista previa'},canvas,el('p',{'data-preview-note':'',class:'helper'}),button('Descargar esta diapositiva',()=>exportFiles(selected),{class:'quiet',disabled:locked}));
  const input=(key,label,type='input',max=300)=>{const node=el(type,{id:'slide-'+key,value:slide[key],maxlength:String(max),...(type==='textarea'?{rows:key==='body'?'8':'3'}:{}),disabled:locked,onInput:e=>{if(change()){slide[key]=e.target.value;updatePreview();}}});if(type==='textarea')node.value=slide[key];return el('div',{class:'field'},el('label',{for:'slide-'+key},label),node);};
  const layoutSelect=el('select',{id:'slide-layout',disabled:locked,onChange:e=>{if(change()){slide.layout=e.target.value;updatePreview();}}},Object.entries(slideLayouts).map(([key,label])=>el('option',{value:key},label)));layoutSelect.value=slide.layout||'editorial';
  const photoControls=el('section',{class:'slide-photo-controls'},el('h3',{},'Fotografía'),el('p',{class:'helper'},slide.photo_id?'Fotografía de la fototeca vinculada a esta diapositiva.':'Elige una foto guardada en Fototeca.'),button('Elegir fotografía',()=>{pickerOpen=true;renderEditor();},{'data-choose-photo':'',class:'quiet',disabled:locked}),slide.photo_id?button('Quitar fotografía',()=>{if(change()){slide.photo_id=null;if(slide.layout==='retrato')slide.layout='editorial';renderEditor();}},{class:'quiet',disabled:locked}):null,slide.photo_id?button('Reintentar vista previa',()=>{photoId='';updatePreview();},{class:'quiet',disabled:locked}):null);
  const kind=el('select',{id:'slide-kind',disabled:locked,onChange:e=>{if(change()){slide.kind=e.target.value;renderEditor();}}},Object.entries(slideKinds).map(([key,label])=>el('option',{value:key},label)));kind.value=slide.kind;
  const theme=el('select',{id:'slide-theme',disabled:locked,onChange:e=>{if(change()){slide.theme=e.target.value;updatePreview();}}},Object.entries({petroleo:'Petróleo',claro:'Claro',oscuro:'Oscuro'}).map(([key,label])=>el('option',{value:key},label)));theme.value=slide.theme;
  const index=draft.slides.findIndex(s=>s.id===selected);
  const editor=el('section',{class:'slide-fields','aria-label':'Contenido de la diapositiva'},el('h2',{},`Diapositiva ${index+1}`),el('div',{class:'field'},el('label',{for:'slide-layout'},'Plantilla visual'),layoutSelect),photoControls,el('div',{class:'field'},el('label',{for:'slide-kind'},'Composición'),kind),input('title','Título'),input('body','Contenido','textarea',2000),input('footer','Pie de diapositiva','textarea'),el('div',{class:'field'},el('label',{for:'slide-theme'},'Paleta'),theme),el('div',{class:'slide-arrange'},button('Subir',()=>move(-1),{'data-move-up':'',class:'quiet',disabled:locked||index===0}),button('Bajar',()=>move(1),{class:'quiet',disabled:locked||index===draft.slides.length-1}),button('Duplicar',duplicate,{class:'quiet',disabled:locked}),button('Quitar',remove,{class:'quiet danger-text',disabled:locked||draft.slides.length===1})));
  if(slide.scene){
   photoPicker?.destroy();photoPicker=null;pickerOpen=false;
   rail.append(el('h3',{},'Orden de diapositivas'),editor.querySelector('.slide-arrange'));if(sources!==null)content.append(renderSources());
   const host=el('div',{class:'layer-editor-host'});content.append(el('div',{class:'carousel-workbench layers-active'},rail,host));root.replaceChildren(content);
   let history=layerHistories.get(slide.id);if(!history){history={};layerHistories.set(slide.id,history);}
   layerEditor=mountLayerEditor(host,slide.scene,{window:w,logo,resources,api,history,isCurrent:()=>valid()&&!busy&&!pendingSave,onChange:scene=>{if(!change())return false;slide.scene=scene;return true;}});host.append(button('Descargar esta diapositiva',()=>exportFiles(selected),{class:'quiet',disabled:locked}));return;
  }
  editor.prepend(button('Editar libremente por capas',()=>{if(!change())return;try{const temporary=w.document.createElement('canvas'),ctx=temporary.getContext('2d');if(!ctx)throw new Error('Este navegador no permite iniciar el editor visual.');slide.scene=legacyToScene(slide,layoutSlide(ctx,slide),{index,total:draft.slides.length});renderEditor();}catch(err){error=err.message;renderEditor();}},{'data-enable-layers':'',class:'primary',disabled:locked}),el('p',{class:'helper'},'Convierte esta diapositiva para mover y editar cada elemento por separado.'));
  photoPicker?.destroy();photoPicker=null;
  if(pickerOpen){const host=el('div');content.append(el('section',{class:'source-picker'},el('h2',{},'Elegir fotografía de un participante'),button('Cerrar selección de foto',()=>{pickerOpen=false;renderEditor();},{class:'quiet'}),host));photoPicker=mountPhotoPicker(host,api,{window:w,isCurrent:()=>valid()&&!busy&&!pendingSave,resources,onChoose:chosen=>{if(change()){slide.photo_id=chosen.id;slide.layout='retrato';pickerOpen=false;renderEditor();}}});}
  if(sources!==null)content.append(renderSources());content.append(el('div',{class:'carousel-workbench'},rail,preview,editor));root.replaceChildren(content);updatePreview();
 }
 const initial=new URL(w.location.href).searchParams.get('carrusel');if(initial&&/^[a-f0-9-]{36}$/i.test(initial))open(initial);else list();
 return {canLeave,destroy(){alive=false;++sequence;++sourceSeq;draft=null;sources=null;photo=null;++photoSeq;layerEditor?.destroy();layerHistories.clear();photoPicker?.destroy();resources.close();image.onload=null;w.removeEventListener('beforeunload',beforeUnload);root.replaceChildren();}};
}
