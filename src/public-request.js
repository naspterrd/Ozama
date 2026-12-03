import {createDOM} from './dom.js';
import {activityPayload,extraFields,requestError} from './requests.js';
export function mountPublicRequest(root,api,{window:w=window,token}={}){
 const {el,button}=createDOM(w.document);let alive=true,sending=false;
 const page=content=>root.replaceChildren(el('main',{class:'public-layout',id:'main-content'},el('header',{class:'public-brand'},el('img',{src:'/assets/logo.png',alt:'IASD Ozama',width:'44',height:'44'}),el('span',{},'OZAMA STUDIO')),content,el('footer',{class:'public-footer'},'Somos Ozama, somos familia.')));
 const unavailable=()=>page(el('section',{class:'public-content'},el('h1',{},'Enlace no disponible'),el('p',{},'Este enlace no es válido o ya no está disponible. Solicita un enlace nuevo al equipo de Comunicaciones.')));
 async function start(){
  if(!/^[a-f0-9]{64}$/.test(token||'')){unavailable();return;}
  page(el('section',{class:'public-content','aria-busy':'true'},el('h1',{},'Solicitud de actividad'),el('p',{role:'status'},'Comprobando el enlace del ministerio…')));
  let metadata;
  try{metadata=await api.form(token);if(!alive)return;if(!metadata||typeof metadata.ministry!=='string')throw new Error('invalid');extraFields(metadata.required_fields||[]);}
  catch(err){if(alive){if(err?.message==='Enlace no disponible')unavailable();else page(el('section',{class:'public-content'},el('h1',{},'No pudimos cargar el formulario'),el('p',{role:'alert'},'Comprueba la conexión y vuelve a intentarlo.'),button('Reintentar',start,{'data-retry-form':'',class:'primary'})));}return;}
  drawForm(metadata);
 }
 function drawForm(metadata){
  const inputs=new Map();const required=metadata.required_fields||[];const extras=extraFields(required);let submissionKey=w.crypto.randomUUID(),attempted=null;
  const field=(key,label,type='text',max=4000)=>{
   const id='activity-field-'+inputs.size;
   const input=el(type==='textarea'?'textarea':'input',{id,name:key,...(type==='textarea'?{rows:'4'}:{type}),required:key!=='details'||required.includes('details'),maxlength:String(max),'aria-describedby':'activity-error'});
   inputs.set(key,input);return el('div',{class:'field'},el('label',{for:id},label),input);
  };
  const error=el('p',{id:'activity-error',class:'feedback error',role:'alert'});
  const submit=el('button',{type:'submit',class:'primary'},'Enviar solicitud');
  const freeze=yes=>{for(const input of inputs.values())input.disabled=yes;};
  const form=el('form',{id:'activity-form',class:'activity-form',onSubmit:async event=>{
   event.preventDefault();if(sending||!alive)return;error.textContent='';
   if(!attempted){try{attempted=activityPayload(Object.fromEntries([...inputs].map(([k,input])=>[k,input.value])),required);}catch(err){error.textContent=err.message;return;}if(!form.reportValidity()){attempted=null;return;}}
   sending=true;freeze(true);submit.disabled=true;submit.setAttribute('aria-busy','true');submit.textContent='Enviando…';
   try{
    const id=await api.submitActivity(token,attempted,submissionKey);if(!alive)return;
    if(!id||typeof id!=='string')throw new Error('missing receipt');
    page(el('section',{class:'public-content receipt',role:'status'},el('h1',{},'Solicitud recibida'),el('p',{},'La actividad quedó pendiente de revisión por el equipo de Comunicaciones.'),el('dl',{class:'request-details'},el('dt',{},'Ministerio'),el('dd',{},metadata.ministry),el('dt',{},'Código de recepción'),el('dd',{class:'receipt-code'},id)),el('p',{class:'muted'},'Guarda este código para consultar tu solicitud con Comunicaciones.')));
   }catch(err){if(!alive)return;
    if(err?.code){error.textContent=requestError(err);attempted=null;freeze(false);submit.textContent='Enviar solicitud';}
    else{error.textContent='No pudimos confirmar la recepción. Reintenta este mismo envío: conservamos su código para evitar duplicados.';submit.textContent='Reintentar el mismo envío';}
   }finally{sending=false;if(alive){submit.disabled=false;submit.setAttribute('aria-busy','false');}}
  }},field('title','Nombre de la actividad (obligatorio)','text',150),el('div',{class:'date-fields'},field('date','Fecha (obligatoria)','date'),field('time','Hora en Santo Domingo (obligatoria)','time')),field('location','Lugar (obligatorio)','text',400),field('contact_name','Nombre de contacto (obligatorio)','text',150),field('contact_email','Correo de contacto (obligatorio)','email',254),...extras.map(f=>field(f.key,`${f.label} (obligatorio)`)),!extras.some(f=>f.key==='details')?field('details','Detalles adicionales (opcional)','textarea'):null,error,el('p',{class:'helper'},'Estos datos se guardarán para que Comunicaciones revise y organice la actividad.'),submit);
  page(el('section',{class:'public-content'},el('h1',{},'Solicitud de actividad'),el('p',{class:'ministry-fixed'},metadata.ministry),el('p',{class:'muted intro'},'Completa los datos de la actividad. Los campos marcados son obligatorios.'),form));
 }
 start();return {destroy(){alive=false;root.replaceChildren();}};
}
