import {describe,it,expect,vi} from 'vitest';
import {creerVerificateurJetonSupabase} from '../../../backend/supabase/server/verifierJetonSupabase';
const url='https://testprojet.supabase.co',id='11111111-1111-4111-8111-111111111111',now=1800000000;
const claims={iss:`${url}/auth/v1`,aud:'authenticated',sub:id,aal:'aal2',iat:now-10,exp:now+3600};
const token=(c:unknown=claims)=>['header',Buffer.from(JSON.stringify(c)).toString('base64url'),'signature'].join('.');
const json=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json'}});
const signal=()=>new AbortController().signal;
describe('Vérification serveur Auth Supabase',()=>{
 it('vérifie à distance le jeton exact puis exige concordance des assertions',async()=>{
  const transport=vi.fn<typeof fetch>(async()=>json({id}));const verifier=creerVerificateurJetonSupabase({url,clePublique:'sb_publishable_test',transport,maintenant:()=>now*1000});
  expect(await verifier(token(),signal())).toEqual({actorId:id,aal:'aal2'});const [cible,options]=transport.mock.calls[0];expect(cible).toBe(`${url}/auth/v1/user`);expect((options?.headers as Record<string,string>).authorization).toBe(`Bearer ${token()}`);expect(options?.redirect).toBe('error');
 });
 it('refuse signature rejetée ou sujet différent, même avec assertions plausibles',async()=>{
  const transport=vi.fn<typeof fetch>(async()=>json({message:'refus'},401));const verifier=creerVerificateurJetonSupabase({url,clePublique:'sb_publishable_test',transport,maintenant:()=>now*1000});
  expect(await verifier(token(),signal())).toBeNull();transport.mockResolvedValueOnce(json({id:'22222222-2222-4222-8222-222222222222'}));expect(await verifier(token(),signal())).toBeNull();
 });
 it('rejette audience, émetteur, dates, AAL et JWT malformés avant réseau',async()=>{
  const transport=vi.fn<typeof fetch>(async()=>json({id}));const verifier=creerVerificateurJetonSupabase({url,clePublique:'sb_publishable_test',transport,maintenant:()=>now*1000});
  for(const c of [{...claims,exp:now},{...claims,iat:now+61},{...claims,nbf:now+1},{...claims,aud:'anon'},{...claims,iss:'https://evil.example.invalid'},{...claims,aal:'aal3'},{...claims,sub:'invalide'}])expect(await verifier(token(c),signal())).toBeNull();
  expect(await verifier('x.y.z',signal())).toBeNull();expect(transport).not.toHaveBeenCalled();
 });
 it('refuse les erreurs réseau, réponses volumineuses et annulations',async()=>{
  const transport=vi.fn<typeof fetch>(async()=>new Response('x'.repeat(32769)));const verifier=creerVerificateurJetonSupabase({url,clePublique:'sb_publishable_test',transport,maintenant:()=>now*1000});
  expect(await verifier(token(),signal())).toBeNull();transport.mockRejectedValueOnce(new Error('erreur'));expect(await verifier(token(),signal())).toBeNull();const a=new AbortController();a.abort();expect(await verifier(token(),a.signal)).toBeNull();
 });
 it('rejette un jeton expiré pendant la réponse Auth et ferme les réponses refusées',async()=>{
  let temps=now*1000;const annuler=vi.fn();
  const transport=vi.fn<typeof fetch>(async()=>{temps=(now+3600)*1000;return json({id});});
  const verifier=creerVerificateurJetonSupabase({url,clePublique:'sb_publishable_test',transport,maintenant:()=>temps});
  expect(await verifier(token(),signal())).toBeNull();
  temps=now*1000;transport.mockResolvedValueOnce(new Response(new ReadableStream({cancel:annuler}),{status:401}));
  expect(await verifier(token(),signal())).toBeNull();expect(annuler).toHaveBeenCalledOnce();
 });
 it('refuse les destinations et clés non publiques',()=>{for(const c of [{url:'http://testprojet.supabase.co',clePublique:'sb_publishable_test'},{url:'https://testprojet.supabase.co.evil.invalid',clePublique:'sb_publishable_test'},{url,clePublique:'sb_secret_test'}])expect(()=>creerVerificateurJetonSupabase(c)).toThrow();});
});
