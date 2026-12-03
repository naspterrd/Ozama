import {strict as a} from 'node:assert';
const domain=()=>import('../src/layers.js');
const renderer=()=>import('../src/layer-renderer.js');
function canvasFake(){
 const calls=[],ctx={font:'',fillStyle:'',textAlign:'left',globalAlpha:1,textBaseline:'top',stack:[],measureText(text){return {width:[...text].length*Number(this.font.match(/(\d+(?:\.\d+)?)px/)?.[1]||10)*.5};},save(){this.stack.push({globalAlpha:this.globalAlpha,textAlign:this.textAlign});},restore(){Object.assign(this,this.stack.pop());},fillRect(...args){calls.push({op:'rect',args,color:this.fillStyle,opacity:this.globalAlpha});},fillText(...args){calls.push({op:'text',args,font:this.font,color:this.fillStyle,opacity:this.globalAlpha});},drawImage(...args){calls.push({op:'image',args,opacity:this.globalAlpha});}};
 return {width:0,height:0,getContext:()=>ctx,ctx,calls};
}
Deno.test('las capas guardan sólo el contrato permitido y rechazan geometría o referencias inseguras',async()=>{
 const {newLayer,validateScene}=await domain();const layer=newLayer('text',{text:'Hola',url:'https://example.test',color:'#ABCDEF'});
 const scene=validateScene({version:1,background:'#F1F4EF',elements:[{...layer,unknown:true}],unknown:true});
 a.equal(scene.background,'#f1f4ef');a.equal(scene.elements[0].color,'#abcdef');a.equal(scene.elements[0].lineHeight,1.22);a.equal(scene.unknown,undefined);a.equal(scene.elements[0].unknown,undefined);a.equal(scene.elements[0].url,undefined);
 for(const change of [{x:NaN},{x:-1},{width:19},{x:1000,width:100},{opacity:2},{fontSize:201},{fontFamily:'remote'},{text:'x'.repeat(4001)},{locked:'false'}])a.throws(()=>validateScene({...scene,elements:[{...layer,...change}]}));
 a.throws(()=>newLayer('photo',{photo_id:'https://example.test/photo.jpg'}));a.throws(()=>validateScene({...scene,elements:[layer,layer]}));a.throws(()=>validateScene({...scene,elements:Array.from({length:101},()=>newLayer('shape'))}));
});
Deno.test('selección usa la capa superior visible y desbloqueada y editar limita al lienzo',async()=>{
 const {newLayer,validateScene,hitLayer,transformLayer,moveLayer}=await domain();
 const bottom=newLayer('shape',{x:0,y:0,width:300,height:300}),top=newLayer('text',{x:0,y:0,width:200,height:200}),locked=newLayer('logo',{x:0,y:0,width:100,height:100,locked:true});const scene=validateScene({version:1,background:'#000000',elements:[bottom,top,locked]});
 a.equal(hitLayer(scene,50,50).id,top.id);a.equal(hitLayer({...scene,elements:[bottom,{...top,hidden:true},locked]},50,50).id,bottom.id);a.equal(hitLayer(scene,1000,1000),null);
 const moved=transformLayer(scene,top.id,{x:9999,y:-90,width:2000,height:4});a.deepEqual([moved.elements[1].x,moved.elements[1].y,moved.elements[1].width,moved.elements[1].height],[0,0,1080,20]);a.equal(scene.elements[1].width,200);
 a.deepEqual(transformLayer(scene,locked.id,{x:20}),scene);a.equal(moveLayer(scene,top.id,-1).elements[0].id,top.id);a.equal(moveLayer(scene,bottom.id,50).elements[2].id,bottom.id);
});
Deno.test('fotografías del diseño son únicas y no incluyen capas ocultas',async()=>{
 const {newLayer,scenePhotoIds}=await domain();const id=crypto.randomUUID(),hidden=crypto.randomUUID();
 const scene={version:1,background:'#ffffff',elements:[newLayer('photo',{photo_id:id}),newLayer('photo',{photo_id:id}),newLayer('photo',{photo_id:hidden,hidden:true})]};a.deepEqual(scenePhotoIds(scene),[id]);
});
Deno.test('render conserva orden, opacidad y fotografía completa sin recortar',async()=>{
 const {newLayer}=await domain();const {renderLayerScene}=await renderer();const photoId=crypto.randomUUID(),photo={naturalWidth:400,naturalHeight:200},logo={width:100,height:100};
 const scene={version:1,background:'#ffffff',elements:[newLayer('shape',{x:0,y:0,width:400,height:400,opacity:.4}),newLayer('photo',{photo_id:photoId,x:100,y:100,width:200,height:200,opacity:.7}),newLayer('logo',{x:10,y:20,width:50,height:50}),newLayer('text',{hidden:true,text:'Oculto'})]};const canvas=canvasFake();
 a.deepEqual(renderLayerScene(canvas,scene,{logo,photos:new Map([[photoId,photo]])}),{fits:true,missingPhoto:false,overflowIds:[]});a.equal(canvas.width,1080);a.equal(canvas.height,1440);
 a.deepEqual(canvas.calls.map(c=>c.op),['rect','rect','image','image']);a.deepEqual(canvas.calls[2].args,[photo,100,150,200,100]);a.equal(canvas.calls[1].opacity,.4);a.equal(canvas.calls[2].opacity,.7);a.equal(canvas.ctx.globalAlpha,1);
});
Deno.test('render detecta fotos ausentes y desborde sin truncar texto',async()=>{
 const {newLayer}=await domain();const {renderLayerScene}=await renderer();const text=newLayer('text',{text:'uno dos tres cuatro cinco seis',x:0,y:0,width:80,height:20,fontSize:20,lineHeight:1});const canvas=canvasFake();const scene={version:1,background:'#ffffff',elements:[text,newLayer('photo',{photo_id:crypto.randomUUID()})]};
 const result=renderLayerScene(canvas,scene);a.equal(result.fits,false);a.equal(result.missingPhoto,true);a.deepEqual(result.overflowIds,[text.id]);a.equal(canvas.calls.filter(c=>c.op==='text').map(c=>c.args[0]).join(' '),text.text);
});
Deno.test('render avisa cuando un carácter no cabe en el ancho de su caja',async()=>{
 const {newLayer}=await domain();const {renderLayerScene}=await renderer();
 for(const align of ['left','center','right','justify']){
  const text=newLayer('text',{text:'W',x:1060,y:0,width:20,height:300,fontSize:200,align}),canvas=canvasFake();
  const result=renderLayerScene(canvas,{version:1,background:'#ffffff',elements:[text]});
  a.equal(result.fits,false,`Debe detectar el desborde horizontal con alineación ${align}`);a.deepEqual(result.overflowIds,[text.id]);
  a.equal(canvas.calls.find(c=>c.op==='text').args[0],'W','El aviso conserva el texto completo');
 }
});
Deno.test('justifica líneas envueltas pero conserva la última línea de cada párrafo',async()=>{
 const {newLayer}=await domain();const {renderLayerScene}=await renderer();const canvas=canvasFake();const scene={version:1,background:'#ffffff',elements:[newLayer('text',{text:'aa bb cc dd\nee ff',x:10,y:10,width:80,height:100,fontSize:20,lineHeight:1,align:'justify'})]};renderLayerScene(canvas,scene);
 const text=canvas.calls.filter(c=>c.op==='text');a.deepEqual(text.map(c=>c.args),[['aa',10,10],['bb',40,10],['cc',70,10],['dd',10,30],['ee ff',10,50]]);
});
Deno.test('convierte plantillas existentes manteniendo contenido, fotografía y alineación',async()=>{
 const {legacyToScene}=await domain();const {layoutSlide}=await import('../src/slide-renderer.js');const canvas=canvasFake(),photoId=crypto.randomUUID();const slide={kind:'libre',theme:'claro',layout:'centrado',title:'Título original',body:'Contenido original',footer:'Pie original',photo_id:photoId};const layout=layoutSlide(canvas.ctx,slide);const scene=legacyToScene(slide,layout,{index:1,total:3});
 a.equal(scene.background,'#f1f4ef');a.ok(scene.elements.some(e=>e.type==='logo'));a.ok(scene.elements.some(e=>e.type==='photo'&&e.photo_id===photoId));a.ok(scene.elements.some(e=>e.text==='IASD Ozama'));a.ok(scene.elements.some(e=>e.text==='2 / 3'));
 for(const text of ['Título original','Contenido original','Pie original']){const e=scene.elements.find(e=>e.text===text);a.ok(e);a.equal(e.align,'center');a.ok(e.height>=e.fontSize*e.lineHeight);}
 a.equal(scene.elements.find(e=>e.text==='Título original').y,layout.titleY);const footer=scene.elements.find(e=>e.text==='Pie original');a.equal(footer.width,760);a.equal(footer.x,160);
});
