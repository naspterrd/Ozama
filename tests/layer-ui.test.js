import {Window} from 'happy-dom';import {strict as a} from 'node:assert';
Deno.test('edita capas, ordena, bloquea y deshace sin llamadas remotas',async()=>{
 const {mountLayerEditor}=await import('../src/layer-editor.js');const w=new Window({url:'https://example.test/'}),root=w.document.createElement('div');w.document.body.append(root);let saved;
 const scene={version:1,background:'#143b45',elements:[]};
 const view=mountLayerEditor(root,scene,{window:w,renderer:()=>({fits:true}),onChange:value=>{saved=value;},resources:{get:async()=>{throw Error('not used');}}});
 root.querySelector('[data-add-text]').click();a.equal(saved.elements.length,1);const field=root.querySelector('#layer-text');field.value='Hola Ozama';field.dispatchEvent(new w.Event('input'));a.equal(saved.elements[0].text,'Hola Ozama');
 [...root.querySelectorAll('button')].find(b=>b.textContent==='MAYÚSCULAS').click();a.equal(saved.elements[0].text,'HOLA OZAMA');
 root.querySelector('[data-duplicate-layer]').click();a.equal(saved.elements.length,2);a.notEqual(saved.elements[0].id,saved.elements[1].id);
 root.querySelector('[data-lock-layer]').click();a.equal(saved.elements[1].locked,true);a.equal(root.querySelector('#layer-x').disabled,true);
 root.querySelector('[data-undo-layer]').click();a.equal(saved.elements[1].locked,false);root.querySelector('[data-undo-layer]').click();a.equal(saved.elements.length,1);
 view.destroy();a.equal(root.textContent,'');
});
