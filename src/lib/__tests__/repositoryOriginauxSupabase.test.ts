import {describe,it,expect,vi} from 'vitest';
import {creerRepositoryOriginauxSupabase} from '../../../backend/supabase/server/repositoryOriginauxSupabase';
const url='https://testprojet.supabase.co',id='11111111-1111-4111-8111-111111111111',key=`${id}/${id}/${id}`,secret='sb_secret_test_only';
const json=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json'}});
describe('Repository serveur des originaux',()=>{
 it('utilise les RPC privilégiées avec AAL et empreinte binaire explicites',async()=>{
  const requetes:Array<{url:string;body:unknown}>=[];
  const transport:typeof fetch=async(input,init)=>{const u=String(input);requetes.push({url:u,body:JSON.parse(String(init?.body))});if(u.includes('prepare_original'))return json([{actor_id:id,request_id:id,object_key:key,size_bytes:1,expires_at:'2026-12-12T00:00:00Z',state:'pending'}]);return json(id);};
  const repo=creerRepositoryOriginauxSupabase({url,cleSecrete:secret,transport});const signal=new AbortController().signal;
  expect(await repo.lireReservation(id,id,'aal2',signal)).toEqual({actorId:id,requestId:id,objectKey:key,size:1,expiresAt:'2026-12-12T00:00:00Z',state:'pending'});
  expect(requetes[0].body).toEqual({p_actor:id,p_request_id:id,p_aal:'aal2'});
  expect(await repo.finaliser({actorId:id,requestId:id,aal:'aal2',objectId:id,version:'v1',size:1,sha256:new Uint8Array(32).fill(1)},signal)).toBe(id);
  expect(requetes[1].body).toEqual({p_actor:id,p_request_id:id,p_aal:'aal2',p_object_id:id,p_version:'v1',p_size:1,p_sha256:'\\x'+'01'.repeat(32)});
 });
 it('ne transforme pas refus, réponse incohérente ou annulation en succès',async()=>{
  const transport=vi.fn<typeof fetch>(async()=>json([{size_bytes:'1'}]));const repo=creerRepositoryOriginauxSupabase({url,cleSecrete:secret,transport});const signal=new AbortController().signal;
  expect(await repo.lireReservation(id,id,'aal1',signal)).toBeNull();transport.mockResolvedValueOnce(json({message:'refus'},403));
  expect(await repo.finaliser({actorId:id,requestId:id,aal:'aal1',objectId:id,version:'v',size:1,sha256:new Uint8Array(32)},signal)).toBeNull();
  const c=new AbortController();c.abort();expect(await repo.lireReservation(id,id,'aal1',c.signal)).toBeNull();expect(transport).toHaveBeenCalledTimes(2);
 });
 it('refuse les hôtes non fiables et les clés non secrètes',()=>{expect(()=>creerRepositoryOriginauxSupabase({url:'https://testprojet.supabase.co.evil.invalid',cleSecrete:secret})).toThrow();expect(()=>creerRepositoryOriginauxSupabase({url,cleSecrete:'sb_publishable_test'})).toThrow();});
});
