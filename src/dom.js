export function createDOM(document){
 const el=(tag,attrs={},...children)=>{
  const node=document.createElement(tag);
  for(const [key,value]of Object.entries(attrs)){
   if(key.startsWith('on'))node.addEventListener(key.slice(2).toLowerCase(),value);
   else if(key==='class')node.className=value;
   else if(key==='value')node.value=value;
   else if(value!==false&&value!==null&&value!==undefined)node.setAttribute(key,value===true?'':String(value));
  }
  for(const child of children.flat())if(child!==null&&child!==undefined)node.append(typeof child==='string'?document.createTextNode(child):child);
  return node;
 };
 return {el,button:(text,action,attrs={})=>el('button',{type:'button',onClick:action,...attrs},text)};
}
