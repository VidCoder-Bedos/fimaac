import { useSyncExternalStore } from "react";
import type { DBState, JournalEntry } from "./types";
import { seedDatabase } from "./seed";
import { brancherLangueDossier } from "./i18n";
import { measureSerialized, type StorageUsage } from "./storage";
import { contientOriginauxSession } from "./documentStore";

/**
 * B1 — VERSIONNEMENT + MIGRATION du schéma persistant.
 * Toute évolution du modèle (champ ajouté, collection nouvelle) doit incrémenter
 * DB_VERSION et être traitée dans migrate(). Sinon, le visiteur récurrent charge
 * un état partiel et l'UI crashe (TypeError sur champ manquant).
 */
export const DB_VERSION = 10;
const KEY = "fimaac_db_v1";

/** Lot 1 — DB_VERSION 3 : liaison cabinet ↔ entreprise.
 *  Champs ajoutés : Company.cabinetOrganizationId · User.mustChangePassword. */
/** P10 — DB_VERSION 4 : retraitements fiscaux persistés (réintégrations /
 *  déductions). Collection `taxAdjustments`, initialisée à vide ; aucune valeur
 *  n'est déduite d'un état antérieur. */
/** P52 — DB_VERSION 7 : décisions sur les contrôles fiscaux (constat → justifié
 *  ou corrigé). Collection initialisée à vide : aucun écart n'est « traité » par
 *  une migration. */
/** P66 — DB_VERSION 8 : scellements de liasses (empreinte des chiffres arrêtés).
 *  Collection initialisée à vide : on ne scelle pas à la place du dossier. */
/** P189 — DB_VERSION 9 : corbeille des versions de règles retirées (P185).
 *  Collection initialisée à vide : une version retirée avant ce lot n'est pas
 *  ressuscitée — seul le journal en garde la trace. */
/** P194 — DB_VERSION 10 : préférences d'affichage (`preferences.langue`).
 *  Un état antérieur reçoit le français : c'est la langue qu'il affichait. */
/** Collections ajoutées après le premier seed — initialisées à vide si absentes. */
export const COLLECTION_KEYS = [
  "documents", "bankAccounts", "bankTransactions", "fixedAssets", "taxProfiles",
  "taxRules", "taxDeclarations", "taxDeadlines", "employees", "missions", "tasks",
  "notifications", "auditLogs", "conversations", "subscriptions", "invoices",
  "clientRequests", "complianceIssues", "documentRequests", "taxPaymentRequests",
  "entryTemplates", "stockItems", "payslips", "reconRules", "permanentDocs",
  "tiers", "fsSessions", "regulatoryVersions", "taxRulesV2", "taxBrackets",
  "socialRules", "declarationTemplates", "payrollComponents", "declarationWorkflows",
  "taxAdjustments", "manualNotes", "holidays", "fiscalCheckDecisions", "liasseSeals",
  "taxRuleTrash",
] as const;

/**
 * Normalise un état issu d'une version antérieure : comble les champs et
 * collections ajoutés après coup. Idempotent — un état à jour passe inchangé.
 * Règle de sécurité : toute collection manquante est initialisée à vide,
 * jamais à une valeur déduite.
 */
function migrate(parsed: Record<string, unknown>): DBState {
  const s = parsed as Partial<DBState> & Record<string, unknown>;

  for (const k of COLLECTION_KEYS) {
    if (!Array.isArray(s[k])) s[k] = [];
  }
  if (!Array.isArray(s.journals)) s.journals = [];
  if (!Array.isArray(s.fiscalYears)) s.fiscalYears = [];
  if (!Array.isArray(s.periods)) s.periods = [];
  if (!Array.isArray(s.entries)) s.entries = [];
  if (!s.session || typeof s.session !== "object") s.session = { userId: null };
  // P194 — préférences d'affichage : absentes des états antérieurs → français.
  if (!s.preferences || typeof s.preferences !== "object") {
    s.preferences = { langue: "fr" };
  } else if (!["fr", "en"].includes(String((s.preferences as { langue?: string }).langue))) {
    (s.preferences as { langue: string }).langue = "fr";
  }
  if (!s.payrollConfig || typeof s.payrollConfig !== "object") {
    s.payrollConfig = seedDatabase().payrollConfig;
  }

  // B1 — `JournalEntry.attachmentDocIds` ajouté au lot OCR : absent des états v1.
  for (const e of s.entries as JournalEntry[]) {
    if (!Array.isArray(e.attachmentDocIds)) e.attachmentDocIds = [];
  }

  // Lot 1 — backfill de la liaison cabinet ↔ entreprise : toute entreprise dont
  // l'organisation propriétaire est un cabinet lui est rattachée (couvre le seed
  // co-demo / co-demo-2). Les entreprises sans org connue restent à null.
  const orgType = new Map<string, string>();
  for (const o of (s.organizations || []) as { id: string; type: string }[]) {
    orgType.set(o.id, o.type);
  }
  for (const c of (s.companies || []) as { id: string; organizationId: string; cabinetOrganizationId?: string | null }[]) {
    if (c.cabinetOrganizationId === undefined) {
      c.cabinetOrganizationId = orgType.get(c.organizationId) === "cabinet" ? c.organizationId : null;
    }
  }
  // Lot 1 — `mustChangePassword` : absent des états antérieurs → false (les comptes
  // existants ne sont pas forcés à changer ; seuls les identifiants GÉNÉRÉS le seront).
  for (const u of (s.users || []) as { mustChangePassword?: boolean }[]) {
    if (typeof u.mustChangePassword !== "boolean") u.mustChangePassword = false;
  }

  s.version = DB_VERSION;
  s.booted = true;
  return s as DBState;
}

type IncidentStockage = { raison: "illisible" | "version" | "indisponible" | "supprime" | "conflit" | "verrou"; copie: string | null; copieMemoire?: string };
let incidentStockage: IncidentStockage | null = null;
const auditeursIncident = new Set<() => void>();
function protegerSource(raison: IncidentStockage["raison"], copie: string | null, copieMemoire?: string) {
  // Conserver la première copie observée : un autre onglet peut changer la clé.
  if (!incidentStockage) { incidentStockage = copieMemoire === undefined ? { raison, copie } : { raison, copie, copieMemoire }; auditeursIncident.forEach(f => f()); }
}
export function incidentStockageLocal(): IncidentStockage | null { return incidentStockage; }
export function abonnerIncidentStockage(f: () => void): () => void { auditeursIncident.add(f); return () => auditeursIncident.delete(f); }

/** Validation minimale de structure, pas certification de la base ni de son contenu. */
function lireBase(raw: string): DBState {
  const data: unknown = JSON.parse(raw);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("illisible");
  const parsed = data as Record<string, unknown>;
  if (parsed.booted !== true || !["organizations", "users", "companies"].every(k => Array.isArray(parsed[k]))) throw new Error("illisible");
  if (parsed.version !== undefined && (!Number.isSafeInteger(parsed.version) || (parsed.version as number) < 1)) throw new Error("illisible");
  if (typeof parsed.version === "number" && parsed.version > DB_VERSION) throw new Error("version");
  if (parsed.version === DB_VERSION) {
    if (![...COLLECTION_KEYS, "journals", "fiscalYears", "periods", "entries"].every(k => Array.isArray(parsed[k])) || !parsed.session || typeof parsed.session !== "object" || Array.isArray(parsed.session) || !parsed.preferences || typeof parsed.preferences !== "object" || Array.isArray(parsed.preferences)) throw new Error("illisible");
    return parsed as unknown as DBState;
  }
  return migrate(parsed);
}

// Texte exact observé, pour détecter une écriture externe avant persistance.
// Ce contrôle n'est pas atomique : deux onglets peuvent encore écrire ensemble.
let derniereSource: string | null | undefined;
function load(): DBState {
  // Les tests et l'exécution hors navigateur n'ont pas de stockage local.
  if (typeof window === "undefined" && typeof localStorage === "undefined") return seedDatabase();
  let raw: string | null;
  try { raw = localStorage.getItem(KEY); }
  catch { protegerSource("indisponible", null); return seedDatabase(); }
  derniereSource = raw;
  if (raw !== null) {
    try { return lireBase(raw); }
    catch (e) { protegerSource(e instanceof Error && e.message === "version" ? "version" : "illisible", raw); return seedDatabase(); }
  }
  const fresh = seedDatabase();
  try {
    // Une autre instance peut avoir initialisé entre la lecture et la création.
    const actuelle=localStorage.getItem(KEY);
    if (actuelle !== null) { protegerSource("conflit", actuelle); return fresh; }
    const initiale=JSON.stringify(fresh); localStorage.setItem(KEY, initiale); derniereSource=initiale;
  }
  catch { protegerSource("indisponible", null); }
  return fresh;
}

let state: DBState = load();
const listeners = new Set<() => void>();

export function getDB(): DBState {
  return state;
}

/**
 * P0-5 — l'échec d'écriture n'est plus avalé.
 * Avant : le bloc `catch` de `persist` ne faisait rien du tout. L'application
 * continuait d'afficher un
 * dossier qui n'était plus sauvegardé nulle part, et l'utilisateur le perdait
 * au rechargement sans avoir été prévenu une seule fois.
 */
let persistError: string | null = null;
let lastPersistedAt: string | null = null;

function sourceConforme(): boolean {
  if (incidentStockage) return false;
  if (derniereSource === undefined) return true; // Exécution hors navigateur.
  let actuelle: string | null;
  try { actuelle=localStorage.getItem(KEY); }
  catch {
    let copieMemoire: string | undefined;
    try { copieMemoire=JSON.stringify(state, null, 2); } catch { /* copie indisponible */ }
    protegerSource("indisponible", null, copieMemoire);
    persistError = "stockage local inaccessible : écriture bloquée";
    return false;
  }
  if (actuelle === derniereSource) return true;
  let copieMemoire: string | undefined;
  try { copieMemoire=JSON.stringify(state, null, 2); } catch { /* copie indisponible */ }
  protegerSource("conflit", actuelle, copieMemoire);
  persistError = "stockage local modifié dans un autre onglet : écriture bloquée";
  return false;
}

function persist(candidate: DBState = state): boolean {
  if (!sourceConforme()) return false;
  // Hors navigateur, les tests ne disposent volontairement pas de localStorage.
  if (typeof window === "undefined" && typeof localStorage === "undefined") return true;
  try {
    const sortie=JSON.stringify(candidate);
    localStorage.setItem(KEY, sortie);
    derniereSource=sortie;
    persistError = null;
    lastPersistedAt = new Date().toISOString();
    return true;
  } catch (e) {
    const err = e as { name?: string; message?: string };
    persistError =
      err?.name === "QuotaExceededError" || /quota/i.test(err?.message || "")
        ? "quota de stockage du navigateur dépassé"
        : err?.message || String(e);
    return false;
  }
}



/** Occupation réelle du stockage + état de la dernière écriture (P0-5). */
export function storageSnapshot(): {
  usage: StorageUsage;
  persistError: string | null;
  lastPersistedAt: string | null;
} {
  return { usage: measureSerialized(JSON.stringify(state)), persistError, lastPersistedAt };
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/**
 * B2 — File de mutations sérialisée.
 * Chaque mutation clone l'état AU MOMENT OÙ ELLE S'EXÉCUTE (et non au moment de
 * l'appel) : deux mutations rapprochées ne peuvent plus s'écraser mutuellement
 * (bug TOCTOU du pattern « read-then-clone »).
 */
let chain: Promise<void> = Promise.resolve();
let mutationsEnAttente = 0;

const NOM_VERROU_LOCAL = "fimaac-local-store-v1";

async function executerMutation(fn: (s: DBState) => void): Promise<void> {
  const appliquer = () => {
    if (incidentStockage) return;
    const next: DBState = structuredClone(state);
    fn(next);
    state = next;
    persist();
    listeners.forEach((l) => l());
  };
  // Les instances récentes coopèrent ; les anciens onglets, imports directs et
  // réinitialisations synchrones ne prennent pas ce verrou. Le contrôle de
  // source reste obligatoire, y compris quand l'API n'existe pas.
  if (typeof navigator === "undefined" || !navigator.locks?.request) { appliquer(); return; }
  const controle = new AbortController();
  let timeout: ReturnType<typeof setTimeout>;
  const expiration = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => { controle.abort(); reject(new Error("verrou expiré")); }, 10000);
  });
  let acquis = false;
  try {
    const attente = navigator.locks.request(NOM_VERROU_LOCAL, { mode: "exclusive", signal: controle.signal }, () => {
      // Même une implémentation qui ignore l'annulation ne peut appliquer
      // tardivement une action déjà signalée comme non exécutée.
      if (controle.signal.aborted || incidentStockage) return;
      acquis = true;
      clearTimeout(timeout);
      appliquer();
    });
    await Promise.race([attente, expiration]);
  } catch (error) {
    if (acquis) throw error; // Une erreur métier ne doit pas être masquée comme un verrou.
    let copie: string | null = null, copieMemoire: string | undefined;
    try { copie=localStorage.getItem(KEY); } catch { /* source indisponible */ }
    try { copieMemoire=JSON.stringify(state, null, 2); } catch { /* copie indisponible */ }
    protegerSource("verrou", copie, copieMemoire);
  } finally { clearTimeout(timeout!); }
}

export function mutate(fn: (s: DBState) => void): void {
  if (incidentStockage) return;
  mutationsEnAttente++;
  chain = chain
    .then(() => executerMutation(fn))
    .catch((err) => {
      // Une mutation qui échoue ne casse jamais la file ni les suivantes.
      console.error("[FIMAAC] mutation échouée :", err);
    })
    .finally(() => { mutationsEnAttente--; });
}

/**
 * P190 — attendre la file de mutations, au lieu de parier sur un délai.
 *
 * Les tests (et un écran qui doit mesurer après coup) faisaient
 * `await new Promise((r) => setTimeout(r, 150))` : un pari. Mesuré en CI, la P189
 * a fait échouer `verify` sur un runner plus lent, puis est passée à la relance —
 * un test qui échoue au hasard n'apprend rien. Ici on attend **la file** : tout
 * ce qui était en attente au moment de l'appel est appliqué au retour.
 */
export function attendreMutations(): Promise<void> {
  return chain.then(() => undefined);
}

/**
 * m13 — Détection de conflit multi-onglets.
 * Un second onglet qui écrit prévient les autres : l'état est rechargé et les
 * vues se mettent à jour (au lieu du « dernier écrivain gagne » silencieux).
 */
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (incidentStockage || (e.key !== KEY && e.key !== null)) return;
    // `clear()` émet key=null. Ne pas réécrire ensuite une base effacée ailleurs.
    if (e.storageArea && e.storageArea !== localStorage) return;
    // Capturer le travail en mémoire avant de bloquer ; il peut être incomplet
    // et n'inclut pas les mutations encore en attente ni les fichiers originaux.
    const copieMemoire = () => { try { return JSON.stringify(state, null, 2); } catch { return undefined; } };
    let actuelle: string | null;
    try { actuelle=localStorage.getItem(KEY); }
    catch { protegerSource("indisponible", null, copieMemoire()); return; }
    if (actuelle === derniereSource) return; // Événement retardé déjà pris en compte.
    if (actuelle === null) { protegerSource("supprime", null, copieMemoire()); return; }
    // Une écriture locale échouée reste en mémoire : ne pas la remplacer en silence.
    if (persistError) { protegerSource("conflit", actuelle, copieMemoire()); return; }
    try {
      const incoming = lireBase(actuelle);
      // Ne jamais associer les fichiers de cette page à une base différente,
      // ni rejouer une action en attente sur un état remplacé entre-temps.
      if (mutationsEnAttente || contientOriginauxSession()) { protegerSource("conflit", actuelle, copieMemoire()); return; }
      state = incoming;
      derniereSource = actuelle;
      listeners.forEach((l) => l());
    } catch (error) {
      protegerSource(error instanceof Error && error.message === "version" ? "version" : "illisible", actuelle, copieMemoire());
    }
  });
}

export function resetDB(): boolean {
  // Ne pas remplacer une base alors qu'une action de l'ancien état est en attente.
  if (mutationsEnAttente || !sourceConforme()) return false;
  const next=seedDatabase();
  if (!persist(next)) { listeners.forEach(l => l()); return false; }
  state = next;
  listeners.forEach((l) => l());
  return true;
}

export function exportDB(): string {
  return JSON.stringify(state, null, 2);
}

export function importDB(json: string): boolean {
  if (mutationsEnAttente || !sourceConforme()) return false;
  try {
    const next = lireBase(json);
    if (!persist(next)) { listeners.forEach(l => l()); return false; }
    state = next;
    listeners.forEach((l) => l());
    return true;
  } catch {
    return false;
  }
}

/**
 * Verrou non bloquant pour les remplacements demandés par l'interface.
 * Les API synchrones restent disponibles aux tests : elles ne prennent pas ce
 * verrou et ne doivent pas être utilisées par un écran de remplacement.
 */
async function remplacerAvecVerrou(action: () => boolean): Promise<boolean> {
  if (incidentStockage || mutationsEnAttente) return false;
  if (typeof navigator === "undefined" || !navigator.locks?.request) return action();
  let actif = true;
  let timeout: ReturnType<typeof setTimeout>;
  const expiration = new Promise<boolean>(resolve => { timeout=setTimeout(() => { actif=false; resolve(false); }, 10000); });
  try {
    const operation=navigator.locks.request(NOM_VERROU_LOCAL, { mode: "exclusive", ifAvailable: true }, verrou => {
      if (!actif || !verrou || incidentStockage || mutationsEnAttente) return false;
      return action();
    });
    return await Promise.race([operation, expiration]);
  } catch { return false; }
  finally { actif=false; clearTimeout(timeout!); }
}

export function resetDBAvecVerrou(autorise: () => boolean): Promise<boolean> {
  return remplacerAvecVerrou(() => autorise() && resetDB());
}
export function importDBAvecVerrou(json: string, autorise: () => boolean): Promise<boolean> {
  return remplacerAvecVerrou(() => autorise() && importDB(json));
}

export function useDB(): DBState {
  return useSyncExternalStore(subscribe, getDB, getDB);
}

/**
 * P201 — la table des refus lit la langue ici, sans importer ce module.
 *
 * Un refus prononcé par un module de calcul (`periods`, `thirdParties`…) doit
 * suivre la langue du dossier. Faire lire `getDB()` depuis `refusAction.ts`
 * fermait le cycle `store → periods → refusAction → store` : `NOW` tombait à
 * l'initialisation. Le branchement est donc posé **ici**, une seule fois, au
 * chargement — et la table ne dépend plus que d'`i18n`.
 */
brancherLangueDossier(() => getDB().preferences.langue);
