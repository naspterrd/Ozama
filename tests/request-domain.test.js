import {strict as a} from 'node:assert';
import {activityPayload,parseFormToken,reviewTransition,requestLabel} from '../src/requests.js';
Deno.test('ruta pública lee token de fragmento, nunca de query',()=>{
 const token='a'.repeat(64);a.equal(parseFormToken('#solicitud='+token),token);
 a.equal(parseFormToken('#solicitud=bad'),'');a.equal(parseFormToken(''),null);
});
Deno.test('convierte fecha y hora de Santo Domingo y exige todos los datos',()=>{
 const values={title:' Culto ',date:'2027-01-02',time:'09:30',location:'Templo',contact_name:'Prueba',contact_email:'pilot@example.test'};
 a.equal(activityPayload(values).starts_at,'2027-01-02T09:30:00-04:00');
 a.equal(activityPayload(values).title,'Culto');
 a.throws(()=>activityPayload({...values,title:' '}),/actividad/i);
 a.throws(()=>activityPayload({...values,date:'2027-02-30'}),/fecha/i);
 a.throws(()=>activityPayload({...values,contact_email:'bad'}),/correo/i);
 a.throws(()=>activityPayload(values,['tema']),/tema/i);
});
Deno.test('revisión tiene transiciones válidas explícitas',()=>{
 a.equal(reviewTransition('pendiente','aprobada'),'aprobada');
 a.equal(reviewTransition('rechazada','pendiente'),'pendiente');
 a.throws(()=>reviewTransition('archivada','aprobada'));
 a.equal(requestLabel('rechazada'),'Rechazada');
});
