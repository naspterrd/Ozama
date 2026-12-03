const normalized=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
export function ministryInput(value){
 const name=String(value.name??'').trim();
 if(!name)throw new Error('Escribe el nombre del ministerio.');
 if(name.length>150)throw new Error('El nombre debe tener un máximo de 150 caracteres.');
 const description=String(value.description??'').trim();
 if(description.length>2000)throw new Error('La descripción debe tener un máximo de 2000 caracteres.');
 return {name,description,responsible_user_id:value.responsible_user_id||null};
}
export function makeSlug(name){return `${normalized(name).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70).replace(/-$/,'')||'ministerio'}-${crypto.randomUUID().slice(0,8)}`;}
export function ministryStatus(row){return row.archived_at?'Archivado':row.active?'Activo':'Inactivo';}
export function filterMinistries(rows,query='',status='todos'){
 const state={activos:'Activo',inactivos:'Inactivo',archivados:'Archivado'}[status];
 return rows.filter(r=>(!state||ministryStatus(r)===state)&&normalized(`${r.name} ${r.description}`).includes(normalized(query)));
}
export function friendlyError(error){
 if(['invalid_credentials','email_not_confirmed'].includes(error?.code))return 'Revisa el correo y la contraseña. Si tu cuenta está pendiente, contacta a la administración.';
 if(error?.status===429||error?.code==='over_request_rate_limit')return 'Hubo demasiados intentos. Espera unos minutos antes de volver a entrar.';
 if(['42501','PGRST116'].includes(error?.code))return 'No tienes permiso para esta operación o el registro cambió. Actualiza la lista.';
 if(error?.code==='23505')return 'Ya existe un registro con ese identificador. Actualiza la lista antes de volver a guardar.';
 if(error?.status===401||error?.code==='PGRST301')return 'La sesión terminó. Vuelve a iniciar sesión.';
 return 'No pudimos completar la operación. Comprueba la conexión y actualiza la lista antes de repetirla.';
}
