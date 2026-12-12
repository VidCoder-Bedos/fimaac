import {describe,expect,it} from 'vitest';
import {creerAuthSupabase} from '../../../backend/supabase/client/auth';

const endpoint='https://testprojet.supabase.co',cle='sb_publishable_test_key';
const jwt=()=>[Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url'),Buffer.from(JSON.stringify({sub:'utilisateur',exp:Math.floor(Date.now()/1000)+3600,session_id:'s',aal:'aal1'})).toString('base64url'),'test'].join('.');
const user={id:'utilisateur',email:'test@example.invalid',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z',factors:[]};
const json=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json'}});

describe('Barrière Auth avant examen MFA',()=>{
 it('interdit tout accès aux données avant et pendant la vérification des facteurs',async()=>{
  let release!:(r:Response)=>void,commencer!:()=>void,appelsDonnees=0;
  const commence=new Promise<void>(r=>{commencer=r;});
  const transport:typeof fetch=async input=>{
   const url=String(input);
   if(url.includes('/token'))return json({access_token:jwt(),token_type:'bearer',expires_in:3600,refresh_token:'refresh',user});
   if(url.includes('/user')){commencer();return new Promise<Response>(r=>{release=r;});}
   if(url.includes('/rest/')){appelsDonnees++;return json([]);}
   return new Response(null,{status:204});
  };
  const auth=creerAuthSupabase(endpoint,cle,transport);
  expect(await auth.connecter('test@example.invalid','test')).toBe(true);
  expect(await auth.dossiers()).toEqual({ok:false});
  expect(auth.preparerOrganisation('11111111-1111-4111-8111-111111111111','Nom','TG')).toBeNull();
  const verification=auth.preparerSecondFacteur();await commence;
  expect(await auth.preparerSecondFacteur()).toEqual({ok:false});
  expect(await auth.dossiers()).toEqual({ok:false});expect(appelsDonnees).toBe(0);
  release(json(user));expect(await verification).toEqual({ok:true,facteurs:[]});
  expect((await auth.dossiers()).ok).toBe(true);expect(appelsDonnees).toBeGreaterThan(0);
  await auth.deconnecter();
 });
 it('refuse inscription et récupération pendant une session en attente de contrôle MFA',async()=>{
  const appels:string[]=[];
  const transport:typeof fetch=async input=>{
   const url=String(input);appels.push(url);
   if(url.includes('/token'))return json({access_token:jwt(),token_type:'bearer',expires_in:3600,refresh_token:'refresh',user});
   if(url.includes('/user'))return json(user);
   return new Response(null,{status:204});
  };
  const auth=creerAuthSupabase(endpoint,cle,transport);
  expect(await auth.connecter('test@example.invalid','test')).toBe(true);
  const avant=appels.length,origine='https://fimaac.example.invalid',redirect=origine+'/';
  expect(await auth.inscrire('autre@example.invalid','motdepassevalide123',redirect,origine)).toBe(false);
  expect(await auth.demanderRecuperation('autre@example.invalid',redirect,origine)).toBe(false);
  expect(await auth.ouvrirRecuperation(jwt(),'autre-refresh')).toEqual({ok:false});
  expect(appels).toHaveLength(avant);
  expect(await auth.preparerSecondFacteur()).toEqual({ok:true,facteurs:[]});
  await auth.deconnecter();
 });
 it('ne donne pas accès si la vérification échoue',async()=>{
  const transport:typeof fetch=async input=>String(input).includes('/token')?json({access_token:jwt(),token_type:'bearer',expires_in:3600,refresh_token:'refresh',user}):String(input).includes('/user')?json({message:'indisponible'},403):new Response(null,{status:204});
  const auth=creerAuthSupabase(endpoint,cle,transport);expect(await auth.connecter('test@example.invalid','test')).toBe(true);
  expect(await auth.preparerSecondFacteur()).toEqual({ok:false});expect(await auth.dossiers()).toEqual({ok:false});
  expect(await auth.preparerSecondFacteur()).toEqual({ok:false});await auth.deconnecter();
 });
 it('ignore une liste de facteurs reçue après déconnexion',async()=>{
  let release!:(r:Response)=>void,commencer!:()=>void;
  const commence=new Promise<void>(r=>{commencer=r;});
  const transport:typeof fetch=async input=>{
   if(String(input).includes('/token'))return json({access_token:jwt(),token_type:'bearer',expires_in:3600,refresh_token:'refresh',user});
   if(String(input).includes('/user')){commencer();return new Promise<Response>(r=>{release=r;});}
   return new Response(null,{status:204});
  };
  const auth=creerAuthSupabase(endpoint,cle,transport);expect(await auth.connecter('test@example.invalid','test')).toBe(true);
  const verification=auth.preparerSecondFacteur();await commence;await auth.deconnecter();release(json(user));
  expect(await verification).toEqual({ok:false});expect(await auth.dossiers()).toEqual({ok:false});
 });
});
