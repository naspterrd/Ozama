import {validateScene} from './layers.js';
import {activityDate} from './requests.js';
export const slideLayouts={editorial:'Editorial',centrado:'Texto centrado',retrato:'Con fotografía'};
export const slideKinds={portada:'Portada',actividad:'Actividad',libre:'Libre',cierre:'Cierre'};
export function newSlide(kind='libre'){
 return {id:crypto.randomUUID(),kind,title:{portada:'Agenda de la semana',actividad:'Nueva actividad',libre:'Nueva diapositiva',cierre:'Somos Ozama, somos familia.'}[kind]||'Nueva diapositiva',body:'',footer:'Somos Ozama, somos familia.',theme:'petroleo',layout:'editorial',photo_id:null};
}
export function validateCarousel(value){
 if(!value||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value.id||''))throw new Error('Identificador de carrusel no válido.');
 const title=String(value.title||'').trim();if(!title||title.length>150)throw new Error('Escribe un nombre de carrusel de hasta 150 caracteres.');
 if(!Array.isArray(value.slides)||!value.slides.length)throw new Error('Añade al menos una diapositiva.');
 const ids=new Set();const slides=value.slides.map(s=>{
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s.id||'')||ids.has(s.id))throw new Error('Cada diapositiva necesita un identificador distinto.');ids.add(s.id);
  const item={id:s.id,kind:s.kind,title:String(s.title||'').trim(),body:String(s.body||''),footer:String(s.footer||''),theme:s.theme,layout:s.layout||'editorial',photo_id:s.photo_id??null};
  if(!Object.hasOwn(slideLayouts,item.layout)||item.photo_id!==null&&!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(item.photo_id))throw new Error('Elige una plantilla y una fotografía válida de la fototeca.');
  if(!slideKinds[item.kind]||!['petroleo','claro','oscuro'].includes(item.theme))throw new Error('Elige un tipo y una paleta de diapositiva.');
  if(!item.title||item.title.length>300||item.body.length>2000||item.footer.length>300)throw new Error('Revisa los textos de la diapositiva: título y pie hasta 300 caracteres, contenido hasta 2000.');
  item.scene=s.scene==null?null:validateScene(s.scene);
  return item;
 });
 const doc={id:value.id,title,slides};if(new TextEncoder().encode(JSON.stringify(doc)).length>1000000)throw new Error('El carrusel supera el tamaño de guardado. Divide el contenido en otro carrusel.');return doc;
}
export function moveSlide(slides,id,direction){const next=[...slides],from=next.findIndex(s=>s.id===id),to=from+direction;if(from<0||to<0||to>=next.length)return next;[next[from],next[to]]=[next[to],next[from]];return next;}
export function duplicateSlide(slides,id){const index=slides.findIndex(s=>s.id===id);if(index<0)return [...slides];const next=[...slides];next.splice(index+1,0,{...slides[index],id:crypto.randomUUID()});return next;}
export function slideFromRequest(request,ministry){
 if(request.status!=='aprobada')throw new Error('Selecciona una solicitud aprobada.');const p=request.payload||{};
 return {...newSlide('actividad'),title:String(p.title||'Actividad'),body:[activityDate(p.starts_at),typeof p.location==='string'?p.location:''].filter(Boolean).join('\n'),footer:ministry||'Somos Ozama, somos familia.'};
}
export function carouselError(error){
 if(error?.code==='40001')return 'Otra persona guardó cambios en este carrusel. Abre la versión guardada antes de editar de nuevo.';
 if(error?.code==='42501')return 'Tu cuenta no tiene permiso para guardar carruseles.';
 if(error?.code==='23505')return 'Hay un conflicto de identificadores. Abre la versión guardada y vuelve a intentarlo.';
 return 'No pudimos confirmar el guardado. Reintenta el mismo guardado antes de seguir editando.';
}
