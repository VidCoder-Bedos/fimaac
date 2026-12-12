/**
 * Authentification distante Supabase : la réponse Auth valide le jeton entier.
 * Les assertions JWT ne sont utilisées qu'après réponse Auth et concordance du
 * sujet. Ne constitue pas une vérification de révocation immédiate de session.
 */
type Identite={actorId:string;aal:'aal1'|'aal2'};
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export function creerVerificateurJetonSupabase(config:{url:string;clePublique:string;transport?:typeof fetch;maintenant?:()=>number}) {
 let url:URL;try{url=new URL(config.url);}catch{throw new Error('Configuration Auth invalide.');}
 if(url.protocol!=='https:'||!/^[a-z0-9]+\.supabase\.co$/.test(url.hostname)||url.port||url.username||url.password||url.search||url.hash||!['','/'].includes(url.pathname)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.clePublique))throw new Error('Configuration Auth invalide.');
 const transport=config.transport??fetch,origine=url.origin,issuer=`${url.origin}/auth/v1`;
 return async (token:string,signal:AbortSignal):Promise<Identite|null>=>{
  if(signal.aborted||typeof token!=='string'||token.length>8192)return null;
  const parts=token.split('.');if(parts.length!==3||parts.some(p=>!p||!/^[A-Za-z0-9_-]+$/.test(p))||parts[1].length>6000)return null;
  let claims:Record<string,unknown>;
  try{const p=parts[1].replace(/-/g,'+').replace(/_/g,'/');const b=atob(p+'='.repeat((4-p.length%4)%4));const bytes=Uint8Array.from(b,c=>c.charCodeAt(0));const raw:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;claims=raw as Record<string,unknown>;}catch{return null;}
  const now=Math.floor((config.maintenant??Date.now)()/1000);
  if(!Number.isSafeInteger(now)||!uuid(claims.sub)||claims.iss!==issuer||claims.aud!=='authenticated'||(claims.aal!=='aal1'&&claims.aal!=='aal2')||!Number.isSafeInteger(claims.exp)||(claims.exp as number)<=now||!Number.isSafeInteger(claims.iat)||(claims.iat as number)>now+60||(claims.nbf!==undefined&&(!Number.isSafeInteger(claims.nbf)||(claims.nbf as number)>now)))return null;
  try{
   const r=await transport(`${origine}/auth/v1/user`,{method:'GET',headers:{apikey:config.clePublique,authorization:`Bearer ${token}`,accept:'application/json'},redirect:'error',cache:'no-store',signal});
   if(signal.aborted||r.status!==200||!r.body){if(r.body)void r.body.cancel().catch(()=>{});return null;}
   const lecteur=r.body.getReader();let fini=false,total=0;const chunks:Uint8Array[]=[];
   try{while(true){const {done,value}=await lecteur.read();if(done){fini=true;break;}if(!(value instanceof Uint8Array)||!value.byteLength||(total+=value.byteLength)>32768)return null;chunks.push(value);}
    if(signal.aborted)return null;const b=new Uint8Array(total);let offset=0;for(const c of chunks){b.set(c,offset);offset+=c.byteLength;}
    let data:unknown;try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));}finally{b.fill(0);}
    if(!data||typeof data!=='object'||Array.isArray(data)||!('id' in data)||!uuid(data.id)||data.id.toLowerCase()!==(claims.sub as string).toLowerCase())return null;
    // La lecture distante peut avoir duré au-delà de l'expiration du jeton.
    const fin=Math.floor((config.maintenant??Date.now)()/1000);
    if(signal.aborted||!Number.isSafeInteger(fin)||(claims.exp as number)<=fin||(claims.iat as number)>fin+60||(claims.nbf!==undefined&&(claims.nbf as number)>fin))return null;
    return {actorId:data.id,aal:claims.aal as 'aal1'|'aal2'};
   }finally{if(!fini)void lecteur.cancel().catch(()=>{});lecteur.releaseLock();}
  }catch{return null;}
 };
}
