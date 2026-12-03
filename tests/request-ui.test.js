import {Window} from 'happy-dom';
import {strict as a} from 'node:assert';
import {mountPublicRequest} from '../src/public-request.js';
import {mountLinkManager} from '../src/link-manager.js';
import {mountRequestInbox} from '../src/request-inbox.js';
const tick=async()=>{for(let i=0;i<10;i++)await new Promise(r=>setTimeout(r,0));};
const token='a'.repeat(64);
function page(){const w=new Window({url:'https://example.test/#solicitud='+token});w.document.body.innerHTML='<div id="app"></div>';return {w,root:w.document.getElementById('app')};}
function fill(t){for(const [key,value]of Object.entries({title:'Piloto',date:'2027-01-02',time:'09:30',location:'Templo',contact_name:'Prueba',contact_email:'pilot@example.test'}))t.root.querySelector(`[name="${key}"]`).value=value;}
Deno.test('formulario público fija ministerio y sólo confirma después del servidor',async()=>{
 const t=page();let send=0;const api={form:async()=>({ministry:'Escuela Sabática',required_fields:[]}),submitActivity:async(_token,payload,key)=>{send++;a.equal(payload.starts_at,'2027-01-02T09:30:00-04:00');a.match(key,/^[a-f0-9-]{36}$/);return 'receipt-1';}};
 const view=mountPublicRequest(t.root,api,{window:t.w,token});await tick();a.match(t.root.textContent,/Escuela Sabática/);a.equal(t.root.querySelector('[name=ministry]'),null);
 fill(t);t.root.querySelector('form').dispatchEvent(new t.w.Event('submit',{cancelable:true}));await tick();a.equal(send,1);a.match(t.root.textContent,/Solicitud recibida/);a.match(t.root.textContent,/receipt-1/);a.doesNotMatch(t.root.textContent,/correo enviado/i);view.destroy();
});
Deno.test('formulario incompleto nunca llama al servidor',async()=>{
 const t=page();let send=0;const view=mountPublicRequest(t.root,{form:async()=>({ministry:'Prueba',required_fields:[]}),submitActivity:async()=>{send++;}},{window:t.w,token});await tick();t.root.querySelector('form').dispatchEvent(new t.w.Event('submit',{cancelable:true}));await tick();a.equal(send,0);view.destroy();
});
Deno.test('un reintento incierto conserva clave y payload para no duplicar',async()=>{
 const t=page();const sent=[];const view=mountPublicRequest(t.root,{form:async()=>({ministry:'Prueba',required_fields:[]}),submitActivity:async(_t,p,key)=>{sent.push({p,key});if(sent.length===1)throw new Error('network');return 'receipt';}},{window:t.w,token});await tick();fill(t);t.root.querySelector('form').dispatchEvent(new t.w.Event('submit',{cancelable:true}));await tick();t.root.querySelector('form').dispatchEvent(new t.w.Event('submit',{cancelable:true}));await tick();a.equal(sent.length,2);a.deepEqual(sent[0],sent[1]);view.destroy();
});
Deno.test('enlace inválido no muestra formulario ni consulta datos',async()=>{
 const t=page();let called=0;const view=mountPublicRequest(t.root,{form:async()=>{called++;}},{window:t.w,token:'bad'});await tick();a.equal(called,0);a.equal(t.root.querySelector('form'),null);a.match(t.root.textContent,/Enlace no disponible/);view.destroy();
});
Deno.test('administración genera enlace en fragmento y revoca con confirmación',async()=>{
 const t=page();let revoked=0;const api={linkInfo:async()=>null,rotateLink:async()=>token,revokeLink:async()=>{revoked++;return {revoked_at:'2026-12-03'};}};
 const view=mountLinkManager(t.root,api,{window:t.w,ministry:{id:'m',name:'Escuela Sabática',active:true},onBack(){}});await tick();t.root.querySelector('[data-generate]').click();await tick();a.match(t.root.querySelector('[data-link-url]').value,/#solicitud=aaaa/);a.doesNotMatch(t.root.querySelector('[data-link-url]').value,/\?solicitud/);
 t.root.querySelector('[data-revoke]').click();a.equal(revoked,0);t.root.querySelector('[data-confirm-link]').click();await tick();a.equal(revoked,1);a.equal(t.root.querySelector('[data-link-url]'),null);view.destroy();
});
Deno.test('bandeja revisa con estado esperado y trata texto como texto',async()=>{
 const t=page();const calls=[];const request={id:'r',ministry_id:'m',status:'pendiente',created_at:'2027-01-01T12:00:00Z',payload:{title:'<img src=x onerror=alert(1)>',starts_at:'2027-01-02T09:30:00-04:00',location:'Templo',contact_name:'Prueba',contact_email:'pilot@example.test'}};
 const api={requests:async()=>({rows:[request],count:1}),reviewRequest:async(id,status,expected)=>{calls.push([id,status,expected]);return {...request,status};}};
 const view=mountRequestInbox(t.root,api,{window:t.w,ministries:[{id:'m',name:'Escuela Sabática'}]});await tick();t.root.querySelector('[data-open-request]').click();a.equal(t.root.querySelector('img[src=x]'),null);t.root.querySelector('[data-review=aprobada]').click();await tick();a.deepEqual(calls,[['r','aprobada','pendiente']]);a.match(t.root.textContent,/Aprobada/);view.destroy();
});
Deno.test('destruir bandeja impide que respuesta tardía revele datos',async()=>{
 const t=page();let finish;const view=mountRequestInbox(t.root,{requests:()=>new Promise(r=>finish=r)},{window:t.w,ministries:[]});view.destroy();finish({rows:[{payload:{title:'Privado tardío'}}],count:1});await tick();a.doesNotMatch(t.root.textContent,/Privado tardío/);
});
Deno.test('al revisar el último pendiente de una página vuelve a una página existente',async()=>{
 const t=page();let reviewed=false;const record={id:'r',ministry_id:'m',status:'pendiente',payload:{title:'Actividad',starts_at:'2027-01-02T09:30:00-04:00'}};
 const api={requests:async({page})=>({rows:page===1&&reviewed?[]:[record],count:reviewed?25:26}),reviewRequest:async()=>{reviewed=true;return {...record,status:'aprobada'};}};
 const view=mountRequestInbox(t.root,api,{window:t.w,ministries:[{id:'m',name:'Ministerio'}]});await tick();
 [...t.root.querySelectorAll('button')].find(b=>b.textContent==='Siguiente').click();await tick();
 t.root.querySelector('[data-open-request]').click();t.root.querySelector('[data-review=aprobada]').click();await tick();
 [...t.root.querySelectorAll('button')].find(b=>b.textContent==='Volver a la bandeja').click();await tick();
 a.ok(t.root.querySelector('[data-open-request]'),'Los pendientes de la página anterior siguen accesibles');a.match(t.root.textContent,/Página 1 de 1/);view.destroy();
});
Deno.test('un fallo de conexión al abrir formulario ofrece reintento, no invalida el enlace',async()=>{
 const t=page();const view=mountPublicRequest(t.root,{form:async()=>{throw new Error('network');}},{window:t.w,token});await tick();a.match(t.root.textContent,/No pudimos cargar/);a.ok(t.root.querySelector('[data-retry-form]'));a.doesNotMatch(t.root.textContent,/Enlace no disponible/);view.destroy();
});
Deno.test('rotación incierta deja de mostrar el enlace anterior',async()=>{
 const t=page();let attempts=0;const view=mountLinkManager(t.root,{linkInfo:async()=>null,rotateLink:async()=>{if(++attempts===1)return token;throw new Error('network');}},{window:t.w,ministry:{id:'m',name:'Ministerio',active:true},onBack(){}});await tick();t.root.querySelector('[data-generate]').click();await tick();a.ok(t.root.querySelector('[data-link-url]'));t.root.querySelector('[data-generate]').click();t.root.querySelector('[data-confirm-link]').click();await tick();a.equal(t.root.querySelector('[data-link-url]'),null);view.destroy();
});
