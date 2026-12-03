import {Window} from 'happy-dom';
import {strict as a} from 'node:assert';
const tick=async()=>{for(let i=0;i<9;i++)await new Promise(r=>setTimeout(r,0));};
Deno.test('elige participante y fotografía desde listas y no expone HTML remoto',async()=>{
 const {mountPhotoPicker}=await import('../src/photo-picker.js');const w=new Window({url:'https://example.test/'}),root=w.document.createElement('div');w.document.body.append(root);let chosen=null;
 const picker=mountPhotoPicker(root,{participants:async()=>({rows:[{id:'p',name:'Persona de prueba'}],count:1}),photos:async()=>({rows:[{id:'f',caption:'<img src=x>'}],count:1})},{window:w,onChoose:p=>chosen=p,resources:{get:async()=>({src:'blob:example'})}});
 await tick();const select=root.querySelector('#photo-participant');select.value='p';select.dispatchEvent(new w.Event('change'));await tick();const photos=root.querySelector('#photo-choice');photos.value='f';photos.dispatchEvent(new w.Event('change'));await tick();
 a.equal(root.querySelector('img[src=x]'),null);root.querySelector('[data-use-photo]').click();a.equal(chosen.id,'f');picker.destroy();a.equal(root.textContent,'');
});
Deno.test('respuesta tardía del selector desaparece tras salir',async()=>{
 const {mountPhotoPicker}=await import('../src/photo-picker.js');const w=new Window({url:'https://example.test/'}),root=w.document.createElement('div');let finish;
 const view=mountPhotoPicker(root,{participants:()=>new Promise(r=>finish=r)},{window:w,onChoose:()=>{}});view.destroy();finish({rows:[{id:'p',name:'Privado'}],count:1});await tick();a.equal(root.textContent,'');
});
Deno.test('la fototeca registra participante y conserva la carga incierta para reintentar',async()=>{
 const {mountPhotoLibrary}=await import('../src/photo-library.js');const w=new Window({url:'https://example.test/'}),root=w.document.createElement('div');w.document.body.append(root);let people=[],calls=[];
 const person={id:crypto.randomUUID(),name:'Persona',kind:'expositor',professional_title:''};
 const api={participants:async()=>({rows:people,count:people.length}),photos:async()=>({rows:[],count:0}),saveParticipant:async()=>{people=[person];return person;},uploadPhoto:async item=>{calls.push(item);if(calls.length===1)throw Error('network');return {id:item.id};}};
 const view=mountPhotoLibrary(root,api,{window:w,prepare:async()=>({blob:new Blob(['png'],{type:'image/png'}),width:100,height:100})});await tick();
 root.querySelector('#participant-name').value='Persona';root.querySelector('#participant-form').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();
 const input=root.querySelector('#photo-file');Object.defineProperty(input,'files',{value:[new w.File(['test'],'photo.png',{type:'image/png'})]});root.querySelector('#photo-upload-form').reportValidity=()=>true;root.querySelector('#photo-upload-form').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick();
 a.match(root.textContent,/Reintentar carga/);root.querySelector('[data-upload-photo]').click();await tick();a.equal(calls.length,2);a.equal(calls[0].id,calls[1].id);a.equal(calls[0].blob,calls[1].blob);a.match(root.textContent,/Fotografía guardada/);view.destroy();
});
