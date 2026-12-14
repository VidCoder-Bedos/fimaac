import { useEffect, useRef, useState } from 'react';
import type { creerAuthSupabase } from './auth';

type Auth = ReturnType<typeof creerAuthSupabase>;
type Liste = Awaited<ReturnType<Auth['periodes']>>;
type Historique = Awaited<ReturnType<Auth['demandesPeriodesRecentes']>>;
type Operation = NonNullable<ReturnType<Auth['preparerPeriode']>>;
type Demande = { operation: Operation; requestId: string; company: string; debut: string; fin: string };
type Fermeture = { company: string; id: string; debut: string; fin: string };

/** Essai isolé : les fonctions serveur restent fermées. */
export default function PeriodesDossier({auth, companyId, visible, bloque}: {auth: Auth; companyId: string; visible: boolean; bloque: boolean}) {
  const [debut,setDebut]=useState(''); const [fin,setFin]=useState('');
  const [liste,setListe]=useState<Liste|null>(null); const [historique,setHistorique]=useState<Historique|null>(null);
  const [demande,setDemande]=useState<Demande|null>(null); const [fermeture,setFermeture]=useState<Fermeture|null>(null);
  const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false);
  const enCours=useRef(false); const actif=useRef(false); const selection=useRef(companyId); selection.current=companyId;
  useEffect(()=>{actif.current=true;return ()=>{actif.current=false;};},[]);
  useEffect(()=>{setListe(null);setFermeture(null);setMessage('');},[companyId]);
  async function charger(curseur: {date:string;id:string}|null = null) {
    if(!companyId || enCours.current || bloque)return;
    const cible=companyId; enCours.current=true;setBusy(true);setMessage('');setListe(null);
    try {const r=await auth.periodes(cible,curseur);if(actif.current&&selection.current===cible){setListe(r);if(!r.ok)setMessage('Périodes indisponibles : aucune conclusion ne peut être tirée.');}}
    finally {enCours.current=false;if(actif.current)setBusy(false);}
  }
  async function voirHistorique() {
    if(enCours.current||bloque)return;enCours.current=true;setBusy(true);setHistorique(null);
    try {const r=await auth.demandesPeriodesRecentes();if(actif.current)setHistorique(r);}
    finally {enCours.current=false;if(actif.current)setBusy(false);}
  }
  async function envoyer(d:Demande) {
    if(enCours.current||bloque||selection.current!==d.company)return;enCours.current=true;setBusy(true);setMessage('');
    try {const r=await d.operation.envoyer();if(!actif.current)return;
      if(r.etat==='cree'&&selection.current===d.company){setDemande(null);setDebut('');setFin('');setListe(null);setMessage(`Période ${r.id} créée. Rechargez la liste.`);}
      else setMessage('Résultat non confirmé : la période peut exister. Réessayez uniquement la même demande dans son dossier.');
    } finally {enCours.current=false;if(actif.current)setBusy(false);}
  }
  function creer(e:React.FormEvent) {
    e.preventDefault();if(!companyId||enCours.current||bloque||demande)return;
    try {const requestId=crypto.randomUUID();const operation=auth.preparerPeriode(requestId,companyId,debut,fin);
      if(!operation){setMessage('Vérifiez les dates de la période.');return;}
      const d={operation,requestId,company:companyId,debut,fin};setDemande(d);void envoyer(d);
    } catch {setMessage("Identifiant sécurisé indisponible : aucune demande préparée.");}
  }
  async function confirmerFermeture() {
    const f=fermeture;if(!f||selection.current!==f.company||enCours.current||bloque)return;
    enCours.current=true;setBusy(true);setMessage('');
    try {const r=await auth.fermerPeriode(f.company,f.id);if(!actif.current)return;
      setFermeture(null);setListe(null);
      if(selection.current===f.company)setMessage(r==='confirmee'?'Période clôturée. Rechargez la liste.':'Clôture non confirmée : elle peut avoir eu lieu. Rechargez la liste et vérifiez avant toute autre action.');
    } finally {enCours.current=false;if(actif.current)setBusy(false);}
  }
  return <section hidden={!visible} aria-label="Périodes du dossier" className="mt-6 space-y-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
    <h3 className="font-semibold">Périodes comptables — test uniquement</h3>
    <p className="text-sm">Fonctions fermées côté serveur. Création et clôture réservées aux administrateurs ; la clôture est irréversible dans ce parcours et ne remplace pas les contrôles de fin d'exercice.</p>
    <p className="text-sm">Liste par pages de 25 : des changements entre pages peuvent provoquer des omissions. Une liste vide ne prouve pas une absence.</p>
    <button type="button" disabled={!companyId||busy||bloque} onClick={()=>charger()} className="rounded border px-3 py-2 disabled:opacity-50">Charger les périodes</button>
    {liste?.ok && (liste.items.length?<ul className="space-y-2">{liste.items.map(p=><li key={p.id}>{p.starts_on} au {p.ends_on} · {p.state==='open'?'Ouverte':'Clôturée'} {p.state==='open'&&<button type="button" disabled={busy||bloque} onClick={()=>setFermeture({company:companyId,id:p.id,debut:p.starts_on,fin:p.ends_on})} className="rounded border px-2 py-1 disabled:opacity-50">Clôturer {p.starts_on}</button>}</li>)}</ul>:<p>Aucune période visible sur cette page.</p>)}
    {liste?.ok&&liste.suivante&&liste.curseur&&<button type="button" disabled={busy||bloque} onClick={()=>charger(liste.curseur)} className="rounded border px-3 py-2 disabled:opacity-50">Page suivante</button>}
    {fermeture&&<div className="space-y-2"><p>Confirmer la clôture irréversible de la période du {fermeture.debut} au {fermeture.fin} pour le dossier {fermeture.company} ?</p><button type="button" disabled={busy||bloque||companyId!==fermeture.company} onClick={confirmerFermeture} className="rounded border border-rose-700 px-3 py-2 disabled:opacity-50">Confirmer la clôture</button> <button type="button" disabled={busy||bloque} onClick={()=>setFermeture(null)} className="rounded border px-3 py-2">Annuler</button></div>}
    {message&&<p role="status">{message}</p>}
    {demande?<div className="space-y-2"><p>Demande {demande.requestId} · Dossier {demande.company} · Période du {demande.debut} au {demande.fin}. Notez ces références avant de quitter.</p><p>Après rechargement ou déconnexion, la clé en mémoire est perdue ; vérifiez avant toute nouvelle demande.</p><button type="button" disabled={busy||bloque||companyId!==demande.company} onClick={()=>envoyer(demande)} className="rounded border px-3 py-2 disabled:opacity-50">Réessayer la même période</button></div>:<form onSubmit={creer} className="space-y-3">
      <label className="block">Début de la période<input type="date" min="1900-01-01" max="9999-12-31" required value={debut} onChange={e=>setDebut(e.target.value)} className="block w-full rounded border p-2" /></label>
      <label className="block">Fin de la période<input type="date" min="1900-01-01" max="9999-12-31" required value={fin} onChange={e=>setFin(e.target.value)} className="block w-full rounded border p-2" /></label>
      <button type="submit" disabled={busy||bloque||!companyId} className="rounded bg-indigo-700 px-3 py-2 text-white disabled:opacity-50">Créer la période</button>
    </form>}
    <div className="space-y-2 border-t border-amber-300 pt-3"><button type="button" disabled={busy||bloque} onClick={voirHistorique} className="rounded border px-3 py-2 disabled:opacity-50">Voir mes demandes de période</button><p className="text-sm">Au plus 25 demandes personnelles sur 24 heures. Une absence ne démontre pas un échec.</p>
      {historique&&(!historique.ok?<p>Historique indisponible ou non autorisé.</p>:historique.items.length?<ul>{historique.items.map(r=><li key={r.request_id}>Demande {r.request_id} · Dossier {r.company_id} · Période {r.period_id} · {r.starts_on} au {r.ends_on} · {r.state==='open'?'Ouverte':'Clôturée'}</li>)}</ul>:<p>Aucune demande visible dans cette fenêtre.</p>)}
    </div>
  </section>;
}
