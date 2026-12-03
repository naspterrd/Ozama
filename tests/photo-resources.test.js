import {strict as a} from 'node:assert';
Deno.test('cerrar la fototeca invalida descargas tardías y libera URLs',async()=>{
 const {createPhotoResources}=await import('../src/photo-resources.js');let finish,revoked=[];
 const w={URL:{createObjectURL:()=> 'blob:private',revokeObjectURL:u=>revoked.push(u)},Image:class{set src(value){this._src=value;if(value)queueMicrotask(()=>this.onload?.());}get src(){return this._src;}},setTimeout,clearTimeout};
 const resources=createPhotoResources({photoBlob:()=>new Promise(r=>finish=r)},w);const waiting=resources.get('id');resources.close();finish(new Blob(['private']));await a.rejects(()=>waiting);a.deepEqual(revoked,[]);
 const loaded=createPhotoResources({photoBlob:async()=>new Blob(['private'])},w);await loaded.get('id');loaded.close();a.deepEqual(revoked,['blob:private']);
});

Deno.test('explorar otras fotos no invalida una imagen retenida por el editor',async()=>{
 const {createPhotoResources}=await import('../src/photo-resources.js');let n=0;const w={URL:{createObjectURL:()=> 'blob:'+ ++n,revokeObjectURL(){}},Image:class{set src(value){this._src=value;if(value)queueMicrotask(()=>this.onload?.());}get src(){return this._src;}},setTimeout,clearTimeout};
 const resources=createPhotoResources({photoBlob:async()=>new Blob(['private'])},w);const first=await resources.get('original');for(let i=0;i<12;i++)await resources.get('other-'+i);a.equal(first.src,'blob:1');resources.close();
});
