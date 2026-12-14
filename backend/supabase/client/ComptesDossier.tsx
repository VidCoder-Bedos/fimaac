import { useEffect, useRef, useState } from 'react';
import type { creerAuthSupabase } from './auth';

type Auth = ReturnType<typeof creerAuthSupabase>;
type Operation = NonNullable<ReturnType<Auth['preparerCompte']>>;
type Resultat = Awaited<ReturnType<Auth['comptes']>>;
type Demande = { operation: Operation; requestId: string; company: string; code: string };

/** Référentiel expérimental, sans préchargement ni garantie réglementaire. */
export default function ComptesDossier({ auth, companyId, visible, bloque }: { auth: Auth; companyId: string; visible: boolean; bloque: boolean }) {
  const [code, setCode] = useState(''); const [label, setLabel] = useState('');
  const [liste, setListe] = useState<Resultat | null>(null); const [message, setMessage] = useState('');
  const [demande, setDemande] = useState<Demande | null>(null); const [desactivation, setDesactivation] = useState<{ company: string; code: string } | null>(null);
  const [busy, setBusy] = useState(false); const enCours = useRef(false); const actif = useRef(false); const companyRef = useRef(companyId);
  companyRef.current = companyId;
  useEffect(() => { actif.current = true; return () => { actif.current = false; }; }, []);
  useEffect(() => { setListe(null); setDesactivation(null); }, [companyId]);
  async function charger(apres = '') {
    if (!companyId || enCours.current || bloque) return;
    const cible = companyId; enCours.current = true; setBusy(true); setMessage('');
    try { const r = await auth.comptes(cible, apres); if (actif.current && companyRef.current === cible) { setListe(r); if (!r.ok) setMessage('Liste indisponible : aucun résultat ne peut être déduit.'); } }
    finally { enCours.current = false; if (actif.current) setBusy(false); }
  }
  async function envoyer(d: Demande) {
    if (enCours.current || bloque || companyRef.current !== d.company) return;
    enCours.current = true; setBusy(true); setMessage('');
    try {
      const result = await d.operation.envoyer();
      if (!actif.current) return;
      if (result.etat === 'cree' && companyRef.current === d.company) {
        setDemande(null); setCode(''); setLabel(''); setListe(null); setMessage('Compte créé. Rechargez la liste pour le consulter.');
      } else setMessage('Résultat non confirmé : le compte peut exister. Réessayez uniquement la même demande dans son dossier.');
    } finally { enCours.current = false; if (actif.current) setBusy(false); }
  }
  function creer(event: React.FormEvent) {
    event.preventDefault(); if (!companyId || enCours.current || bloque || demande) return;
    try {
      const requestId = crypto.randomUUID(); const operation = auth.preparerCompte(requestId, companyId, code, label);
      if (!operation) { setMessage('Vérifiez le code et le libellé.'); return; }
      const d = { operation, requestId, company: companyId, code: code.trim() }; setDemande(d); void envoyer(d);
    } catch { setMessage("Identifiant sécurisé indisponible : aucun envoi n'a été préparé."); }
  }
  async function confirmerDesactivation() {
    const d = desactivation; if (!d || d.company !== companyRef.current || enCours.current || bloque) return;
    enCours.current = true; setBusy(true); setMessage('');
    try {
      const r = await auth.desactiverCompte(d.company, d.code);
      if (!actif.current || companyRef.current !== d.company) return;
      if (r === 'confirmee') { setDesactivation(null); setListe(null); setMessage('Compte désactivé. Rechargez la liste.'); }
      else setMessage('Désactivation non confirmée : elle peut avoir eu lieu. Rechargez la liste avant toute autre action.');
    } finally { enCours.current = false; if (actif.current) setBusy(false); }
  }
  return <section hidden={!visible} aria-label="Comptes du dossier" className="mt-6 space-y-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
    <h3 className="font-semibold">Comptes du dossier — test uniquement</h3>
    <p className="text-sm">Aucun plan réglementaire n'est fourni : les codes et libellés doivent être vérifiés par un professionnel pour le pays concerné. La création et la désactivation sont réservées aux administrateurs. Une désactivation est irréversible ici et n'efface pas l'historique.</p>
    <p className="text-sm">Liste par pages de 25 ; des modifications entre pages peuvent entraîner des omissions. Une erreur ou une liste vide ne prouvent pas l'absence de comptes.</p>
    <button type="button" disabled={!companyId || busy || bloque} onClick={() => charger()} className="rounded border px-3 py-2 disabled:opacity-50">Charger les comptes</button>
    {liste?.ok && (liste.items.length ? <ul className="space-y-2 text-sm">{liste.items.map(c => <li key={c.id}>{c.code} — {c.label} · {c.active ? 'Actif' : 'Désactivé'} {c.active && <button type="button" disabled={busy || bloque} onClick={() => setDesactivation({ company: companyId, code: c.code })} className="rounded border px-2 py-1 disabled:opacity-50">Désactiver {c.code}</button>}</li>)}</ul> : <p>Aucun compte visible sur cette page.</p>)}
    {liste?.ok && liste.suivante && <button type="button" disabled={busy || bloque} onClick={() => charger(liste.curseur)} className="rounded border px-3 py-2 disabled:opacity-50">Page suivante</button>}
    {desactivation && <div className="space-y-2"><p>Confirmer la désactivation irréversible du compte {desactivation.code} pour ce dossier ? Les écritures historiques sont conservées.</p><button type="button" disabled={busy || bloque} onClick={confirmerDesactivation} className="rounded border border-rose-700 px-3 py-2">Confirmer la désactivation</button> <button type="button" disabled={busy || bloque} onClick={() => setDesactivation(null)} className="rounded border px-3 py-2">Annuler</button></div>}
    {message && <p role="status">{message}</p>}
    {demande ? <div className="space-y-2"><p>Demande {demande.requestId} · Dossier {demande.company} · Compte {demande.code}. Notez ces références avant de quitter.</p><p>Après rechargement ou déconnexion, la clé en mémoire est perdue : vérifiez le dossier avant de refaire une demande. Une liste vide ne prouve pas un échec.</p><button type="button" disabled={busy || bloque || companyId !== demande.company} onClick={() => envoyer(demande)} className="rounded border px-3 py-2 disabled:opacity-50">Réessayer le même compte</button></div> : <form onSubmit={creer} className="space-y-3">
      <label className="block">Code du compte<input required maxLength={30} value={code} onChange={e => setCode(e.target.value)} className="block w-full rounded border p-2" /></label>
      <label className="block">Libellé du compte<input required maxLength={200} value={label} onChange={e => setLabel(e.target.value)} className="block w-full rounded border p-2" /></label>
      <button type="submit" disabled={busy || bloque || !companyId} className="rounded bg-indigo-700 px-3 py-2 text-white disabled:opacity-50">Créer le compte</button>
    </form>}
  </section>;
}
