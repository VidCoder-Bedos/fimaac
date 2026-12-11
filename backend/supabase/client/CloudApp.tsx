import { useEffect, useState } from "react";
import CreationBrouillon from "./CreationBrouillon";
import CreationJournal from "./CreationJournal";
import ExportConsultatif from "./ExportConsultatif";
import BalanceConsultative from "./BalanceConsultative";
import ComptesDossier from "./ComptesDossier";
import ValidationBrouillon from "./ValidationBrouillon";
import PeriodesDossier from "./PeriodesDossier";
import EcrituresDossier from "./EcrituresDossier";
import ReconciliationOriginal from "./ReconciliationOriginal";
import { creerAuthSupabase, urlConfirmationPermise } from "./auth";

type Auth = ReturnType<typeof creerAuthSupabase>;
type Dossiers = Awaited<ReturnType<Auth["dossiers"]>>;
type Journaux = Awaited<ReturnType<Auth["journaux"]>>;
type Documents = Awaited<ReturnType<Auth["documents"]>>;
type Brouillons = Awaited<ReturnType<Auth["brouillons"]>>;
type Lignes = Awaited<ReturnType<Auth["lignesBrouillon"]>>;
type Controle = Awaited<ReturnType<Auth["verifierBrouillon"]>>;
type CreationsRecentes = Awaited<ReturnType<Auth["creationsRecentes"]>>;
type Creation = NonNullable<ReturnType<Auth["preparerOrganisation"]>>;
type Vue = "dossiers" | "documents" | "comptabilite" | "journaux";

/** Mode d'essai isolé : aucun composant ni store du prototype n'est chargé. */
export default function CloudApp() {
  const [auth] = useState<Auth | null>(() => {
    try { return creerAuthSupabase(import.meta.env.VITE_SUPABASE_URL ?? "", import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ""); }
    catch { return null; }
  });
  const [motOublie, setMotOublie] = useState(false);
  const [recuperationActive, setRecuperationActive] = useState(false);
  const [inscription, setInscription] = useState(false);
  const [confirmationMotDePasse, setConfirmationMotDePasse] = useState("");
  const [avisInscription, setAvisInscription] = useState("");
  const redirectInscription = urlConfirmationPermise(import.meta.env.VITE_SUPABASE_EMAIL_REDIRECT_URL ?? "", window.location.origin);
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [facteurs, setFacteurs] = useState<Array<{ id: string; nom: string }>>([]);
  const [facteur, setFacteur] = useState("");
  const [codeMfa, setCodeMfa] = useState("");
  const [secretTotp, setSecretTotp] = useState("");
  const [codeInscription, setCodeInscription] = useState("");
  const [avisSecurite, setAvisSecurite] = useState("");
  const [user, setUser] = useState<{ id: string; email: string | null } | null>(null);
  const [dossiers, setDossiers] = useState<Dossiers | null>(null);
  const [message, setMessage] = useState("");
  const [vue, setVue] = useState<Vue>("dossiers");
  const [pageOrganisations, setPageOrganisations] = useState(0);
  const [pageEntreprises, setPageEntreprises] = useState(0);
  const creationActivee = import.meta.env.VITE_SUPABASE_DOSSIERS_WRITE === "enabled";
  const [nomOrganisation, setNomOrganisation] = useState("");
  const [paysOrganisation, setPaysOrganisation] = useState("TG");
  const [nomEntreprise, setNomEntreprise] = useState("");
  const [organisationEntreprise, setOrganisationEntreprise] = useState("");
  const [paysEntreprise, setPaysEntreprise] = useState("TG");
  const [deviseEntreprise, setDeviseEntreprise] = useState("XOF");
  const [creationEnAttente, setCreationEnAttente] = useState<{ operation: Creation; genre: "organisation" | "entreprise" } | null>(null);
  const [creationsRecentes, setCreationsRecentes] = useState<CreationsRecentes | null>(null);
  const [avisCreation, setAvisCreation] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [journaux, setJournaux] = useState<Journaux | null>(null);
  const [documents, setDocuments] = useState<Documents | null>(null);
  const [brouillons, setBrouillons] = useState<Brouillons | null>(null);
  const [lignes, setLignes] = useState<Lignes | null>(null);
  const [brouillonActif, setBrouillonActif] = useState<string | null>(null);
  const [pageListe, setPageListe] = useState(0);
  const [controle, setControle] = useState<Controle | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Supabase peut ajouter un jeton au fragment après confirmation ; ne pas le conserver dans l'URL.
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    if (fragment.has("access_token") || fragment.has("refresh_token") || fragment.has("error_code")) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      if (fragment.get("type") === "recovery" && auth && redirectInscription && fragment.get("access_token") && fragment.get("refresh_token")) {
        setBusy(true);
        void auth.ouvrirRecuperation(fragment.get("access_token")!, fragment.get("refresh_token")!).then((resultat) => {
          if (!resultat.ok) { setAvisInscription("Lien invalide ou expiré. Demandez un nouveau lien de réinitialisation."); return; }
          setRecuperationActive(true); setFacteurs(resultat.facteurs); setFacteur(resultat.facteurs[0]?.id ?? "");
        }).finally(() => setBusy(false));
      } else setAvisInscription("Si votre lien était valide, vous pouvez maintenant vous connecter. Sinon, demandez un nouveau lien.");
    }
  }, [auth, redirectInscription]);

  const entrepriseActive = dossiers?.ok ? dossiers.entreprises.find((c) => c.id === companyId) : undefined;

  async function finaliserConnexion() {
    if (!auth) return;
    const identite = await auth.utilisateur();
    if (!identite) { setMessage("La session n'a pas pu être vérifiée."); await auth.deconnecter(); setFacteurs([]); return; }
    setFacteurs([]); setFacteur(""); setCodeMfa(""); setUser(identite);
    const resultat = await auth.dossiers();
    setDossiers(resultat);
    if (!resultat.ok) setMessage("Impossible de charger les dossiers. Réessayez plus tard.");
  }

  async function inscrire(event: React.FormEvent) {
    event.preventDefault();
    if (!auth || !redirectInscription || busy) return;
    setMessage(""); setAvisInscription("");
    if (motDePasse !== confirmationMotDePasse) { setMessage("Les mots de passe ne correspondent pas."); return; }
    setBusy(true);
    try {
      const ok = await auth.inscrire(email, motDePasse, redirectInscription, window.location.origin);
      setMotDePasse(""); setConfirmationMotDePasse("");
      if (!ok) { setMessage("La demande n'a pas pu être confirmée. Réessayez plus tard."); return; }
      setInscription(false);
      setAvisInscription("Si la demande peut être traitée, un e-mail de confirmation sera envoyé. Vérifiez votre messagerie avant de vous connecter.");
    } finally { setBusy(false); }
  }

  async function demanderMotDePasse(event: React.FormEvent) {
    event.preventDefault(); if (!auth || !redirectInscription || busy) return;
    setBusy(true); setMessage("");
    try {
      const ok = await auth.demanderRecuperation(email, redirectInscription, window.location.origin);
      if (!ok) { setMessage("La demande n'a pas pu être confirmée. Réessayez plus tard."); return; }
      setMotOublie(false); setAvisInscription("Si cette adresse peut recevoir un lien, consultez votre messagerie pour poursuivre.");
    } finally { setBusy(false); }
  }
  async function confirmerRecuperationMfa(event: React.FormEvent) {
    event.preventDefault(); if (!auth || busy) return;
    setBusy(true); setMessage("");
    try {
      const ok = await auth.confirmerMfaRecuperation(facteur, codeMfa); setCodeMfa("");
      if (!ok) { setMessage("Code invalide ou vérification indisponible. Réessayez."); return; }
      setFacteurs([]); setFacteur("");
    } finally { setBusy(false); }
  }
  async function changerMotDePasse(event: React.FormEvent) {
    event.preventDefault(); if (!auth || busy) return;
    if (motDePasse !== confirmationMotDePasse) { setMessage("Les mots de passe ne correspondent pas."); return; }
    setBusy(true); setMessage("");
    try {
      const ok = await auth.terminerRecuperation(motDePasse);
      setMotDePasse(""); setConfirmationMotDePasse(""); setRecuperationActive(false);
      setAvisInscription(ok ? "Mot de passe modifié. Vous pouvez maintenant vous connecter." : "Modification non confirmée. Essayez de vous connecter ou demandez un nouveau lien.");
    } finally { setBusy(false); }
  }
  async function annulerRecuperation() {
    if (!auth || busy) return; setBusy(true);
    try { await auth.deconnecter(); setRecuperationActive(false); setFacteurs([]); setFacteur(""); setCodeMfa(""); setMotDePasse(""); setConfirmationMotDePasse(""); setMessage(""); }
    finally { setBusy(false); }
  }

  async function connexion(event: React.FormEvent) {
    event.preventDefault();
    if (!auth || busy) return;
    setBusy(true); setMessage(""); setCreationEnAttente(null); setCreationsRecentes(null); setAvisCreation(""); setUser(null); setDossiers(null); setPageOrganisations(0); setPageEntreprises(0); setCompanyId(""); setDocuments(null); setJournaux(null); setBrouillons(null); setLignes(null); setBrouillonActif(null); setControle(null); setPageListe(0); setVue("dossiers");
    try {
      if (!await auth.connecter(email, motDePasse)) { setMessage("Connexion impossible. Vérifiez vos identifiants et votre connexion."); return; }
      setMotDePasse("");
      const resultat = await auth.preparerSecondFacteur();
      if (!resultat.ok) { setMessage("Vérification de sécurité indisponible ou méthode non prise en charge."); await auth.deconnecter(); return; }
      if (resultat.facteurs.length) { setFacteurs(resultat.facteurs); setFacteur(resultat.facteurs[0].id); return; }
      await finaliserConnexion();
    } finally { setBusy(false); }
  }
  async function confirmerMfa(event: React.FormEvent) {
    event.preventDefault();
    if (!auth || busy) return;
    setBusy(true); setMessage("");
    try {
      const ok = await auth.confirmerSecondFacteur(facteur, codeMfa);
      setCodeMfa("");
      if (!ok) { setMessage("Code invalide ou vérification indisponible. Réessayez."); return; }
      await finaliserConnexion();
    } finally { setBusy(false); }
  }
  async function annulerMfa() {
    if (!auth || busy) return;
    setBusy(true); setFacteurs([]); setFacteur(""); setCodeMfa(""); setMessage("");
    await auth.deconnecter(); setBusy(false);
  }

  async function deconnexion() {
    if (!auth || busy) return;
    setBusy(true); setCreationEnAttente(null); setCreationsRecentes(null); setAvisCreation(""); setUser(null); setDossiers(null); setPageOrganisations(0); setPageEntreprises(0); setMotDePasse(""); setFacteurs([]); setFacteur(""); setCodeMfa(""); setSecretTotp(""); setCodeInscription(""); setAvisSecurite(""); setCompanyId(""); setDocuments(null); setJournaux(null); setBrouillons(null); setLignes(null); setBrouillonActif(null); setControle(null); setPageListe(0); setVue("dossiers");
    const ok = await auth.deconnecter();
    setMessage(ok ? "" : "Déconnexion distante non confirmée. L'accès sur cette page est fermé.");
    setBusy(false);
  }

  async function demarrerInscriptionTotp() {
    if (!auth || !user || busy || secretTotp) return;
    setBusy(true); setAvisSecurite("");
    try {
      const result = await auth.inscrireTotp();
      if (result.ok) setSecretTotp(result.secret);
      else setAvisSecurite("Impossible de préparer une méthode TOTP. Vérifiez qu'aucune méthode n'est déjà activée ; une méthode en attente peut subsister.");
    } finally { setBusy(false); }
  }
  async function validerInscriptionTotp(event: React.FormEvent) {
    event.preventDefault();
    if (!auth || !user || busy) return;
    setBusy(true); setAvisSecurite("");
    try {
      const result = await auth.confirmerInscriptionTotp(codeInscription);
      setCodeInscription("");
      if (result === "incorrect") { setAvisSecurite("Code incorrect. Réessayez avec le code actuel de votre application."); return; }
      setSecretTotp("");
      if (result === "ok") { setAvisSecurite("Double authentification activée pour cette session. Conservez votre application d'authentification."); return; }
      setCreationEnAttente(null); setCreationsRecentes(null); setAvisCreation(""); setUser(null); setDossiers(null); setPageOrganisations(0); setPageEntreprises(0); setDocuments(null); setJournaux(null); setBrouillons(null); setLignes(null); setBrouillonActif(null); setControle(null); setCompanyId("");
      await auth.deconnecter();
      setMessage("Activation non confirmée : la méthode peut être active. Reconnectez-vous avant de continuer.");
    } finally { setBusy(false); }
  }
  async function annulerInscriptionTotp() {
    if (!auth || busy || !secretTotp) return;
    setBusy(true); setSecretTotp(""); setCodeInscription("");
    try { setAvisSecurite(await auth.annulerInscriptionTotp() ? "Activation annulée." : "Annulation non confirmée : une méthode en attente peut subsister."); }
    finally { setBusy(false); }
  }

  async function consulterCreationsRecentes() {
    if (!auth || !user || busy) return;
    setBusy(true); setCreationsRecentes(null);
    try { setCreationsRecentes(await auth.creationsRecentes()); }
    finally { setBusy(false); }
  }

  async function envoyerCreation(creation: { operation: Creation; genre: "organisation" | "entreprise" }) {
    if (!auth || !user || busy) return;
    setBusy(true); setAvisCreation(""); setMessage("");
    try {
      const result = await creation.operation.envoyer();
      if (result.etat !== "cree") {
        setAvisCreation("Résultat non confirmé : la création peut avoir réussi. Ne recréez pas le dossier ; réessayez cette même demande ou vérifiez les listes. Une déconnexion ou un rechargement perd la clé de reprise."); return;
      }
      setCreationEnAttente(null); setCreationsRecentes(null);
      if (creation.genre === "organisation") setNomOrganisation(""); else setNomEntreprise("");
      const listes = await auth.dossiers(pageOrganisations, pageEntreprises);
      setDossiers(listes);
      if (!listes.ok || !listes.organisations.some((o) => o.id === organisationEntreprise)) setOrganisationEntreprise("");
      setAvisCreation(listes.ok ? "Création confirmée. Consultez les pages pour retrouver le dossier." : "Création confirmée, mais le rechargement des listes a échoué. Réessayez les dossiers.");
      if (!listes.ok || !listes.entreprises.some((c) => c.id === companyId)) setCompanyId("");
    } finally { setBusy(false); }
  }
  function creerOrganisation(event: React.FormEvent) {
    event.preventDefault(); if (!auth || busy || creationEnAttente) return;
    try {
      const operation = auth.preparerOrganisation(crypto.randomUUID(), nomOrganisation, paysOrganisation);
      if (!operation) { setAvisCreation("Vérifiez le nom et le code pays."); return; }
      const creation = { operation, genre: "organisation" as const }; setCreationEnAttente(creation); void envoyerCreation(creation);
    } catch { setAvisCreation("Création indisponible : identifiant sécurisé non disponible."); }
  }
  function creerEntreprise(event: React.FormEvent) {
    event.preventDefault(); if (!auth || busy || creationEnAttente) return;
    try {
      const operation = auth.preparerEntreprise(crypto.randomUUID(), organisationEntreprise, nomEntreprise, paysEntreprise, deviseEntreprise);
      if (!operation) { setAvisCreation("Vérifiez l'organisation, le nom, le pays et la devise."); return; }
      const creation = { operation, genre: "entreprise" as const }; setCreationEnAttente(creation); void envoyerCreation(creation);
    } catch { setAvisCreation("Création indisponible : identifiant sécurisé non disponible."); }
  }

  async function chargerDossiers(orgPage: number, companyPage: number) {
    if (!auth || !user || busy) return;
    setBusy(true); setMessage("");
    try {
      const result = await auth.dossiers(orgPage, companyPage);
      setDossiers(result);
      if (result.ok) {
        setPageOrganisations(orgPage); setPageEntreprises(companyPage);
        if (!result.organisations.some((o) => o.id === organisationEntreprise)) setOrganisationEntreprise("");
        if (!result.entreprises.some((c) => c.id === companyId)) {
          setCompanyId(""); setDocuments(null); setJournaux(null); setBrouillons(null); setLignes(null); setBrouillonActif(null); setControle(null);
        }
      } else {
        // Une erreur ne prouve pas que les dossiers ont disparu : ne pas conserver une sélection potentiellement périmée.
        setCompanyId(""); setMessage("Impossible de charger les dossiers. Réessayez.");
      }
    } finally { setBusy(false); }
  }

  async function chargerPage(next: "documents" | "comptabilite" | "journaux", page: number) {
    if (!auth || !user || !companyId || busy) return;
    setMessage(""); setLignes(null); setBrouillonActif(null); setControle(null);
    setBusy(true);
    try {
      if (next === "documents") {
        const result = await auth.documents(companyId, page);
        if (result.ok) { setDocuments(result); setPageListe(page); }
        else { setDocuments(result); setMessage("Impossible de charger cette page de documents. Rouvrez Documents pour réessayer."); }
      } else if (next === "journaux") {
        const result = await auth.journaux(companyId, page);
        if (result.ok) { setJournaux(result); setPageListe(page); }
        else { setJournaux(result); setMessage("Impossible de charger cette page de journaux. Rouvrez Journaux pour réessayer."); }
      } else {
        const result = await auth.brouillons(companyId, page);
        if (result.ok) { setBrouillons(result); setPageListe(page); }
        else { setBrouillons(result); setMessage("Impossible de charger cette page de brouillons. Rouvrez Comptabilité pour réessayer."); }
      }
    } finally { setBusy(false); }
  }

  async function ouvrir(next: Vue) {
    if (!auth || !user || busy) return;
    setVue(next); setMessage(""); setLignes(null); setBrouillonActif(null); setControle(null); setPageListe(0);
    setDocuments(null); setJournaux(null); setBrouillons(null);
    if (next === "dossiers") return;
    if (!companyId) { setMessage("Sélectionnez d'abord une entreprise dans Dossiers."); return; }
    await chargerPage(next, 0);
  }

  async function ouvrirBrouillon(id: string) {
    if (!auth || !user || !companyId || busy) return;
    setLignes(null); setControle(null); setBrouillonActif(id); setMessage(""); setBusy(true);
    try {
      const result = await auth.lignesBrouillon(companyId, id);
      setLignes(result);
      if (!result.ok) setMessage("Impossible de charger les lignes du brouillon.");
    } finally { setBusy(false); }
  }

  async function verifier() {
    if (!auth || !user || !brouillonActif || busy) return;
    setControle(null); setMessage(""); setBusy(true);
    try {
      const result = await auth.verifierBrouillon(brouillonActif);
      setControle(result);
      if (!result.ok) setMessage("Contrôle indisponible ou non autorisé. Aucun résultat ne peut être déduit.");
    } finally { setBusy(false); }
  }

  return <div className="relative min-h-screen bg-slate-50 text-slate-900">
    <div aria-hidden="true" className="workspace-grid" />
    <aside aria-label="Fonctionnalités" className="fixed inset-y-0 left-0 z-10 w-36 overflow-y-auto border-r border-slate-200 bg-white px-3 py-6 sm:w-52 sm:px-5">
      <p className="mb-5 text-sm font-bold tracking-widest text-indigo-700">FIMAAC</p>
      <nav aria-label="Navigation des fonctionnalités"><ul className="space-y-3 text-sm">{([["dossiers", "Dossiers"], ["comptabilite", "Comptabilité"], ["journaux", "Journaux"], ["documents", "Documents"]] as const).map(([id, nom]) => <li key={id}><button type="button" disabled={!user || busy} aria-current={vue === id ? "page" : undefined} onClick={() => ouvrir(id)} className="text-left font-semibold text-indigo-700 disabled:text-slate-400">{nom}</button></li>)}{["Fiscalité", "Banque", "Paie", "Missions", "Rapports", "Assistant"].map((nom) => <li key={nom} aria-disabled="true" className="text-slate-500">{nom}<span className="block text-xs text-slate-400">Indisponible</span></li>)}</ul></nav>
    </aside>
    <main className="relative ml-36 max-w-3xl px-5 py-12 sm:ml-52 sm:px-8">
      <header className="mb-8"><p className="text-sm font-bold tracking-widest text-indigo-700">FIMAAC</p><h1 className="mt-2 text-3xl font-bold">Espace connecté — essai</h1><p className="mt-2 text-slate-600">{import.meta.env.VITE_SUPABASE_BROUILLONS_WRITE === "enabled" || import.meta.env.VITE_SUPABASE_JOURNAUX_WRITE === "enabled" || creationActivee ? "Mode expérimental : certaines créations de test peuvent être proposées si le serveur les autorise." : "Consultation en lecture seule des dossiers, brouillons et métadonnées de documents. Les autres fonctions ne sont pas encore disponibles."}</p><p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Espace de test uniquement : ne saisissez pas de données confidentielles.</p></header>
      {!auth ? <div role="alert" className="rounded-xl bg-rose-50 p-5 text-rose-800">Configuration Supabase absente ou invalide. Aucune connexion locale de remplacement n'est utilisée.</div> : !user ?
        facteurs.length ? <form onSubmit={recuperationActive ? confirmerRecuperationMfa : confirmerMfa} className="max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Vérification en deux étapes</h2>
          <label className="block text-sm font-semibold">Application d'authentification<select className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" value={facteur} onChange={(e) => setFacteur(e.target.value)}>{facteurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}</select></label>
          <label className="block text-sm font-semibold">Code à six chiffres<input className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={codeMfa} onChange={(e) => setCodeMfa(e.target.value)} required /></label>
          {auth && entrepriseActive && import.meta.env.VITE_SUPABASE_EXPORT_CONSULTATIF === "enabled" && <ExportConsultatif key={companyId} auth={auth} companyId={companyId} bloque={busy} />}
          {message && <p role="alert" className="text-sm text-rose-700">{message}</p>}
          <div className="flex gap-3"><button type="submit" disabled={busy} className="rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white disabled:opacity-50">Vérifier</button><button type="button" disabled={busy} onClick={recuperationActive ? annulerRecuperation : annulerMfa} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold">Annuler</button></div>
        </form> : recuperationActive ? <form onSubmit={changerMotDePasse} className="max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Choisir un nouveau mot de passe</h2>
          <label className="block text-sm font-semibold">Nouveau mot de passe<input className="mt-2 w-full rounded-lg border px-3 py-2" type="password" autoComplete="new-password" minLength={12} maxLength={72} value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} required /></label>
          <label className="block text-sm font-semibold">Confirmer le mot de passe<input className="mt-2 w-full rounded-lg border px-3 py-2" type="password" autoComplete="new-password" minLength={12} maxLength={72} value={confirmationMotDePasse} onChange={(e) => setConfirmationMotDePasse(e.target.value)} required /></label>
          {auth && entrepriseActive && import.meta.env.VITE_SUPABASE_EXPORT_CONSULTATIF === "enabled" && <ExportConsultatif key={companyId} auth={auth} companyId={companyId} bloque={busy} />}
          {message && <p role="alert">{message}</p>}<div className="flex gap-3"><button type="submit" disabled={busy} className="rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white disabled:opacity-50">Modifier le mot de passe</button><button type="button" disabled={busy} onClick={annulerRecuperation} className="rounded-lg border px-4 py-2">Annuler</button></div>
        </form> : motOublie && redirectInscription ? <form onSubmit={demanderMotDePasse} className="max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Mot de passe oublié</h2><p className="text-sm text-slate-600">Un lien vous permettra de choisir un nouveau mot de passe. Votre second facteur reste requis s'il est activé.</p>
          <label className="block text-sm font-semibold">Adresse e-mail<input className="mt-2 w-full rounded-lg border px-3 py-2" type="email" autoComplete="username" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          {auth && entrepriseActive && import.meta.env.VITE_SUPABASE_EXPORT_CONSULTATIF === "enabled" && <ExportConsultatif key={companyId} auth={auth} companyId={companyId} bloque={busy} />}
          {message && <p role="alert">{message}</p>}<div className="flex gap-3"><button type="submit" disabled={busy} className="rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white disabled:opacity-50">Envoyer le lien</button><button type="button" disabled={busy} onClick={() => { setMotOublie(false); setMessage(""); }} className="rounded-lg border px-4 py-2">Retour</button></div>
        </form> : inscription && redirectInscription ? <form onSubmit={inscrire} className="max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Créer un compte</h2><p className="text-sm text-slate-600">Un lien de confirmation sera envoyé avant votre première connexion. Aucun dossier n'est créé automatiquement.</p>
          <label className="block text-sm font-semibold">Adresse e-mail<input className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" type="email" autoComplete="username" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label className="block text-sm font-semibold">Mot de passe<input className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" type="password" autoComplete="new-password" minLength={12} maxLength={72} value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} required /></label>
          <label className="block text-sm font-semibold">Confirmer le mot de passe<input className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" type="password" autoComplete="new-password" minLength={12} maxLength={72} value={confirmationMotDePasse} onChange={(e) => setConfirmationMotDePasse(e.target.value)} required /></label>
          {auth && entrepriseActive && import.meta.env.VITE_SUPABASE_EXPORT_CONSULTATIF === "enabled" && <ExportConsultatif key={companyId} auth={auth} companyId={companyId} bloque={busy} />}
          {message && <p role="alert" className="text-sm text-rose-700">{message}</p>}<div className="flex gap-3"><button type="submit" disabled={busy} className="rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white disabled:opacity-50">Envoyer la demande</button><button type="button" disabled={busy} onClick={() => { setInscription(false); setMotDePasse(""); setConfirmationMotDePasse(""); setMessage(""); }} className="rounded-lg border px-4 py-2">Retour</button></div>
        </form> : <form onSubmit={connexion} className="max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <label className="block text-sm font-semibold">Adresse e-mail<input className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label className="block text-sm font-semibold">Mot de passe<input className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" type="password" autoComplete="current-password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} required /></label>
          {auth && entrepriseActive && import.meta.env.VITE_SUPABASE_EXPORT_CONSULTATIF === "enabled" && <ExportConsultatif key={companyId} auth={auth} companyId={companyId} bloque={busy} />}
          {message && <p role="alert" className="text-sm text-rose-700">{message}</p>}
          <button type="submit" disabled={busy} className="rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? "Connexion…" : "Se connecter"}</button>
          {redirectInscription && <button type="button" disabled={busy} onClick={() => { setMotOublie(true); setMotDePasse(""); setMessage(""); setAvisInscription(""); }} className="block text-sm font-semibold text-indigo-700 underline">Mot de passe oublié</button>}
          {redirectInscription && <button type="button" disabled={busy} onClick={() => { setInscription(true); setMotDePasse(""); setMessage(""); setAvisInscription(""); }} className="block text-sm font-semibold text-indigo-700 underline">Créer un compte</button>}
          {!redirectInscription && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">L'inscription et la récupération de mot de passe sont indisponibles : l'adresse de retour sécurisée et l'envoi d'e-mails doivent être configurés avant leur activation.</p>}
          {avisInscription && <p role="status" className="text-sm text-slate-700">{avisInscription}</p>}
          <p className="text-sm text-slate-500">La session est conservée en mémoire et disparaît au rechargement.</p>
        </form> : <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3"><p>Connecté : <strong>{user.email ?? "Compte vérifié"}</strong></p><button type="button" disabled={busy} onClick={deconnexion} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold">Se déconnecter</button></div>
          <details className="rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">Sécurité du compte</summary><div className="mt-3 space-y-3 text-sm"><p>Ajoutez une application d'authentification uniquement si vous pouvez conserver son accès. La récupération d'un compte sans cette application n'est pas encore disponible ici.</p>{!secretTotp ? <button type="button" disabled={busy} onClick={demarrerInscriptionTotp} className="rounded border border-indigo-700 px-3 py-2 font-semibold text-indigo-700 disabled:opacity-50">Activer la double authentification</button> : <form onSubmit={validerInscriptionTotp} className="space-y-3"><p>Ajoutez manuellement cette clé secrète dans votre application. Ne la partagez avec personne.</p><code className="block break-all rounded bg-slate-100 p-3 select-all">{secretTotp}</code><label className="block font-semibold">Code de votre application<input className="mt-2 block w-full rounded border border-slate-300 px-3 py-2" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={codeInscription} onChange={(e) => setCodeInscription(e.target.value)} required /></label><div className="flex gap-3"><button type="submit" disabled={busy} className="rounded bg-indigo-700 px-3 py-2 font-semibold text-white disabled:opacity-50">Confirmer l'activation</button><button type="button" disabled={busy} onClick={annulerInscriptionTotp} className="rounded border px-3 py-2">Annuler l'activation</button></div></form>}{avisSecurite && <p role="status">{avisSecurite}</p>}</div></details>
          {entrepriseActive && <p className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900">Entreprise active : <strong>{entrepriseActive.name}</strong> — {entrepriseActive.country_code} · {entrepriseActive.currency_code}</p>}
          {auth && entrepriseActive && import.meta.env.VITE_SUPABASE_EXPORT_CONSULTATIF === "enabled" && <ExportConsultatif key={companyId} auth={auth} companyId={companyId} bloque={busy} />}
          {message && <p role="alert" className="text-sm text-rose-700">{message}</p>}
          {vue === "dossiers" && <>{!dossiers && <p>Chargement des dossiers…</p>}{dossiers && !dossiers.ok && <button type="button" disabled={busy} onClick={() => chargerDossiers(pageOrganisations, pageEntreprises)} className="rounded border px-3 py-2">Réessayer les dossiers</button>}<p className="text-sm text-slate-500">Listes par page de 25 ; des modifications peuvent entraîner des répétitions ou omissions entre les pages.</p>
          {creationActivee && dossiers?.ok && <section className="space-y-4 rounded-lg border border-slate-200 p-4"><h2 className="text-lg font-semibold">Créer un dossier</h2><p className="text-sm text-slate-500">Les créations nécessitent un compte autorisé. Une erreur réseau peut masquer une création réussie.</p>
            <button type="button" disabled={busy} onClick={consulterCreationsRecentes} className="rounded border px-3 py-2 text-sm disabled:opacity-50">Voir mes créations récentes</button><p className="text-sm text-slate-500">Au plus 25 créations accessibles des dernières 24 heures. Une demande encore en cours, plus ancienne ou devenue inaccessible peut manquer : l'absence ne prouve pas un échec.</p>
            {creationsRecentes && !creationsRecentes.ok && <p role="alert" className="text-sm text-rose-700">Historique indisponible. Ne déduisez pas qu'une création a échoué.</p>}
            {creationsRecentes?.ok && (creationsRecentes.items.length ? <ul className="list-disc pl-5 text-sm">{creationsRecentes.items.map((r) => <li key={r.request_id}>{r.request_kind === "organization" ? "Organisation" : "Entreprise"} : {r.organization_name}{r.company_name ? ` — ${r.company_name}` : ""} · {r.created_at}</li>)}</ul> : <p className="text-sm">Aucune création visible dans cette fenêtre.</p>)}
            {avisCreation && <p role="status" className="text-sm">{avisCreation}</p>}
            {creationEnAttente ? <button type="button" disabled={busy} onClick={() => envoyerCreation(creationEnAttente)} className="rounded border border-indigo-700 px-3 py-2 font-semibold text-indigo-700 disabled:opacity-50">Réessayer la même demande</button> : <>
            <form onSubmit={creerOrganisation} className="space-y-2"><h3 className="font-semibold">Organisation</h3><label className="block text-sm">Nom de l'organisation<input className="mt-1 block w-full rounded border px-3 py-2" required maxLength={200} value={nomOrganisation} onChange={(e) => setNomOrganisation(e.target.value)} /></label><label className="block text-sm">Code pays de l'organisation<input className="mt-1 block w-full rounded border px-3 py-2" required pattern="[A-Z]{2}" maxLength={2} value={paysOrganisation} onChange={(e) => setPaysOrganisation(e.target.value.toUpperCase())} /></label><button type="submit" disabled={busy} className="rounded bg-indigo-700 px-3 py-2 font-semibold text-white disabled:opacity-50">Créer l'organisation</button></form>
            <form onSubmit={creerEntreprise} className="space-y-2"><h3 className="font-semibold">Entreprise</h3><label className="block text-sm">Organisation de l'entreprise<select className="mt-1 block w-full rounded border px-3 py-2" required value={organisationEntreprise} onChange={(e) => setOrganisationEntreprise(e.target.value)}><option value="">Choisir une organisation de cette page</option>{dossiers.organisations.map((o) => <option key={o.id} value={o.id}>{o.name} — {o.country_code}</option>)}</select></label><label className="block text-sm">Nom de l'entreprise<input className="mt-1 block w-full rounded border px-3 py-2" required maxLength={200} value={nomEntreprise} onChange={(e) => setNomEntreprise(e.target.value)} /></label><label className="block text-sm">Code pays de l'entreprise<input className="mt-1 block w-full rounded border px-3 py-2" required pattern="[A-Z]{2}" maxLength={2} value={paysEntreprise} onChange={(e) => setPaysEntreprise(e.target.value.toUpperCase())} /></label><label className="block text-sm">Code devise<input className="mt-1 block w-full rounded border px-3 py-2" required pattern="[A-Z]{3}" maxLength={3} value={deviseEntreprise} onChange={(e) => setDeviseEntreprise(e.target.value.toUpperCase())} /></label><button type="submit" disabled={busy} className="rounded bg-indigo-700 px-3 py-2 font-semibold text-white disabled:opacity-50">Créer l'entreprise</button></form></>}
          </section>}
          {dossiers?.ok && <><h2 className="text-xl font-semibold">Organisations</h2>{dossiers.organisations.length === 0 ? <p>Aucune organisation sur cette page.</p> : <ul className="list-disc pl-5">{dossiers.organisations.map((o) => <li key={o.id}>{o.name} — {o.country_code}</li>)}</ul>}
          <nav aria-label="Pages des organisations" className="flex items-center gap-3"><button type="button" disabled={busy || pageOrganisations === 0} onClick={() => chargerDossiers(pageOrganisations - 1, pageEntreprises)} className="rounded border px-3 py-2 disabled:opacity-40">Précédent</button><span>Page {pageOrganisations + 1}</span><button type="button" disabled={busy || !dossiers.organisationsSuivante || pageOrganisations >= 1000000} onClick={() => chargerDossiers(pageOrganisations + 1, pageEntreprises)} className="rounded border px-3 py-2 disabled:opacity-40">Suivant</button></nav>
          <h2 className="text-xl font-semibold">Entreprises</h2>{dossiers.entreprises.length === 0 ? <p>Aucune entreprise sur cette page.</p> : <label className="block text-sm font-semibold">Sélectionner une entreprise<select disabled={busy} value={companyId} onChange={(e) => { setCompanyId(e.target.value); setDocuments(null); setJournaux(null); setBrouillons(null); setLignes(null); setBrouillonActif(null); setControle(null); }} className="mt-2 block w-full rounded-lg border border-slate-300 p-2"><option value="">Choisir une entreprise</option>{dossiers.entreprises.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.country_code} · {c.currency_code}</option>)}</select></label>}<nav aria-label="Pages des entreprises" className="flex items-center gap-3"><button type="button" disabled={busy || pageEntreprises === 0} onClick={() => chargerDossiers(pageOrganisations, pageEntreprises - 1)} className="rounded border px-3 py-2 disabled:opacity-40">Précédent</button><span>Page {pageEntreprises + 1}</span><button type="button" disabled={busy || !dossiers.entreprisesSuivante || pageEntreprises >= 1000000} onClick={() => chargerDossiers(pageOrganisations, pageEntreprises + 1)} className="rounded border px-3 py-2 disabled:opacity-40">Suivant</button></nav></>}</>}
          {vue === "journaux" && <><h2 className="text-xl font-semibold">Journaux comptables</h2><p className="text-sm text-slate-500">Journaux accessibles pour cette entreprise, par page de 25. La liste peut changer entre deux pages. Consultation uniquement.</p>{busy && <p>Chargement…</p>}{journaux?.ok && (journaux.items.length ? <ul className="list-disc pl-5">{journaux.items.map((j) => <li key={j.id}>{j.code} — {j.name}</li>)}</ul> : <p>Aucun journal sur cette page.</p>)}{journaux?.ok && <nav aria-label="Pages des journaux" className="flex items-center gap-3"><button type="button" disabled={busy || pageListe === 0} onClick={() => chargerPage("journaux", pageListe - 1)} className="rounded border px-3 py-2 disabled:opacity-40">Précédent</button><span>Page {pageListe + 1}</span><button type="button" disabled={busy || !journaux.suivante || pageListe >= 1000000} onClick={() => chargerPage("journaux", pageListe + 1)} className="rounded border px-3 py-2 disabled:opacity-40">Suivant</button></nav>}</>}
          {vue === "documents" && <>{import.meta.env.VITE_SUPABASE_RECONCILIATION_TEST === "enabled" && <ReconciliationOriginal key={companyId} auth={auth} companyId={companyId} bloque={busy} />}<h2 className="text-xl font-semibold">Documents</h2><p className="text-sm text-slate-500">Métadonnées des documents visibles, par page de 25. La liste peut changer entre deux pages. Les originaux ne sont pas encore accessibles ici.</p>{busy && <p>Chargement…</p>}{documents?.ok && (documents.items.length ? <ul className="list-disc pl-5">{documents.items.map((d) => <li key={d.id}>{d.original_name} — {d.size_bytes.toLocaleString("fr-FR")} octets</li>)}</ul> : <p>Aucun document sur cette page.</p>)}{documents?.ok && <nav aria-label="Pages des documents" className="flex items-center gap-3"><button type="button" disabled={busy || pageListe === 0} onClick={() => chargerPage("documents", pageListe - 1)} className="rounded border px-3 py-2 disabled:opacity-40">Précédent</button><span>Page {pageListe + 1}</span><button type="button" disabled={busy || !documents.suivante || pageListe >= 1000000} onClick={() => chargerPage("documents", pageListe + 1)} className="rounded border px-3 py-2 disabled:opacity-40">Suivant</button></nav>}</>}
          {vue === "comptabilite" && <><h2 className="text-xl font-semibold">Brouillons comptables</h2><p className="text-sm text-slate-500">Brouillons visibles par page de 25 ; la liste peut changer entre deux pages. Aucune écriture n'est validée ici.</p>{busy && <p>Chargement…</p>}{brouillons?.ok && (brouillons.items.length ? <ul className="list-disc pl-5">{brouillons.items.map((d) => <li key={d.id}><button type="button" disabled={busy} onClick={() => ouvrirBrouillon(d.id)} className="text-left text-indigo-700 underline disabled:opacity-50">{d.entry_date} — {d.label}</button></li>)}</ul> : <p>Aucun brouillon sur cette page.</p>)}{brouillons?.ok && <nav aria-label="Pages des brouillons" className="flex items-center gap-3"><button type="button" disabled={busy || pageListe === 0} onClick={() => chargerPage("comptabilite", pageListe - 1)} className="rounded border px-3 py-2 disabled:opacity-40">Précédent</button><span>Page {pageListe + 1}</span><button type="button" disabled={busy || !brouillons.suivante || pageListe >= 1000000} onClick={() => chargerPage("comptabilite", pageListe + 1)} className="rounded border px-3 py-2 disabled:opacity-40">Suivant</button></nav>}{brouillonActif && lignes?.ok && <div className="space-y-3"><h3 className="text-lg font-semibold">Lignes du brouillon</h3><p className="text-sm text-slate-500">Montants exacts en unités mineures enregistrées. Ce détail ne constitue pas une validation comptable.</p><button type="button" disabled={busy} onClick={verifier} className="rounded-lg border border-indigo-700 px-3 py-2 font-semibold text-indigo-700 disabled:opacity-50">Contrôler les totaux</button>{controle?.ok && <div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-semibold">{controle.balanced ? "Totaux équilibrés au moment du contrôle" : "Totaux non équilibrés ou lignes insuffisantes"}</p><p>{controle.line_count} lignes · Débit : {controle.debit_minor} · Crédit : {controle.credit_minor} unités mineures</p><p>Contrôle indicatif uniquement : ce résultat ne valide ni ne comptabilise le brouillon et peut devenir obsolète.</p></div>}{lignes.tronque && <p role="alert">Affichage incomplet : seules les 100 premières lignes sont montrées.</p>}{lignes.items.length ? <ol className="space-y-2">{lignes.items.map((l) => <li key={l.id} className="rounded-lg border border-slate-200 p-3">Ligne {l.line_number} · Compte {l.account_code} · {l.direction === "debit" ? "Débit" : "Crédit"} : {l.amount_minor} unités mineures</li>)}</ol> : <p>Aucune ligne visible pour ce brouillon.</p>}</div>}</>}
        </section>}
      {auth && user && import.meta.env.VITE_SUPABASE_VALIDATION_TEST === "enabled" && <ValidationBrouillon auth={auth} companyId={companyId} draftId={brouillonActif} visible={vue === "comptabilite"} bloque={busy} />}
      {auth && user && import.meta.env.VITE_SUPABASE_ECRITURES_TEST === "enabled" && <EcrituresDossier auth={auth} companyId={companyId} visible={vue === "comptabilite"} bloque={busy} />}
      {auth && user && import.meta.env.VITE_SUPABASE_PERIODES_TEST === "enabled" && <PeriodesDossier auth={auth} companyId={companyId} visible={vue === "comptabilite"} bloque={busy} />}
      {auth && user && import.meta.env.VITE_SUPABASE_COMPTES_TEST === "enabled" && <ComptesDossier auth={auth} companyId={companyId} visible={vue === "comptabilite"} bloque={busy} />}
      {auth && user && companyId && vue === "comptabilite" && import.meta.env.VITE_SUPABASE_BALANCE_READ === "enabled" && <BalanceConsultative key={companyId} auth={auth} companyId={companyId} bloque={busy} />}
      {auth && user && import.meta.env.VITE_SUPABASE_JOURNAUX_WRITE === "enabled" && <CreationJournal auth={auth} companyId={companyId} visible={vue === "journaux"} bloque={busy} />}
      {auth && user && import.meta.env.VITE_SUPABASE_BROUILLONS_WRITE === "enabled" && <CreationBrouillon auth={auth} companyId={companyId} visible={vue === "comptabilite"} bloque={busy} />}
    </main>
  </div>;
}
