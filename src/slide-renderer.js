import {renderLayerScene} from './layer-renderer.js';
export const SLIDE_WIDTH=1080,SLIDE_HEIGHT=1440;
const palettes={petroleo:{background:'#143b45',ink:'#f6faf8',muted:'#c5dad7',accent:'#d9a553'},claro:{background:'#f1f4ef',ink:'#17343b',muted:'#465f62',accent:'#876122'},oscuro:{background:'#11252d',ink:'#f6faf8',muted:'#c5dad7',accent:'#d9a553'}};
function wrap(ctx,text,width){
 const lines=[];
 for(const paragraph of String(text).split('\n')){
  if(!paragraph.trim()){lines.push('');continue;}let line='';
  for(const word of paragraph.trim().split(/\s+/)){
   if(ctx.measureText(word).width>width){if(line){lines.push(line);line='';}for(const ch of word){if(ctx.measureText(line+ch).width>width&&line){lines.push(line);line='';}line+=ch;}}
   else if(ctx.measureText(line?line+' '+word:word).width<=width)line=line?line+' '+word:word;
   else{lines.push(line);line=word;}
  }if(line)lines.push(line);
 }return lines;
}
function fit(ctx,text,{max,min,width,height,weight}){
 for(let size=max;size>=min;size=size===min?min-1:Math.max(min,size-2)){ctx.font=`${weight} ${size}px system-ui, sans-serif`;const lines=wrap(ctx,text,width),lineHeight=size*1.22;if(lines.length*lineHeight<=height)return {size,lines,lineHeight,height:lines.length*lineHeight,fits:true,weight};}
 ctx.font=`${weight} ${min}px system-ui, sans-serif`;const lines=wrap(ctx,text,width);return {size:min,lines,lineHeight:min*1.22,height:lines.length*min*1.22,fits:false,weight};
}
export function layoutSlide(ctx,slide){
 const hasPhoto=!!slide.photo_id||slide.layout==='retrato';
 const width=888,titleY=hasPhoto?290:slide.kind==='portada'?360:slide.kind==='cierre'?440:300;
 const title=fit(ctx,slide.title,{max:hasPhoto?72:slide.kind==='portada'||slide.kind==='cierre'?100:82,min:hasPhoto?40:48,width,height:hasPhoto?190:410,weight:700});
 const photoRect=hasPhoto?{x:96,y:titleY+title.height+36,width:888,height:360}:null;
 const bodyY=photoRect?photoRect.y+photoRect.height+42:titleY+title.height+54;
 const body=fit(ctx,slide.body||'',{max:hasPhoto?38:46,min:28,width,height:Math.max(80,1210-bodyY),weight:400});
 const footer=fit(ctx,slide.footer||'',{max:27,min:22,width:760,height:90,weight:500});
 return {fits:title.fits&&body.fits&&footer.fits&&bodyY+body.height<=1230,title,body,footer,titleY,bodyY,photoRect,align:slide.layout==='centrado'?'center':'left'};
}
export function renderSlide(canvas,slide,{logo=null,photo=null,photos=new Map(),index=0,total=1}={}){
 if(slide.scene)return renderLayerScene(canvas,slide.scene,{logo,photos});
 canvas.width=SLIDE_WIDTH;canvas.height=SLIDE_HEIGHT;const ctx=canvas.getContext('2d');if(!ctx)return null;
 const colors=palettes[slide.theme]||palettes.petroleo;ctx.fillStyle=colors.background;ctx.fillRect(0,0,SLIDE_WIDTH,SLIDE_HEIGHT);ctx.textBaseline='top';
 if(slide.theme==='claro'){ctx.fillStyle=palettes.petroleo.background;ctx.fillRect(86,78,116,116);}
 if(logo)ctx.drawImage(logo,96,88,96,96);
 ctx.font='600 27px system-ui, sans-serif';ctx.fillStyle=colors.ink;ctx.fillText('IASD Ozama',222,122);
 ctx.fillStyle=colors.accent;ctx.fillRect(96,244,110,6);
 const layout=layoutSlide(ctx,slide);
 const draw=(block,y,color)=>{ctx.font=`${block.weight} ${block.size}px system-ui, sans-serif`;ctx.fillStyle=color;ctx.textAlign=layout.align;block.lines.forEach((line,i)=>ctx.fillText(line,layout.align==='center'?540:96,y+i*block.lineHeight));ctx.textAlign='left';};
 draw(layout.title,layout.titleY,colors.ink);
 if(layout.photoRect){const r=layout.photoRect;ctx.fillStyle=colors.background;ctx.fillRect(r.x,r.y,r.width,r.height);
  if(photo){const ratio=Math.min(r.width/photo.naturalWidth,r.height/photo.naturalHeight),width=photo.naturalWidth*ratio,height=photo.naturalHeight*ratio;ctx.drawImage(photo,r.x+(r.width-width)/2,r.y+(r.height-height)/2,width,height);}
  else {layout.fits=false;layout.missingPhoto=true;ctx.fillStyle=colors.muted;ctx.font='400 30px system-ui, sans-serif';ctx.fillText('Selecciona o carga una fotografía',r.x,r.y+160);}
 }
 if(layout.fits)draw(layout.body,layout.bodyY,colors.muted);
 ctx.strokeStyle=colors.muted;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(96,1290);ctx.lineTo(984,1290);ctx.stroke();draw(layout.footer,1320,colors.muted);
 ctx.font='500 24px system-ui, sans-serif';ctx.textAlign='right';ctx.fillStyle=colors.muted;ctx.fillText(`${index+1} / ${total}`,984,1380);ctx.textAlign='left';
 return layout;
}
