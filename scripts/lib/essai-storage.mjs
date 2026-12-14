import { randomUUID } from 'node:crypto';

// Essai strictement synthétique et opt-in. Aucun chemin existant n'est utilisé.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const versionValide = /^[A-Za-z0-9._~-]{1,255}$/;
const etagValide = /^"[A-Za-z0-9._~-]{1,160}"$/;
const donneesA = new TextEncoder().encode('FIMAAC test A, aucune donnee reelle.');
const donneesB = new TextEncoder().encode('FIMAAC test B, autre contenu fictif.');
const identique = (a,b) => a.length===b.length && a.every((x,i)=>x===b[i]);
const echec = () => { throw new Error('Échec de contrôle'); };
async function attendre(promesse, signal) {
  if (signal.aborted) echec();
  let annuler;
  const interruption = new Promise((_, rejeter) => { annuler=()=>rejeter(new Error('Délai dépassé')); signal.addEventListener('abort',annuler,{once:true}); });
  try { return await Promise.race([promesse,interruption]); }
  finally { signal.removeEventListener('abort',annuler); }
}
async function lireBorne(response, signal, limite=32768) {
  if (signal.aborted) echec();
  if (!response.body) return new Uint8Array();
  const reader=response.body.getReader();const parts=[];let n=0,fini=false;
  try { for (;;) {const x=await attendre(reader.read(),signal);if(signal.aborted)echec();if(x.done){fini=true;break;}if(!(x.value instanceof Uint8Array)||!x.value.length||(n+=x.value.length)>limite)echec();parts.push(x.value);}
    const bytes=new Uint8Array(n);let p=0;for(const part of parts){bytes.set(part,p);p+=part.length;}return bytes;
  } finally {if(!fini)void reader.cancel().catch(()=>{});reader.releaseLock();}
}

/** Effectue l'essai et ne renvoie jamais la clé ou des réponses réseau brutes. */
export async function essayerStorage({projet, cleSecrete, confirmation, autorisation, transport=fetch, timeoutMs=15000}) {
  if(typeof projet!=='string'||!/^[a-z0-9]{20}$/.test(projet)||typeof cleSecrete!=='string'||!/^sb_secret_[A-Za-z0-9_-]+$/.test(cleSecrete)||confirmation!==projet||autorisation!=='PROJET_DE_TEST_SANS_DONNEES_REELLES'||typeof transport!=='function'||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>15000) throw new Error('Configuration ou confirmation invalide.');
  const bucket='fimaac-essai-'+randomUUID().replaceAll('-','');
  const objet=[randomUUID(),randomUUID(),randomUUID()].join('/');
  const base=`https://${projet}.supabase.co/storage/v1`;
  const headers={apikey:cleSecrete,authorization:`Bearer ${cleSecrete}`};
  let creationConfirmee=false, objetTente=false, mutationIncertaine=false, nettoyage='non_necessaire', etape='creation', ok=false;
  const signaux = new WeakMap(), mutations = new WeakSet();
  async function requete(path,method='GET',options={}) {
    const signal=AbortSignal.timeout(timeoutMs);
    const attente=Promise.resolve().then(()=>transport(base+path,{method,headers:{...headers,...options.headers},...(options.body===undefined?{}:{body:options.body}),redirect:'error',cache:'no-store',signal})).then(r=>{
      if(signal.aborted){if(r?.body)void r.body.cancel().catch(()=>{});echec();}
      return r;
    });
    let r;
    try { r=await attendre(attente,signal); }
    catch (err) { if(method==='POST'||method==='PUT')mutationIncertaine=true; throw err; }
    if(!r||typeof r!=='object'||typeof r.status!=='number'){if(method==='POST'||method==='PUT')mutationIncertaine=true;echec();}
    signaux.set(r,signal);if(method==='POST'||method==='PUT')mutations.add(r);return r;
  }
  async function lire(r,limite=32768) {
    try { return await lireBorne(r,signaux.get(r),limite); }
    catch(err) { if(mutations.has(r))mutationIncertaine=true;throw err; }
  }
  async function consommer(r) { await lire(r); }
  async function info() {
    const r=await requete(`/object/info/authenticated/${bucket}/${objet}`);if(r.status!==200){await consommer(r);echec();}
    let x;try{x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await lire(r)));}catch{echec();}
    if(!x||!uuid.test(x.id)||x.name!==objet||x.bucket_id!==bucket||typeof x.version!=='string'||!versionValide.test(x.version)||!Number.isSafeInteger(x.size)||typeof x.etag!=='string'||!etagValide.test(x.etag))echec();
    return {id:x.id,version:x.version,size:x.size,etag:x.etag};
  }
  async function lireVersion(v, contenu) {
    const r=await requete(`/object/authenticated/${bucket}/${objet}?${new URLSearchParams({versionId:v.version})}`,'GET',{headers:{'if-match':v.etag,'accept-encoding':'identity'}});
    const enc=r.headers.get('content-encoding');
    if(r.status!==200||r.headers.get('etag')!==v.etag||r.headers.get('content-length')!==String(v.size)||(enc!==null&&enc.toLowerCase()!=='identity')){await consommer(r);echec();}
    if(!identique(await lire(r,1024),contenu))echec();
  }
  try {
    const b=await requete('/bucket','POST',{headers:{'content-type':'application/json'},body:JSON.stringify({id:bucket,name:bucket,public:false,file_size_limit:1024})});
    if(b.status!==200&&b.status!==201){await consommer(b);echec();} creationConfirmee=true;await consommer(b);
    etape='televersement';objetTente=true;
    const a=await requete(`/object/${bucket}/${objet}`,'POST',{headers:{'content-type':'text/plain','x-upsert':'false'},body:donneesA});
    if(a.status!==200&&a.status!==201){await consommer(a);echec();}await consommer(a);
    etape='lecture_initiale';const avant=await info();if(avant.size!==donneesA.length)echec();await lireVersion(avant,donneesA);
    const stable=await info();if(stable.id!==avant.id||stable.version!==avant.version||stable.etag!==avant.etag||stable.size!==avant.size)echec();
    etape='remplacement_synthetique';
    const b2=await requete(`/object/${bucket}/${objet}`,'PUT',{headers:{'content-type':'text/plain'},body:donneesB});
    if(b2.status!==200&&b2.status!==201){await consommer(b2);echec();}await consommer(b2);
    etape='lecture_apres_remplacement';const apres=await info();
    if(apres.id!==avant.id||apres.version===avant.version||apres.etag===avant.etag||apres.size!==donneesB.length)echec();
    await lireVersion(apres,donneesB);
    etape='condition_etag';const refus=await requete(`/object/authenticated/${bucket}/${objet}?${new URLSearchParams({versionId:apres.version})}`,'GET',{headers:{'if-match':avant.etag,'accept-encoding':'identity'}});
    if(refus.status!==412){await consommer(refus);echec();}await consommer(refus);
    etape='ancienne_version';const ancienne=await requete(`/object/authenticated/${bucket}/${objet}?${new URLSearchParams({versionId:avant.version})}`,'GET',{headers:{'if-match':avant.etag,'accept-encoding':'identity'}});
    if(ancienne.status===200){const enc=ancienne.headers.get('content-encoding');if(ancienne.headers.get('etag')!==avant.etag||ancienne.headers.get('content-length')!==String(avant.size)||(enc!==null&&enc.toLowerCase()!=='identity')){await consommer(ancienne);echec();}if(!identique(await lire(ancienne,1024),donneesA))echec();}
    else {if(![404,412].includes(ancienne.status)){await consommer(ancienne);echec();}await consommer(ancienne);}
    etape='controle_final';const fin=await info();if(fin.id!==apres.id||fin.version!==apres.version||fin.etag!==apres.etag||fin.size!==apres.size)echec();
    ok=true;
  } catch { /* Ne jamais afficher les erreurs distantes ou leurs en-têtes. */ }
  finally {
    if(creationConfirmee){
      nettoyage='non_confirme';
      try {
        if(objetTente){const r=await requete(`/object/${bucket}/${objet}`,'DELETE');const status=r.status;await consommer(r);if(status!==200&&status!==204&&status!==404)echec();}
        const r=await requete(`/bucket/${bucket}`,'DELETE');const status=r.status;await consommer(r);if(status!==200&&status!==204)echec();
        // Une requête de création ou d'écriture interrompue peut encore
        // aboutir après les DELETE : leurs réponses ne suffisent pas à conclure.
        nettoyage=mutationIncertaine?'non_confirme':'confirme';
      } catch { /* Un échec peut laisser des ressources synthétiques à vérifier. */ }
    } else if(etape==='creation') nettoyage='creation_non_confirmee';
  }
  return {ok:ok&&nettoyage==='confirme',etape:ok?'termine':etape,nettoyage,...(nettoyage==='confirme'?{}:{bucket,objet})};
}
