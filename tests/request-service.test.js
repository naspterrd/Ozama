import {strict as a} from 'node:assert';
import {createService} from '../src/service.js';
Deno.test('normaliza una revisión devuelta como fila compuesta por PostgREST',async()=>{
 const row={id:'r',status:'aprobada'};const service=createService({rpc:async(name,args)=>{a.equal(name,'review_request');a.equal(args.p_expected_status,'pendiente');return {data:[row],error:null};}});
 a.deepEqual(await service.reviewRequest('r','aprobada','pendiente'),row);
});
