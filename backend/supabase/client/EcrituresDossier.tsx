import { useEffect,useRef,useState } from 'react';
import type { creerAuthSupabase } from './auth';
import type { CurseurEcriture } from './ecrituresComptables';
import Contrepassation from './Contrepassation';
type Auth=ReturnType<typeof creerAuthSupabase>;
type Liste=Awaited<ReturnType<Auth['ecritures']>>;
type Detail=Awaited<ReturnType<Auth['detailEcriture']>>;
/** Consultation expérimentale, fonctions serveur non ouvertes. */
export default function EcrituresDossier({auth,companyId,visible,bloque}:{auth:Auth;companyId:string;visible:boolean;bloque:boolean}) {
 const [liste,setListe]=useState<Liste|null>(null);const [detail,setDetail]=useState<Detail|null>(null);const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);
 const actif=useRef(false),enCours=useRef(false),selection=useRef(companyId);selection.current=companyId;
 useEffect(()=>{actif.current=true;return ()=>{actif.current=false;};},[]);
 useEffect(()=>{setListe(null);setDetail(null);setMessage('');},[companyId]);
 async function charger(curseur:CurseurEcriture|null=null){if(!companyId||enCours.current||bloque)return;const c=companyId;enCours.current=true;setBusy(true);setMessage('');setListe(null);setDetail(null);
  try{const r=await auth.ecritures(c,curseur);if(actif.current&&selection.current===c){setListe(r);if(!r.ok)setMessage('Liste indisponible ou non autorisée.');}}
  finally{enCours.current=false;if(actif.current)setBusy(false);}}
 async function ouvrir(id:string){if(!companyId||enCours.current||bloque)return;const c=companyId;enCours.current=true;setBusy(true);setDetail(null);setMessage('');
  try{const r=await auth.detailEcriture(c,id);if(actif.current&&selection.current===c){setDetail(r);if(!r.ok)setMessage('Détail indisponible, incohérent ou non autorisé.');}}
  finally{enCours.current=false;if(actif.current)setBusy(false);}}
 return <section hidden={!visible} aria-label="Écritures comptabilisées" className="mt-6 space-y-4 rounded-xl border border-indigo-300 bg-indigo-50 p-4">
  <h3 className="font-semibold">Écritures comptabilisées — consultation de test</h3>
  <p className="text-sm">Seules les écritures scellées sont présentées. Cette liste paginée peut changer entre deux consultations ; elle n'est ni une sauvegarde ni une validation fiscale. Les fonctions serveur restent fermées.</p>
  <button type="button" disabled={!companyId||busy||bloque} onClick={()=>charger()} className="rounded border px-3 py-2 disabled:opacity-50">Charger les écritures</button>
  {liste?.ok&&(liste.items.length?<ul className="space-y-2">{liste.items.map(e=><li key={e.id}><button type="button" disabled={busy||bloque} onClick={()=>ouvrir(e.id)} className="text-left text-indigo-700 underline disabled:opacity-50">{e.entry_date} · N° {e.entry_number} · {e.label}{e.reversal_of?' · Contrepassation':''}</button></li>)}</ul>:<p>Aucune écriture visible sur cette page.</p>)}
  {liste?.ok&&liste.suivante&&liste.curseur&&<button type="button" disabled={busy||bloque} onClick={()=>charger(liste.curseur)} className="rounded border px-3 py-2 disabled:opacity-50">Page suivante</button>}
  {detail?.ok&&<div className="space-y-2 rounded border bg-white p-3"><h4 className="font-semibold">Détail de l'écriture</h4><p>Dossier {detail.detail.company_id} · Écriture {detail.detail.id}</p><p>Journal {detail.detail.journal_id} · Période {detail.detail.period_id} · N° {detail.detail.entry_number}</p><p>{detail.detail.entry_date} — {detail.detail.label}</p>
   {detail.detail.reversal_of&&<p>Contrepassation de {detail.detail.reversal_of} · Motif : {detail.detail.reversal_reason}</p>}{detail.detail.reversed_by&&<p>Contrepassée par {detail.detail.reversed_by}</p>}
   <ol className="space-y-1 text-sm">{detail.detail.lines.map(l=><li key={l.id}>Ligne {l.number} · {l.account_code} — {l.account_label} · {l.direction==='debit'?'Débit':'Crédit'} {l.amount_minor}</li>)}</ol>
   <p>Débit {detail.detail.debit_minor} · Crédit {detail.detail.credit_minor} unités mineures.</p></div>}
  {import.meta.env.VITE_SUPABASE_CONTREPASSATION_TEST === "enabled" && <Contrepassation auth={auth} companyId={companyId} detail={detail?.ok?detail.detail:null} bloque={bloque||busy} onConfirmee={()=>{setDetail(null);setListe(null);}} />}
  {message&&<p role="status">{message}</p>}
 </section>;
}
