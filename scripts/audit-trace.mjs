#!/usr/bin/env node
// ============================================================================
// FIMAAC — P174 : aucun geste ne se fait sans trace
//
// La P173 a trouvé, en mesurant, que `setTaskStatus` écrivait un statut sans
// laisser **aucune** trace : le journal chaînait tous les autres gestes, pas
// celui-là. Une question évidente n'avait jamais été posée : combien d'autres ?
//
// Mesure faite avant d'écrire ce script : sur `src/lib/actions.ts`, **26**
// fonctions exportées appellent `mutate(` sans appeler `audit(` une seule fois.
// Aucune garde ne pouvait le dire — la dette était invisible et pouvait grandir.
//
// Décision : un geste qui écrit dans le dossier doit laisser une trace, ou être
// **exempté avec son motif**. Ce script lit l'arbre syntaxique (pas le texte :
// un `audit(` dans un commentaire ne trace rien) et sort en échec si :
//   1. une fonction mutante n'est ni tracée, ni exemptée ;
//   2. une exemption ne porte pas de motif ;
//   3. une exemption désigne une fonction qui n'existe plus (dette pourrie) ;
//   4. une exemption désigne une fonction qui trace désormais (liste à nettoyer) ;
//   5. P187 — **un autre module que `actions.ts` écrit dans l'état** (il appelle
//      `mutate(`) sans être nommé ici avec son motif : la dette pouvait grandir
//      hors du seul fichier que cette garde lisait.
// Une dette nommée peut donc **seulement diminuer**.
//
// Une exemption qui ne désigne plus rien est signalée sur le dépôt réel, et
// seulement lui : un dépôt fabriqué (test) ne contient pas les fonctions
// exemptées, ce n'est pas pour autant une dette périmée.
//
// Usage : node scripts/audit-trace.mjs [--json] [--racine <dir>] [--exemptions-perimees]
// ============================================================================
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import ts from "typescript";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..");

/**
 * Les gestes qui écrivent sans tracer, avec leur motif.
 *
 * Un motif est obligatoire : « c'est comme ça » n'en est pas un. Ces lignes sont
 * une **dette nommée**, pas une autorisation — la P174 en a déjà retiré treize.
 */
const EXEMPTIONS = {
  markNotificationRead: "état de lecture personnel (« lu »), pas un fait de dossier",
  markAllNotificationsRead: "état de lecture personnel (« lu »), pas un fait de dossier",
  runEntryTemplate: "l'écriture créée est tracée par addEntry (CREATE_ENTRY) ; seul lastRun change ici",
  runTemplateWithAmount: "l'écriture créée est tracée par addEntry (CREATE_ENTRY) ; seul lastRun change ici",
  setLangue: "préférence d'affichage du poste (langue), pas un fait de dossier — rien n'en dépend comptablement",
};

/**
 * P187 — les modules qui écrivent dans l'état sans passer par `actions.ts`.
 *
 * Aucun n'est une autorisation : ce sont des **constats** motivés, et un module
 * de plus est une erreur tant qu'il n'est pas nommé ici. Le magasin définit
 * `mutate` lui-même ; `auth.ts` trace ses gestes par `pushAudit` (le module ne
 * peut pas dépendre d'`actions.ts`, qui dépend déjà de `store.ts`).
 */
const MODULES_HORS_ACTIONS = {
  "src/lib/store.ts": "le magasin lui-même : `mutate` y est défini, aucun geste de dossier",
  "src/lib/auth.ts": "session et inscription : gestes tracés par `pushAudit`, hors du dossier comptable",
};

const args = process.argv.slice(2);
const json = args.includes("--json");
const iRacine = args.indexOf("--racine");
const strict = args.includes("--exemptions-perimees");
const racine = iRacine >= 0 && args[iRacine + 1] ? resolve(args[iRacine + 1]) : ROOT;

const CHEMIN = join(racine, "src/lib/actions.ts");

/**
 * Les fonctions exportées et ce que leur corps appelle.
 *
 * P187 — la lecture ne vise plus `actions.ts` seul : tout module qui écrit dans
 * l'état est lu de la même façon. Un geste trace par `audit(` (le journal du
 * dossier) ou par `pushAudit(` (session et inscription, dans `auth.ts`).
 */
function gestes(source, nomFichier = "actions.ts") {
  const sf = ts.createSourceFile(nomFichier, source, ts.ScriptTarget.Latest, true, nomFichier.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out = [];
  const appels = (node, noms) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) noms.add(node.expression.text);
    ts.forEachChild(node, (c) => appels(c, noms));
  };
  for (const st of sf.statements) {
    if (!ts.isFunctionDeclaration(st) || !st.name || !st.body) continue;
    const exporte = (ts.getModifiers(st) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!exporte) continue;
    const noms = new Set();
    appels(st.body, noms);
    out.push({
      nom: st.name.text,
      fichier: nomFichier,
      mute: noms.has("mutate"),
      trace: noms.has("audit") || noms.has("pushAudit"),
    });
  }
  return out;
}

let source;
try {
  source = readFileSync(CHEMIN, "utf8");
} catch {
  console.error(`Audit des traces — impossible de lire ${CHEMIN}`);
  process.exit(2);
}

/** P187 — tous les fichiers de `src/` qui appellent `mutate(` dans leur texte. */
function modulesMutants(base) {
  const out = [];
  const visiter = (dossier) => {
    let entrees;
    try {
      entrees = readdirSync(dossier, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entrees) {
      const chemin = join(dossier, e.name);
      if (e.isDirectory()) {
        if (e.name === "__tests__" || e.name === "node_modules") continue;
        visiter(chemin);
        continue;
      }
      if (!/\.(ts|tsx)$/.test(e.name)) continue;
      const texte = readFileSync(chemin, "utf8");
      if (!texte.includes("mutate(")) continue;
      out.push(relative(base, chemin).split(sep).join("/"));
    }
  };
  visiter(join(base, "src"));
  return out.sort();
}

// P187 — les gestes de `actions.ts`, puis ceux des modules nommés.
const mutantsHors = (() => {
  const liste = modulesMutants(racine).filter((f) => f !== "src/lib/actions.ts");
  return liste;
})();
const tous = [
  ...gestes(source, "src/lib/actions.ts"),
  ...mutantsHors.flatMap((f) => {
    try {
      return gestes(readFileSync(join(racine, f), "utf8"), f);
    } catch {
      return [];
    }
  }),
];
const mutants = tous.filter((g) => g.mute);
const noms = new Set(tous.map((g) => g.nom));

const silencieux = mutants.filter((g) => !g.trace && !(g.nom in EXEMPTIONS));
const sansMotif = Object.entries(EXEMPTIONS).filter(([, motif]) => !String(motif).trim());
const verifierDettes = strict || racine === ROOT;
const disparues = verifierDettes ? Object.keys(EXEMPTIONS).filter((n) => !noms.has(n)) : [];
const inutiles = verifierDettes ? Object.keys(EXEMPTIONS).filter((n) => {
  const g = tous.find((x) => x.nom === n);
  // Une exemption qui désigne un geste désormais tracé (ou qui n'écrit plus)
  // est une ligne de dette à retirer : la liste ne doit jamais mentir.
  return g && (!g.mute || g.trace);
}) : [];
const tracees = mutants.filter((g) => g.trace).length;
const exemptees = mutants.filter((g) => !g.trace && g.nom in EXEMPTIONS).length;

// P187 — les modules qui écrivent dans l'état : `actions.ts` est le lieu prévu,
// les autres doivent être nommés avec un motif.
const horsNonNommes = mutantsHors.filter((f) => !(f in MODULES_HORS_ACTIONS));
const horsSansMotif = Object.entries(MODULES_HORS_ACTIONS).filter(([, motif]) => !String(motif ?? "").trim());
const horsPerimes = racine === ROOT ? Object.keys(MODULES_HORS_ACTIONS).filter((f) => !mutantsHors.includes(f)) : [];

const problemes = [
  ...silencieux.map((g) => `${g.fichier === "src/lib/actions.ts" ? g.nom : `${g.fichier}:${g.nom}`} — écrit dans le dossier sans laisser de trace, et n'est pas exempté`),
  ...sansMotif.map(([n]) => `${n} — exemption sans motif`),
  ...disparues.map((n) => `${n} — exemption périmée : cette fonction n'existe plus`),
  ...inutiles.map((n) => `${n} — exemption périmée : ce geste n'écrit plus, ou il trace désormais`),
  ...horsNonNommes.map((f) => `${f} — écrit dans l'état sans passer par actions.ts, et n'est pas nommé dans MODULES_HORS_ACTIONS`),
  ...horsSansMotif.map(([f]) => `${f} — module hors actions.ts nommé sans motif`),
  ...horsPerimes.map((f) => `${f} — module nommé qui n'appelle plus \`mutate(\` : ligne de dette à retirer`),
];

if (json) {
  console.log(JSON.stringify({ mutants: mutants.length, tracees, exemptees, modulesHorsActions: mutantsHors, problemes }, null, 2));
} else {
  console.log(`Gestes mutants : ${mutants.length} · tracés : ${tracees} · exemptions motivées : ${exemptees}`);
  console.log(`Modules hors actions.ts : ${mutantsHors.length} (${mutantsHors.join(", ") || "aucun"})`);
  for (const [nom, motif] of Object.entries(EXEMPTIONS)) {
    if (noms.has(nom)) console.log(`  · ${nom} — ${motif}`);
  }
}

if (problemes.length > 0) {
  console.error(`\n${problemes.length} geste(s) muet(s) ou exemption(s) à corriger :`);
  for (const p of problemes) console.error(`  ✗ ${p}`);
  process.exit(1);
}
process.exit(0);
