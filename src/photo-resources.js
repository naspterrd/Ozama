// Recursos privados sólo en memoria; nunca guardar blobs/URLs en documentos o localStorage.
export function createPhotoResources(api,w=window,isCurrent=()=>true){
 let alive=true;const entries=new Map(),urls=new Set(),images=new Set(),loaded=new Map(),cancel=new Set();
 const valid=()=>alive&&isCurrent();
 function get(id){if(!valid())return Promise.reject(new Error('Vista cerrada'));if(entries.has(id))return entries.get(id);
  const pending=(async()=>{const blob=await api.photoBlob(id);if(!valid())throw new Error('Vista cerrada');const url=w.URL.createObjectURL(blob);urls.add(url);
   try{return await new Promise((resolve,reject)=>{const image=new w.Image();images.add(image);let timer;const stop=()=>{w.clearTimeout(timer);cancel.delete(abort);image.onload=null;image.onerror=null;};const abort=()=>{stop();reject(new Error('Vista cerrada'));};cancel.add(abort);
    image.onload=()=>{stop();if(valid()){loaded.set(id,{image,url});while(loaded.size>12){const [oldId,old]=loaded.entries().next().value;loaded.delete(oldId);entries.delete(oldId);urls.delete(old.url);w.URL.revokeObjectURL(old.url);images.delete(old.image);}resolve(image);}else reject(new Error('Vista cerrada'));};image.onerror=()=>{stop();reject(new Error('No pudimos cargar la fotografía. Reintenta antes de exportar.'));};timer=w.setTimeout(()=>{stop();reject(new Error('La fotografía tardó demasiado en cargar. Reintenta.'));},15000);image.src=url;
   });}catch(error){w.URL.revokeObjectURL(url);urls.delete(url);throw error;}
  })();entries.set(id,pending);pending.catch(()=>{if(entries.get(id)===pending)entries.delete(id);});return pending;
 }
 return {get,close(){alive=false;for(const abort of [...cancel])abort();for(const image of images)image.src='';images.clear();loaded.clear();for(const url of urls)w.URL.revokeObjectURL(url);urls.clear();entries.clear();}};
}
export async function preparePhoto(file,w=window){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<1||file.size>5242880)throw new Error('Selecciona JPEG, PNG o WebP de hasta 5 MiB.');
 const url=w.URL.createObjectURL(file),image=new w.Image();let timer;
 try{
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('El archivo no es una imagen válida.'));timer=w.setTimeout(()=>reject(new Error('No pudimos abrir esta imagen.')),15000);image.src=url;});
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>40000000)throw new Error('La imagen es demasiado grande. Reduce su resolución antes de subirla.');
  const ratio=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight)),width=Math.max(1,Math.round(image.naturalWidth*ratio)),height=Math.max(1,Math.round(image.naturalHeight*ratio));
  const canvas=w.document.createElement('canvas');canvas.width=width;canvas.height=height;
  try{const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Este navegador no puede preparar fotografías.');ctx.drawImage(image,0,0,width,height);const blob=await new Promise(resolve=>canvas.toBlob(resolve,file.type,.88));if(!blob||blob.size>5242880)throw new Error('No pudimos reducir la foto a 5 MiB. Prueba con otra imagen.');return {blob,width,height};}finally{canvas.width=0;canvas.height=0;}
 }finally{w.clearTimeout(timer);image.onload=null;image.onerror=null;image.src='';w.URL.revokeObjectURL(url);}
}
