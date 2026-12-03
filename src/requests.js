const REQUIRED=['title','starts_at','location','contact_name','contact_email'];
export function parseFormToken(hash){
 const params=new URLSearchParams(String(hash).replace(/^#/,''));
 if(!params.has('solicitud'))return null;
 const token=params.get('solicitud');return /^[a-f0-9]{64}$/.test(token)?token:'';
}
export function extraFields(required=[]){
 if(!Array.isArray(required)||required.length>35)throw new Error('Configuración de formulario no disponible.');
 return [...new Set(required.filter(f=>!REQUIRED.includes(f)))].map(key=>{
  if(typeof key!=='string'||!/^[a-z][a-z0-9_]{0,59}$/i.test(key))throw new Error('Configuración de formulario no disponible.');
  return {key,label:key.replaceAll('_',' ').replace(/^./,c=>c.toLocaleUpperCase('es'))};
 });
}
export function activityPayload(values,required=[]){
 const data=Object.create(null);
 const labels={title:'nombre de la actividad',location:'lugar',contact_name:'nombre de contacto',contact_email:'correo electrónico'};
 for(const [key,label]of Object.entries(labels)){
  data[key]=String(values[key]??'').trim();if(!data[key])throw new Error(`Completa el ${label}.`);
 }
 if(data.title.length>150||data.contact_name.length>150||data.location.length>400||data.contact_email.length>254)throw new Error('Reduce la extensión de los datos de actividad y contacto.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contact_email))throw new Error('Escribe un correo electrónico válido.');
 const date=String(values.date??''),time=String(values.time??'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw new Error('Completa una fecha y hora válidas.');
 const parsed=new Date(`${date}T00:00:00Z`);
 if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)throw new Error('Elige una fecha válida.');
 data.starts_at=`${date}T${time}:00-04:00`;
 const details=String(values.details??'').trim();if(details)data.details=details;
 for(const {key,label}of extraFields(required)){data[key]=String(values[key]??'').trim();if(!data[key])throw new Error(`Completa ${label.toLocaleLowerCase('es')}.`);}
 if(Object.values(data).some(v=>v.length>4000)||new TextEncoder().encode(JSON.stringify(data)).length>30000)throw new Error('Reduce la extensión del texto de la solicitud.');
 return data;
}
export const requestLabel=status=>({pendiente:'Pendiente',aprobada:'Aprobada',rechazada:'Rechazada',archivada:'Archivada'}[status]||'Estado desconocido');
export function reviewTransition(before,after){
 if((before==='pendiente'&&['aprobada','rechazada'].includes(after))||(['aprobada','rechazada'].includes(before)&&after==='pendiente'))return after;
 throw new Error('Cambio de estado no permitido.');
}
export function activityDate(value){
 const date=new Date(value);return Number.isFinite(date.getTime())?new Intl.DateTimeFormat('es-DO',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Santo_Domingo'}).format(date):'Fecha no válida';
}
export function requestError(error){
 if(error?.code==='40001')return 'Otra persona cambió esta solicitud. Actualiza la bandeja antes de revisarla.';
 if(error?.code==='42501')return 'Tu cuenta no tiene permiso para esta operación.';
 const message=String(error?.message||'');
 if(message==='Enlace no disponible')return 'Este enlace venció, fue revocado o pertenece a un ministerio no disponible. Solicita un enlace nuevo.';
 if(message==='Límite diario alcanzado')return 'Este ministerio alcanzó el límite diario de solicitudes. Inténtalo mañana.';
 if(message==='Código de envío ya utilizado')return 'Este envío ya fue registrado con otros datos. Consulta a Comunicaciones antes de enviar otra solicitud.';
 if(message.startsWith('Campo obligatorio:'))return 'Falta un dato obligatorio. Revisa el formulario.';
 return 'No pudimos completar la operación. Comprueba la conexión e inténtalo de nuevo.';
}
