import {strict as a} from 'node:assert';
import {newSlide,validateCarousel,moveSlide,duplicateSlide,slideFromRequest} from '../src/carousels.js';
import {layoutSlide} from '../src/slide-renderer.js';
Deno.test('añade diapositivas con identidad independiente y conserva orden sin cantidad fija',()=>{
 const slides=Array.from({length:17},()=>newSlide());a.equal(new Set(slides.map(s=>s.id)).size,17);
 const ordered=moveSlide(slides,slides[16].id,-1);a.equal(ordered[15].id,slides[16].id);
 const copied=duplicateSlide(ordered,ordered[0].id);a.equal(copied.length,18);a.notEqual(copied[0].id,copied[1].id);
 const doc=validateCarousel({id:crypto.randomUUID(),title:' Agenda ',slides:copied});a.equal(doc.title,'Agenda');a.equal(doc.slides.length,18);
 a.throws(()=>validateCarousel({...doc,slides:[]}),/diapositiva/i);
 a.throws(()=>validateCarousel({...doc,slides:[doc.slides[0],doc.slides[0]]}),/identificador/i);
});
Deno.test('copiar actividad aprobada excluye datos privados de contacto',()=>{
 const slide=slideFromRequest({status:'aprobada',payload:{title:'Culto',starts_at:'2027-01-02T09:30:00-04:00',location:'Templo',contact_name:'Nombre privado',contact_email:'private@example.test'}},'Escuela Sabática');
 a.equal(slide.kind,'actividad');a.match(slide.body,/Templo/);a.doesNotMatch(JSON.stringify(slide),/private@example|Nombre privado/);
 a.throws(()=>slideFromRequest({status:'pendiente',payload:{}},''));
});
Deno.test('el render avisa de texto excedido y no lo recorta',()=>{
 const ctx={font:'',measureText(text){return {width:[...text].length*Number(this.font.match(/(\d+)px/)[1])*.54};}};
 const normal=layoutSlide(ctx,{...newSlide(),title:'Agenda de la semana',body:'Miércoles de oración\n7:00 p. m.'});a.ok(normal.fits);
 const overflow=layoutSlide(ctx,{...newSlide(),body:'Palabras extensas '.repeat(200)});a.equal(overflow.fits,false);
});

Deno.test('el ZIP contiene cada PNG en el orden de exportación',async()=>{
 const {packSlides}=await import('../src/carousel-export.js');const {unzipSync}=await import('fflate');
 const entries=[{name:'01-portada.png',bytes:new Uint8Array([137,80,78,71])},{name:'02-libre.png',bytes:new Uint8Array([1,2,3])}];
 const unpacked=unzipSync(packSlides(entries));a.deepEqual(Object.keys(unpacked),entries.map(f=>f.name));
 for(const entry of entries)a.deepEqual(unpacked[entry.name],entry.bytes);
});

Deno.test('ajusta el pie también al tamaño mínimo permitido',()=>{
 const ctx={font:'',measureText(text){return {width:[...text].length*Number(this.font.match(/(\d+)px/)[1])*.54};}};
 const result=layoutSlide(ctx,{...newSlide(),footer:'Palabra '.repeat(22)});
 a.equal(result.footer.size,22);a.equal(result.footer.fits,true);a.ok(result.footer.height<=90);
});

Deno.test('conserva la fotografía y plantilla elegida; rechaza referencias inválidas',()=>{
 const photo=crypto.randomUUID();const source={id:crypto.randomUUID(),title:'Agenda',slides:[{...newSlide(),photo_id:photo,layout:'retrato'}]};
 const saved=validateCarousel(source);a.equal(saved.slides[0].photo_id,photo);a.equal(saved.slides[0].layout,'retrato');
 a.throws(()=>validateCarousel({...source,slides:[{...source.slides[0],photo_id:'https://example.test/foto.jpg'}]}));
 a.throws(()=>validateCarousel({...source,slides:[{...source.slides[0],layout:'desconocida'}]}));
});
Deno.test('la plantilla de fotografía reserva espacio y centra mantiene su alineación',()=>{
 const ctx={font:'',measureText(text){return {width:[...text].length*Number(this.font.match(/(\d+)px/)[1])*.54};}};
 const photo=layoutSlide(ctx,{...newSlide(),layout:'retrato',photo_id:crypto.randomUUID()});a.ok(photo.photoRect);a.ok(photo.bodyY>=photo.photoRect.y+photo.photoRect.height);a.ok(photo.fits);
 a.equal(layoutSlide(ctx,{...newSlide(),layout:'centrado'}).align,'center');
});
