import { validerDemandeOriginal, type DemandeOriginal } from "./demandesOriginal";
import { validerEcritures, validerDetailEcriture, type CurseurEcriture, type Ecriture, type DetailEcriture } from './ecrituresComptables';
import { validerPagePeriodes } from './periodesDossier';
import { validerRevue, validerPeriodes, type Revue } from "./revueValidation";
import { dateValide, validerBalance, type LigneBalance } from "./balanceConsultative";
import { validerExportConsultatif } from "./exportConsultatif";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** La confirmation doit revenir sur cette application, jamais sur une origine tierce. */
export function urlConfirmationPermise(config: string, origine: string): string | null {
  try {
    const url = new URL(config);
    if (url.protocol !== "https:" || url.origin !== origine || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url.href;
  } catch { return null; }
}

/**
 * Adaptateur préparatoire isolé du prototype local. Il n'ouvre aucune route et
 * ne donne pas accès aux pages existantes. Aucun compte local de secours.
 * La session Supabase reste uniquement en mémoire de l'instance.
 */
export function creerAuthSupabase(url: string, clePublique: string, transport?: typeof fetch) {
  let endpoint: URL;
  try { endpoint = new URL(url); } catch { throw new Error("Configuration Supabase invalide."); }
  if (endpoint.protocol !== "https:" || !/^[a-z0-9]+\.supabase\.co$/.test(endpoint.hostname)
    || endpoint.port || endpoint.username || endpoint.password || endpoint.search || endpoint.hash
    || !["", "/"].includes(endpoint.pathname)
    || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(clePublique)) {
    throw new Error("Configuration Supabase invalide.");
  }
  const client: SupabaseClient = createClient(endpoint.origin, clePublique, {
    auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false },
    ...(transport ? { global: { fetch: transport } } : {}),
  });

  let autorise = false;
  // La session issue du mot de passe n'autorise aucune donnée avant l'examen MFA.
  let premierFacteurValide = false;
  let generation = 0;
  let connexionEnCours = false;
  // Plusieurs déconnexions peuvent se chevaucher ; attendre toutes leurs réponses.
  let deconnexionsEnCours = 0;
  let facteursEnAttente: string[] = [];
  let verificationEnCours = false;
  let inscriptionFacteur: string | null = null;
  let recuperation: "aucune" | "mfa" | "prete" = "aucune";
  let facteursRecuperation: string[] = [];
  async function effacerSessionDepassee(courant: number) {
    // Le SDK peut enregistrer un jeton MFA après la déconnexion locale.
    // Garder le verrou de vérification jusqu'à la fin du nettoyage.
    if (courant !== generation) {
      try { await client.auth.signOut({ scope: "local" }); } catch { /* accès déjà fermé localement */ }
    }
  }
  function preparerCreation(rpc: string, params: Record<string, string>) {
    const courant = generation;
    type Resultat = { etat: "cree"; id: string } | { etat: "inconnu" } | { etat: "session_terminee" };
    let enCours: Promise<Resultat> | null = null; let confirmation: Resultat | null = null;
    return { envoyer(): Promise<Resultat> {
      if (!autorise || courant !== generation) return Promise.resolve({ etat: "session_terminee" });
      if (confirmation) return Promise.resolve(confirmation);
      if (enCours) return enCours;
      enCours = (async (): Promise<Resultat> => {
        try {
          const { data, error } = await client.rpc(rpc, params);
          if (!autorise || courant !== generation) return { etat: "session_terminee" };
          if (error || typeof data !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data)) return { etat: "inconnu" };
          confirmation = { etat: "cree", id: data }; return confirmation;
        } catch { return { etat: "inconnu" }; }
      })().finally(() => { enCours = null; });
      return enCours;
    } };
  }
  return {
    async inscrire(email: string, motDePasse: string, redirect: string, origine: string): Promise<boolean> {
      const cible = urlConfirmationPermise(redirect, origine);
      const adresse = email.trim();
      if (!cible || autorise || premierFacteurValide || connexionEnCours || deconnexionsEnCours > 0 || verificationEnCours || recuperation !== "aucune" || facteursEnAttente.length || !adresse || adresse.length > 254 || motDePasse.length < 12 || motDePasse.length > 72) return false;
      connexionEnCours = true;
      const courant = ++generation;
      try {
        const { data, error } = await client.auth.signUp({ email: adresse, password: motDePasse, options: { emailRedirectTo: cible } });
        // Une configuration qui connecte sans confirmation ne doit jamais ouvrir l'espace.
        if (data.session) { await client.auth.signOut({ scope: "local" }); return false; }
        return courant === generation && !error;
      } catch { return false; }
      finally { connexionEnCours = false; }
    },
    async demanderRecuperation(email: string, redirect: string, origine: string): Promise<boolean> {
      const cible = urlConfirmationPermise(redirect, origine); const adresse = email.trim();
      if (!cible || !adresse || adresse.length > 254 || autorise || premierFacteurValide || connexionEnCours || deconnexionsEnCours > 0 || verificationEnCours || recuperation !== "aucune" || facteursEnAttente.length) return false;
      connexionEnCours = true; const courant = ++generation;
      try { const { error } = await client.auth.resetPasswordForEmail(adresse, { redirectTo: cible }); return courant === generation && !error; }
      catch { return false; } finally { connexionEnCours = false; }
    },
    async ouvrirRecuperation(accessToken: string, refreshToken: string): Promise<{ ok: true; facteurs: Array<{ id: string; nom: string }> } | { ok: false }> {
      if (autorise || premierFacteurValide || connexionEnCours || deconnexionsEnCours > 0 || verificationEnCours || recuperation !== "aucune" || facteursEnAttente.length || !accessToken || !refreshToken || accessToken.length > 8192 || refreshToken.length > 8192) return { ok: false };
      connexionEnCours = true; const courant = ++generation; let accepte = false;
      try {
        const session = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
        if (courant !== generation || session.error || !session.data.session) return { ok: false };
        const utilisateur = await client.auth.getUser();
        if (courant !== generation || utilisateur.error || !utilisateur.data.user) return { ok: false };
        const liste = await client.auth.mfa.listFactors();
        if (courant !== generation || liste.error || !liste.data) return { ok: false };
        const verifies = liste.data.all.filter((f) => f.status === "verified");
        const totp = verifies.filter((f) => f.factor_type === "totp" && typeof f.id === "string");
        if (verifies.length && !totp.length) return { ok: false };
        facteursRecuperation = totp.map((f) => f.id);
        recuperation = totp.length ? "mfa" : "prete"; accepte = true;
        return { ok: true, facteurs: totp.map((f, i) => ({ id: f.id, nom: f.friendly_name || `Application ${i + 1}` })) };
      } catch { return { ok: false }; }
      finally {
        if (!accepte) { recuperation = "aucune"; facteursRecuperation = []; try { await client.auth.signOut({ scope: "local" }); } catch { /* accès déjà fermé localement */ } }
        connexionEnCours = false;
      }
    },
    async confirmerMfaRecuperation(factorId: string, code: string): Promise<boolean> {
      if (recuperation !== "mfa" || verificationEnCours || !facteursRecuperation.includes(factorId) || !/^[0-9]{6}$/.test(code)) return false;
      verificationEnCours = true; const courant = generation;
      try {
        const { error } = await client.auth.mfa.challengeAndVerify({ factorId, code });
        if (courant !== generation || error) return false;
        const niveau = await client.auth.mfa.getAuthenticatorAssuranceLevel();
        if (courant !== generation || niveau.error || niveau.data?.currentLevel !== "aal2") return false;
        facteursRecuperation = []; recuperation = "prete"; return true;
      } catch { return false; } finally { await effacerSessionDepassee(courant); verificationEnCours = false; }
    },
    async terminerRecuperation(motDePasse: string): Promise<boolean> {
      if (recuperation !== "prete" || verificationEnCours || motDePasse.length < 12 || motDePasse.length > 72) return false;
      verificationEnCours = true; const courant = generation; let succes = false;
      try {
        // Vérifier à nouveau les facteurs juste avant la modification, sans ouvrir l'accès aux dossiers.
        const facteurs = await client.auth.mfa.listFactors();
        if (courant !== generation || facteurs.error || !facteurs.data) return false;
        if (facteurs.data.all.some((f) => f.status === "verified")) {
          const niveau = await client.auth.mfa.getAuthenticatorAssuranceLevel();
          if (courant !== generation || niveau.error || niveau.data?.currentLevel !== "aal2") return false;
        }
        const { error } = await client.auth.updateUser({ password: motDePasse }); succes = courant === generation && !error;
      } catch { /* résultat incertain : ne jamais supposer que le mot de passe est inchangé */ }
      finally {
        recuperation = "aucune"; facteursRecuperation = []; generation++;
        try { await client.auth.signOut({ scope: "local" }); } catch { /* accès déjà fermé localement */ }
        verificationEnCours = false;
      }
      return succes;
    },
    async connecter(email: string, motDePasse: string): Promise<boolean> {
      if (connexionEnCours || deconnexionsEnCours > 0 || verificationEnCours || recuperation !== "aucune") return false;
      connexionEnCours = true;
      autorise = false;
      premierFacteurValide = false;
      facteursEnAttente = [];
      inscriptionFacteur = null;
      const tentative = ++generation;
      let accepte = false;
      try {
        const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password: motDePasse });
        accepte = tentative === generation && !error && !!data.user && !!data.session;
        premierFacteurValide = accepte;
        return accepte;
      } catch { return false; }
      finally {
        // Le SDK peut recevoir une session après une déconnexion ou conserver
        // l'ancienne après un refus. L'effacer avant d'accepter une autre tentative.
        if (!accepte) { try { await client.auth.signOut({ scope: "local" }); } catch { /* accès déjà fermé */ } }
        connexionEnCours = false;
      }
    },
    async preparerSecondFacteur(): Promise<{ ok: true; facteurs: Array<{ id: string; nom: string }> } | { ok: false }> {
      if (!premierFacteurValide || connexionEnCours || deconnexionsEnCours > 0 || verificationEnCours || recuperation !== "aucune") return { ok: false };
      verificationEnCours = true;
      const courant = generation;
      try {
        const { data, error } = await client.auth.mfa.listFactors();
        if (!premierFacteurValide || courant !== generation) return { ok: false };
        // Une erreur ou une réponse inutilisable ne doit jamais ouvrir l'accès.
        if (error || !data || !Array.isArray(data.all)) { premierFacteurValide = false; return { ok: false }; }
        premierFacteurValide = false;
        const verified = data.all.filter((f) => f.status === "verified");
        if (!verified.length) { autorise = true; return { ok: true, facteurs: [] }; }
        const totp = verified.filter((f) => f.factor_type === "totp" && typeof f.id === "string");
        facteursEnAttente = totp.map((f) => f.id);
        if (!totp.length) return { ok: false };
        return { ok: true, facteurs: totp.map((f, i) => ({ id: f.id, nom: f.friendly_name || `Application ${i + 1}` })) };
      } catch { if (courant === generation) premierFacteurValide = false; return { ok: false }; }
      finally { verificationEnCours = false; }
    },
    async confirmerSecondFacteur(factorId: string, code: string): Promise<boolean> {
      if (verificationEnCours || autorise || !facteursEnAttente.includes(factorId) || !/^[0-9]{6}$/.test(code)) return false;
      verificationEnCours = true;
      const courant = generation;
      try {
        const { error } = await client.auth.mfa.challengeAndVerify({ factorId, code });
        if (error || courant !== generation) return false;
        const niveau = await client.auth.mfa.getAuthenticatorAssuranceLevel();
        if (courant !== generation || niveau.error || niveau.data?.currentLevel !== "aal2") return false;
        facteursEnAttente = []; autorise = true;
        return true;
      } catch { return false; }
      finally { await effacerSessionDepassee(courant); verificationEnCours = false; }
    },
    async utilisateur(): Promise<{ id: string; email: string | null } | null> {
      if (!autorise) return null;
      const courant = generation;
      try {
        // getUser vérifie le jeton auprès d'Auth ; ne pas se fier à une session locale.
        const { data, error } = await client.auth.getUser();
        if (courant !== generation || !autorise || error || !data.user) return null;
        if (data.user.factors?.some((factor) => factor.status === "verified")) {
          const niveau = await client.auth.mfa.getAuthenticatorAssuranceLevel();
          if (courant !== generation || !autorise) return null;
          if (niveau.error || niveau.data?.currentLevel !== "aal2") { autorise = false; generation++; return null; }
        }
        return { id: data.user.id, email: data.user.email ?? null };
      } catch { return null; }
    },
    async inscrireTotp(): Promise<{ ok: true; secret: string } | { ok: false }> {
      if (!autorise || verificationEnCours || inscriptionFacteur) return { ok: false };
      verificationEnCours = true;
      const courant = generation;
      try {
        // Ne pas ajouter de facteur si une méthode vérifiée existe déjà.
        const facteurs = await client.auth.mfa.listFactors();
        if (!autorise || courant !== generation || facteurs.error || !facteurs.data || facteurs.data.all.some((f) => f.status === "verified")) return { ok: false };
        const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", issuer: "FIMAAC" });
        if (!autorise || courant !== generation || error || !data || data.type !== "totp" || typeof data.id !== "string" || typeof data.totp.secret !== "string" || !/^[A-Z2-7]{16,128}$/.test(data.totp.secret)) return { ok: false };
        inscriptionFacteur = data.id;
        return { ok: true, secret: data.totp.secret };
      } catch { return { ok: false }; }
      finally { verificationEnCours = false; }
    },
    async confirmerInscriptionTotp(code: string): Promise<"ok" | "incorrect" | "inconnu"> {
      if (!autorise || !inscriptionFacteur || verificationEnCours || !/^[0-9]{6}$/.test(code)) return "incorrect";
      verificationEnCours = true;
      const courant = generation;
      try {
        const { error } = await client.auth.mfa.challengeAndVerify({ factorId: inscriptionFacteur, code });
        if (courant !== generation) return "inconnu";
        if (error) {
          // Une erreur réseau ou serveur peut survenir après l'activation du facteur.
          if (error.status === 400 || error.status === 422) return "incorrect";
          inscriptionFacteur = null; autorise = false; generation++; return "inconnu";
        }
        const niveau = await client.auth.mfa.getAuthenticatorAssuranceLevel();
        if (courant !== generation) return "inconnu";
        if (niveau.error || niveau.data?.currentLevel !== "aal2") { inscriptionFacteur = null; autorise = false; generation++; return "inconnu"; }
        inscriptionFacteur = null;
        return "ok";
      } catch {
        if (courant === generation) { inscriptionFacteur = null; autorise = false; generation++; }
        return "inconnu";
      } finally { await effacerSessionDepassee(courant); verificationEnCours = false; }
    },
    async annulerInscriptionTotp(): Promise<boolean> {
      if (!autorise || !inscriptionFacteur || verificationEnCours) return false;
      const factorId = inscriptionFacteur;
      inscriptionFacteur = null;
      verificationEnCours = true;
      const courant = generation;
      try {
        const { error } = await client.auth.mfa.unenroll({ factorId });
        return courant === generation && !error;
      } catch { return false; }
      finally { verificationEnCours = false; }
    },
    async creationsRecentes(): Promise<{ ok: true; items: Array<{ request_id: string; request_kind: "organization" | "company"; organization_name: string; company_name: string | null; created_at: string }> } | { ok: false }> {
      if (!autorise) return { ok: false }; const courant = generation;
      try {
        const { data, error } = await client.rpc("fimaac_recent_creation_requests");
        if (!autorise || courant !== generation || error || !Array.isArray(data) || data.length > 25 || !data.every((r) => typeof r.request_id === "string" && (r.request_kind === "organization" || r.request_kind === "company") && typeof r.organization_name === "string" && (r.company_name === null || typeof r.company_name === "string") && typeof r.created_at === "string")) return { ok: false };
        return { ok: true, items: data.map((r) => ({ request_id: r.request_id, request_kind: r.request_kind, organization_name: r.organization_name, company_name: r.company_name, created_at: r.created_at })) };
      } catch { return { ok: false }; }
    },
    /** Historique indicatif : une liste vide ne prouve jamais l'échec d'un envoi. */
    async demandesBrouillonsRecentes(): Promise<{ ok: true; items: Array<{ request_id: string; draft_id: string; organization_id: string; company_id: string; journal_id: string; created_at: string }> } | { ok: false }> {
      if (!autorise) return { ok: false }; const courant = generation;
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      try {
        const { data, error } = await client.rpc("fimaac_recent_draft_requests");
        if (!autorise || courant !== generation || error || !Array.isArray(data) || data.length > 25 || !data.every((r) => r && [r.request_id, r.draft_id, r.organization_id, r.company_id, r.journal_id].every((v) => typeof v === "string" && uuid.test(v)) && typeof r.created_at === "string" && r.created_at.length <= 40 && Number.isFinite(Date.parse(r.created_at)))) return { ok: false };
        return { ok: true, items: data.map((r) => ({ request_id: r.request_id, draft_id: r.draft_id, organization_id: r.organization_id, company_id: r.company_id, journal_id: r.journal_id, created_at: r.created_at })) };
      } catch { return { ok: false }; }
    },
    preparerOrganisation(requestId: string, nom: string, pays: string) {
      if (!autorise || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId) || !nom.trim() || nom.trim().length > 200 || !/^[A-Z]{2}$/.test(pays)) return null;
      return preparerCreation("fimaac_create_organization_once", { p_request_id: requestId, p_name: nom, p_country_code: pays });
    },
    preparerEntreprise(requestId: string, organizationId: string, nom: string, pays: string, devise: string) {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!autorise || !uuid.test(requestId) || !uuid.test(organizationId) || !nom.trim() || nom.trim().length > 200 || !/^[A-Z]{2}$/.test(pays) || !/^[A-Z]{3}$/.test(devise)) return null;
      return preparerCreation("fimaac_create_company_once", { p_request_id: requestId, p_organization_id: organizationId, p_name: nom, p_country_code: pays, p_currency_code: devise });
    },
    /** Historique indicatif des créations personnelles, sans garantie d'exhaustivité. */
    async demandesJournauxRecentes(): Promise<{ ok: true; items: Array<{ request_id: string; journal_id: string; organization_id: string; company_id: string; code: string; name: string; created_at: string }> } | { ok: false }> {
      if (!autorise) return { ok: false }; const courant = generation;
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      try {
        const { data, error } = await client.rpc("fimaac_recent_journal_requests");
        if (!autorise || courant !== generation || error || !Array.isArray(data) || data.length > 25 || !data.every((r) => r && [r.request_id, r.journal_id, r.organization_id, r.company_id].every((v) => typeof v === "string" && uuid.test(v)) && typeof r.code === "string" && r.code.length > 0 && r.code.length <= 20 && typeof r.name === "string" && r.name.length > 0 && r.name.length <= 200 && typeof r.created_at === "string" && r.created_at.length <= 40 && Number.isFinite(Date.parse(r.created_at)))) return { ok: false };
        return { ok: true, items: data.map((r) => ({ request_id: r.request_id, journal_id: r.journal_id, organization_id: r.organization_id, company_id: r.company_id, code: r.code, name: r.name, created_at: r.created_at })) };
      } catch { return { ok: false }; }
    },
    /** Même clé et contenu en mémoire pour un rejeu, sans écriture tant que le serveur est fermé. */
    preparerJournal(requestId: string, companyId: string, code: string, nom: string) {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!autorise || !uuid.test(requestId) || !uuid.test(companyId) || !/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(code.trim().toUpperCase()) || !nom.trim() || nom.trim().length > 200) return null;
      return preparerCreation("fimaac_create_journal_once", { p_request_id: requestId, p_company_id: companyId, p_code: code, p_name: nom });
    },
    async dossiers(pageOrganisations = 0, pageEntreprises = 0): Promise<{ ok: true; organisations: Array<{ id: string; name: string; country_code: string }>; entreprises: Array<{ id: string; name: string; organization_id: string; country_code: string; currency_code: string }>; organisationsSuivante: boolean; entreprisesSuivante: boolean } | { ok: false }> {
      if (![pageOrganisations, pageEntreprises].every((page) => Number.isSafeInteger(page) && page >= 0 && page <= 1000000) || !autorise) return { ok: false };
      const courant = generation;
      try {
        const [orgs, companies] = await Promise.all([
          client.from("fimaac_organizations").select("id,name,country_code").order("name").order("id").range(pageOrganisations * 25, pageOrganisations * 25 + 25),
          client.from("fimaac_companies").select("id,name,organization_id,country_code,currency_code").order("name").order("id").range(pageEntreprises * 25, pageEntreprises * 25 + 25),
        ]);
        if (courant !== generation || !autorise || orgs.error || companies.error || !Array.isArray(orgs.data) || !Array.isArray(companies.data)) return { ok: false };
        const isText = (value: unknown): value is string => typeof value === "string";
        if (!orgs.data.every((o) => isText(o.id) && isText(o.name) && isText(o.country_code)) ||
          !companies.data.every((c) => isText(c.id) && isText(c.name) && isText(c.organization_id) && isText(c.country_code) && isText(c.currency_code))) return { ok: false };
        return { ok: true, organisations: orgs.data.slice(0, 25), entreprises: companies.data.slice(0, 25), organisationsSuivante: orgs.data.length > 25, entreprisesSuivante: companies.data.length > 25 };
      } catch { return { ok: false }; }
    },
    async documents(companyId: string, page = 0): Promise<{ ok: true; items: Array<{ id: string; original_name: string; size_bytes: number; created_at: string }>; suivante: boolean } | { ok: false }> {
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000000 || !autorise || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyId)) return { ok: false };
      const courant = generation;
      try {
        const { data, error } = await client.from("fimaac_documents").select("id,original_name,size_bytes,created_at").eq("company_id", companyId).order("created_at", { ascending: false }).order("id", { ascending: false }).range(page * 25, page * 25 + 25);
        if (!autorise || courant !== generation || error || !Array.isArray(data) || !data.every((d) => typeof d.id === "string" && typeof d.original_name === "string" && Number.isSafeInteger(d.size_bytes) && d.size_bytes > 0 && typeof d.created_at === "string")) return { ok: false };
        return { ok: true, items: data.slice(0, 25), suivante: data.length > 25 };
      } catch { return { ok: false }; }
    },
    async journaux(companyId: string, page = 0): Promise<{ ok: true; items: Array<{ id: string; code: string; name: string }>; suivante: boolean } | { ok: false }> {
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000000 || !autorise || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyId)) return { ok: false };
      const courant = generation;
      try {
        const { data, error } = await client.from("fimaac_journals").select("id,code,name").eq("company_id", companyId).order("code").order("id").range(page * 25, page * 25 + 25);
        if (!autorise || courant !== generation || error || !Array.isArray(data) || !data.every((j) => typeof j.id === "string" && typeof j.code === "string" && typeof j.name === "string")) return { ok: false };
        return { ok: true, items: data.slice(0, 25), suivante: data.length > 25 };
      } catch { return { ok: false }; }
    },
    async brouillons(companyId: string, page = 0): Promise<{ ok: true; items: Array<{ id: string; entry_date: string; label: string }>; suivante: boolean } | { ok: false }> {
      if (!Number.isSafeInteger(page) || page < 0 || page > 1000000 || !autorise || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyId)) return { ok: false };
      const courant = generation;
      try {
        const { data, error } = await client.from("fimaac_entry_drafts").select("id,entry_date,label").eq("company_id", companyId).order("created_at", { ascending: false }).order("id", { ascending: false }).range(page * 25, page * 25 + 25);
        if (!autorise || courant !== generation || error || !Array.isArray(data) || !data.every((d) => typeof d.id === "string" && typeof d.entry_date === "string" && typeof d.label === "string")) return { ok: false };
        return { ok: true, items: data.slice(0, 25), suivante: data.length > 25 };
      } catch { return { ok: false }; }
    },
    async lignesBrouillon(companyId: string, entryId: string): Promise<{ ok: true; items: Array<{ id: string; line_number: number; account_code: string; direction: "debit" | "credit"; amount_minor: string }>; tronque: boolean } | { ok: false }> {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!autorise || !uuid.test(companyId) || !uuid.test(entryId)) return { ok: false };
      const courant = generation;
      try {
        // La conversion en texte côté PostgreSQL évite toute perte de précision JSON/JavaScript.
        const { data, error } = await client.from("fimaac_entry_draft_lines").select("id,line_number,account_code,direction,amount_minor::text").eq("company_id", companyId).eq("entry_id", entryId).order("line_number").limit(101);
        if (!autorise || courant !== generation || error || !Array.isArray(data) || !data.every((d) => typeof d.id === "string" && Number.isSafeInteger(d.line_number) && d.line_number > 0 && typeof d.account_code === "string" && (d.direction === "debit" || d.direction === "credit") && typeof d.amount_minor === "string" && /^[1-9][0-9]*$/.test(d.amount_minor))) return { ok: false };
        return { ok: true, items: data.slice(0, 100), tronque: data.length > 100 };
      } catch { return { ok: false }; }
    },
    async verifierBrouillon(entryId: string): Promise<{ ok: true; line_count: number; debit_minor: string; credit_minor: string; balanced: boolean } | { ok: false }> {
      if (!autorise || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entryId)) return { ok: false };
      const courant = generation;
      try {
        const { data, error } = await client.rpc("fimaac_check_entry_draft", { p_entry_id: entryId });
        if (!autorise || courant !== generation || error || !Array.isArray(data) || data.length !== 1) return { ok: false };
        const r = data[0];
        if (!r || !Number.isSafeInteger(r.line_count) || r.line_count < 0 || typeof r.debit_minor !== "string" || !/^(0|[1-9][0-9]*)$/.test(r.debit_minor) || typeof r.credit_minor !== "string" || !/^(0|[1-9][0-9]*)$/.test(r.credit_minor) || typeof r.balanced !== "boolean") return { ok: false };
        // Ne jamais afficher un statut positif incohérent avec les totaux exacts.
        if (r.balanced !== (r.line_count >= 2 && r.debit_minor !== "0" && r.debit_minor === r.credit_minor)) return { ok: false };
        return { ok: true, line_count: r.line_count, debit_minor: r.debit_minor, credit_minor: r.credit_minor, balanced: r.balanced };
      } catch { return { ok: false }; }
    },
    async periodes(companyId:string, curseur: { date:string; id:string } | null = null): Promise<{ok:true;items:Array<{id:string;starts_on:string;ends_on:string;state:"open"|"closed"}>;suivante:boolean;curseur:{date:string;id:string}|null}|{ok:false}> {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if(!autorise || !uuid.test(companyId) || (curseur && (!dateValide(curseur.date)||!uuid.test(curseur.id))))return {ok:false};
      const courant=generation;
      try {
        const {data,error}=await client.rpc("fimaac_list_periods",{p_company:companyId,p_after_date:curseur?.date??null,p_after_id:curseur?.id??null,p_limit:26});
        if(error || !autorise || courant!==generation || !Array.isArray(data) || data.length>26)return {ok:false};
        const page=validerPagePeriodes(data,curseur); if(!page)return {ok:false};
        const items=page.slice(0,25);
        const dernier=items.length?items[items.length-1]:null;
        return {ok:true,items,suivante:data.length>25,curseur:dernier?{date:dernier.starts_on,id:dernier.id}:curseur};
      }catch{return {ok:false};}
    },
    preparerPeriode(requestId:string,companyId:string,debut:string,fin:string) {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if(!autorise || !uuid.test(requestId)||!uuid.test(companyId)||!dateValide(debut)||!dateValide(fin)||debut>fin)return null;
      return preparerCreation("fimaac_create_period_once",{p_company:companyId,p_request:requestId,p_start:debut,p_end:fin});
    },
    async fermerPeriode(companyId:string,periodId:string):Promise<"confirmee"|"inconnue"|"session_terminee"> {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if(!autorise||!uuid.test(companyId)||!uuid.test(periodId))return "inconnue";
      const courant=generation; try { const {data,error}=await client.rpc("fimaac_close_period_for_company",{p_company:companyId,p_period:periodId}); if(!autorise||courant!==generation)return "session_terminee"; return !error&&data===true?"confirmee":"inconnue"; }
      catch{return autorise&&courant===generation?"inconnue":"session_terminee";}
    },
    async demandesPeriodesRecentes():Promise<{ok:true;items:Array<{request_id:string;period_id:string;company_id:string;starts_on:string;ends_on:string;state:"open"|"closed";created_at:string}>}|{ok:false}> {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if(!autorise)return {ok:false};const courant=generation;
      try { const {data,error}=await client.rpc("fimaac_recent_period_requests"); if(error||!autorise||courant!==generation||!Array.isArray(data)||data.length>25)return {ok:false};
        if(!data.every(r=>r&&uuid.test(r.request_id)&&uuid.test(r.period_id)&&uuid.test(r.company_id)&&dateValide(r.starts_on)&&dateValide(r.ends_on)&&r.starts_on<=r.ends_on&&(r.state==="open"||r.state==="closed")&&typeof r.created_at==="string"&&r.created_at.length<=40&&Number.isFinite(Date.parse(r.created_at))))return {ok:false};
        return {ok:true,items:data.map(r=>({request_id:r.request_id,period_id:r.period_id,company_id:r.company_id,starts_on:r.starts_on,ends_on:r.ends_on,state:r.state,created_at:r.created_at}))};
      }catch{return {ok:false};}
    },
    async periodePourDate(companyId:string,date:string):Promise<{ok:true;periode:{id:string;starts_on:string;ends_on:string}|null}|{ok:false}> {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if(!autorise||!uuid.test(companyId)||!dateValide(date))return {ok:false};const courant=generation;
      try {const {data,error}=await client.rpc('fimaac_open_periods_for_date',{p_company:companyId,p_date:date});if(error||!autorise||courant!==generation)return {ok:false};const periodes=validerPeriodes(data,date);return periodes?{ok:true,periode:periodes[0]??null}:{ok:false};}
      catch{return {ok:false};}
    },
    preparerContrepassation(demande:{requestId:string;entryId:string;periodId:string;date:string;motif:string;consentement:boolean}) {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const motif=demande.motif.trim();
      if(!autorise||demande.consentement!==true||!uuid.test(demande.requestId)||!uuid.test(demande.entryId)||!uuid.test(demande.periodId)||!dateValide(demande.date)||!motif||motif.length>500||/[\u0000-\u001f\u007f-\u009f]/.test(motif))return null;
      const courant=generation,params={p_entry:demande.entryId,p_period:demande.periodId,p_date:demande.date,p_reason:motif,p_request:demande.requestId,p_consent:true};
      type Resultat={etat:'confirmee';id:string}|{etat:'inconnue'}|{etat:'session_terminee'};
      let attente:Promise<Resultat>|null=null,confirmation:Resultat|null=null;
      return {envoyer():Promise<Resultat>{
        if(!autorise||courant!==generation)return Promise.resolve({etat:'session_terminee'});
        if(confirmation)return Promise.resolve(confirmation);if(attente)return attente;
        attente=(async ():Promise<Resultat>=>{try{const {data,error}=await client.rpc('fimaac_reverse_entry',params);if(!autorise||courant!==generation)return {etat:'session_terminee'};if(error||typeof data!=='string'||!uuid.test(data))return {etat:'inconnue'};confirmation={etat:'confirmee',id:data};return confirmation;}catch{return autorise&&courant===generation?{etat:'inconnue'}:{etat:'session_terminee'};}})().finally(()=>{attente=null;});return attente;
      }};
    },
    async demandesContrepassationsRecentes():Promise<{ok:true;items:Array<{request_id:string;entry_id:string;company_id:string;source_id:string;period_id:string;entry_date:string;entry_number:string;approved_at:string}>}|{ok:false}> {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if(!autorise)return {ok:false};const courant=generation;
      try{const {data,error}=await client.rpc('fimaac_recent_reversal_requests');if(error||!autorise||courant!==generation||!Array.isArray(data)||data.length>25)return {ok:false};
        if(!data.every(r=>r&&[r.request_id,r.entry_id,r.company_id,r.source_id,r.period_id].every(x=>typeof x==='string'&&uuid.test(x))&&typeof r.entry_date==='string'&&dateValide(r.entry_date)&&typeof r.entry_number==='string'&&/^[1-9][0-9]{0,18}$/.test(r.entry_number)&&BigInt(r.entry_number)<=9223372036854775807n&&typeof r.approved_at==='string'&&r.approved_at.length<=40&&Number.isFinite(Date.parse(r.approved_at))))return {ok:false};
        return {ok:true,items:data.map(r=>({request_id:r.request_id,entry_id:r.entry_id,company_id:r.company_id,source_id:r.source_id,period_id:r.period_id,entry_date:r.entry_date,entry_number:r.entry_number,approved_at:r.approved_at}))};
      }catch{return {ok:false};}
    },
    async ecritures(companyId:string,curseur:CurseurEcriture|null=null):Promise<{ok:true;items:Ecriture[];suivante:boolean;curseur:CurseurEcriture|null}|{ok:false}> {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if(!autorise||!uuid.test(companyId)||(curseur&&(!dateValide(curseur.date)||!uuid.test(curseur.id))))return {ok:false};
      const courant=generation;
      try{const {data,error}=await client.rpc('fimaac_list_posted_entries',{p_company:companyId,p_after_date:curseur?.date??null,p_after_id:curseur?.id??null,p_limit:26});
        if(error||!autorise||generation!==courant)return {ok:false};const page=validerEcritures(data,curseur);if(!page)return {ok:false};
        const items=page.slice(0,25),dernier=items.at(-1);return {ok:true,items,suivante:page.length>25,curseur:dernier?{date:dernier.entry_date,id:dernier.id}:curseur};
      }catch{return {ok:false};}
    },
    async detailEcriture(companyId:string,entryId:string):Promise<{ok:true;detail:DetailEcriture}|{ok:false}> {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if(!autorise||!uuid.test(companyId)||!uuid.test(entryId))return {ok:false};const courant=generation;
      try{const {data,error}=await client.rpc('fimaac_posted_entry_detail',{p_company:companyId,p_entry:entryId});if(error||!autorise||courant!==generation)return {ok:false};const detail=validerDetailEcriture(data,companyId,entryId);return detail?{ok:true,detail}:{ok:false};}
      catch{return {ok:false};}
    },
    async demandesValidationsRecentes(): Promise<{ok:true;items:Array<{request_id:string;entry_id:string;company_id:string;draft_id:string;period_id:string;entry_date:string;entry_number:string;approved_at:string}>}|{ok:false}> {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if(!autorise)return {ok:false}; const courant=generation;
      try {
        const {data,error}=await client.rpc('fimaac_recent_posting_requests');
        if(error||!autorise||courant!==generation||!Array.isArray(data)||data.length>25)return {ok:false};
        if(!data.every(r=>r && [r.request_id,r.entry_id,r.company_id,r.draft_id,r.period_id].every(x=>typeof x==='string'&&uuid.test(x)) && typeof r.entry_date==='string'&&dateValide(r.entry_date) && typeof r.entry_number==='string'&&/^[1-9][0-9]{0,18}$/.test(r.entry_number)&&BigInt(r.entry_number)<=9223372036854775807n && typeof r.approved_at==='string'&&r.approved_at.length<=40&&Number.isFinite(Date.parse(r.approved_at))))return {ok:false};
        return {ok:true,items:data.map(r=>({request_id:r.request_id,entry_id:r.entry_id,company_id:r.company_id,draft_id:r.draft_id,period_id:r.period_id,entry_date:r.entry_date,entry_number:r.entry_number,approved_at:r.approved_at}))};
      } catch {return {ok:false};}
    },
    /** Revue complète obtenue en un seul instantané, sans validation comptable. */
    async revueComptable(companyId: string, draftId: string): Promise<{ ok: true; revue: Revue; periode: {id:string; starts_on:string; ends_on:string} | null } | { ok: false }> {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!autorise || !uuid.test(companyId) || !uuid.test(draftId)) return { ok: false };
      const courant = generation;
      try {
        const [a,b] = await Promise.all([client.rpc("fimaac_preview_posting", { p_company:companyId, p_draft:draftId }),client.rpc("fimaac_open_periods_for_draft", { p_company:companyId, p_draft:draftId })]);
        if (!autorise || courant!==generation || a.error || b.error) return { ok:false };
        const revue=validerRevue(a.data,companyId,draftId); if (!revue) return { ok:false };
        const periodes=validerPeriodes(b.data,revue.entry_date); if (!periodes) return { ok:false };
        return { ok:true, revue, periode:periodes[0] ?? null };
      } catch { return { ok:false }; }
    },
    /** Consentement explicite requis ; même clé et même contenu en cas d'incertitude. */
    preparerValidation(demande: { requestId:string; draftId:string; periodId:string; digest:string; consentement:boolean }) {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!autorise || demande.consentement!==true || !uuid.test(demande.requestId) || !uuid.test(demande.draftId) || !uuid.test(demande.periodId) || !/^[a-f0-9]{64}$/.test(demande.digest)) return null;
      const courant=generation; const params={ p_draft:demande.draftId,p_period:demande.periodId,p_request:demande.requestId,p_digest:demande.digest,p_consent:true };
      type Resultat = {etat:"validee";id:string} | {etat:"inconnu"} | {etat:"session_terminee"};
      let attente:Promise<Resultat>|null=null; let confirmation:Resultat|null=null;
      return { envoyer():Promise<Resultat> {
        if (!autorise || courant!==generation) return Promise.resolve({etat:"session_terminee"});
        if (confirmation) return Promise.resolve(confirmation);
        if (attente) return attente;
        attente=(async ():Promise<Resultat> => { try {
          const {data,error}=await client.rpc("fimaac_post_draft",params);
          if (!autorise || courant!==generation) return {etat:"session_terminee"};
          if (error || typeof data!=="string" || !uuid.test(data)) return {etat:"inconnu"};
          confirmation={etat:"validee",id:data}; return confirmation;
        } catch { return {etat:"inconnu"}; } })().finally(() => {attente=null;});
        return attente;
      } };
    },
    /** Comptes d'un dossier : liste paginée, modifications concurrentes possibles. */
    async comptes(companyId: string, apres = ""): Promise<{ ok: true; items: Array<{ id: string; code: string; label: string; active: boolean }>; suivante: boolean; curseur: string } | { ok: false }> {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!autorise || !uuid.test(companyId) || typeof apres !== "string" || apres.length > 30 || /[\u0000-\u001f\u007f-\u009f]/.test(apres)) return { ok: false };
      const courant = generation;
      try {
        const { data, error } = await client.rpc("fimaac_list_chart_accounts", { p_company: companyId, p_after: apres, p_limit: 26 });
        if (error || !autorise || courant !== generation || !Array.isArray(data) || data.length > 26) return { ok: false };
        const codes = new Set<string>(); const ids = new Set<string>();
        for (const r of data) {
          if (!r || typeof r.id !== "string" || !uuid.test(r.id) || ids.has(r.id) || typeof r.code !== "string" || !r.code.trim() || r.code.length > 30 || codes.has(r.code) || typeof r.label !== "string" || !r.label.trim() || r.label.length > 200 || typeof r.active !== "boolean") return { ok: false };
          codes.add(r.code); ids.add(r.id);
        }
        const items = data.slice(0, 25).map((r) => ({ id:r.id, code:r.code, label:r.label, active:r.active }));
        return { ok: true, items, suivante: data.length > 25, curseur: items.length ? items[items.length-1].code : apres };
      } catch { return { ok: false }; }
    },
    preparerCompte(requestId: string, companyId: string, code: string, label: string) {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!autorise || !uuid.test(requestId) || !uuid.test(companyId) || typeof code !== "string" || !code.trim() || code.trim().length > 30 || /[\u0000-\u001f\u007f-\u009f]/.test(code) || typeof label !== "string" || !label.trim() || label.trim().length > 200 || /[\u0000-\u001f\u007f-\u009f]/.test(label)) return null;
      return preparerCreation("fimaac_create_chart_account_once", { p_company: companyId, p_request: requestId, p_code: code.trim(), p_label: label.trim() });
    },
    async desactiverCompte(companyId: string, code: string): Promise<"confirmee" | "inconnue" | "session_terminee"> {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!autorise || !uuid.test(companyId) || typeof code !== "string" || !code || code.length > 30 || code !== code.trim() || /[\u0000-\u001f\u007f-\u009f]/.test(code)) return "inconnue";
      const courant = generation;
      try {
        const { data, error } = await client.rpc("fimaac_deactivate_chart_account", { p_company: companyId, p_code: code });
        if (!autorise || courant !== generation) return "session_terminee";
        return !error && data === true ? "confirmee" : "inconnue";
      } catch { return autorise && courant === generation ? "inconnue" : "session_terminee"; }
    },
    /** Totaux des seules écritures comptabilisées dans la période demandée. */
    async balanceConsultative(companyId: string, du: string, au: string): Promise<{ ok: true; lignes: LigneBalance[] } | { ok: false }> {
      if (!autorise || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyId) || !dateValide(du) || !dateValide(au) || du > au) return { ok: false };
      const courant = generation;
      try {
        const { data, error } = await client.rpc("fimaac_trial_balance", { p_company: companyId, p_from: du, p_to: au });
        if (error || !autorise || courant !== generation) return { ok: false };
        const lignes = validerBalance(data); return lignes === null ? { ok: false } : { ok: true, lignes };
      } catch { return { ok: false }; }
    },
    /** Copie consultative partielle, sans originaux ni restauration. */
    async exportConsultatif(companyId: string): Promise<{ ok: true; contenu: string } | { ok: false }> {
      if (!autorise || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyId)) return { ok: false };
      const courant = generation;
      try {
        const { data, error } = await client.rpc("fimaac_export_company_snapshot", { p_company_id: companyId });
        if (error || !autorise || courant !== generation) return { ok: false };
        const contenu = validerExportConsultatif(data, companyId);
        return contenu === null ? { ok: false } : { ok: true, contenu };
      } catch { return { ok: false }; }
    },
    /** Consultation préparatoire : une absence ne démontre jamais un échec. */
    async etatDemandeOriginal(requestId: string): Promise<{ok:true;demande:DemandeOriginal|null}|{ok:false}> {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!autorise || typeof requestId!=="string" || !uuid.test(requestId)) return {ok:false};
      const courant=generation;
      try {
        const {data,error}=await client.rpc("fimaac_original_request_status",{p_request_id:requestId});
        if(error || !autorise || courant!==generation || !Array.isArray(data) || data.length>1) return {ok:false};
        if(!data.length) return {ok:true,demande:null};
        const demande=validerDemandeOriginal(data[0]);
        return !demande||demande.request_id.toLowerCase()!==requestId.toLowerCase()?{ok:false}:{ok:true,demande};
      } catch { return {ok:false}; }
    },
    /** Vue personnelle limitée : liste vide ne signifie pas échec de transfert. */
    async demandesOriginauxRecentes(companyId:string): Promise<{ok:true;demandes:DemandeOriginal[]}|{ok:false}> {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if(!autorise||typeof companyId!=="string"||!uuid.test(companyId))return {ok:false};
      const courant=generation;
      try {
        const {data,error}=await client.rpc("fimaac_recent_original_requests",{p_company:companyId});
        if(error||!autorise||courant!==generation||!Array.isArray(data)||data.length>25)return {ok:false};
        const demandes:DemandeOriginal[]=[];const ids=new Set<string>();
        for(const item of data){const r=validerDemandeOriginal(item);if(!r||r.company_id.toLowerCase()!==companyId.toLowerCase()||ids.has(r.request_id.toLowerCase()))return {ok:false};ids.add(r.request_id.toLowerCase());demandes.push(r);}
        return {ok:true,demandes};
      } catch {return {ok:false};}
    },
    /** Préparation isolée : ne téléverse aucun octet et ne crée pas de document. */
    preparerReservationOriginale(demande: { requestId: string; companyId: string; nom: string; type: string; taille: number }) {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!autorise || !uuid.test(demande.requestId) || !uuid.test(demande.companyId) || typeof demande.nom !== "string" || !demande.nom.trim() || demande.nom.trim().length > 255 || typeof demande.type !== "string" || !demande.type.trim() || demande.type.trim().length > 255 || !Number.isSafeInteger(demande.taille) || demande.taille < 1 || demande.taille > 52428800) return null;
      const params = { p_request_id: demande.requestId, p_company_id: demande.companyId, p_original_name: demande.nom, p_content_type: demande.type, p_size: demande.taille };
      const courant = generation; const companyId = demande.companyId;
      type Reservation = { etat: "reserve"; cle: string; expiration: string } | { etat: "inconnu" } | { etat: "session_terminee" } | { etat: "annulation_demandee" };
      let pending: Promise<Reservation> | null = null; let confirmation: Reservation | null = null; let annulationDemandee = false;
      return {
        reserver(): Promise<Reservation> {
          if (!autorise || courant !== generation) return Promise.resolve({ etat: "session_terminee" });
          if (annulationDemandee) return Promise.resolve({ etat: "annulation_demandee" });
          // L’horloge locale ne prouve pas que la réservation est encore active ; elle peut seulement interdire une reprise manifestement périmée.
          if (confirmation) return Promise.resolve(confirmation.etat === "reserve" && Date.parse(confirmation.expiration) <= Date.now() ? { etat: "inconnu" } : confirmation);
          if (pending) return pending;
          pending = (async (): Promise<Reservation> => {
            try {
              const { data, error } = await client.rpc("fimaac_reserve_original", params);
              if (!autorise || courant !== generation) return { etat: "session_terminee" };
              if (error || !Array.isArray(data) || data.length !== 1) return { etat: "inconnu" };
              const r = data[0]; const parts = typeof r?.object_key === "string" ? r.object_key.split("/") : [];
              if (parts.length !== 3 || !uuid.test(parts[0]) || parts[1].toLowerCase() !== companyId.toLowerCase() || !uuid.test(parts[2]) || typeof r.expires_at !== "string" || r.expires_at.length > 40 || !Number.isFinite(Date.parse(r.expires_at))) return { etat: "inconnu" };
              confirmation = { etat: "reserve", cle: r.object_key, expiration: r.expires_at }; return confirmation;
            } catch { return { etat: "inconnu" }; }
          })().finally(() => { pending = null; });
          return pending;
        },
        async annuler(): Promise<"confirmee" | "inconnue" | "session_terminee" | "en_cours"> {
          if (!autorise || courant !== generation) return "session_terminee";
          if (pending) return "en_cours";
          // Même une erreur peut cacher une annulation réussie : ne plus proposer le téléversement.
          annulationDemandee = true; confirmation = null;
          try {
            const { data, error } = await client.rpc("fimaac_cancel_original_reservation", { p_request_id: params.p_request_id });
            if (!autorise || courant !== generation) return "session_terminee";
            return !error && data === true ? "confirmee" : "inconnue";
          } catch { return "inconnue"; }
        },
      };
    },
    /** Prépare un envoi uniquement en mémoire. Aucun appel n'est fait avant envoyer().
     * Une réponse inconnue doit être rejouée avec ce même objet, jamais une nouvelle clé.
     * API préparatoire : aucun écran ne l'utilise et le serveur refuse encore les écritures.
     */
    preparerBrouillon(demande: { requestId: string; journalId: string; date: string; libelle: string; lignes: Array<{ account_code: string; direction: "debit" | "credit"; amount_minor: string }> }): { envoyer(): Promise<{ etat: "cree"; id: string } | { etat: "inconnu" } | { etat: "session_terminee" }> } | null {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const date = /^\d{4}-\d{2}-\d{2}$/.test(demande.date) ? new Date(demande.date + "T00:00:00Z") : null;
      if (!autorise || !uuid.test(demande.requestId) || !uuid.test(demande.journalId) || !date || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== demande.date || typeof demande.libelle !== "string" || demande.libelle.trim().length < 1 || demande.libelle.trim().length > 500 || !Array.isArray(demande.lignes) || demande.lignes.length < 1 || demande.lignes.length > 100 || !demande.lignes.every((l) => l && typeof l.account_code === "string" && l.account_code.trim().length >= 1 && l.account_code.trim().length <= 30 && (l.direction === "debit" || l.direction === "credit") && typeof l.amount_minor === "string" && /^[1-9][0-9]{0,18}$/.test(l.amount_minor) && BigInt(l.amount_minor) <= 9223372036854775807n)) return null;
      // Copier le contenu : une modification du formulaire ne doit pas changer un rejeu.
      const params = { p_request_id: demande.requestId, p_journal_id: demande.journalId, p_entry_date: demande.date, p_label: demande.libelle, p_lines: demande.lignes.map((l) => ({ account_code: l.account_code, direction: l.direction, amount_minor: l.amount_minor })) };
      const courant = generation;
      type Resultat = { etat: "cree"; id: string } | { etat: "inconnu" } | { etat: "session_terminee" };
      let enCours: Promise<Resultat> | null = null;
      let confirmation: Resultat | null = null;
      return { envoyer(): Promise<Resultat> {
        if (!autorise || generation !== courant) return Promise.resolve({ etat: "session_terminee" });
        if (confirmation) return Promise.resolve(confirmation);
        if (enCours) return enCours;
        enCours = (async (): Promise<Resultat> => {
          try {
            const { data, error } = await client.rpc("fimaac_create_entry_draft_once", params);
            // Une fin de session ou une erreur de transport ne prouve jamais l'absence de création.
            if (!autorise || generation !== courant) return { etat: "session_terminee" };
            if (error || typeof data !== "string" || !uuid.test(data)) return { etat: "inconnu" };
            confirmation = { etat: "cree", id: data };
            return confirmation;
          } catch { return { etat: "inconnu" }; }
        })().finally(() => { enCours = null; });
        return enCours;
      } };
    },
    async deconnecter(): Promise<boolean> {
      autorise = false;
      premierFacteurValide = false;
      facteursEnAttente = [];
      inscriptionFacteur = null;
      recuperation = "aucune"; facteursRecuperation = [];
      generation++;
      deconnexionsEnCours++;
      try { const { error } = await client.auth.signOut(); return !error; }
      catch { return false; }
      finally { deconnexionsEnCours--; }
    },
  };
}
