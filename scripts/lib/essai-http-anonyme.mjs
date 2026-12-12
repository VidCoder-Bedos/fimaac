// Diagnostic optionnel en lecture seule : aucune donnée métier et aucun secret serveur.
const tables = [
  'fimaac_companies','fimaac_company_access','fimaac_creation_requests','fimaac_documents',
  'fimaac_draft_requests','fimaac_entry_draft_lines','fimaac_entry_drafts','fimaac_journal_requests',
  'fimaac_journals','fimaac_memberships','fimaac_organizations','fimaac_original_reservations',
  'fimaac_original_verifications','fimaac_security_events',
];
const autorisationAttendue='LECTURE_SEULE_SANS_DONNEES';

/** Ne transmet qu'une clé publiable, ne lit ni ne retourne les corps HTTP. */
export async function essayerHttpAnonyme({projet, clePubliable, confirmation, autorisation, transport=fetch, timeoutMs=5000, totalMs=30000}) {
  if(typeof projet!=='string'||!/^[a-z0-9]{20}$/.test(projet)||confirmation!==projet||autorisation!==autorisationAttendue
    ||typeof clePubliable!=='string'||!/^sb_publishable_[A-Za-z0-9_-]{3,200}$/.test(clePubliable)
    ||typeof transport!=='function'||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>10000
    ||!Number.isSafeInteger(totalMs)||totalMs<1||totalMs>60000)throw new Error('Configuration invalide.');
  const base=`https://${projet}.supabase.co`, fin=Date.now()+totalMs;
  let refuses=0;
  async function status(path) {
    const delai=Math.min(timeoutMs,fin-Date.now());if(delai<=0)throw new Error('Délai expiré');
    const controle=new AbortController();let timer, expire=false;
    const attente=Promise.resolve().then(()=>transport(base+path,{
      method:'GET',headers:{apikey:clePubliable,accept:'application/json'},redirect:'error',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controle.signal,
    })).then(reponse=>{if(expire)void reponse.body?.cancel().catch(()=>{});return reponse;});
    try {
      const r=await Promise.race([attente,new Promise((_,rejeter)=>{timer=setTimeout(()=>{expire=true;controle.abort();rejeter(new Error('Délai expiré'));},delai);})]);
      if(!r || typeof r.status!=='number')throw new Error('Réponse invalide');
      // Ne jamais traiter ou afficher un corps pouvant contenir des données.
      if(r.body)void r.body.cancel().catch(()=>{});
      if(r.redirected)throw new Error('Redirection interdite');
      return r.status;
    } finally {clearTimeout(timer);}
  }
  try {
    // Un contrôle positif réduit le risque de confondre une clé refusée partout
    // avec un contrôle d'accès des tables. Il ne prouve pas une identité valide.
    if(await status('/rest/v1/')!==200)return {ok:false,etape:'controle_positif',refuses};
    if(![401,403].includes(await status('/auth/v1/user')))return {ok:false,etape:'auth_sans_session',refuses};
    for(const table of tables){
      const code=await status(`/rest/v1/${table}?select=*&limit=0`);
      if(![401,403].includes(code))return {ok:false,etape:'tables',refuses};
      refuses++;
    }
    return {ok:true,etape:'termine',refuses};
  } catch {return {ok:false,etape:'inconnu_ou_reseau',refuses};}
}
