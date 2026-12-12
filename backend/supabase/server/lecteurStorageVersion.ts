/**
 * Lecteur Storage expérimental. La preuve dépend du comportement effectif des
 * routes info, versionId et If-Match du service Storage déployé ; NE PAS activer
 * sans tests HTTP réels et absence de remplacement/réversion privilégiés.
 * Aucun appel client, aucune URL signée, ni journalisation de secret.
 */
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const cleValide=(x:unknown):x is string=>typeof x==='string'&&x.split('/').length===3&&x.split('/').every(uuid);
type Info={id:string;version:string;size:number;etag:string};
export function creerLecteurStorageVersion(config:{url:string;cleSecrete:string;protocoleVerifie:boolean;transport?:typeof fetch}) {
 let u:URL;try{u=new URL(config.url);}catch{throw new Error('Configuration Storage invalide.');}
 if(u.protocol!=='https:'||!/^[a-z0-9]+\.supabase\.co$/.test(u.hostname)||u.port||u.username||u.password||u.search||u.hash||!['','/'].includes(u.pathname)||!/^sb_secret_[A-Za-z0-9_-]+$/.test(config.cleSecrete)||config.protocoleVerifie!==true)throw new Error('Configuration Storage invalide ou protocole non vérifié.');
 const transport=config.transport??fetch,base=`${u.origin}/storage/v1/object`,headers={apikey:config.cleSecrete,authorization:`Bearer ${config.cleSecrete}`,accept:'application/json'};
 async function info(cle:string,signal:AbortSignal):Promise<Info>{
  const r=await transport(`${base}/info/authenticated/fimaac-originals/${cle}`,{method:'GET',headers,cache:'no-store',redirect:'error',signal});
  if(r.status!==200||!r.body||signal.aborted){if(r.body)void r.body.cancel().catch(()=>{});throw new Error('Informations Storage indisponibles.');}
  const lecteur=r.body.getReader();let fini=false,total=0;const morceaux:Uint8Array[]=[];
  try{while(true){const p=await lecteur.read();if(p.done){fini=true;break;}if(!(p.value instanceof Uint8Array)||!p.value.byteLength||(total+=p.value.byteLength)>32768)throw new Error('Informations Storage invalides.');morceaux.push(p.value);}
   if(signal.aborted)throw new Error('Lecture annulée.');const bytes=new Uint8Array(total);let pos=0;for(const m of morceaux){bytes.set(m,pos);pos+=m.length;}
   let x:unknown;try{x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}finally{bytes.fill(0);}
   if(!x||typeof x!=='object'||Array.isArray(x))throw new Error('Informations Storage invalides.');const v=x as Record<string,unknown>;
   if(!uuid(v.id)||v.name!==cle||v.bucket_id!=='fimaac-originals'||typeof v.version!=='string'||!/^[A-Za-z0-9._~-]{1,255}$/.test(v.version)||!Number.isSafeInteger(v.size)||(v.size as number)<1||(v.size as number)>52428800||typeof v.etag!=='string'||!/^"[A-Za-z0-9._~-]{1,160}"$/.test(v.etag))throw new Error('Informations Storage invalides.');
   return {id:v.id,version:v.version,size:v.size as number,etag:v.etag};
  }finally{if(!fini)void lecteur.cancel().catch(()=>{});lecteur.releaseLock();}
 }
 return async (cle:string,signal:AbortSignal):Promise<{objectId:string;version:string;size:number;stream:ReadableStream<Uint8Array>}>=>{
  if(!cleValide(cle)||signal.aborted)throw new Error('Objet indisponible.');
  const avant=await info(cle,signal);if(signal.aborted)throw new Error('Lecture annulée.');
  const query=new URLSearchParams({versionId:avant.version});
  const r=await transport(`${base}/authenticated/fimaac-originals/${cle}?${query}`,{method:'GET',headers:{apikey:config.cleSecrete,authorization:`Bearer ${config.cleSecrete}`,'if-match':avant.etag,'accept-encoding':'identity'},cache:'no-store',redirect:'error',signal});
  const contentLength=r.headers.get('content-length'),encoding=r.headers.get('content-encoding');
  if(signal.aborted||r.status!==200||!r.body||r.headers.get('etag')!==avant.etag||contentLength!==String(avant.size)||(encoding!==null&&encoding.toLowerCase()!=='identity')){if(r.body)void r.body.cancel().catch(()=>{});throw new Error('Objet Storage incohérent.');}
  const lecteur=r.body.getReader();let total=0,termine=false;
  const stream=new ReadableStream<Uint8Array>({async pull(c){try{
    if(signal.aborted)throw new Error('Lecture annulée.');const p=await lecteur.read();
    if(p.done){termine=true;lecteur.releaseLock();if(total!==avant.size)throw new Error('Objet incomplet.');const apres=await info(cle,signal);
      if(signal.aborted||apres.id.toLowerCase()!==avant.id.toLowerCase()||apres.version!==avant.version||apres.size!==avant.size||apres.etag!==avant.etag)throw new Error('Objet modifié pendant la lecture.');c.close();return;}
    if(!(p.value instanceof Uint8Array)||!p.value.byteLength||(total+=p.value.byteLength)>avant.size)throw new Error('Objet trop volumineux.');c.enqueue(p.value);
   }catch(e){if(!termine){termine=true;void lecteur.cancel().catch(()=>{});lecteur.releaseLock();}c.error(e);}},
   cancel(){if(!termine){termine=true;const p=lecteur.cancel();lecteur.releaseLock();return p;}},
  });
  return {objectId:avant.id,version:avant.version,size:avant.size,stream};
 };
}
