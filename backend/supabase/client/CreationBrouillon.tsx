import { useEffect, useRef, useState } from "react";
import { creerAuthSupabase } from "./auth";

type Auth = ReturnType<typeof creerAuthSupabase>;
type Operation = NonNullable<ReturnType<Auth["preparerBrouillon"]>>;
type Historique = Awaited<ReturnType<Auth["demandesBrouillonsRecentes"]>>;
type Ligne = { account_code: string; direction: "debit" | "credit"; amount_minor: string };

/** Interface d'essai volontairement désactivée sur le projet réel. */
export default function CreationBrouillon({ auth, companyId, visible, bloque }: { auth: Auth; companyId: string; visible: boolean; bloque: boolean }) {
  const [journaux, setJournaux] = useState<Awaited<ReturnType<Auth["journaux"]>> | null>(null);
  const [page, setPage] = useState(0);
  const [journal, setJournal] = useState("");
  const [date, setDate] = useState("");
  const [libelle, setLibelle] = useState("");
  const [lignes, setLignes] = useState<Ligne[]>([{ account_code: "", direction: "debit", amount_minor: "" }, { account_code: "", direction: "credit", amount_minor: "" }]);
  const [attente, setAttente] = useState<{ operation: Operation; entreprise: string; requestId: string } | null>(null);
  const [historique, setHistorique] = useState<Historique | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const envoiEnCours = useRef(false);
  const generationDossier = useRef(0);

  useEffect(() => {
    let actif = true; generationDossier.current++;
    setJournaux(null); setJournal(""); setPage(0);
    if (companyId) void auth.journaux(companyId, 0).then((result) => { if (actif) setJournaux(result); });
    return () => { actif = false; };
  }, [auth, companyId]);

  async function changerPage(next: number) {
    if (busy || bloque || !companyId) return;
    setBusy(true); setJournal(""); setJournaux(null); const generation = generationDossier.current;
    try { const result = await auth.journaux(companyId, next); if (generation === generationDossier.current) { setJournaux(result); if (result.ok) setPage(next); } }
    finally { setBusy(false); }
  }
  async function envoyer(creation: NonNullable<typeof attente>) {
    if (envoiEnCours.current || busy || bloque) return;
    envoiEnCours.current = true; setBusy(true); setMessage("");
    try {
      const result = await creation.operation.envoyer();
      if (result.etat === "cree") { setAttente(null); setHistorique(null); setJournal(""); setDate(""); setLibelle(""); setLignes([{ account_code: "", direction: "debit", amount_minor: "" }, { account_code: "", direction: "credit", amount_minor: "" }]); setMessage("Brouillon créé. Il n'est ni validé ni comptabilisé. Rouvrez la liste pour l'actualiser."); }
      else setMessage("Résultat non confirmé : le brouillon peut exister. Réessayez uniquement cette même demande. Un rechargement ou une déconnexion fait perdre sa clé.");
    } finally { envoiEnCours.current = false; setBusy(false); }
  }
  function creer(event: React.FormEvent) {
    event.preventDefault(); if (envoiEnCours.current || busy || bloque || attente || !companyId) return;
    try {
      const requestId = crypto.randomUUID();
      const operation = auth.preparerBrouillon({ requestId, journalId: journal, date, libelle, lignes });
      if (!operation) { setMessage("Vérifiez le journal, la date, le libellé et chaque ligne : comptes et montants entiers positifs sont obligatoires."); return; }
      const creation = { operation, entreprise: companyId, requestId }; setAttente(creation); void envoyer(creation);
    } catch { setMessage("Identifiant sécurisé indisponible : aucun envoi n'a été préparé."); }
  }
  async function voirHistorique() {
    if (busy || bloque) return;
    setBusy(true); setHistorique(null);
    try { setHistorique(await auth.demandesBrouillonsRecentes()); } finally { setBusy(false); }
  }
  function modifier(index: number, patch: Partial<Ligne>) { setLignes((old) => old.map((l, i) => i === index ? { ...l, ...patch } : l)); }

  return <section hidden={!visible} aria-label="Création expérimentale de brouillon" className="mt-6 space-y-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
    <h3 className="font-semibold">Création de brouillon — test uniquement</h3>
    <p className="text-sm">Les montants sont des entiers en unités mineures de la devise du dossier. Les brouillons peuvent être déséquilibrés et ne sont jamais comptabilisés ici. Ne saisissez aucune donnée confidentielle.</p>
    <p className="text-sm">Historique limité à 25 demandes sur 24 heures et aux accès actuels : une absence ne prouve pas un échec.</p>
    <button type="button" disabled={busy || bloque} onClick={voirHistorique} className="rounded border px-3 py-2 disabled:opacity-50">Voir mes demandes de brouillon</button>
    {historique && !historique.ok && <p role="alert">Historique indisponible : ne déduisez pas que la demande a échoué.</p>}
    {historique?.ok && (historique.items.length ? <ul className="text-sm">{historique.items.map((r) => <li key={r.request_id}>Demande {r.request_id} · Brouillon {r.draft_id} · Entreprise {r.company_id} · {r.created_at}</li>)}</ul> : <p>Aucune demande visible dans cette fenêtre.</p>)}
    {message && <p role="status">{message}</p>}
    {attente ? <div className="space-y-2"><p className="text-sm">Demande {attente.requestId} · Entreprise {attente.entreprise}. Notez ces références avant de quitter.</p><button type="button" disabled={busy || bloque} onClick={() => envoyer(attente)} className="rounded border border-indigo-700 px-3 py-2 disabled:opacity-50">Réessayer le même brouillon</button></div> : <form onSubmit={creer} className="space-y-3">
      {!companyId && <p>Sélectionnez d'abord une entreprise dans Dossiers.</p>}
      {companyId && journaux && !journaux.ok && <div role="alert">Journaux indisponibles. <button type="button" disabled={busy || bloque} onClick={() => changerPage(page)}>Réessayer les journaux</button></div>}
      {companyId && <><label className="block">Journal<select required value={journal} disabled={busy || bloque || !journaux?.ok} onChange={(e) => setJournal(e.target.value)} className="block w-full rounded border p-2"><option value="">Choisir un journal de cette page</option>{journaux?.ok && journaux.items.map((j) => <option key={j.id} value={j.id}>{j.code} — {j.name}</option>)}</select></label>
      {journaux?.ok && <nav aria-label="Pages des journaux pour le brouillon" className="flex gap-3"><button type="button" disabled={busy || bloque || page === 0} onClick={() => changerPage(page - 1)}>Précédent</button><span>Page {page + 1}</span><button type="button" disabled={busy || bloque || !journaux.suivante} onClick={() => changerPage(page + 1)}>Suivant</button></nav>}</>}
      <label className="block">Date du brouillon<input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="block w-full rounded border p-2" /></label>
      <label className="block">Libellé du brouillon<input required maxLength={500} value={libelle} onChange={(e) => setLibelle(e.target.value)} className="block w-full rounded border p-2" /></label>
      {lignes.map((l, i) => <fieldset key={i} className="space-y-2 rounded border p-3"><legend>Ligne {i + 1}</legend><label className="block">Compte {i + 1}<input required maxLength={30} value={l.account_code} onChange={(e) => modifier(i, { account_code: e.target.value })} className="block w-full rounded border p-2" /></label><label className="block">Sens {i + 1}<select value={l.direction} onChange={(e) => modifier(i, { direction: e.target.value as Ligne["direction"] })} className="block w-full rounded border p-2"><option value="debit">Débit</option><option value="credit">Crédit</option></select></label><label className="block">Montant entier en unités mineures {i + 1}<input required inputMode="numeric" pattern="[1-9][0-9]*" maxLength={19} value={l.amount_minor} onChange={(e) => modifier(i, { amount_minor: e.target.value })} className="block w-full rounded border p-2" /></label>{lignes.length > 1 && <button type="button" onClick={() => setLignes((old) => old.filter((_, n) => n !== i))}>Retirer la ligne {i + 1}</button>}</fieldset>)}
      <button type="button" disabled={busy || bloque || lignes.length >= 100} onClick={() => setLignes((old) => [...old, { account_code: "", direction: "debit", amount_minor: "" }])} className="rounded border px-3 py-2 disabled:opacity-50">Ajouter une ligne</button>
      <button type="submit" disabled={busy || bloque || !companyId || !journal} className="ml-2 rounded bg-indigo-700 px-3 py-2 text-white disabled:opacity-50">Créer le brouillon</button>
    </form>}
  </section>;
}
