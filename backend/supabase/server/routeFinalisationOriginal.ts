import { finaliserOriginal,type DependancesFinalisation } from './finaliserOriginal';
import { creerLimiteurFinalisations } from './limiteurFinalisations';

/** Handler portable non exposé : nécessite un transport et des adaptateurs de confiance. */
export function creerRouteFinalisationOriginal(deps:DependancesFinalisation,origine:string,delaiMs=30_000,maxConcurrent=2) {
 const valide=(()=>{try{const u=new URL(origine);return u.protocol==='https:'&&!u.username&&!u.password&&u.pathname==='/'&&!u.search&&!u.hash&&u.origin===origine;}catch{return false;}})();
 if(!valide||!Number.isSafeInteger(delaiMs)||delaiMs<1||delaiMs>120_000)throw new Error('Configuration serveur invalide.');
 const admettre=creerLimiteurFinalisations(maxConcurrent);
 const reponse=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
 return async (req:Request):Promise<Response>=>{
  if(req.method!=='POST')return reponse(405,{etat:'non_confirmee'});
  const source=req.headers.get('origin');if(source!==null&&source!==origine)return reponse(403,{etat:'non_confirmee'});
  const header=req.headers.get('authorization')??'';const match=/^Bearer ([A-Za-z0-9._~-]{1,8192})$/.exec(header);
  if(!match)return reponse(401,{etat:'non_confirmee'});
  if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get('content-type')??'')||!req.body||req.bodyUsed)return reponse(400,{etat:'non_confirmee'});
  const taille=req.headers.get('content-length');if(taille!==null&&(!/^\d+$/.test(taille)||Number(taille)>1024))return reponse(413,{etat:'non_confirmee'});
  // Une seule limite couvre aussi les corps lents, avant toute allocation lourde.
  const liberation=admettre();if(!liberation)return reponse(503,{etat:'non_confirmee'});let transfere=false;
  const controle=new AbortController();const annuler=()=>controle.abort();req.signal.addEventListener('abort',annuler,{once:true});if(req.signal.aborted)annuler();
  const timer=setTimeout(annuler,delaiMs);let listener:(()=>void)|undefined;
  const interruption=new Promise<null>(resolve=>{listener=()=>resolve(null);controle.signal.addEventListener('abort',listener,{once:true});if(controle.signal.aborted)listener();});
  let lecteur:ReadableStreamDefaultReader<Uint8Array>|null=null;let fini=false;
  try{
   lecteur=req.body.getReader();
   let total=0;const morceaux:Uint8Array[]=[];
   while(true){const r=await Promise.race([lecteur.read(),interruption]);if(!r)return reponse(408,{etat:'non_confirmee'});if(r.done){fini=true;break;}
    if(!(r.value instanceof Uint8Array)||r.value.length===0||(total+=r.value.length)>1024)return reponse(413,{etat:'non_confirmee'});morceaux.push(r.value);}
   const octets=new Uint8Array(total);let offset=0;for(const m of morceaux){octets.set(m,offset);offset+=m.length;}
   let body:unknown;try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(octets));}catch{return reponse(400,{etat:'non_confirmee'});}finally{octets.fill(0);}
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==1||!('request_id' in body)||typeof body.request_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.request_id))return reponse(400,{etat:'non_confirmee'});
   if(controle.signal.aborted)return reponse(408,{etat:'non_confirmee'});
   const result=await finaliserOriginal(match[1],body.request_id,deps,{signal:controle.signal,delaiMs,admettre:()=>{transfere=true;return liberation;}});
   return reponse(result.etat==='confirmee'?200:202,result);
  }catch{return reponse(202,{etat:'non_confirmee'});}
  finally{if(!transfere)liberation();clearTimeout(timer);if(listener)controle.signal.removeEventListener('abort',listener);req.signal.removeEventListener('abort',annuler);if(lecteur){if(!fini)void lecteur.cancel().catch(()=>{});lecteur.releaseLock();}}
 };
}
