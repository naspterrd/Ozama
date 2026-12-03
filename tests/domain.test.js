import { strict as a } from 'node:assert';
import { ministryInput, filterMinistries, ministryStatus, friendlyError, makeSlug } from '../src/domain.js';
Deno.test('obligatorios y normalización sin cambiar nombres institucionales',()=>{
 a.throws(()=>ministryInput({name:'   '}),/nombre/i);
 a.throws(()=>ministryInput({name:'x'.repeat(151)}),/150/);
 a.deepEqual(ministryInput({name:'  Oración  ',description:' Equipo ',responsible_user_id:''}),{name:'Oración',description:'Equipo',responsible_user_id:null});
});
Deno.test('busca sin tildes y separa archivados de inactivos',()=>{
 const rows=[{name:'Oración',active:true,archived_at:null},{name:'Dorcas',active:false,archived_at:null},{name:'Antiguo',active:false,archived_at:'2026-01-01'}];
 a.equal(filterMinistries(rows,'oracion','todos').length,1);
 a.equal(filterMinistries(rows,'','inactivos').length,1);
 a.equal(filterMinistries(rows,'','archivados').length,1);
 a.equal(ministryStatus(rows[2]),'Archivado');
});
Deno.test('slug válido y único con nombres acentuados o sólo símbolos',()=>{
 const one=makeSlug('Oración / Familia');
 a.match(one,/^[a-z0-9]+(-[a-z0-9]+)*$/);a.notEqual(one,makeSlug('Oración / Familia'));
 a.match(makeSlug('***'),/^ministerio-/);
});
Deno.test('errores en español sin filtrar errores SQL internos',()=>{
 a.match(friendlyError({code:'invalid_credentials'}),/correo.*contraseña/i);
 a.match(friendlyError({code:'42501',message:'private.settings secret'}),/permiso/i);
 a.doesNotMatch(friendlyError({message:'sensitive SQL'}),/sensitive/);
});
