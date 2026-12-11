import { useEffect, useRef, useState } from 'react';
import type { creerAuthSupabase } from './auth';

type Auth = ReturnType<typeof creerAuthSupabase>;
type Reponse = Awaited<ReturnType<Auth['etatDemandeOriginal']>>;
type Historique = Awaited<ReturnType<Auth['demandesOriginauxRecentes']>>;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const descriptions = {
  pending: "Réservation en attente : cela ne confirme pas qu'un fichier a été reçu.",
  expired: "Réservation expirée : cela ne prouve pas qu'aucun objet n'a été transmis.",
  cancelled: "Réservation annulée : cela ne prouve pas qu'aucun objet ne subsiste.",
  completed: "Finalisation enregistrée en base. La disponibilité et la sauvegarde du fichier ne sont pas vérifiées ici.",
  incoherent: "État incohérent : ne relancez pas une nouvelle demande avant vérification par un administrateur.",
} as const;

/** Consultation expérimentale ; aucun téléversement, aucune reprise automatique. */
export default function ReconciliationOriginal({auth, companyId, bloque}:{auth:Auth; companyId:string; bloque:boolean}) {
  const [reference,setReference]=useState('');
  const [resultat,setResultat]=useState<Reponse|null>(null);
  const [charge,setCharge]=useState(false);
  const [historique,setHistorique]=useState<Historique|null>(null);
  const actif=useRef(false), enCours=useRef(false);
  useEffect(()=>{actif.current=true;return()=>{actif.current=false;};},[]);
  async function consulter(event:React.FormEvent) {
    event.preventDefault();
    const id=reference.trim();
    if(bloque||enCours.current||!companyId||!uuid.test(id)) return;
    enCours.current=true;setCharge(true);setResultat(null);
    try {
      const reponse=await auth.etatDemandeOriginal(id);
      if(!actif.current)return;
      // Ne pas afficher les détails d'un autre dossier, même si le compte y a accès.
      if(reponse.ok && reponse.demande && reponse.demande.company_id.toLowerCase()!==companyId.toLowerCase()) {setResultat({ok:false});return;}
      setResultat(reponse);
    } catch {if(actif.current)setResultat({ok:false});}
    finally {enCours.current=false;if(actif.current)setCharge(false);}
  }
  async function chargerHistorique() {
    if(bloque||enCours.current||!companyId)return;
    enCours.current=true;setCharge(true);setHistorique(null);setResultat(null);
    try {const reponse=await auth.demandesOriginauxRecentes(companyId);if(actif.current)setHistorique(reponse);}
    catch {if(actif.current)setHistorique({ok:false});}
    finally {enCours.current=false;if(actif.current)setCharge(false);}
  }
  return <section aria-label="Réconciliation expérimentale d'un original" className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
    <h3 className="font-semibold">Vérifier une demande de document — test uniquement</h3>
    <p>Utilisez la référence de votre demande. Une absence ou une erreur ne prouve pas que la demande a échoué. Aucun fichier n'est téléchargé ni restauré.</p>
    <p>Historique limité aux 25 dernières demandes personnelles sur 24 heures, selon les droits actuels. Une absence ne prouve pas un échec.</p>
    <button type="button" onClick={chargerHistorique} disabled={charge||bloque||!companyId} className="rounded border border-indigo-700 px-3 py-2 disabled:opacity-50">Voir mes demandes récentes</button>
    {historique && !historique.ok && <p role="status">Historique indisponible : ne concluez pas à un échec.</p>}
    {historique?.ok && (historique.demandes.length ? <ul className="space-y-2">{historique.demandes.map(d=><li key={d.request_id}><span>{d.original_name} — {d.created_at} — {descriptions[d.state]}</span> <button type="button" disabled={charge||bloque} onClick={()=>{setReference(d.request_id);setResultat(null);setHistorique(null);}} className="rounded border px-2 py-1 disabled:opacity-50">Utiliser cette référence</button></li>)}</ul> : <p role="status">Aucune demande visible sur cette période. Cela ne prouve pas un échec.</p>)}
    <form onSubmit={consulter} className="space-y-2">
      <label className="block">Référence de la demande<input required maxLength={36} value={reference} disabled={charge||bloque} onChange={e=>{setReference(e.target.value);setResultat(null);}} className="block w-full rounded border p-2" /></label>
      <button type="submit" disabled={charge||bloque||!companyId||!uuid.test(reference.trim())} className="rounded border border-indigo-700 px-3 py-2 disabled:opacity-50">Vérifier la demande</button>
    </form>
    {charge && <p role="status">Vérification en cours…</p>}
    {resultat && !resultat.ok && <p role="status">Vérification indisponible ou demande non accessible dans ce dossier. Ne concluez pas à un échec.</p>}
    {resultat?.ok && !resultat.demande && <p role="status">Aucune demande visible. Cela ne prouve pas que la demande a échoué.</p>}
    {resultat?.ok && resultat.demande && <div role="status" className="space-y-1"><p>{descriptions[resultat.demande.state]}</p><p>{resultat.demande.original_name} — {resultat.demande.size_bytes.toLocaleString('fr-FR')} octets</p>{resultat.demande.document_id && <p>Référence du document : {resultat.demande.document_id}</p>}</div>}
  </section>;
}
