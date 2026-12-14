import { useEffect,useRef,useState } from 'react';
import type { creerAuthSupabase } from './auth';
import type { DetailEcriture } from './ecrituresComptables';
type Auth=ReturnType<typeof creerAuthSupabase>;
type Operation=NonNullable<ReturnType<Auth['preparerContrepassation']>>;
type Demande={operation:Operation;requestId:string;company:string;entry:string;period:string;date:string;motif:string};
type Historique=Awaited<ReturnType<Auth['demandesContrepassationsRecentes']>>;
/** Préparation de correction : aucun accès serveur ouvert par ce composant. */
export default function Contrepassation({auth,companyId,detail,bloque,onConfirmee}:{auth:Auth;companyId:string;detail:DetailEcriture|null;bloque:boolean;onConfirmee:()=>void}) {
 const [date,setDate]=useState('');const [motif,setMotif]=useState('');const [consentement,setConsentement]=useState(false);
 const [periode,setPeriode]=useState<{id:string;starts_on:string;ends_on:string}|null>(null);const [controle,setControle]=useState(false);
 const [demande,setDemande]=useState<Demande|null>(null);const [historique,setHistorique]=useState<Historique|null>(null);
 const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);const actif=useRef(false),enCours=useRef(false);
 const selection=useRef({companyId,entry:detail?.id??null,date});selection.current={companyId,entry:detail?.id??null,date};
 useEffect(()=>{actif.current=true;return ()=>{actif.current=false;};},[]);
 useEffect(()=>{setPeriode(null);setControle(false);setConsentement(false);},[companyId,detail?.id,date]);
 async function controlerPeriode(){if(!detail||!companyId||!date||date<detail.entry_date||bloque||enCours.current||demande)return;
  const c=companyId,entry=detail.id,jour=date;enCours.current=true;setBusy(true);setPeriode(null);setControle(false);setConsentement(false);setMessage('');
  try{const r=await auth.periodePourDate(c,jour);if(actif.current&&selection.current.companyId===c&&selection.current.entry===entry&&selection.current.date===jour){if(r.ok){setPeriode(r.periode);setControle(true);}else setMessage('Période indisponible ou non autorisée.');}}
  finally{enCours.current=false;if(actif.current)setBusy(false);}}
 async function envoyer(d:Demande){if(enCours.current||bloque||selection.current.companyId!==d.company||selection.current.entry!==d.entry)return;enCours.current=true;setBusy(true);setMessage('');
  try{const r=await d.operation.envoyer();if(!actif.current)return;if(r.etat==='confirmee'){setDemande(null);setPeriode(null);setControle(false);setConsentement(false);setDate('');setMotif('');setMessage(`Contrepassation ${r.id} confirmée pour l'écriture ${d.entry}.`);onConfirmee();}else setMessage('Résultat non confirmé : une contrepassation peut déjà exister. Réessayez uniquement la même demande.');}
  finally{enCours.current=false;if(actif.current)setBusy(false);}}
 function valider(){if(!detail||detail.company_id!==companyId||detail.reversal_of||detail.reversed_by||!periode||!controle||!consentement||!date||date<detail.entry_date||demande||enCours.current||bloque)return;
  try{const requestId=crypto.randomUUID();const operation=auth.preparerContrepassation({requestId,entryId:detail.id,periodId:periode.id,date,motif,consentement:true});
   if(!operation){setMessage('Vérifiez la date et le motif.');return;}const d={operation,requestId,company:companyId,entry:detail.id,period:periode.id,date,motif:motif.trim()};setDemande(d);void envoyer(d);
  }catch{setMessage('Identifiant sécurisé indisponible : aucune demande préparée.');}}
 async function consulterHistorique(){if(enCours.current||bloque)return;enCours.current=true;setBusy(true);setHistorique(null);
  try{const r=await auth.demandesContrepassationsRecentes();if(actif.current)setHistorique(r);}finally{enCours.current=false;if(actif.current)setBusy(false);}}
 return <div aria-label="Contrepassation expérimentale" role="region" className="space-y-3 rounded border border-rose-300 bg-rose-50 p-3">
  <h4 className="font-semibold">Contrepassation — test uniquement</h4><p className="text-sm">Fonction fermée côté serveur. La correction crée une nouvelle écriture inverse sans effacer l'original. Elle exige une vérification humaine et ne valide ni fiscalité ni pièces.</p>
  {demande?<div className="space-y-2"><p>Demande {demande.requestId} · Dossier {demande.company} · Source {demande.entry} · Période {demande.period} · Date {demande.date} · Motif {demande.motif}.</p><p>Après rechargement ou déconnexion, la clé est perdue. Vérifiez les écritures avant toute nouvelle demande : une absence dans l'historique ne prouve pas un échec.</p><button type="button" disabled={busy||bloque||companyId!==demande.company||detail?.id!==demande.entry} onClick={()=>envoyer(demande)} className="rounded border px-3 py-2 disabled:opacity-50">Réessayer la même contrepassation</button></div>:
   !detail?<p>Sélectionnez d'abord une écriture scellée.</p>:detail.reversal_of?<p>Une contrepassation ne peut pas être contrepassée ici.</p>:detail.reversed_by?<p>Cette écriture est déjà contrepassée par {detail.reversed_by}.</p>:<div className="space-y-2">
    <p>Source {detail.id} · Dossier {detail.company_id} · Date {detail.entry_date} · Journal {detail.journal_id} · N° {detail.entry_number}.</p>
    <p>Les lignes inverses proposées :</p><ol className="space-y-1 text-sm">{detail.lines.map(l=><li key={l.id}>Ligne {l.number} · {l.account_code} — {l.account_label} · {l.direction==='debit'?'Crédit':'Débit'} {l.amount_minor}</li>)}</ol>
    <label className="block">Date de contrepassation<input type="date" min={detail.entry_date} max="9999-12-31" value={date} onChange={e=>setDate(e.target.value)} className="block w-full rounded border p-2" /></label>
    <label className="block">Motif de contrepassation<input maxLength={500} value={motif} onChange={e=>{setMotif(e.target.value);setConsentement(false);}} className="block w-full rounded border p-2" /></label>
    <button type="button" disabled={busy||bloque||!date||date<detail.entry_date} onClick={controlerPeriode} className="rounded border px-3 py-2 disabled:opacity-50">Vérifier la période</button>
    {controle&&<p>{periode?`Période ouverte : ${periode.starts_on} au ${periode.ends_on}.`:'Aucune période ouverte correspondante.'}</p>}
    <label className="flex items-start gap-2"><input type="checkbox" checked={consentement} disabled={busy||bloque||!periode||!motif.trim()} onChange={e=>setConsentement(e.target.checked)} /><span>J'ai examiné la source et toutes les lignes inverses et j'autorise explicitement cette contrepassation de test.</span></label>
    <button type="button" disabled={busy||bloque||!periode||!consentement||!motif.trim()} onClick={valider} className="rounded bg-rose-800 px-3 py-2 text-white disabled:opacity-50">Confirmer la contrepassation</button>
   </div>}
  <div className="space-y-2 border-t border-rose-300 pt-3"><button type="button" disabled={busy||bloque} onClick={consulterHistorique} className="rounded border px-3 py-2 disabled:opacity-50">Voir mes contrepassations récentes</button><p className="text-sm">Au plus 25 demandes personnelles sur 24 heures. Une absence ne prouve pas un échec.</p>
   {historique&&(!historique.ok?<p>Historique indisponible ou non autorisé.</p>:historique.items.length?<ul>{historique.items.map(r=><li key={r.request_id}>Demande {r.request_id} · Dossier {r.company_id} · Source {r.source_id} · Correction {r.entry_id} · Période {r.period_id} · Date {r.entry_date} · N° {r.entry_number}</li>)}</ul>:<p>Aucune demande visible dans cette fenêtre.</p>)}
  </div>{message&&<p role="status">{message}</p>}
 </div>;
}
