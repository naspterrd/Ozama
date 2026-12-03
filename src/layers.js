export const SCENE_WIDTH=1080,SCENE_HEIGHT=1440,MAX_LAYERS=100;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const hex=/^#[a-f0-9]{6}$/i;
const types=['text','logo','photo','shape'];
const palettes={petroleo:{background:'#143b45',ink:'#f6faf8',muted:'#c5dad7',accent:'#d9a553'},claro:{background:'#f1f4ef',ink:'#17343b',muted:'#465f62',accent:'#876122'},oscuro:{background:'#11252d',ink:'#f6faf8',muted:'#c5dad7',accent:'#d9a553'}};
const fail=message=>{throw new Error(message);};
const number=(value,min,max,label)=>typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max?value:fail(`${label} no válido.`);
const boolean=(value,label)=>typeof value==='boolean'?value:fail(`${label} no válido.`);
const color=value=>typeof value==='string'&&hex.test(value)?value.toLowerCase():fail('Elige un color de seis dígitos.');
const identifier=value=>typeof value==='string'&&uuid.test(value)?value.toLowerCase():fail('Cada capa necesita un identificador válido.');
const choice=(value,options,label)=>options.includes(value)?value:fail(`${label} no válido.`);
const string=(value,max,label)=>typeof value==='string'&&value.length<=max?value:fail(`${label} supera el tamaño permitido.`);
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
function normalizeLayer(value){
 if(!value||typeof value!=='object'||Array.isArray(value))fail('Capa no válida.');
 const type=choice(value.type,types,'Tipo de capa');
 const layer={id:identifier(value.id),type,name:string(value.name,80,'El nombre de capa'),x:number(value.x,0,SCENE_WIDTH,'Posición horizontal'),y:number(value.y,0,SCENE_HEIGHT,'Posición vertical'),width:number(value.width,20,SCENE_WIDTH,'Anchura'),height:number(value.height,20,SCENE_HEIGHT,'Altura'),opacity:number(value.opacity,0,1,'Opacidad'),locked:boolean(value.locked,'Bloqueo'),hidden:boolean(value.hidden,'Visibilidad')};
 if(layer.x+layer.width>SCENE_WIDTH||layer.y+layer.height>SCENE_HEIGHT)fail('La capa debe quedar dentro del lienzo.');
 if(type==='text')Object.assign(layer,{text:string(value.text,4000,'El texto'),fontSize:number(value.fontSize,12,200,'Tamaño de texto'),fontFamily:choice(value.fontFamily,['system-ui','serif','monospace'],'Fuente'),weight:choice(value.weight,['normal','bold'],'Peso de texto'),italic:boolean(value.italic,'Cursiva'),align:choice(value.align,['left','center','right','justify'],'Alineación'),color:color(value.color),lineHeight:number(value.lineHeight??1.22,1,2,'Interlineado')});
 if(type==='photo')layer.photo_id=identifier(value.photo_id);
 if(type==='shape')layer.color=color(value.color);
 return layer;
}
export function validateScene(value){
 if(!value||typeof value!=='object'||value.version!==1)fail('Versión del diseño no válida.');
 if(!Array.isArray(value.elements)||value.elements.length>MAX_LAYERS)fail('El diseño admite hasta 100 capas.');
 const ids=new Set(),elements=value.elements.map(item=>{const layer=normalizeLayer(item);if(ids.has(layer.id))fail('Cada capa necesita un identificador distinto.');ids.add(layer.id);return layer;});
 return {version:1,background:color(value.background),elements};
}
export function newLayer(type,extra={}){
 choice(type,types,'Tipo de capa');
 const defaults={text:{name:'Texto',x:96,y:300,width:888,height:180,text:'Escribe tu texto',fontSize:64,fontFamily:'system-ui',weight:'normal',italic:false,align:'left',color:'#f6faf8',lineHeight:1.22},logo:{name:'Logo original',x:96,y:88,width:96,height:96},photo:{name:'Fotografía',x:96,y:500,width:888,height:360},shape:{name:'Forma',x:96,y:300,width:300,height:200,color:'#d9a553'}};
 return normalizeLayer({...defaults[type],opacity:1,locked:false,hidden:false,...extra,id:extra.id??crypto.randomUUID(),type});
}
export function hitLayer(scene,x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y))return null;
 for(let i=scene.elements.length-1;i>=0;i--){const layer=scene.elements[i];if(!layer.hidden&&!layer.locked&&x>=layer.x&&y>=layer.y&&x<=layer.x+layer.width&&y<=layer.y+layer.height)return layer;}
 return null;
}
export function moveLayer(scene,id,delta){
 const next=validateScene(scene),from=next.elements.findIndex(layer=>layer.id===id);
 if(from<0||!Number.isInteger(delta))return next;
 const to=clamp(from+delta,0,next.elements.length-1);const [layer]=next.elements.splice(from,1);next.elements.splice(to,0,layer);return next;
}
export function transformLayer(scene,id,patch){
 const next=validateScene(scene),index=next.elements.findIndex(layer=>layer.id===id);if(index<0||next.elements[index].locked)return next;
 if(!patch||typeof patch!=='object'||Array.isArray(patch))fail('Cambio de capa no válido.');
 const current=next.elements[index],candidate={...current,...patch,id:current.id,type:current.type};
 for(const key of ['x','y','width','height'])if(typeof candidate[key]!=='number'||!Number.isFinite(candidate[key]))fail('Dimensiones de capa no válidas.');
 candidate.width=clamp(candidate.width,20,SCENE_WIDTH);candidate.height=clamp(candidate.height,20,SCENE_HEIGHT);candidate.x=clamp(candidate.x,0,SCENE_WIDTH-candidate.width);candidate.y=clamp(candidate.y,0,SCENE_HEIGHT-candidate.height);
 next.elements[index]=normalizeLayer(candidate);return next;
}
export function scenePhotoIds(scene){return [...new Set(scene.elements.filter(layer=>layer.type==='photo'&&!layer.hidden).map(layer=>layer.photo_id))];}
export function legacyToScene(slide,layout,{index=0,total=1}={}){
 if(!layout?.title||!layout?.body||!layout?.footer)fail('Calcula la distribución antes de convertir el diseño.');
 const colors=palettes[slide.theme]||palettes.petroleo,elements=[];
 const add=(type,props)=>elements.push(newLayer(type,props));
 const text=(name,value,block,x,y,width,height,align=layout.align||'left',color=colors.muted)=>add('text',{name,text:String(value||''),x,y,width,height:clamp(height,20,SCENE_HEIGHT-y),fontSize:block.size,fontFamily:'system-ui',weight:Number(block.weight)>=600?'bold':'normal',italic:false,align,color,lineHeight:block.lineHeight/block.size});
 if(slide.theme==='claro')add('shape',{name:'Fondo del logo',x:86,y:78,width:116,height:116,color:palettes.petroleo.background});
 add('logo',{});
 text('Nombre institucional','IASD Ozama',{size:27,weight:600,lineHeight:32.94},222,122,762,34,'left',colors.ink);
 add('shape',{name:'Acento',x:96,y:244,width:110,height:20,color:colors.accent});
 text('Título',slide.title,layout.title,96,layout.titleY,888,Math.max(layout.title.height+1,layout.photoRect?layout.photoRect.y-layout.titleY-20:layout.bodyY-layout.titleY-24),layout.align,colors.ink);
 if(slide.photo_id&&layout.photoRect)add('photo',{name:'Fotografía',photo_id:slide.photo_id,...layout.photoRect});
 const bodyY=clamp(layout.bodyY,0,SCENE_HEIGHT-20);
 text('Contenido',slide.body,layout.body,96,bodyY,888,Math.max(layout.body.height+1,1230-bodyY));
 text('Pie',slide.footer,layout.footer,layout.align==='center'?160:96,1320,760,Math.max(layout.footer.height+1,90));
 text('Número de diapositiva',`${index+1} / ${total}`,{size:24,weight:500,lineHeight:29.28},96,1380,888,30,'right');
 return validateScene({version:1,background:colors.background,elements});
}
