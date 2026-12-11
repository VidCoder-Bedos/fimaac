import { useEffect, useRef, useState } from 'react';
import type { creerAuthSupabase } from './auth';

type Auth=ReturnType<typeof creerAuthSupabase>;
type Revue=Awaited<ReturnType<Auth['revueComptable']>>;
type Operation=NonNullable<ReturnType<Auth['preparerValidation']>>;
type Demande={ operation:Operation; requestId:string; company:string; draft:string; digest:string; period:string };
/** Revue expérimentale : la validation serveur reste fermée. */
export default function ValidationBrouillon({auth,companyId,draftId,visible,bloque}:{auth:Auth;companyId:string;draftId:string|null;visible:boolean;bloque:boolean}) {
  const [revue,setRevue]=useState<Revue|null>(null); const [consentement,setConsentement]=useState(false);
  const [historique,setHistorique]=useState<Awaited<ReturnType<Auth['demandesValidationsRecentes']>>|null>(null);
  const [demande,setDemande]=useState<Demande|null>(null); const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false);
  const enCours=useRef(false); const actif=useRef(false); const selection=useRef({companyId,draftId}); selection.current={companyId,draftId};
  useEffect(() => {actif.current=true;return () => {actif.current=false;};},[]);
  useEffect(() => {setRevue(null);setConsentement(false);},[companyId,draftId]);
  async function charger() {
    if (!companyId || !draftId || enCours.current || bloque || demande) return;
    const company=companyId, draft=draftId; enCours.current=true; setBusy(true); setRevue(null); setConsentement(false); setMessage('');
    try { const r=await auth.revueComptable(company,draft); if (actif.current && selection.current.companyId===company && selection.current.draftId===draft) {setRevue(r);if(!r.ok)setMessage('Revue indisponible ou non autorisée : aucune conclusion ne peut être tirée.');} }
    finally {enCours.current=false;if(actif.current)setBusy(false);}
  }
  async function envoyer(d:Demande) {
    if (enCours.current || bloque || selection.current.companyId!==d.company || selection.current.draftId!==d.draft) return;
    enCours.current=true;setBusy(true);setMessage('');
    try {
      const r=await d.operation.envoyer(); if(!actif.current)return;
      if(r.etat==='validee') { setDemande(null);setRevue(null);setConsentement(false);setMessage(`Écriture ${r.id} confirmée pour le brouillon ${d.draft}.`); }
      else setMessage('Résultat non confirmé : une écriture peut déjà exister. Réessayez uniquement la même demande ; ne créez pas une nouvelle validation.');
    } finally {enCours.current=false;if(actif.current)setBusy(false);}
  }
  async function chargerHistorique() {
    if(enCours.current||bloque)return;
    enCours.current=true;setBusy(true);setHistorique(null);
    try {const r=await auth.demandesValidationsRecentes();if(actif.current)setHistorique(r);}
    finally {enCours.current=false;if(actif.current)setBusy(false);}
  }
  function valider() {
    if (!revue?.ok || !revue.periode || !revue.revue.balanced || revue.revue.lines.some(l=>!l.account_active) || !consentement || demande || busy || bloque || revue.revue.company_id!==companyId || revue.revue.draft_id!==draftId) return;
    try {
      const requestId=crypto.randomUUID(); const d=revue.revue; const period=revue.periode.id;
      const operation=auth.preparerValidation({requestId,draftId:d.draft_id,periodId:period,digest:d.digest,consentement:true});
      if(!operation){setMessage('Validation indisponible : aucune demande préparée.');return;}
      const pending={operation,requestId,company:companyId,draft:d.draft_id,digest:d.digest,period};setDemande(pending);void envoyer(pending);
    } catch {setMessage("Identifiant sécurisé indisponible : aucune demande préparée.");}
  }
  return <section hidden={!visible} aria-label="Validation expérimentale" className="mt-6 space-y-4 rounded-xl border border-rose-300 bg-rose-50 p-4">
    <h3 className="font-semibold">Validation comptable — test uniquement</h3>
    <p className="text-sm">Cette fonction reste fermée côté serveur. Une validation serait irréversible ici ; l'équilibre ne prouve ni la validité fiscale, ni la conformité du plan de comptes, ni la présence des pièces. Ne saisissez aucune donnée confidentielle.</p>
    {demande ? <div className="space-y-2"><p>Demande {demande.requestId} · Dossier {demande.company} · Brouillon {demande.draft} · Période {demande.period}.</p><p>Après déconnexion ou rechargement, cette clé est perdue. Une absence dans une liste ne prouve pas un échec ; vérifiez auprès d'un administrateur avant une nouvelle demande.</p><button type="button" disabled={busy||bloque||companyId!==demande.company||draftId!==demande.draft} onClick={()=>envoyer(demande)} className="rounded border px-3 py-2 disabled:opacity-50">Réessayer la même validation</button></div> : <>
      <button type="button" disabled={busy||bloque||!companyId||!draftId} onClick={charger} className="rounded border px-3 py-2 disabled:opacity-50">Revoir le brouillon sélectionné</button>
      {revue?.ok && <div className="space-y-3"><p>Dossier {revue.revue.company_id} · Brouillon {revue.revue.draft_id} · Journal {revue.revue.journal_id}</p><p>{revue.revue.entry_date} — {revue.revue.label}</p>
        <p>{revue.revue.balanced?'Totaux équilibrés':'Totaux non équilibrés'} : débit {revue.revue.debit_minor}, crédit {revue.revue.credit_minor} unités mineures.</p>
        <ol className="space-y-1 text-sm">{revue.revue.lines.map(l=><li key={l.id}>Ligne {l.number} · {l.account_code} — {l.account_label??'compte absent'} ({l.account_active?'actif':'inactif ou absent'}) · {l.direction==='debit'?'Débit':'Crédit'} {l.amount_minor}</li>)}</ol>
        <p>{revue.periode?`Période ouverte : ${revue.periode.starts_on} au ${revue.periode.ends_on}.`:'Aucune période ouverte correspondante.'}</p>
        <label className="flex items-start gap-2"><input type="checkbox" checked={consentement} disabled={busy||bloque} onChange={e=>setConsentement(e.target.checked)} /><span>J'ai examiné toutes les lignes et j'autorise explicitement cette comptabilisation de test.</span></label>
        <button type="button" disabled={busy||bloque||!consentement||!revue.periode||!revue.revue.balanced||revue.revue.lines.some(l=>!l.account_active)||revue.revue.company_id!==companyId||revue.revue.draft_id!==draftId} onClick={valider} className="rounded bg-rose-800 px-3 py-2 font-semibold text-white disabled:opacity-50">Comptabiliser ce brouillon</button>
      </div>}
    </>}
    <div className="space-y-2 border-t border-rose-300 pt-3">
      <button type="button" disabled={busy||bloque} onClick={chargerHistorique} className="rounded border px-3 py-2 disabled:opacity-50">Voir mes validations récentes</button>
      <p className="text-sm">Au plus 25 validations personnelles visibles sur 24 heures. Une absence ne prouve pas un échec ; vérifiez avant toute nouvelle demande.</p>
      {historique && (!historique.ok ? <p>Historique indisponible ou non autorisé.</p> : historique.items.length===0 ? <p>Aucune validation visible dans cette fenêtre.</p> : <ul>{historique.items.map(r=><li key={r.request_id}>Demande {r.request_id} · Écriture {r.entry_id} · Dossier {r.company_id} · Brouillon {r.draft_id} · Période {r.period_id} · Numéro {r.entry_number} · Date {r.entry_date}</li>)}</ul>)}
    </div>
    {message && <p role="status">{message}</p>}
  </section>;
}
