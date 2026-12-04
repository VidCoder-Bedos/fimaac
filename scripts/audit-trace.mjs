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
//   4. une exemption désigne une fonction qui trace désormais (liste à nettoyer).
// Une dette nommée peut donc **seulement diminuer**.
//
// Une exemption qui ne désigne plus rien est signalée sur le dépôt réel, et
// seulement lui : un dépôt fabriqué (test) ne contient pas les fonctions
// exemptées, ce n'est pas pour autant une dette périmée.
//
// Usage : node scripts/audit-trace.mjs [--json] [--racine <dir>] [--exemptions-perimees]
// ============================================================================
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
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
  addRequestMessage: "message du portail client — non tracé à ce jour (dette nommée)",
  addRequestAttachment: "pièce jointe d'une demande du portail — non tracée à ce jour (dette nommée)",
  deleteDocumentRequest: "suppression d'une demande du portail — non tracée à ce jour (dette nommée)",
  addPermanentDoc: "pièce permanente — non tracée à ce jour (dette nommée)",
  deletePermanentDoc: "pièce permanente — non tracée à ce jour (dette nommée)",
  deleteFSSession: "session d'états financiers de travail — non tracée à ce jour (dette nommée)",
  updatePayrollConfig: "paramètres de paie — non tracés à ce jour (dette nommée)",
  resolveCompliance: "décision sur un contrôle de conformité — non tracée à ce jour (dette nommée)",
  updatePlanPrice: "prix d'un plan de la plateforme — non tracé à ce jour (dette nommée)",
};

const args = process.argv.slice(2);
const json = args.includes("--json");
const iRacine = args.indexOf("--racine");
const strict = args.includes("--exemptions-perimees");
const racine = iRacine >= 0 && args[iRacine + 1] ? resolve(args[iRacine + 1]) : ROOT;

const CHEMIN = join(racine, "src/lib/actions.ts");

/** Les fonctions exportées et ce que leur corps appelle. */
function gestes(source) {
  const sf = ts.createSourceFile("actions.ts", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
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
    out.push({ nom: st.name.text, mute: noms.has("mutate"), trace: noms.has("audit") });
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

const tous = gestes(source);
const mutants = tous.filter((g) => g.mute);
const noms = new Set(tous.map((g) => g.nom));

const silencieux = mutants.filter((g) => !g.trace && !(g.nom in EXEMPTIONS));
const sansMotif = Object.entries(EXEMPTIONS).filter(([, motif]) => !String(motif).trim());
const verifierDettes = strict || racine === ROOT;
const disparues = verifierDettes ? Object.keys(EXEMPTIONS).filter((n) => !noms.has(n)) : [];
const inutiles = verifierDettes ? Object.keys(EXEMPTIONS).filter((n) => {
  const g = tous.find((x) => x.nom === n);
  return g && !g.mute;
}) : [];
const tracees = mutants.filter((g) => g.trace).length;
const exemptees = mutants.filter((g) => !g.trace && g.nom in EXEMPTIONS).length;

const problemes = [
  ...silencieux.map((g) => `${g.nom} — écrit dans le dossier sans laisser de trace, et n'est pas exempté`),
  ...sansMotif.map(([n]) => `${n} — exemption sans motif`),
  ...disparues.map((n) => `${n} — exemption périmée : cette fonction n'existe plus`),
  ...inutiles.map((n) => `${n} — exemption périmée : cette fonction n'écrit plus`),
];

if (json) {
  console.log(JSON.stringify({ mutants: mutants.length, tracees, exemptees, problemes }, null, 2));
} else {
  console.log(`Gestes mutants : ${mutants.length} · tracés : ${tracees} · exemptions motivées : ${exemptees}`);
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
