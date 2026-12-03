import {strict as a} from 'node:assert';
import {createService} from '../src/service.js';
Deno.test('reintentar una foto usa la misma ruta y confirma registro después de carga',async()=>{
 let uploads=0,registered=0;const paths=[];
 const api=createService({storage:{from(bucket){a.equal(bucket,'participant-photos');return {upload:async(path,blob,opts)=>{paths.push(path);a.equal(opts.upsert,false);uploads++;return {error:uploads===2?{statusCode:'400',message:'Asset Already Exists'}:null};}};}},rpc:async(name,args)=>{a.equal(name,'register_photo');registered++;if(registered===1)throw Error('network');return {data:{id:args.p_id},error:null};}});
 const item={id:crypto.randomUUID(),participant_id:crypto.randomUUID(),blob:new Blob(['safe'],{type:'image/png'}),width:100,height:100,caption:'Foto'};
 await a.rejects(()=>api.uploadPhoto(item));a.deepEqual(await api.uploadPhoto(item),{id:item.id});a.equal(paths[0],paths[1]);a.doesNotMatch(paths[0],/Foto/);
});

Deno.test('descarga de foto usa ruta de la base y sesión; nunca URL pública',async()=>{
 const calls=[];const api=createService({from:()=>({select:()=>({eq:()=>({single:async()=>({data:{object_path:'uuid/photo.png'},error:null})})})}),storage:{from:()=>({download:async path=>{calls.push(path);return {data:new Blob(['png']),error:null};}})}});
 a.ok(await api.photoBlob('photo'));a.deepEqual(calls,['uuid/photo.png']);
});
