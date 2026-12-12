import { describe,it,expect,vi } from 'vitest';
import { createHash,webcrypto } from 'node:crypto';
import { finaliserOriginal } from '../../../backend/supabase/server/finaliserOriginal';
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true});
const actor='11111111-1111-4111-8111-111111111111',request='22222222-2222-4222-8222-222222222222',object='33333333-3333-4333-8333-333333333333',documentId='44444444-4444-4444-8444-444444444444';
const data=new TextEncoder().encode('original synthétique'), key=`${actor}/${request}/${object}`;
function setup(){
 const deps={verifierJeton:vi.fn(async()=>({actorId:actor,aal:'aal2' as 'aal1'|'aal2'})),lireReservation:vi.fn(async(_actorId:string,_requestId:string,_aal:'aal1'|'aal2',_signal:AbortSignal)=>({actorId:actor,requestId:request,objectKey:key,size:data.length,expiresAt:'2026-12-12T00:00:00Z',state:'pending' as 'pending'|'completed'})),lireVersionExacte:vi.fn(async(_key:string,_signal:AbortSignal)=>({objectId:object,version:'v1',size:data.length,stream:new ReadableStream<Uint8Array>({start(c){c.enqueue(data);c.close();}})})),finaliser:vi.fn(async(_args:unknown)=>documentId),maintenant:()=>Date.parse('2026-12-11T00:00:00Z')};return deps;
}
describe('Orchestration serveur de finalisation des originaux',()=>{
 it('utilise identité, réservation et octets de sources fiables, sans accepter de hash client',async()=>{
  const d=setup();expect(await finaliserOriginal('jeton',request,d)).toEqual({etat:'confirmee',documentId});
  const args=d.finaliser.mock.calls[0][0] as {sha256:Uint8Array;actorId:string;aal:string;version:string;size:number};
  expect(args.actorId).toBe(actor);expect(args.aal).toBe('aal2');expect(args.version).toBe('v1');expect(args.size).toBe(data.length);
  expect(Buffer.from(args.sha256).toString('hex')).toBe(createHash('sha256').update(data).digest('hex'));
  expect(d.lireReservation.mock.calls[0][0]).toBe(actor);expect(d.lireVersionExacte.mock.calls[0][0]).toBe(key);
 });
 it('refuse une identité ou réservation incohérente avant tout accès aux octets',async()=>{
  const d=setup();d.lireReservation.mockResolvedValueOnce({actorId:object,requestId:request,objectKey:key,size:data.length,expiresAt:'2026-12-12T00:00:00Z',state:'pending'});
  expect(await finaliserOriginal('jeton',request,d)).toEqual({etat:'non_confirmee'});expect(d.lireVersionExacte).not.toHaveBeenCalled();expect(d.finaliser).not.toHaveBeenCalled();
  expect(await finaliserOriginal('',request,d)).toEqual({etat:'non_confirmee'});expect(d.verifierJeton).toHaveBeenCalledTimes(1);
 });
 it('refuse une taille incorrecte, un flux tronqué ou une réservation expirée',async()=>{
  const d=setup();d.lireVersionExacte.mockResolvedValueOnce({objectId:object,version:'v1',size:data.length+1,stream:new ReadableStream({start(c){c.close();}})});
  expect(await finaliserOriginal('jeton',request,d)).toEqual({etat:'non_confirmee'});
  d.lireVersionExacte.mockResolvedValueOnce({objectId:object,version:'v1',size:data.length,stream:new ReadableStream({start(c){c.enqueue(data.slice(0,1));c.close();}})});
  expect(await finaliserOriginal('jeton',request,d)).toEqual({etat:'non_confirmee'});
  d.lireReservation.mockResolvedValueOnce({actorId:actor,requestId:request,objectKey:key,size:data.length,expiresAt:'2026-01-01T00:00:00Z',state:'pending'});
  expect(await finaliserOriginal('jeton',request,d)).toEqual({etat:'non_confirmee'});expect(d.finaliser).not.toHaveBeenCalled();
 });
 it('revérifie l’expiration après lecture et ne valide pas les octets arrivés trop tard',async()=>{
  const d=setup();let temps=0;d.maintenant=()=>++temps===1?Date.parse('2026-12-11T00:00:00Z'):Date.parse('2026-12-13T00:00:00Z');
  expect(await finaliserOriginal('jeton',request,d)).toEqual({etat:'non_confirmee'});expect(d.finaliser).not.toHaveBeenCalled();
 });
 it('revérifie l’identité et le niveau avant toute finalisation',async()=>{
  const d=setup();d.verifierJeton.mockResolvedValueOnce({actorId:actor,aal:'aal2'}).mockResolvedValueOnce({actorId:actor,aal:'aal1'});
  expect(await finaliserOriginal('jeton',request,d)).toEqual({etat:'non_confirmee'});expect(d.finaliser).not.toHaveBeenCalled();
 });
 it('rejoue une réservation terminée sans ignorer la vérification des octets',async()=>{
  const d=setup();d.lireReservation.mockResolvedValueOnce({actorId:actor,requestId:request,objectKey:key,size:data.length,expiresAt:'2026-01-01T00:00:00Z',state:'completed'});
  expect(await finaliserOriginal('jeton',request,d)).toEqual({etat:'confirmee',documentId});expect(d.lireVersionExacte).toHaveBeenCalledTimes(1);
 });
 it('ne présente pas une erreur, un identifiant invalide ou un délai comme un échec certain',async()=>{
  const d=setup();d.finaliser.mockRejectedValueOnce(new Error('réponse perdue'));expect(await finaliserOriginal('jeton',request,d)).toEqual({etat:'non_confirmee'});
  d.finaliser.mockResolvedValueOnce('invalide');expect(await finaliserOriginal('jeton',request,d)).toEqual({etat:'non_confirmee'});
  const attente=setup();attente.verifierJeton.mockImplementationOnce(()=>new Promise(()=>{}));expect(await finaliserOriginal('jeton',request,attente,{delaiMs:10})).toEqual({etat:'non_confirmee'});expect(attente.finaliser).not.toHaveBeenCalled();
 });
 it('traite une réponse perdue pendant la finalisation comme incertaine',async()=>{
  const d=setup();let finir!:(v:string)=>void;let signale!:()=>void;const commence=new Promise<void>(r=>{signale=r;});
  d.finaliser.mockImplementationOnce(()=>{signale();return new Promise(resolve=>{finir=resolve;});});
  const p=finaliserOriginal('jeton',request,d,{delaiMs:20});await commence;expect(await p).toEqual({etat:'non_confirmee'});expect(d.finaliser).toHaveBeenCalledOnce();
  finir(documentId);await Promise.resolve();expect(d.finaliser).toHaveBeenCalledOnce();
 });
 it('interdit la finalisation quand la vérification est annulée',async()=>{
  const d=setup();const controller=new AbortController();let rendre!:(v:Awaited<ReturnType<typeof d.verifierJeton>>)=>void;
  d.verifierJeton.mockImplementationOnce(()=>new Promise(resolve=>{rendre=resolve;}));const p=finaliserOriginal('jeton',request,d,{signal:controller.signal});controller.abort();
  expect(await p).toEqual({etat:'non_confirmee'});rendre({actorId:actor,aal:'aal2'});await Promise.resolve();expect(d.lireReservation).not.toHaveBeenCalled();expect(d.finaliser).not.toHaveBeenCalled();
 });
});
