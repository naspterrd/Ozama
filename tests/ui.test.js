import {Window} from 'happy-dom';
import {strict as a} from 'node:assert';
import {mountApp} from '../src/ui.js';
const tick=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setTimeout(r,0));};
function setup(overrides={}){
 const w=new Window({url:'http://localhost/?estado=todos'});w.document.body.innerHTML='<div id="app"></div>';
 let listener;const calls=[];
 const rows=[{id:'a',name:'Ancianos',description:'',active:true,archived_at:null,responsible_user_id:null}];
 const api={session:async()=>({user:{id:'u'}}),identity:async()=>({user:{id:'u'},member:{display_name:'Admin de prueba',role:'admin'}}),ministries:async()=>rows,members:async()=>[],watch:cb=>(listener=cb,{unsubscribe(){}}),login:async()=>{calls.push('login');},logout:async()=>{},save:async(data,id)=>{calls.push(['save',data,id]);return {id:id||'new',...data,active:true};},availability:async r=>({...r,active:!r.active}),remove:async()=>{calls.push('remove');return 'archivado';},...overrides};
 const app=mountApp(w.document.getElementById('app'),api,{window:w});return {w,api,app,calls,emit:(e,s)=>listener(e,s),root:w.document.body};
}
Deno.test('sin sesión no consulta ministerios ni muestra datos privados',async()=>{
 let reads=0;const t=setup({session:async()=>null,ministries:async()=>{reads++;return [];}});await tick();
 a.equal(reads,0);a.ok(t.root.querySelector('input[type=password]'));a.doesNotMatch(t.root.textContent,/Admin de prueba/);t.app.destroy();
});
Deno.test('credenciales inválidas muestran mensaje español y borran contraseña',async()=>{
 const t=setup({session:async()=>null,login:async()=>{throw {code:'invalid_credentials'};}});await tick();
 t.root.querySelector('[name=email]').value='pilot@example.test';t.root.querySelector('[name=password]').value='not-a-real-secret';
 t.root.querySelector('#login-form').dispatchEvent(new t.w.Event('submit',{bubbles:true,cancelable:true}));await tick();
 a.match(t.root.textContent,/Revisa el correo/);a.equal(t.root.querySelector('[name=password]').value,'');t.app.destroy();
});
Deno.test('usuario externo autenticado no carga datos y puede salir',async()=>{
 let reads=0;const t=setup({identity:async()=>null,ministries:async()=>{reads++;return [];}});await tick();a.equal(reads,0);a.match(t.root.textContent,/sin acceso/i);t.app.destroy();
});
Deno.test('admin crea y edita ministerio; texto remoto no se interpreta como HTML',async()=>{
 const t=setup();await tick();a.match(t.root.textContent,/Ancianos/);
 t.root.querySelector('#new-ministry').click();
 const f=t.root.querySelector('#ministry-form');f.querySelector('[name=name]').value='<img src=x onerror=alert(1)>';
 f.dispatchEvent(new t.w.Event('submit',{bubbles:true,cancelable:true}));await tick();
 a.equal(t.calls[0][0],'save');a.equal(t.root.querySelector('img[src=x]'),null);a.match(t.root.textContent,/guardado/i);
 a.ok([...t.root.querySelector('#ministry-select').options].some(o=>o.value==='new'&&o.textContent==='<img src=x onerror=alert(1)>'));
 t.root.querySelector('[data-edit="a"]').click();a.equal(t.root.querySelector('[name=name]').value,'Ancianos');t.app.destroy();
});
Deno.test('editor sólo consulta y no muestra controles administrativos',async()=>{
 const t=setup({identity:async()=>({user:{id:'u'},member:{display_name:'Editor de prueba',role:'editor'}})});await tick();a.equal(t.root.querySelector('#new-ministry'),null);a.equal(t.root.querySelector('[data-edit]'),null);a.match(t.root.textContent,/Ancianos/);t.app.destroy();
});
Deno.test('una carga tardía no vuelve a mostrar datos después de salir',async()=>{
 let finish;const waiting=new Promise(r=>finish=r);const t=setup({ministries:()=>waiting});await tick();t.emit('SIGNED_OUT',null);await tick();finish([{id:'x',name:'Dato privado tardío'}]);await tick();a.doesNotMatch(t.root.textContent,/Dato privado tardío/);a.ok(t.root.querySelector('#login-form'));t.app.destroy();
});
Deno.test('fallo al cargar ofrece reintento y no aparenta lista vacía',async()=>{
 const t=setup({ministries:async()=>{throw new Error('network');}});await tick();a.match(t.root.textContent,/No pudimos cargar/);a.ok(t.root.querySelector('#retry-load'));t.app.destroy();
});
Deno.test('un evento de entrada pendiente no reemplaza una salida posterior',async()=>{
 const t=setup();await tick();t.api.identity=async()=>{throw new Error('no session');};
 t.emit('SIGNED_IN',{user:{id:'other'}});t.emit('SIGNED_OUT',null);await tick();
 a.ok(t.root.querySelector('#login-form'));a.doesNotMatch(t.root.textContent,/comprobar tu acceso/);t.app.destroy();
});
Deno.test('confirmar un cambio devuelve el foco al encabezado del panel',async()=>{
 const t=setup();await tick();
 t.root.querySelector('.menu-items button:nth-child(2)').click();
 const confirm=t.root.querySelector('dialog button.primary');a.ok(confirm);confirm.click();await tick();
 a.equal(t.w.document.activeElement?.id,'page-title');a.match(t.root.textContent,/inactivo/);t.app.destroy();
});
Deno.test('elige ministerio desde lista sin escribir y guarda identificador en URL',async()=>{
 const t=setup({ministries:async()=>[
  {id:'a',name:'Ancianos',active:true,archived_at:null},
  {id:'b',name:'Ancianos de apoyo',active:true,archived_at:null}
 ]});await tick();
 const selector=t.root.querySelector('select#ministry-select');a.ok(selector,'Debe existir lista de ministerios');
 a.equal(t.root.querySelector('input[type=search]'),null);
 selector.value='a';selector.dispatchEvent(new t.w.Event('change',{bubbles:true}));
 a.equal(t.root.querySelectorAll('.ministries-table tbody tr').length,1);
 a.match(t.root.querySelector('.ministries-table').textContent,/Ancianos/);
 a.doesNotMatch(t.root.querySelector('.ministries-table').textContent,/Ancianos de apoyo/);
 a.equal(new URL(t.w.location.href).searchParams.get('ministerio'),'a');
 t.app.destroy();
});
Deno.test('salir desmonta la bandeja e impide mostrar su respuesta tardía',async()=>{
 let finish;const t=setup({requests:()=>new Promise(r=>finish=r)});await tick();t.root.querySelector('#nav-requests').click();t.emit('SIGNED_OUT',null);await tick();finish({rows:[{payload:{title:'Contacto reservado'}}],count:1});await tick();a.ok(t.root.querySelector('#login-form'));a.doesNotMatch(t.root.textContent,/Contacto reservado/);t.app.destroy();
});

Deno.test('el editor integrado avisa de cambios y se borra al cerrar sesión',async()=>{
 const t=setup({carousels:async()=>({rows:[],count:0})});await tick();t.root.querySelector('#nav-carousels').click();await tick();
 t.root.querySelector('[data-new-carousel]').click();t.w.confirm=()=>false;t.root.querySelector('.module-nav button').click();
 a.ok(t.root.querySelector('[data-add-slide]'),'Conserva cambios si cancela salir');
 t.emit('SIGNED_OUT',null);await tick();a.equal(t.root.querySelector('[data-add-slide]'),null);a.ok(t.root.querySelector('#login-form'));t.app.destroy();
});
