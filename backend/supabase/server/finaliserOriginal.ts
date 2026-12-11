import { verifierOriginal } from './verifierOriginal';

/**
 * Orchestration non déployée. Les dépendances sont toutes de confiance et
 * exécutées côté serveur : vérification distante du jeton, consultation de la
 * réservation et lecture de la version exacte du stockage. Ne jamais brancher
 * ces interfaces sur des valeurs déclarées par le navigateur.
 */
type Identite={actorId:string;aal:'aal1'|'aal2'};
type Reservation={actorId:string;requestId:string;objectKey:string;size:number;expiresAt:string;state:'pending'|'completed'};
type Objet={objectId:string;version:string;size:number;stream:ReadableStream<Uint8Array>};
export type DependancesFinalisation={
 verifierJeton:(jeton:string,signal:AbortSignal)=>Promise<Identite|null>;
 lireReservation:(actorId:string,requestId:string,aal:'aal1'|'aal2',signal:AbortSignal)=>Promise<Reservation|null>;
 lireVersionExacte:(objectKey:string,signal:AbortSignal)=>Promise<Objet>;
 finaliser:(args:{actorId:string;requestId:string;aal:'aal1'|'aal2';objectId:string;version:string;size:number;sha256:Uint8Array},signal:AbortSignal)=>Promise<unknown>;
 maintenant?:()=>number;
};
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const cleObjet=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export type ResultatFinalisation={etat:'confirmee';documentId:string}|{etat:'non_confirmee'};

/** Résultat non confirmé couvre refus, erreurs, interruption ET succès sans réponse. */
export async function finaliserOriginal(jeton:string,requestId:string,deps:DependancesFinalisation,options:{signal?:AbortSignal;delaiMs?:number;admettre?:()=> (()=>void)|null}={}):Promise<ResultatFinalisation> {
 const delai=options.delaiMs??30_000;
 if(typeof jeton!=='string'||jeton.length<1||jeton.length>8192||!uuid(requestId)||!Number.isSafeInteger(delai)||delai<1||delai>120_000||options.signal?.aborted)return {etat:'non_confirmee'};
 const liberation=options.admettre?options.admettre():()=>{};if(!liberation)return {etat:'non_confirmee'};
 const controle=new AbortController();const annuler=()=>controle.abort();options.signal?.addEventListener('abort',annuler,{once:true});if(options.signal?.aborted)annuler();
 const timer=setTimeout(annuler,delai);let listener:(()=>void)|undefined;
 const interruption=new Promise<ResultatFinalisation>(resolve=>{listener=()=>resolve({etat:'non_confirmee'});controle.signal.addEventListener('abort',listener,{once:true});if(controle.signal.aborted)listener();});
 const travail=(async():Promise<ResultatFinalisation>=>{try{
  const identite=await deps.verifierJeton(jeton,controle.signal);
  if(controle.signal.aborted||!identite||!uuid(identite.actorId)||(identite.aal!=='aal1'&&identite.aal!=='aal2'))return {etat:'non_confirmee'};
  const reservation=await deps.lireReservation(identite.actorId,requestId,identite.aal,controle.signal);
  if(controle.signal.aborted||!reservation||reservation.actorId.toLowerCase()!==identite.actorId.toLowerCase()||reservation.requestId.toLowerCase()!==requestId.toLowerCase()||!cleObjet(reservation.objectKey)||!Number.isSafeInteger(reservation.size)||reservation.size<1||reservation.size>50*1024*1024||(reservation.state!=='pending'&&reservation.state!=='completed'))return {etat:'non_confirmee'};
  const expiration=Date.parse(reservation.expiresAt);const maintenant=(deps.maintenant??Date.now)();
  if(!Number.isFinite(expiration)||!Number.isFinite(maintenant)||(reservation.state==='pending'&&expiration<=maintenant))return {etat:'non_confirmee'};
  const objet=await deps.lireVersionExacte(reservation.objectKey,controle.signal);
  if(controle.signal.aborted||!objet||!uuid(objet.objectId)||typeof objet.version!=='string'||!objet.version||objet.version.length>255||objet.size!==reservation.size||!objet.stream){if(objet?.stream)void objet.stream.cancel().catch(()=>{});return {etat:'non_confirmee'};}
  const verifie=await verifierOriginal({objectId:objet.objectId,version:objet.version,size:reservation.size},objet,{signal:controle.signal,delaiMs:delai});
  if(controle.signal.aborted)return {etat:'non_confirmee'};
  const nouveauTemps=(deps.maintenant??Date.now)();if(!Number.isFinite(nouveauTemps)||(reservation.state==='pending'&&expiration<=nouveauTemps))return {etat:'non_confirmee'};
  // Une session expirée ou dont le niveau a changé pendant le transfert ne
  // doit pas être acceptée sur la seule foi du contrôle initial.
  const reauth=await deps.verifierJeton(jeton,controle.signal);
  if(controle.signal.aborted||!reauth||!uuid(reauth.actorId)||reauth.actorId.toLowerCase()!==identite.actorId.toLowerCase()||reauth.aal!==identite.aal)return {etat:'non_confirmee'};
  // La base recontrôle droits, expiration, id/version/taille et idempotence.
  const documentId=await deps.finaliser({actorId:identite.actorId,requestId,aal:identite.aal,...verifie},controle.signal);
  if(controle.signal.aborted||!uuid(documentId))return {etat:'non_confirmee'};
  return {etat:'confirmee',documentId};
 }catch{return {etat:'non_confirmee'};}})();
 // La place reste occupée tant que le travail réel tourne, même après délai.
 void travail.then(()=>liberation(),()=>liberation());
 try{return await Promise.race([travail,interruption]);}
 finally{clearTimeout(timer);if(listener)controle.signal.removeEventListener('abort',listener);options.signal?.removeEventListener('abort',annuler);}
}
