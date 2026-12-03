import {scenePhotoIds} from './layers.js';
import {zipSync} from 'fflate';
import {renderSlide} from './slide-renderer.js';
export function packSlides(files){return zipSync(Object.fromEntries(files.map(f=>[f.name,f.bytes])),{level:0});}
function logoImage(w){return new Promise((resolve,reject)=>{const image=new w.Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('No se pudo cargar el logotipo. Revisa la conexión antes de exportar.'));image.src='/assets/logo.png';});}
export async function exportCarousel(doc,{window:w=window,only=null,isCurrent=()=>true,onProgress=()=>{},resolvePhoto=null}={}){
 const logo=await logoImage(w);if(!isCurrent())return null;
 const selected=only?doc.slides.filter(s=>s.id===only):doc.slides;const files=[];const canvas=w.document.createElement('canvas');
 try{
  for(let i=0;i<selected.length;i++){
   if(!isCurrent())return null;const slide=selected[i],index=doc.slides.findIndex(s=>s.id===slide.id);onProgress(i+1,selected.length);
   const photos=new Map();if(slide.scene){for(const id of scenePhotoIds(slide.scene)){if(!isCurrent())return null;const image=await resolvePhoto?.(id);if(!image)throw new Error('No pudimos cargar una fotografía.');photos.set(id,image);}}const photo=!slide.scene&&slide.photo_id?await resolvePhoto?.(slide.photo_id):null;if(!isCurrent())return null;if(!slide.scene&&slide.photo_id&&!photo)throw new Error('No pudimos cargar una fotografía. Reintenta antes de exportar.');
   const layout=renderSlide(canvas,slide,{logo,photo,photos,index,total:doc.slides.length});
   if(layout?.missingPhoto)throw new Error('Selecciona una fotografía o cambia la plantilla antes de descargar.');
   if(!layout?.fits)throw new Error(`El texto de la diapositiva ${index+1} no cabe. Acórtalo o divídelo en otra diapositiva.`);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('El navegador no pudo generar la imagen.');
   files.push({name:`${String(index+1).padStart(Math.max(2,String(doc.slides.length).length),'0')}-${slide.kind}.png`,bytes:new Uint8Array(await blob.arrayBuffer())});
   if(files.reduce((sum,f)=>sum+f.bytes.byteLength,0)>100*1024*1024)throw new Error('El archivo es demasiado grande para descargarlo junto. Descarga las diapositivas por separado.');
  }
  if(!isCurrent()||!files.length)return null;
  return {blob:new w.Blob([only?files[0].bytes:packSlides(files)],{type:only?'image/png':'application/zip'}),name:only?files[0].name:`${doc.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,60)||'carrusel'}.zip`};
 }finally{canvas.width=0;canvas.height=0;}
}
export function downloadExport(file,w=window){const url=w.URL.createObjectURL(file.blob),anchor=w.document.createElement('a');anchor.href=url;anchor.download=file.name;w.document.body.append(anchor);anchor.click();anchor.remove();w.setTimeout(()=>w.URL.revokeObjectURL(url),30000);}
