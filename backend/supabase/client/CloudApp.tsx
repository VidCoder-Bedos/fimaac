import { useState } from "react";
import { creerAuthSupabase } from "./auth";

type Auth = ReturnType<typeof creerAuthSupabase>;
type Dossiers = Awaited<ReturnType<Auth["dossiers"]>>;

/** Mode d'essai isolé : aucun composant ni store du prototype n'est chargé. */
export default function CloudApp() {
  const [auth] = useState<Auth | null>(() => {
    try { return creerAuthSupabase(import.meta.env.VITE_SUPABASE_URL ?? "", import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ""); }
    catch { return null; }
  });
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [user, setUser] = useState<{ id: string; email: string | null } | null>(null);
  const [dossiers, setDossiers] = useState<Dossiers | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function connexion(event: React.FormEvent) {
    event.preventDefault();
    if (!auth || busy) return;
    setBusy(true); setMessage(""); setUser(null); setDossiers(null);
    try {
      if (!await auth.connecter(email, motDePasse)) { setMessage("Connexion impossible. Vérifiez vos identifiants et votre connexion."); return; }
      const identite = await auth.utilisateur();
      if (!identite) { setMessage("La session n'a pas pu être vérifiée."); await auth.deconnecter(); return; }
      setUser(identite); setMotDePasse("");
      const resultat = await auth.dossiers();
      setDossiers(resultat);
      if (!resultat.ok) setMessage("Impossible de charger les dossiers. Réessayez plus tard.");
    } finally { setBusy(false); }
  }
  async function deconnexion() {
    if (!auth || busy) return;
    setBusy(true); setUser(null); setDossiers(null); setMotDePasse("");
    const ok = await auth.deconnecter();
    setMessage(ok ? "" : "Déconnexion distante non confirmée. L'accès sur cette page est fermé.");
    setBusy(false);
  }

  return <div className="relative min-h-screen bg-slate-50 text-slate-900">
    <div aria-hidden="true" className="workspace-grid" />
    <aside aria-label="Fonctionnalités" className="fixed inset-y-0 left-0 z-10 w-36 overflow-y-auto border-r border-slate-200 bg-white px-3 py-6 sm:w-52 sm:px-5">
      <p className="mb-5 text-sm font-bold tracking-widest text-indigo-700">FIMAAC</p>
      <nav aria-label="Navigation des fonctionnalités"><ul className="space-y-3 text-sm"><li className="font-semibold text-indigo-700">Dossiers</li>{["Comptabilité", "Documents", "Fiscalité", "Banque", "Paie", "Missions", "Rapports", "Assistant"].map((nom) => <li key={nom} aria-disabled="true" className="text-slate-500">{nom}<span className="block text-xs text-slate-400">Indisponible</span></li>)}</ul></nav>
    </aside>
    <main className="relative ml-36 max-w-3xl px-5 py-12 sm:ml-52 sm:px-8">
      <header className="mb-8"><p className="text-sm font-bold tracking-widest text-indigo-700">FIMAAC</p><h1 className="mt-2 text-3xl font-bold">Espace connecté — essai</h1><p className="mt-2 text-slate-600">Connexion Supabase et consultation des dossiers. Les autres fonctions ne sont pas encore disponibles dans cet espace.</p><p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Espace de test uniquement : ne saisissez pas de données confidentielles.</p></header>
      {!auth ? <div role="alert" className="rounded-xl bg-rose-50 p-5 text-rose-800">Configuration Supabase absente ou invalide. Aucune connexion locale de remplacement n'est utilisée.</div> : !user ?
        <form onSubmit={connexion} className="max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <label className="block text-sm font-semibold">Adresse e-mail<input className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label className="block text-sm font-semibold">Mot de passe<input className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" type="password" autoComplete="current-password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} required /></label>
          {message && <p role="alert" className="text-sm text-rose-700">{message}</p>}
          <button type="submit" disabled={busy} className="rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? "Connexion…" : "Se connecter"}</button>
          <p className="text-sm text-slate-500">La session est conservée en mémoire et disparaît au rechargement.</p>
        </form> : <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3"><p>Connecté : <strong>{user.email ?? "Compte vérifié"}</strong></p><button type="button" disabled={busy} onClick={deconnexion} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold">Se déconnecter</button></div>
          {message && <p role="alert" className="text-sm text-rose-700">{message}</p>}
          {!dossiers && <p>Chargement des dossiers…</p>}
          {dossiers?.ok && <><h2 className="text-xl font-semibold">Organisations</h2>{dossiers.organisations.length === 0 ? <p>Aucune organisation accessible.</p> : <ul className="list-disc pl-5">{dossiers.organisations.map((o) => <li key={o.id}>{o.name} — {o.country_code}</li>)}</ul>}
          <h2 className="text-xl font-semibold">Entreprises</h2>{dossiers.entreprises.length === 0 ? <p>Aucune entreprise accessible.</p> : <ul className="list-disc pl-5">{dossiers.entreprises.map((c) => <li key={c.id}>{c.name} — {c.country_code} · {c.currency_code}</li>)}</ul>}</>}
        </section>}
    </main>
  </div>;
}
