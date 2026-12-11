import { useRef, useState } from "react";
import { creerAuthSupabase } from "./auth";

type Auth = ReturnType<typeof creerAuthSupabase>;
type Operation = NonNullable<ReturnType<Auth["preparerJournal"]>>;

/** Saisie expérimentale sans sauvegarde locale ; ne contourne pas les permissions serveur. */
export default function CreationJournal({ auth, companyId, visible, bloque }: { auth: Auth; companyId: string; visible: boolean; bloque: boolean }) {
  const [code, setCode] = useState("");
  const [nom, setNom] = useState("");
  const [attente, setAttente] = useState<{ operation: Operation; entreprise: string; requestId: string; code: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const envoiEnCours = useRef(false);
  const [message, setMessage] = useState("");

  async function envoyer(creation: NonNullable<typeof attente>) {
    if (envoiEnCours.current || busy || bloque) return;
    envoiEnCours.current = true; setBusy(true); setMessage("");
    try {
      const result = await creation.operation.envoyer();
      if (result.etat === "cree") {
        setAttente(null); setCode(""); setNom("");
        setMessage("Journal créé. Rouvrez la liste des journaux pour l'actualiser.");
      } else {
        setMessage("Résultat non confirmé : le journal peut exister. Réessayez uniquement cette même demande. Une déconnexion ou un rechargement fait perdre sa clé.");
      }
    } finally { envoiEnCours.current = false; setBusy(false); }
  }
  function creer(event: React.FormEvent) {
    event.preventDefault();
    if (envoiEnCours.current || busy || bloque || attente || !companyId) return;
    try {
      const requestId = crypto.randomUUID();
      const operation = auth.preparerJournal(requestId, companyId, code, nom);
      if (!operation) { setMessage("Vérifiez le dossier, le code et le nom du journal."); return; }
      const creation = { operation, entreprise: companyId, requestId, code };
      setAttente(creation); void envoyer(creation);
    } catch { setMessage("Identifiant sécurisé indisponible : aucun envoi n'a été préparé."); }
  }

  return <section hidden={!visible} aria-label="Création expérimentale de journal" className="mt-6 space-y-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
    <h3 className="font-semibold">Création de journal — test uniquement</h3>
    <p className="text-sm">Réservée aux propriétaires et administrateurs autorisés. N'utilisez pas de données confidentielles dans cet espace d'essai.</p>
    {message && <p role="status">{message}</p>}
    {attente ? <div className="space-y-2"><p className="text-sm">Demande {attente.requestId} · Entreprise {attente.entreprise} · Code {attente.code}. Notez ces références avant de quitter.</p><p className="text-sm">Après rechargement, vérifiez les journaux de l'entreprise et contactez un administrateur avant toute nouvelle demande : une liste incomplète ou inaccessible ne prouve pas un échec.</p><button type="button" disabled={busy || bloque} onClick={() => envoyer(attente)} className="rounded border border-indigo-700 px-3 py-2 disabled:opacity-50">Réessayer le même journal</button></div> : <form onSubmit={creer} className="space-y-3">
      {!companyId && <p>Sélectionnez d'abord une entreprise dans Dossiers.</p>}
      <label className="block">Code du journal<input required maxLength={20} pattern="[A-Za-z0-9][A-Za-z0-9-]{0,19}" value={code} onChange={(e) => setCode(e.target.value)} className="block w-full rounded border p-2" /></label>
      <label className="block">Nom du journal<input required maxLength={200} value={nom} onChange={(e) => setNom(e.target.value)} className="block w-full rounded border p-2" /></label>
      <button type="submit" disabled={busy || bloque || !companyId} className="rounded bg-indigo-700 px-3 py-2 text-white disabled:opacity-50">Créer le journal</button>
    </form>}
  </section>;
}
