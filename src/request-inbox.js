import {createDOM} from './dom.js';
import {activityDate,requestLabel,requestError} from './requests.js';
export function mountRequestInbox(root,api,{window:w=window,ministries=[],members=[],isCurrent=()=>true}={}){
 const {el,button}=createDOM(w.document);let alive=true,sequence=0,page=0,rows=[],count=0,loading=false,error='',detail=null,busy=false;
 const url=new URL(w.location.href);let ministry=url.searchParams.get('solicitudes_ministerio')||'',status=['todos','pendiente','aprobada','rechazada','archivada'].includes(url.searchParams.get('solicitudes_estado'))?url.searchParams.get('solicitudes_estado'):'pendiente';
 const valid=()=>alive&&isCurrent();const text=value=>typeof value==='string'?value:'';
 const name=id=>ministries.find(m=>m.id===id)?.name||'Ministerio no disponible';
 function setURL(){const target=new URL(w.location.href);ministry?target.searchParams.set('solicitudes_ministerio',ministry):target.searchParams.delete('solicitudes_ministerio');status==='pendiente'?target.searchParams.delete('solicitudes_estado'):target.searchParams.set('solicitudes_estado',status);w.history.replaceState(null,'',target);}
 async function load(){const seq=++sequence;loading=true;error='';detail=null;render();try{const result=await api.requests({ministry,status,page});if(!valid()||seq!==sequence)return;const lastPage=Math.max(0,Math.ceil(result.count/25)-1);if(page>lastPage){page=lastPage;await load();return;}rows=result.rows;count=result.count;}catch(err){if(valid()&&seq===sequence)error=requestError(err);}finally{if(valid()&&seq===sequence){loading=false;render();}}}
 async function review(next){if(busy||!detail)return;const seq=sequence,previous=detail;busy=true;error='';render();try{
  const updated=await api.reviewRequest(previous.id,next,previous.status);if(!valid()||seq!==sequence)return;
  if(!updated||updated.status!==next)throw new Error('review not confirmed');detail=updated;rows=rows.map(r=>r.id===updated.id?updated:r);
 }catch(err){if(valid()&&seq===sequence)error=requestError(err);}finally{if(valid()&&seq===sequence){busy=false;render();root.querySelector('#request-title')?.focus();}}}
 function render(){if(!valid())return;
  const content=el('section',{class:'request-inbox'});
  if(detail){
   const payload=detail.payload||{};
   content.append(button('Volver a la bandeja',()=>{if(!busy)load();},{class:'quiet',disabled:busy}),el('div',{class:'section-heading'},el('div',{},el('h1',{id:'request-title',tabindex:'-1'},text(payload.title)||'Solicitud de actividad'),el('p',{class:'muted'},name(detail.ministry_id))),el('span',{class:'status'},requestLabel(detail.status))));
   const facts=[['Fecha y hora',activityDate(payload.starts_at)],['Lugar',text(payload.location)],['Contacto',text(payload.contact_name)],['Correo de contacto',text(payload.contact_email)],['Recibida',activityDate(detail.created_at)]];
   if(detail.reviewed_at)facts.push(['Última revisión',activityDate(detail.reviewed_at)],['Revisada por',members.find(m=>m.user_id===detail.reviewed_by)?.display_name||'Integrante del equipo']);
   const known=new Set(['title','starts_at','location','contact_name','contact_email']);
   for(const [key,value]of Object.entries(payload))if(!known.has(key))facts.push([key==='details'?'Detalles adicionales':key.replaceAll('_',' '),text(value)]);
   content.append(el('dl',{class:'request-details'},facts.flatMap(([label,value])=>[el('dt',{},label),el('dd',{},value||'Sin indicar')])),el('p',{class:'feedback error',role:'alert'},error));
   content.append(el('div',{class:'form-actions'},...(detail.status==='pendiente'?[
    button(busy?'Procesando…':'Aprobar',()=>review('aprobada'),{'data-review':'aprobada',class:'primary',disabled:busy}),
    button('Rechazar',()=>review('rechazada'),{'data-review':'rechazada',class:'quiet',disabled:busy})
   ]:['aprobada','rechazada'].includes(detail.status)?[button(busy?'Procesando…':'Volver a pendiente',()=>review('pendiente'),{'data-review':'pendiente',class:'quiet',disabled:busy})]:[])));
   content.append(el('p',{class:'helper'},'El estado se guarda en la solicitud.'));
  }else{
   content.append(el('div',{class:'section-heading'},el('div',{},el('h1',{},'Solicitudes'),el('p',{class:'muted'},'Revisa las actividades enviadas por cada ministerio.'))));
   const ministrySelect=el('select',{id:'request-ministry',onChange:e=>{ministry=e.target.value;page=0;setURL();load();}},el('option',{value:''},'Todos los ministerios'),ministries.map(m=>el('option',{value:m.id},m.name)));ministrySelect.value=ministry;
   const statusSelect=el('select',{id:'request-status',onChange:e=>{status=e.target.value;page=0;setURL();load();}},['pendiente','aprobada','rechazada','archivada','todos'].map(v=>el('option',{value:v},v==='todos'?'Todos los estados':requestLabel(v))));statusSelect.value=status;
   content.append(el('div',{class:'filter-bar'},el('div',{class:'field search-field'},el('label',{for:'request-ministry'},'Ministerio'),ministrySelect),el('div',{class:'field'},el('label',{for:'request-status'},'Estado'),statusSelect),button('Actualizar',load,{class:'quiet',disabled:loading})));
   if(loading)content.append(el('div',{class:'loading-list',role:'status','aria-busy':'true'},el('p',{},'Cargando solicitudes…'),el('div',{class:'skeleton-row'}),el('div',{class:'skeleton-row'}),el('div',{class:'skeleton-row'})));
   else if(error)content.append(el('div',{class:'empty-state',role:'alert'},el('h2',{},'No pudimos cargar las solicitudes'),el('p',{},error),button('Reintentar',load,{class:'primary'})));
   else if(!rows.length)content.append(el('section',{class:'empty-state'},el('h2',{},'No hay solicitudes en esta vista'),el('p',{},'Las actividades enviadas por los ministerios aparecerán aquí. También puedes cambiar los filtros.')));
   else{
    content.append(el('p',{class:'list-count'},`${count} solicitudes en esta vista`),el('div',{class:'table-frame'},el('table',{class:'ministries-table requests-table'},el('caption',{class:'sr-only'},'Solicitudes de actividades'),el('thead',{},el('tr',{},['Actividad','Ministerio','Fecha y hora','Estado','Revisión'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},rows.map(row=>el('tr',{},el('td',{'data-label':'Actividad',class:'ministry-name'},el('strong',{},text(row.payload?.title)||'Actividad sin título')),el('td',{'data-label':'Ministerio'},name(row.ministry_id)),el('td',{'data-label':'Fecha y hora'},activityDate(row.payload?.starts_at)),el('td',{'data-label':'Estado'},requestLabel(row.status)),el('td',{'data-label':'Revisión'},button('Ver solicitud',()=>{detail=row;error='';render();root.querySelector('#request-title')?.focus();},{'data-open-request':row.id,class:'quiet'}))))))));
    content.append(el('div',{class:'pagination'},button('Anterior',()=>{page--;load();},{class:'quiet',disabled:page===0}),el('span',{},`Página ${page+1} de ${Math.max(1,Math.ceil(count/25))}`),button('Siguiente',()=>{page++;load();},{class:'quiet',disabled:(page+1)*25>=count})));
   }
  }
  root.replaceChildren(content);
 }
 load();return {destroy(){alive=false;++sequence;rows=[];detail=null;root.replaceChildren();}};
}
