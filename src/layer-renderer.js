import {SCENE_WIDTH,SCENE_HEIGHT,validateScene} from './layers.js';
function wrappedLines(ctx,text,width){
 const lines=[];
 for(const paragraph of text.split('\n')){
  const first=lines.length;
  if(!paragraph.trim()){lines.push({text:'',last:true});continue;}
  let line='';
  for(const word of paragraph.trim().split(/\s+/)){
   if(ctx.measureText(word).width>width){
    if(line){lines.push({text:line,last:false});line='';}
    for(const character of word){if(line&&ctx.measureText(line+character).width>width){lines.push({text:line,last:false});line='';}line+=character;}
   }else if(ctx.measureText(line?`${line} ${word}`:word).width<=width)line=line?`${line} ${word}`:word;
   else{lines.push({text:line,last:false});line=word;}
  }
  if(line)lines.push({text:line,last:false});
  if(lines.length>first)lines[lines.length-1].last=true;
 }
 return lines;
}
function contain(ctx,image,layer){
 const width=image?.naturalWidth||image?.videoWidth||image?.width,height=image?.naturalHeight||image?.videoHeight||image?.height;
 if(!(width>0&&height>0))return false;
 const ratio=Math.min(layer.width/width,layer.height/height),drawWidth=width*ratio,drawHeight=height*ratio;
 ctx.drawImage(image,layer.x+(layer.width-drawWidth)/2,layer.y+(layer.height-drawHeight)/2,drawWidth,drawHeight);return true;
}
function drawText(ctx,layer){
 ctx.font=`${layer.italic?'italic ':''}${layer.weight} ${layer.fontSize}px ${layer.fontFamily}`;ctx.fillStyle=layer.color;ctx.textBaseline='top';ctx.textAlign='left';
 const lines=wrappedLines(ctx,layer.text,layer.width),lineHeight=layer.fontSize*layer.lineHeight;
 lines.forEach((line,index)=>{
  const y=layer.y+index*lineHeight;
  if(layer.align==='justify'&&!line.last&&line.text.includes(' ')){
   const words=line.text.split(' '),wordWidth=words.reduce((sum,word)=>sum+ctx.measureText(word).width,0),spacing=(layer.width-wordWidth)/(words.length-1);let x=layer.x;
   for(const word of words){ctx.fillText(word,x,y);x+=ctx.measureText(word).width+spacing;}
  }else{
   const width=ctx.measureText(line.text).width,x=layer.x+(layer.align==='center'?(layer.width-width)/2:layer.align==='right'?layer.width-width:0);ctx.fillText(line.text,x,y);
  }
 });
 return lines.length*lineHeight<=layer.height+.001&&lines.every(line=>ctx.measureText(line.text).width<=layer.width+.001);
}
export function renderLayerScene(canvas,scene,{logo=null,photos=new Map()}={}){
 const normalized=validateScene(scene);canvas.width=SCENE_WIDTH;canvas.height=SCENE_HEIGHT;const ctx=canvas.getContext('2d');if(!ctx)return {fits:false,missingPhoto:false,overflowIds:[]};
 const result={fits:true,missingPhoto:false,overflowIds:[]};ctx.save();ctx.globalAlpha=1;ctx.fillStyle=normalized.background;ctx.fillRect(0,0,SCENE_WIDTH,SCENE_HEIGHT);
 try{
  for(const layer of normalized.elements){
   if(layer.hidden)continue;
   ctx.save();ctx.globalAlpha=layer.opacity;
   try{
    if(layer.type==='shape'){ctx.fillStyle=layer.color;ctx.fillRect(layer.x,layer.y,layer.width,layer.height);}
    if(layer.type==='logo'&&logo)contain(ctx,logo,layer);
    if(layer.type==='photo'){
     const photo=typeof photos?.get==='function'?photos.get(layer.photo_id):photos?.[layer.photo_id];
     if(!contain(ctx,photo,layer)){result.fits=false;result.missingPhoto=true;}
    }
    if(layer.type==='text'&&!drawText(ctx,layer)){result.fits=false;result.overflowIds.push(layer.id);}
   }finally{ctx.restore();}
  }
 }finally{ctx.restore();}
 return result;
}
