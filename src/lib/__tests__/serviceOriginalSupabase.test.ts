import {describe,it,expect,vi} from 'vitest';
import {webcrypto,createHash} from 'node:crypto';
import {creerServiceOriginalSupabase} from '../../../backend/supabase/server/serviceOriginalSupabase';
import {creerLecteurStorageVersion} from '../../../backend/supabase/server/lecteurStorageVersion';
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true});
const url='https://testprojet.supabase.co',app='https://app.example.invalid',id='11111111-1111-4111-8111-111111111111',request='22222222-2222-4222-8222-222222222222',object='33333333-3333-4333-8333-333333333333',doc='44444444-4444-4444-8444-444444444444',now=1800000000,key=`${id}/${request}/${object}`;
const jwt=['header',Buffer.from(JSON.stringify({iss:`${url}/auth/v1`,aud:'authenticated',sub:id,aal:'aal2',iat:now-10,exp:now+3600})).toString('base64url'),'signature'].join('.');
const json=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json'}});
describe('Assemblage service original',()=>{
 it('chaîne authentification distante, réservation, flux fiable et finalisation',async()=>{
  const calls:Array<{url:string;body:unknown}>=[];const transport:typeof fetch=async(input,init)=>{const u=String(input);calls.push({url:u,body:init?.body?JSON.parse(String(init.body)):null});
   if(u.endsWith('/auth/v1/user'))return json({id});if(u.endsWith('/rpc/fimaac_prepare_original_verification'))return json([{actor_id:id,request_id:request,object_key:key,size_bytes:1,expires_at:new Date((now+60)*1000).toISOString(),state:'pending'}]);
   if(u.endsWith('/rpc/fimaac_finish_verified_original'))return json(doc);return json({},404);};
  const lire=vi.fn(async(_key:string,_signal:AbortSignal)=>({objectId:object,version:'v1',size:1,stream:new ReadableStream<Uint8Array>({start(c){c.enqueue(new Uint8Array([7]));c.close();}})}));
  const route=creerServiceOriginalSupabase({url,clePublique:'sb_publishable_test',cleSecrete:'sb_secret_test',origine:app,lireVersionExacte:lire,transport,maintenant:()=>now*1000});
  const res=await route(new Request(`${app}/api/finaliser`,{method:'POST',headers:{authorization:`Bearer ${jwt}`,'content-type':'application/json',origin:app},body:JSON.stringify({request_id:request})}));
  expect(res.status).toBe(200);expect(await res.json()).toEqual({etat:'confirmee',documentId:doc});expect(lire.mock.calls[0][0]).toBe(key);
  expect(calls[1].body).toEqual({p_actor:id,p_request_id:request,p_aal:'aal2'});expect(calls[2].url.endsWith('/auth/v1/user')).toBe(true);expect((calls[3].body as Record<string,unknown>).p_sha256).toBe('\\x'+createHash('sha256').update(new Uint8Array([7])).digest('hex'));
 });
 it('refuse toute finalisation si la version change durant le flux Storage',async()=>{
  let infos=0,finalisations=0;const transport:typeof fetch=async(input)=>{const u=String(input);
   if(u.endsWith('/auth/v1/user'))return json({id});
   if(u.includes('/rpc/fimaac_prepare_original_verification'))return json([{actor_id:id,request_id:request,object_key:key,size_bytes:1,expires_at:new Date((now+60)*1000).toISOString(),state:'pending'}]);
   if(u.includes('/rpc/fimaac_finish_verified_original')){finalisations++;return json(doc);}
   if(u.includes('/info/authenticated/'))return json({id:object,name:key,bucket_id:'fimaac-originals',version:++infos===1?'v1':'v2',size:1,etag:'"etag"'});
   if(u.includes('/object/authenticated/'))return new Response(new Uint8Array([7]),{headers:{'content-length':'1',etag:'"etag"'}});
   return json({},404);
  };
  const lire=creerLecteurStorageVersion({url,cleSecrete:'sb_secret_test',protocoleVerifie:true,transport});
  const route=creerServiceOriginalSupabase({url,clePublique:'sb_publishable_test',cleSecrete:'sb_secret_test',origine:app,lireVersionExacte:lire,transport,maintenant:()=>now*1000});
  const res=await route(new Request(`${app}/api/finaliser`,{method:'POST',headers:{authorization:`Bearer ${jwt}`,'content-type':'application/json'},body:JSON.stringify({request_id:request})}));
  expect(res.status).toBe(202);expect(finalisations).toBe(0);expect(infos).toBe(2);
 });
 it('ne lit pas les octets quand Auth refuse le jeton',async()=>{
  const lire=vi.fn();const route=creerServiceOriginalSupabase({url,clePublique:'sb_publishable_test',cleSecrete:'sb_secret_test',origine:app,lireVersionExacte:lire,transport:async()=>json({},401),maintenant:()=>now*1000});
  const res=await route(new Request(`${app}/api/finaliser`,{method:'POST',headers:{authorization:`Bearer ${jwt}`,'content-type':'application/json'},body:JSON.stringify({request_id:request})}));expect(res.status).toBe(202);expect(lire).not.toHaveBeenCalled();
 });
});
