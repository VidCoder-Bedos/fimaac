import {beforeEach,describe,expect,it,vi} from 'vitest';
import {creerAuthSupabase} from '../../../backend/supabase/client/auth';

const mock=vi.hoisted(()=>({client:null as unknown}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>mock.client}));
const factor={id:'33333333-3333-4333-8333-333333333333',status:'verified',factor_type:'totp',friendly_name:'Test'};
const utilisateur={id:'user',email:'test@example.invalid'};
function fixture(){
 let terminer!:(x:{error:null})=>void,demarrer!:()=>void;
 const commence=new Promise<void>(r=>{demarrer=r;});
 const challenge=vi.fn(()=>{demarrer();return new Promise<{error:null}>(r=>{terminer=r;});});
 const listFactors=vi.fn(async()=>({data:{all:[factor]},error:null}));
 const signOut=vi.fn(async()=>({error:null}));
 const mfa={challengeAndVerify:challenge,listFactors,getAuthenticatorAssuranceLevel:vi.fn(async()=>({data:{currentLevel:'aal2'},error:null})),enroll:vi.fn(async()=>({data:{id:factor.id,type:'totp',totp:{secret:'ABCDEFGHIJKLMNOP'}},error:null}))};
 mock.client={auth:{signInWithPassword:vi.fn(async()=>({data:{user:utilisateur,session:{}},error:null})),setSession:vi.fn(async()=>({data:{session:{}},error:null})),getUser:vi.fn(async()=>({data:{user:utilisateur},error:null})),mfa,signOut}};
 const auth=creerAuthSupabase('https://testprojet.supabase.co','sb_publishable_test_key');
 return {auth,mfa,signOut,commence,terminer:()=>terminer({error:null})};
}
beforeEach(()=>{mock.client=null;});
describe('Réponse MFA tardive après déconnexion',()=>{
 it('bloque les nouvelles sessions et demandes Auth jusqu’à la fin de toutes les déconnexions',async()=>{
  const f=fixture();const terminer:Array<(v:{error:null})=>void>=[];
  f.signOut.mockImplementation(()=>new Promise(r=>terminer.push(r)));
  const premiere=f.auth.deconnecter(),seconde=f.auth.deconnecter();expect(terminer).toHaveLength(2);
  const url='https://app.example.invalid/';
  expect(await f.auth.connecter('test@example.invalid','test')).toBe(false);
  expect(await f.auth.inscrire('test@example.invalid','motdepassevalide',url,'https://app.example.invalid')).toBe(false);
  expect(await f.auth.demanderRecuperation('test@example.invalid',url,'https://app.example.invalid')).toBe(false);
  expect(await f.auth.ouvrirRecuperation('token','refresh')).toEqual({ok:false});
  terminer[1]({error:null});expect(await seconde).toBe(true);
  expect(await f.auth.connecter('test@example.invalid','test')).toBe(false);
  terminer[0]({error:null});expect(await premiere).toBe(true);
  expect(await f.auth.connecter('test@example.invalid','test')).toBe(true);
 });
 it('libère le verrou après une erreur de déconnexion sans prétendre que la révocation a réussi',async()=>{
  const f=fixture();f.signOut.mockRejectedValueOnce(new Error('réseau'));
  expect(await f.auth.deconnecter()).toBe(false);
  expect(await f.auth.connecter('test@example.invalid','test')).toBe(true);
 });
 it('efface localement la session tardive après un défi de connexion',async()=>{
  const f=fixture();expect(await f.auth.connecter('test@example.invalid','test')).toBe(true);
  expect((await f.auth.preparerSecondFacteur()).ok).toBe(true);
  const pending=f.auth.confirmerSecondFacteur(factor.id,'123456');await f.commence;
  await f.auth.deconnecter();f.terminer();expect(await pending).toBe(false);
  expect(f.signOut).toHaveBeenCalledWith({scope:'local'});expect(await f.auth.dossiers()).toEqual({ok:false});
 });
 it('empêche une nouvelle connexion pendant le nettoyage tardif',async()=>{
  const f=fixture();let finirNettoyage!:()=>void,demarrerNettoyage!:()=>void;
  const nettoyageCommence=new Promise<void>(r=>{demarrerNettoyage=r;});
  f.signOut.mockImplementation(async (...args:unknown[])=>{
   if((args[0] as {scope?:string}|undefined)?.scope==='local') {demarrerNettoyage();await new Promise<void>(r=>{finirNettoyage=r;});}
   return {error:null};
  });
  expect(await f.auth.connecter('test@example.invalid','test')).toBe(true);await f.auth.preparerSecondFacteur();
  const pending=f.auth.confirmerSecondFacteur(factor.id,'123456');await f.commence;await f.auth.deconnecter();f.terminer();
  await nettoyageCommence;expect(await f.auth.connecter('autre@example.invalid','test')).toBe(false);
  expect(await f.auth.ouvrirRecuperation('token','refresh')).toEqual({ok:false});
  finirNettoyage();expect(await pending).toBe(false);expect(await f.auth.connecter('autre@example.invalid','test')).toBe(true);
  await f.auth.deconnecter();
 });
 it('efface localement la session tardive après un défi de récupération',async()=>{
  const f=fixture();expect((await f.auth.ouvrirRecuperation('jeton','refresh')).ok).toBe(true);
  const pending=f.auth.confirmerMfaRecuperation(factor.id,'123456');await f.commence;
  await f.auth.deconnecter();f.terminer();expect(await pending).toBe(false);
  expect(f.signOut).toHaveBeenCalledWith({scope:'local'});expect(await f.auth.terminerRecuperation('motdepassevalide')).toBe(false);
 });
 it('efface localement la session tardive après l’activation d’un facteur',async()=>{
  const f=fixture();f.mfa.listFactors.mockResolvedValue({data:{all:[]},error:null});
  expect(await f.auth.connecter('test@example.invalid','test')).toBe(true);expect((await f.auth.preparerSecondFacteur()).ok).toBe(true);
  expect((await f.auth.inscrireTotp()).ok).toBe(true);
  const pending=f.auth.confirmerInscriptionTotp('123456');await f.commence;
  await f.auth.deconnecter();f.terminer();expect(await pending).toBe('inconnu');
  expect(f.signOut).toHaveBeenCalledWith({scope:'local'});expect(await f.auth.dossiers()).toEqual({ok:false});
 });
});
