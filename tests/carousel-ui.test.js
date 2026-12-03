import {Window} from 'happy-dom';
import {strict as a} from 'node:assert';
import {mountCarousels} from '../src/carousel-ui.js';
import {newSlide} from '../src/carousels.js';
import {newLayer} from '../src/layers.js';
const tick=async()=>{for(let i=0;i<9;i++)await new Promise(r=>setTimeout(r,0));};
function setup(overrides={}){
 const w=new Window({url:'https://example.test/?vista=carruseles'});w.document.body.innerHTML='<div id="app"></div>';let saved=null;const calls=[];
 const api={carousels:async()=>({rows:saved?[saved]:[],count:saved?1:0}),carousel:async()=>saved,saveCarousel:async(doc,revision,key)=>{calls.push({doc:structuredClone(doc),revision,key});saved={...structuredClone(doc),revision:revision+1};return saved;},requests:async()=>({rows:[],count:0}),...overrides};
 const root=w.document.getElementById('app');const view=mountCarousels(root,api,{window:w,previewer:()=>({fits:true}),photoResources:{get:async()=>({src:'blob:fake',naturalWidth:100,naturalHeight:100}),close(){}}});return {w,root,view,api,calls};
}
Deno.test('añadir, ordenar, guardar y reabrir conserva todas las diapositivas',async()=>{
 const t=setup();await tick();t.root.querySelector('[data-new-carousel]').click();
 const initial=t.root.querySelector('[data-slide-id]').dataset.slideId;
 t.root.querySelector('[data-add-slide]').click();t.root.querySelector('[data-add-slide]').click();a.equal(t.root.querySelectorAll('[data-slide-id]').length,3);
 const selected=t.root.querySelector('[data-slide-id][aria-pressed=true]').dataset.slideId;
 t.root.querySelector('[data-move-up]').click();t.root.querySelector('[data-save-carousel]').click();await tick();
 a.equal(t.calls[0].doc.slides.length,3);a.equal(t.calls[0].doc.slides[1].id,selected);a.equal(t.calls[0].doc.slides[0].id,initial);
 t.root.querySelector('[data-back-carousels]').click();await tick();t.root.querySelector('[data-open-carousel]').click();await tick();a.equal(t.root.querySelectorAll('[data-slide-id]').length,3);t.view.destroy();
});
Deno.test('un guardado incierto reintenta la misma versión y clave',async()=>{
 const calls=[];const t=setup({saveCarousel:async(doc,revision,key)=>{calls.push({doc:structuredClone(doc),revision,key});if(calls.length===1)throw new Error('network');return {...doc,revision:revision+1};}});await tick();t.root.querySelector('[data-new-carousel]').click();t.root.querySelector('[data-save-carousel]').click();await tick();a.match(t.root.textContent,/confirmar el guardado/);t.root.querySelector('[data-save-carousel]').click();await tick();a.deepEqual(calls[0],calls[1]);a.match(t.root.textContent,/Guardado/);t.view.destroy();
});
Deno.test('avisa al abandonar cambios y destruir siempre borra la vista',async()=>{
 const t=setup();await tick();t.root.querySelector('[data-new-carousel]').click();t.w.confirm=()=>false;a.equal(t.view.canLeave(),false);t.root.querySelector('[data-back-carousels]').click();a.ok(t.root.querySelector('[data-add-slide]'));t.view.destroy();a.equal(t.root.textContent,'');
});
Deno.test('un listado tardío no reaparece después de cerrar sesión',async()=>{
 let finish;const t=setup({carousels:()=>new Promise(r=>finish=r)});t.view.destroy();finish({rows:[{id:'x',title:'Privado'}],count:1});await tick();a.doesNotMatch(t.root.textContent,/Privado/);
});
Deno.test('selecciona foto y plantilla y las conserva al guardar',async()=>{
 const person={id:crypto.randomUUID(),name:'Participante'},photo={id:crypto.randomUUID(),caption:'Retrato'};
 const t=setup({participants:async()=>({rows:[person],count:1}),photos:async()=>({rows:[photo],count:1}),photoBlob:async()=>new Blob(['png'])});
 await tick();t.root.querySelector('[data-new-carousel]').click();a.ok(t.root.querySelector('#slide-layout'));t.root.querySelector('[data-choose-photo]').click();await tick();
 const p=t.root.querySelector('#photo-participant');p.value=person.id;p.dispatchEvent(new t.w.Event('change'));await tick();const choice=t.root.querySelector('#photo-choice');a.ok(choice);choice.value=photo.id;choice.dispatchEvent(new t.w.Event('change'));await tick();t.root.querySelector('[data-use-photo]').click();t.root.querySelector('[data-save-carousel]').click();await tick();a.equal(t.calls[0].doc.slides[0].photo_id,photo.id);a.equal(t.calls[0].doc.slides[0].layout,'retrato');t.view.destroy();
});
function savedLayerCarousel(){
 const slide={...newSlide(),scene:{version:1,background:'#143b45',elements:[newLayer('text',{text:'Texto guardado'})]}};
 return {id:crypto.randomUUID(),title:'Carrusel por capas',revision:1,slides:[slide,newSlide()]};
}
Deno.test('las diapositivas por capas conservan orden, duplicado, borrado, descarga y copia de actividades',async()=>{
 const stored=savedLayerCarousel(),request={id:crypto.randomUUID(),status:'aprobada',payload:{title:'Actividad aprobada',starts_at:'2027-01-02T09:00:00-04:00',location:'Templo'}};
 const t=setup({carousels:async()=>({rows:[stored],count:1}),carousel:async()=>structuredClone(stored),requests:async()=>({rows:[request],count:1})});
 t.w.HTMLCanvasElement.prototype.getContext=()=>null;t.w.confirm=()=>true;
 const button=text=>[...t.root.querySelectorAll('button')].find(b=>b.textContent===text);
 try{
  await tick();t.root.querySelector('[data-open-carousel]').click();await tick();
  a.ok(t.root.querySelector('[data-move-up]'),'Debe mantener los controles de orden del carrusel');
  a.ok(button('Descargar esta diapositiva'),'Debe permitir descargar el PNG individual');
  button('Bajar').click();a.equal(t.root.querySelectorAll('[data-slide-id]')[1].dataset.slideId,stored.slides[0].id);
  button('Duplicar').click();a.equal(t.root.querySelectorAll('[data-slide-id]').length,3);a.ok(t.root.querySelector('#layer-text'));
  button('Quitar').click();a.equal(t.root.querySelectorAll('[data-slide-id]').length,2);
  button('Copiar actividad aprobada').click();await tick();
  const source=t.root.querySelector('#approved-source');a.ok(source,'Debe mostrar las actividades aprobadas también en modo capas');
  source.value=request.id;button('Añadir esta actividad').click();a.equal(t.root.querySelectorAll('[data-slide-id]').length,3);
  t.root.querySelector('[data-save-carousel]').click();await tick();a.equal(t.calls[0].doc.slides.at(-1).title,request.payload.title);
 }finally{t.view.destroy();}
});
Deno.test('deshacer después de descartar y reabrir parte de la escena guardada',async()=>{
 const stored=savedLayerCarousel(),t=setup({carousels:async()=>({rows:[stored],count:1}),carousel:async()=>structuredClone(stored)});
 t.w.HTMLCanvasElement.prototype.getContext=()=>null;t.w.confirm=()=>true;
 const write=value=>{const field=t.root.querySelector('#layer-text');field.value=value;field.dispatchEvent(new t.w.Event('input'));};
 try{
  await tick();t.root.querySelector('[data-open-carousel]').click();await tick();write('Cambio descartado');
  t.root.querySelector('[data-back-carousels]').click();await tick();t.root.querySelector('[data-open-carousel]').click();await tick();
  a.equal(t.root.querySelector('#layer-text').value,'Texto guardado');
  write('Cambio nuevo');t.root.querySelector('[data-undo-layer]').click();
  a.equal(t.root.querySelector('#layer-text').value,'Texto guardado','Deshacer no debe recuperar un cambio que se descartó');
  [...t.root.querySelectorAll('button')].find(b=>b.textContent==='Rehacer').click();a.equal(t.root.querySelector('#layer-text').value,'Cambio nuevo');
 }finally{t.view.destroy();}
});
