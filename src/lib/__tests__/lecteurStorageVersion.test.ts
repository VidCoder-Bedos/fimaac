import {describe,it,expect,vi} from 'vitest';
import {webcrypto,createHash} from 'node:crypto';
import {creerLecteurStorageVersion} from '../../../backend/supabase/server/lecteurStorageVersion';
import {verifierOriginal} from '../../../backend/supabase/server/verifierOriginal';
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true});
const url='https://testprojet.supabase.co',id='11111111-1111-4111-8111-111111111111',oid='33333333-3333-4333-8333-333333333333',key=`${id}/${id}/${oid}`,etag='"abcd-2"',bytes=new Uint8Array([1,2,3]);
const info=()=>({id:oid,name:key,bucket_id:'fimaac-originals',version:'v1',size:bytes.length,etag});
const json=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json'}});
const flux=(b=bytes,headers:Record<string,string>={})=>new Response(b,{status:200,headers:{etag,'content-length':String(b.length),...headers}});
function fixture(apres:unknown=info(),objet=()=>flux()){
 let infos=0;const requests:Array<{url:string;init:RequestInit|undefined}>=[];
 const transport:typeof fetch=async(input,init)=>{const u=String(input);requests.push({url:u,init});if(u.includes('/info/'))return json(++infos===1?info():apres);return objet();};
 return {requests,lire:creerLecteurStorageVersion({url,cleSecrete:'sb_secret_test',protocoleVerifie:true,transport})};
}
describe('Lecteur Storage versionné expérimental',()=>{
 it('vérifie version, ETag et taille avant et après lecture intégrale',async()=>{
  const f=fixture(),signal=new AbortController().signal;const r=await f.lire(key,signal);const v=await verifierOriginal({objectId:oid,version:'v1',size:3},r,{signal});
  expect(Buffer.from(v.sha256).toString('hex')).toBe(createHash('sha256').update(bytes).digest('hex'));expect(f.requests).toHaveLength(3);
  expect(f.requests[1].url).toContain('?versionId=v1');expect((f.requests[1].init?.headers as Record<string,string>)['if-match']).toBe(etag);expect(f.requests[1].init?.redirect).toBe('error');
 });
 it('refuse si la version, l’identité ou le contenu annoncé change pendant la lecture',async()=>{
  for(const apres of [{...info(),version:'v2'},{...info(),id:'44444444-4444-4444-8444-444444444444'},{...info(),etag:'"other"'}]){
   const f=fixture(apres),r=await f.lire(key,new AbortController().signal);await expect(verifierOriginal({objectId:oid,version:'v1',size:3},r)).rejects.toThrow();
  }
 });
 it('refuse les réponses partielles, compressées, sans ETag ou dont la longueur est fausse',async()=>{
  for(const make of [()=>new Response(bytes,{status:206}),()=>flux(bytes,{'content-encoding':'gzip'}),()=>flux(bytes,{etag:'"autre"'}),()=>flux(bytes,{'content-length':'10'})]){
   const f=fixture(info(),make);await expect(f.lire(key,new AbortController().signal)).rejects.toThrow();
  }
 });
 it('annule le corps des réponses info refusées',async()=>{
  const annuler=vi.fn();const transport:typeof fetch=async()=>new Response(new ReadableStream({cancel:annuler}),{status:403});
  const lire=creerLecteurStorageVersion({url,cleSecrete:'sb_secret_test',protocoleVerifie:true,transport});
  await expect(lire(key,new AbortController().signal)).rejects.toThrow();expect(annuler).toHaveBeenCalledOnce();
 });
 it('refuse réponses info invalides, clés détournées et protocoles non attestés',async()=>{
  const transport=vi.fn<typeof fetch>(async()=>json({...info(),name:'autre'}));const lire=creerLecteurStorageVersion({url,cleSecrete:'sb_secret_test',protocoleVerifie:true,transport});
  await expect(lire(key,new AbortController().signal)).rejects.toThrow();await expect(lire('../autre',new AbortController().signal)).rejects.toThrow();expect(transport).toHaveBeenCalledTimes(1);
  expect(()=>creerLecteurStorageVersion({url,cleSecrete:'sb_secret_test',protocoleVerifie:false})).toThrow();
  expect(()=>creerLecteurStorageVersion({url:'https://evil.supabase.co.evil.invalid',cleSecrete:'sb_secret_test',protocoleVerifie:true})).toThrow();
 });
});
