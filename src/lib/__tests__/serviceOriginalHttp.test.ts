import {describe,it,expect} from 'vitest';
import {createServer,type Server} from 'node:http';
import {Readable} from 'node:stream';
import {webcrypto} from 'node:crypto';
import {creerRouteFinalisationOriginal} from '../../../backend/supabase/server/routeFinalisationOriginal';
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true});
const origin='https://app.example.invalid',actor='11111111-1111-4111-8111-111111111111',request='22222222-2222-4222-8222-222222222222',object='33333333-3333-4333-8333-333333333333',doc='44444444-4444-4444-8444-444444444444';
describe('HTTP local de la route préparatoire',()=>{
 it('traite une requête réseau synthétique sans exposer les données de contrôle',async()=>{
  const deps={verifierJeton:async()=>({actorId:actor,aal:'aal2' as const}),lireReservation:async()=>({actorId:actor,requestId:request,objectKey:`${actor}/${request}/${object}`,size:1,expiresAt:'2026-12-12T00:00:00Z',state:'pending' as const}),lireVersionExacte:async()=>({objectId:object,version:'v1',size:1,stream:new ReadableStream<Uint8Array>({start(c){c.enqueue(new Uint8Array([7]));c.close();}})}),finaliser:async()=>doc,maintenant:()=>Date.parse('2026-12-11T00:00:00Z')};
  const route=creerRouteFinalisationOriginal(deps,origin);let port=0;
  const server:Server=createServer(async(req,res)=>{try{const incoming=new Request(`http://127.0.0.1:${port}/api/finaliser`,{method:req.method,headers:req.headers as HeadersInit,body:Readable.toWeb(req) as ReadableStream<Uint8Array>,duplex:'half'} as RequestInit);const r=await route(incoming);res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));}catch{res.writeHead(500);res.end();}});
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const addr=server.address();if(!addr||typeof addr==='string')throw new Error('Port absent');port=addr.port;
  try{const r=await fetch(`http://127.0.0.1:${port}/api/finaliser`,{method:'POST',headers:{authorization:'Bearer jeton','content-type':'application/json',origin},body:JSON.stringify({request_id:request})});
   expect(r.status).toBe(200);expect(await r.json()).toEqual({etat:'confirmee',documentId:doc});expect(r.headers.get('cache-control')).toBe('no-store');
   const interdit=await fetch(`http://127.0.0.1:${port}/api/finaliser`,{method:'POST',headers:{authorization:'Bearer jeton','content-type':'application/json',origin:'https://autre.example.invalid'},body:JSON.stringify({request_id:request})});expect(interdit.status).toBe(403);
  }finally{await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
 });
});
