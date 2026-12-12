import {describe,it,expect,vi} from 'vitest';
import {webcrypto} from 'node:crypto';
import {creerRouteFinalisationOriginal} from '../../../backend/supabase/server/routeFinalisationOriginal';
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true});
const actor='11111111-1111-4111-8111-111111111111',request='22222222-2222-4222-8222-222222222222',object='33333333-3333-4333-8333-333333333333',doc='44444444-4444-4444-8444-444444444444',origin='https://fimaac.example.invalid';
function setup(){const d={verifierJeton:vi.fn(async()=>({actorId:actor,aal:'aal2' as const})),lireReservation:vi.fn(async()=>({actorId:actor,requestId:request,objectKey:`${actor}/${request}/${object}`,size:1,expiresAt:'2026-12-12T00:00:00Z',state:'pending' as const})),lireVersionExacte:vi.fn(async()=>({objectId:object,version:'v1',size:1,stream:new ReadableStream<Uint8Array>({start(c){c.enqueue(new Uint8Array([1]));c.close();}})})),finaliser:vi.fn(async()=>doc),maintenant:()=>Date.parse('2026-12-11T00:00:00Z')};return {d,route:creerRouteFinalisationOriginal(d,origin)};}
const req=(body:string,headers:Record<string,string>={})=>new Request(`${origin}/api/finaliser`,{method:'POST',headers:{authorization:'Bearer jeton','content-type':'application/json',origin,...headers},body});
describe('Route préparatoire finalisation original',()=>{
 it('accepte uniquement la clé de réservation et ne renvoie que le résultat confirmé',async()=>{const {route,d}=setup();const r=await route(req(JSON.stringify({request_id:request})));expect(r.status).toBe(200);expect(await r.json()).toEqual({etat:'confirmee',documentId:doc});expect(r.headers.get('cache-control')).toBe('no-store');expect(d.finaliser).toHaveBeenCalledOnce();});
 it('refuse les origines, méthodes et identités non autorisées sans contacter le service',async()=>{const {route,d}=setup();
  expect((await route(req('{}',{origin:'https://evil.example.invalid'}))).status).toBe(403);
  expect((await route(req('{}',{authorization:'Basic mauvaise'}))).status).toBe(401);
  expect((await route(new Request(`${origin}/api/finaliser`))).status).toBe(405);
  expect((await route(req('{}',{'content-type':'text/plain'}))).status).toBe(400);expect(d.verifierJeton).not.toHaveBeenCalled();
 });
 it('refuse données additionnelles, JSON invalide et corps volumineux',async()=>{const {route,d}=setup();
  expect((await route(req(JSON.stringify({request_id:request,actor_id:actor})))).status).toBe(400);
  expect((await route(req('{'))).status).toBe(400);expect((await route(req('x'.repeat(1025)))).status).toBe(413);
  expect((await route(req('{}',{'content-length':'1025'}))).status).toBe(413);expect(d.verifierJeton).not.toHaveBeenCalled();
 });
 it('ne confond pas une erreur du service avec une absence de document',async()=>{const {route,d}=setup();d.finaliser.mockRejectedValueOnce(new Error('réponse perdue'));const r=await route(req(JSON.stringify({request_id:request})));expect(r.status).toBe(202);expect(await r.json()).toEqual({etat:'non_confirmee'});});
 it('borne aussi les requêtes dont le corps reste ouvert',async()=>{
  const {d}=setup(),route=creerRouteFinalisationOriginal(d,origin,40,1);let annulations=0;
  const flux=new ReadableStream<Uint8Array>({pull(){return new Promise(()=>{});},cancel(){annulations++;}});
  const lente=new Request(`${origin}/api/finaliser`,{method:'POST',headers:{authorization:'Bearer jeton','content-type':'application/json'},body:flux,duplex:'half'} as RequestInit);
  const attente=route(lente);await Promise.resolve();expect((await route(req(JSON.stringify({request_id:request})))).status).toBe(503);
  expect((await attente).status).toBe(408);expect(annulations).toBe(1);
  expect((await route(req(JSON.stringify({request_id:request})))).status).toBe(200);
 });
 it('ne libère pas une place tant que le fournisseur ignore l’annulation',async()=>{
  const {d}=setup(),route=creerRouteFinalisationOriginal(d,origin,30,1);let finir!:(v:{actorId:string;aal:'aal2'})=>void;
  d.verifierJeton.mockImplementationOnce(()=>new Promise(resolve=>{finir=resolve;}));
  const reponse=await route(req(JSON.stringify({request_id:request})));expect(reponse.status).toBe(202);
  expect((await route(req(JSON.stringify({request_id:request})))).status).toBe(503);
  finir({actorId:actor,aal:'aal2'});await Promise.resolve();await Promise.resolve();await Promise.resolve();
  expect((await route(req(JSON.stringify({request_id:request})))).status).toBe(200);
 });
 it('libère le créneau après une erreur de corps',async()=>{
  const {d}=setup(),route=creerRouteFinalisationOriginal(d,origin,1000,1);
  expect((await route(req('{'))).status).toBe(400);expect((await route(req(JSON.stringify({request_id:request})))).status).toBe(200);
 });
 it('valide la configuration et refuse toute origine publique générique',()=>{const {d}=setup();for(const o of ['*','http://fimaac.example.invalid','https://fimaac.example.invalid/chemin'])expect(()=>creerRouteFinalisationOriginal(d,o)).toThrow();});
});
