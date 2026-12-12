import {describe,it,expect} from 'vitest';
import {spawnSync} from 'node:child_process';
import {essayerStorage} from '../../../scripts/lib/essai-storage.mjs';
const autorisation='PROJET_DE_TEST_SANS_DONNEES_REELLES';
const projet='abcdefghijklmnopqrst', cleSecrete='sb_secret_test_secret', oid='11111111-1111-4111-8111-111111111111';
function fixture(options:{ignoreCondition?:boolean;failCreation?:boolean;failDelete?:boolean;perdreCreation?:boolean;oldNotFound?:boolean;oldCorrupt?:boolean;invalidInfo?:boolean}={}) {
 let bucket='',key='',revision=0;const versions=new Map<string,Uint8Array>();const calls:Array<{url:string;method:string}>=[];
 const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
 const transport:typeof fetch=async(input,init)=>{
  const u=new URL(String(input)), method=String(init?.method), headers=init?.headers as Record<string,string>;calls.push({url:u.pathname+u.search,method});
  expect(u.origin).toBe(`https://${projet}.supabase.co`);expect(init?.redirect).toBe('error');expect(headers.apikey).toBe(cleSecrete);
  if(u.pathname==='/storage/v1/bucket'&&method==='POST') {if(options.perdreCreation)throw new Error(cleSecrete);if(options.failCreation)return json({},409);const b=JSON.parse(String(init?.body));expect(b.public).toBe(false);bucket=b.name;return json({name:bucket});}
  if(u.pathname===`/storage/v1/bucket/${bucket}`&&method==='DELETE')return json({},options.failDelete?500:200);
  const prefix=`/storage/v1/object/${bucket}/`;
  if(u.pathname.startsWith(prefix)&&method==='POST') {expect(headers['x-upsert']).toBe('false');key=u.pathname.slice(prefix.length);expect(key.split('/')).toHaveLength(3);revision=1;versions.set('v1',new Uint8Array(init?.body as Uint8Array));return json({});}
  if(u.pathname===prefix+key&&method==='PUT') {revision=2;versions.set('v2',new Uint8Array(init?.body as Uint8Array));return json({});}
  if(u.pathname===prefix+key&&method==='DELETE')return json({});
  if(u.pathname===`/storage/v1/object/info/authenticated/${bucket}/${key}`) {const v=`v${revision}`,bytes=versions.get(v)!;return json({id:oid,name:options.invalidInfo?'mauvais':key,bucket_id:bucket,version:v,size:bytes.length,etag:`"e${revision}"`});}
  if(u.pathname===`/storage/v1/object/authenticated/${bucket}/${key}`){const v=u.searchParams.get('versionId')!,etag=`"e${v.slice(1)}"`;if(headers['if-match']!==etag&&!options.ignoreCondition)return new Response(null,{status:412});if(options.oldNotFound&&revision===2&&v==='v1')return new Response(null,{status:404});const bytes=options.oldCorrupt&&revision===2&&v==='v1'?versions.get('v2')!:versions.get(v)!;return new Response(new Uint8Array(bytes).buffer,{status:200,headers:{etag,'content-length':String(bytes.length)}});}
  throw new Error('Requête inattendue');
 };
 return {transport,calls};
}
describe('Diagnostic Storage synthétique opt-in',()=>{
 it('vérifie les versions et nettoie uniquement le bucket créé',async()=>{
  const f=fixture();expect(await essayerStorage({projet,cleSecrete,confirmation:projet,autorisation,transport:f.transport})).toEqual({ok:true,etape:'termine',nettoyage:'confirme'});
  expect(f.calls.filter(x=>x.method==='DELETE')).toHaveLength(2);expect(f.calls.filter(x=>x.method==='DELETE').every(x=>x.url.includes('fimaac-essai-'))).toBe(true);
 });
 it('échoue si le stockage ignore If-Match mais nettoie les données synthétiques',async()=>{
  const f=fixture({ignoreCondition:true});expect(await essayerStorage({projet,cleSecrete,confirmation:projet,autorisation,transport:f.transport})).toEqual({ok:false,etape:'condition_etag',nettoyage:'confirme'});
 });
 it('accepte une ancienne version devenue inaccessible mais refuse des octets remplacés',async()=>{
  let f=fixture({oldNotFound:true});expect((await essayerStorage({projet,cleSecrete,confirmation:projet,autorisation,transport:f.transport})).ok).toBe(true);
  f=fixture({oldCorrupt:true});const r=await essayerStorage({projet,cleSecrete,confirmation:projet,autorisation,transport:f.transport});expect(r).toEqual({ok:false,etape:'ancienne_version',nettoyage:'confirme'});
 });
 it('refuse une identité incohérente et nettoie sans fuite',async()=>{
  const f=fixture({invalidInfo:true});const r=await essayerStorage({projet,cleSecrete,confirmation:projet,autorisation,transport:f.transport});expect(r).toEqual({ok:false,etape:'lecture_initiale',nettoyage:'confirme'});expect(JSON.stringify(r)).not.toContain(cleSecrete);
 });
 it('signale un nettoyage non confirmé sans révéler la clé',async()=>{
  const f=fixture({failDelete:true});const r=await essayerStorage({projet,cleSecrete,confirmation:projet,autorisation,transport:f.transport});expect(r.ok).toBe(false);expect(r.nettoyage).toBe('non_confirme');expect(r.bucket).toMatch(/^fimaac-essai-/);expect(JSON.stringify(r)).not.toContain(cleSecrete);
 });
 it('ne supprime rien si la création du bucket n’est pas confirmée',async()=>{
  for(const opts of [{failCreation:true},{perdreCreation:true}]) {const f=fixture(opts);const r=await essayerStorage({projet,cleSecrete,confirmation:projet,autorisation,transport:f.transport});expect(r.nettoyage).toBe('creation_non_confirmee');expect(f.calls.some(x=>x.method==='DELETE')).toBe(false);expect(JSON.stringify(r)).not.toContain(cleSecrete);}
 });
 it('borne une création qui ignore l’annulation et signale la ressource incertaine',async()=>{
  let signal:AbortSignal|undefined,appels=0;
  const transport:typeof fetch=async(_input,init)=>{appels++;signal=init?.signal??undefined;return new Promise<Response>(()=>{});};
  const r=await essayerStorage({projet,cleSecrete,confirmation:projet,autorisation,transport,timeoutMs:100});
  expect(r).toMatchObject({ok:false,etape:'creation',nettoyage:'creation_non_confirmee'});expect(r.bucket).toMatch(/^fimaac-essai-/);
  expect(signal?.aborted).toBe(true);expect(appels).toBe(1);expect(JSON.stringify(r)).not.toContain(cleSecrete);
 });
 it('nettoie après un téléversement bloqué et annule une réponse arrivée tardivement',async()=>{
  let finir!:(r:Response)=>void,signalAnnulation!:()=>void;const annulation=new Promise<void>(r=>{signalAnnulation=r;});const appels:Array<{path:string;method:string}>=[];
  const transport:typeof fetch=async(input,init)=>{
   const path=new URL(String(input)).pathname,method=String(init?.method);appels.push({path,method});
   if(path==='/storage/v1/bucket'&&method==='POST')return new Response('{}',{status:200});
   if(method==='POST')return new Promise<Response>(r=>{finir=r;});
   if(method==='DELETE')return new Response('{}',{status:200});
   throw new Error('inattendu');
  };
  const r=await essayerStorage({projet,cleSecrete,confirmation:projet,autorisation,transport,timeoutMs:100});
  expect(r).toMatchObject({ok:false,etape:'televersement',nettoyage:'non_confirme'});expect(r.bucket).toMatch(/^fimaac-essai-/);expect(appels.filter(x=>x.method==='DELETE')).toHaveLength(2);
  finir(new Response(new ReadableStream({cancel(){signalAnnulation();}}),{status:200}));await annulation;
 });
 it('signale un nettoyage incertain si son corps ne termine jamais',async()=>{
  let annule=false;const appels:Array<{path:string;method:string}>=[];
  const transport:typeof fetch=async(input,init)=>{
   const path=new URL(String(input)).pathname,method=String(init?.method);appels.push({path,method});
   if(path==='/storage/v1/bucket'&&method==='POST')return new Response('{}',{status:200});
   if(method==='POST')return new Response('{}',{status:500});
   if(method==='DELETE')return new Response(new ReadableStream({cancel(){annule=true;}}),{status:200});
   throw new Error('inattendu');
  };
  const r=await essayerStorage({projet,cleSecrete,confirmation:projet,autorisation,transport,timeoutMs:100});
  expect(r).toMatchObject({ok:false,etape:'televersement',nettoyage:'non_confirme'});expect(r.bucket).toMatch(/^fimaac-essai-/);
  expect(annule).toBe(true);expect(appels.filter(x=>x.method==='DELETE')).toHaveLength(1);
 });
 it('refuse toute configuration non confirmée avant réseau et sans clé en argument',async()=>{
  let appels=0;const transport:typeof fetch=async()=>{appels++;throw new Error('réseau');};
  await expect(essayerStorage({projet,cleSecrete,confirmation:'non',autorisation,transport})).rejects.toThrow();
  await expect(essayerStorage({projet:'evil.invalid',cleSecrete,confirmation:'evil.invalid',autorisation,transport})).rejects.toThrow();
  for(const timeoutMs of [0,-1,15001,Number.NaN])await expect(essayerStorage({projet,cleSecrete,confirmation:projet,autorisation,transport,timeoutMs})).rejects.toThrow();expect(appels).toBe(0);
  const cli=spawnSync(process.execPath,['scripts/essai-storage.mjs'],{env:{PATH:process.env.PATH??''},encoding:'utf8'});expect(cli.status).toBe(2);expect(cli.stderr).toContain('Aucun essai effectué');
 });
});
