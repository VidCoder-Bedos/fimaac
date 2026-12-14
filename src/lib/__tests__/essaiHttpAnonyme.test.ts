import {describe,it,expect,vi} from 'vitest';
import {spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import type {AddressInfo} from 'node:net';
import {essayerHttpAnonyme} from '../../../scripts/lib/essai-http-anonyme.mjs';
const projet='abcdefghijklmnopqrst', clePubliable='sb_publishable_fictive_test', confirmation=projet, autorisation='LECTURE_SEULE_SANS_DONNEES';
const options={projet,clePubliable,confirmation,autorisation};
function fixture(config:{ouverte?:boolean;loginAccepte?:boolean;positif?:number;unknown?:boolean;redirection?:boolean}={}) {
 const appels:string[]=[];
 const transport:typeof fetch=async(input,init)=>{
  const url=new URL(String(input));appels.push(url.pathname+url.search);
  expect(url.origin).toBe(`https://${projet}.supabase.co`);expect(init?.method).toBe('GET');expect(init?.redirect).toBe('error');
  expect(init?.credentials).toBe('omit');expect(init?.body).toBeUndefined();expect(init?.headers).toEqual({apikey:clePubliable,accept:'application/json'});
  if(config.redirection)return {status:200,redirected:true,body:null} as Response;
  if(url.pathname==='/rest/v1/')return new Response('schema à ignorer',{status:config.positif??200});
  if(url.pathname==='/auth/v1/user')return new Response('sensible à ignorer',{status:config.loginAccepte?200:401});
  expect(url.search).toBe('?select=*&limit=0');return new Response('ne pas lire ni afficher',{status:config.ouverte?200:config.unknown?404:403});
 };
 return {transport,appels};
}
describe('Diagnostic HTTP anonyme en lecture seule',()=>{
 it('utilise un contrôle positif et ne demande jamais de lignes',async()=>{
  const f=fixture();const result=await essayerHttpAnonyme({...options,transport:f.transport});
  expect(result).toEqual({ok:true,etape:'termine',refuses:14});expect(f.appels).toHaveLength(16);expect(JSON.stringify(result)).not.toContain(clePubliable);
 });
 it('refuse le contrôle positif manquant, une session anonyme acceptée ou une table ouverte',async()=>{
  let f=fixture({positif:401});expect(await essayerHttpAnonyme({...options,transport:f.transport})).toMatchObject({ok:false,etape:'controle_positif',refuses:0});expect(f.appels).toHaveLength(1);
  f=fixture({loginAccepte:true});expect(await essayerHttpAnonyme({...options,transport:f.transport})).toMatchObject({ok:false,etape:'auth_sans_session'});
  f=fixture({ouverte:true});expect(await essayerHttpAnonyme({...options,transport:f.transport})).toMatchObject({ok:false,etape:'tables',refuses:0});
 });
 it('traite 404 et redirections comme non concluants, pas comme refus prouvés',async()=>{
  let f=fixture({unknown:true});expect((await essayerHttpAnonyme({...options,transport:f.transport})).ok).toBe(false);
  f=fixture({redirection:true});expect(await essayerHttpAnonyme({...options,transport:f.transport})).toMatchObject({ok:false,etape:'inconnu_ou_reseau'});
 });
 it('n’affiche ni clé ni réponse ni erreur réseau',async()=>{
  const transport:typeof fetch=async()=>{throw new Error(clePubliable+' corps sensible')};const result=await essayerHttpAnonyme({...options,transport});
  expect(result).toEqual({ok:false,etape:'inconnu_ou_reseau',refuses:0});expect(JSON.stringify(result)).not.toContain(clePubliable);
 });
 it('borne aussi un transport ignorant le signal',async()=>{
  const transport:typeof fetch=()=>new Promise(()=>{});const result=await essayerHttpAnonyme({...options,transport,timeoutMs:10,totalMs:20});
  expect(result).toEqual({ok:false,etape:'inconnu_ou_reseau',refuses:0});
 });
 it('annule le corps si le transport renvoie une réponse après expiration',async()=>{
  let livrer!:(r:Response)=>void, fini!:()=>void;const annulation=new Promise<void>(r=>{fini=r;});
  const annuler=vi.fn(()=>fini());const transport:typeof fetch=()=>new Promise(resolve=>{livrer=resolve;});
  const resultat=await essayerHttpAnonyme({...options,transport,timeoutMs:5,totalMs:20});expect(resultat.ok).toBe(false);
  livrer(new Response(new ReadableStream({cancel:annuler}),{status:200}));await annulation;expect(annuler).toHaveBeenCalledOnce();
 });
 it('exerce aussi des réponses HTTP locales éphémères, sans service distant',async()=>{
  let appels=0;const serveur=createServer((req,res)=>{appels++;if(req.method!=='GET'||req.headers.apikey!==clePubliable){res.writeHead(500);res.end();return;}
   const url=new URL(req.url??'/', 'http://127.0.0.1');const status=url.pathname==='/rest/v1/'?200:url.pathname==='/auth/v1/user'?401:url.search==='?select=*&limit=0'?403:500;
   res.writeHead(status,{'content-type':'application/json'});res.end('{"fictif":true}');});
  await new Promise<void>((resolve,reject)=>{serveur.once('error',reject);serveur.listen(0,'127.0.0.1',resolve);});
  try {const port=(serveur.address() as AddressInfo).port;const transport:typeof fetch=(input,init)=>{const u=new URL(String(input));return fetch(`http://127.0.0.1:${port}${u.pathname}${u.search}`,init);};
   expect(await essayerHttpAnonyme({...options,transport})).toEqual({ok:true,etape:'termine',refuses:14});expect(appels).toBe(16);
  } finally {await new Promise<void>((resolve,reject)=>serveur.close(e=>e?reject(e):resolve()));}
 });
 it('rejette une clé secrète et les confirmations invalides avant toute requête',async()=>{
  const transport=vi.fn<typeof fetch>();
  for(const invalide of [{confirmation:'non'}, {projet:'evil.invalid'}, {clePubliable:'sb_secret_ne_pas_utiliser'}, {autorisation:'non'}, {timeoutMs:0}])
   await expect(essayerHttpAnonyme({...options,...invalide,transport})).rejects.toThrow();
  expect(transport).not.toHaveBeenCalled();
  const cli=spawnSync(process.execPath,['scripts/essai-http-anonyme.mjs'],{env:{PATH:process.env.PATH??''},encoding:'utf8'});
  expect(cli.status).toBe(2);expect(cli.stderr).toContain('aucun essai effectué');
 });
});
