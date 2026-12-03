import {Window} from 'happy-dom';
import {strict as a} from 'node:assert';
import {mountCarousels} from '../src/carousel-ui.js';
const tick=async()=>{for(let i=0;i<9;i++)await new Promise(r=>setTimeout(r,0));};
function setup(overrides={}){
 const w=new Window({url:'https://example.test/?vista=carruseles'});w.document.body.innerHTML='<div id="app"></div>';let saved=null;const calls=[];
 const api={carousels:async()=>({rows:saved?[saved]:[],count:saved?1:0}),carousel:async()=>saved,saveCarousel:async(doc,revision,key)=>{calls.push({doc:structuredClone(doc),revision,key});saved={...structuredClone(doc),revision:revision+1};return saved;},requests:async()=>({rows:[],count:0}),...overrides};
 const root=w.document.getElementById('app');const view=mountCarousels(root,api,{window:w,previewer:()=>({fits:true})});return {w,root,view,api,calls};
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
