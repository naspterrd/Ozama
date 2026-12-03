import {createDOM} from './dom.js';
import {createPhotoResources} from './photo-resources.js';
export function mountPhotoPicker(root,api,{window:w=window,isCurrent=()=>true,onChoose=null,onParticipant=()=>{},resources=null}={}){
 const {el,button}=createDOM(w.document),owned=!resources,images=resources||createPhotoResources(api,w,isCurrent);let alive=true,seq=0,page=0,photoPage=0,people=[],peopleCount=0,photos=[],photoCount=0,person=null,chosen=null,image=null,busy=false,error='';
 const valid=n=>alive&&isCurrent()&&(n===undefined||n===seq);
 async function participants(pinned=null){const n=++seq;busy=true;error='';render();try{const result=await api.participants({page});if(!valid(n))return;people=result.rows;peopleCount=result.count;if(pinned&&!people.some(p=>p.id===pinned.id))people=[pinned,...people];person=pinned;photos=[];chosen=null;image=null;onParticipant(person);if(person){photoPage=0;await loadPhotos();}}catch{if(valid(n))error='No pudimos cargar los participantes. Reintenta.';}finally{if(valid(n)){busy=false;render();}}}
 async function loadPhotos(){const n=++seq;busy=true;error='';chosen=null;image=null;photos=[];render();try{const result=await api.photos(person.id,{page:photoPage});if(!valid(n))return;photos=result.rows;photoCount=result.count;}catch{if(valid(n))error='No pudimos cargar las fotografías. Reintenta.';}finally{if(valid(n)){busy=false;render();}}}
 async function selectPhoto(id){chosen=photos.find(p=>p.id===id)||null;image=null;error='';const n=++seq;if(!chosen){render();return;}busy=true;render();try{const result=await images.get(chosen.id);if(valid(n))image=result;}catch{if(valid(n))error='No pudimos cargar la foto. Vuelve a seleccionarla para reintentar.';}finally{if(valid(n)){busy=false;render();}}}
 function render(){if(!valid())return;
  const select=el('select',{id:'photo-participant',disabled:busy,onChange:e=>{person=people.find(p=>p.id===e.target.value)||null;photoPage=0;chosen=null;image=null;photos=[];onParticipant(person);person?loadPhotos():render();}},el('option',{value:''},'Selecciona un participante'),people.map(p=>el('option',{value:p.id},p.name)));select.value=person?.id||'';
  const content=el('section',{class:'photo-picker'},el('div',{class:'field'},el('label',{for:'photo-participant'},'Participante'),select),el('div',{class:'pagination'},button('Participantes anteriores',()=>{page--;participants();},{class:'quiet',disabled:busy||page===0}),el('span',{},`Página ${page+1}`),button('Más participantes',()=>{page++;participants();},{class:'quiet',disabled:busy||(page+1)*25>=peopleCount})));
  if(busy)content.append(el('p',{role:'status'},'Cargando…'));
  if(error)content.append(el('p',{role:'alert',class:'feedback error'},error),button('Reintentar',()=>person?loadPhotos():participants(),{class:'quiet',disabled:busy}));
  if(person){const select=el('select',{id:'photo-choice',disabled:busy,onChange:e=>selectPhoto(e.target.value)},el('option',{value:''},photos.length?'Selecciona una fotografía':'No hay fotografías todavía'),photos.map((p,i)=>el('option',{value:p.id},p.caption||`Fotografía ${photoPage*25+i+1}`)));select.value=chosen?.id||'';
   content.append(el('div',{class:'field'},el('label',{for:'photo-choice'},'Fotografía'),select),el('div',{class:'pagination'},button('Fotos anteriores',()=>{photoPage--;loadPhotos();},{class:'quiet',disabled:busy||photoPage===0}),button('Más fotos',()=>{photoPage++;loadPhotos();},{class:'quiet',disabled:busy||(photoPage+1)*25>=photoCount})));
   if(image)content.append(el('img',{src:image.src,alt:chosen?.caption||'Fotografía seleccionada',class:'photo-choice-preview'}));
   if(onChoose)content.append(button('Usar esta fotografía',()=>{if(chosen&&image&&!busy)onChoose(chosen);},{'data-use-photo':'',class:'primary',disabled:busy||!chosen||!image}));
  }else if(!busy&&!people.length&&!error)content.append(el('p',{},'Registra primero un participante en Fototeca.'));
  root.replaceChildren(content);
 }
 participants();return {refresh:participants,refreshPhotos:()=>person?loadPhotos():Promise.resolve(),destroy(){alive=false;++seq;if(owned)images.close();root.replaceChildren();}};
}
