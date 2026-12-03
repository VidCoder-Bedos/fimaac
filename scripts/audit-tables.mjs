#!/usr/bin/env node
// ============================================================================
// FIMAAC — Un tableau de chiffres se nomme (P148).
//
// Le registre promettait « les tableaux de la liasse gardent la navigation
// native ». Mesure faite avant d'écrire quoi que ce soit : **52 des 56 tableaux
// de l'application n'avaient aucun nom accessible** (ni `aria-label`, ni
// `aria-labelledby`), et **229 des 230 `<th>` n'avaient pas de `scope`** — un
// lecteur d'écran annonçait donc « tableau » puis lisait des cellules sans
// jamais dire si l'en-tête coiffait une colonne ou une ligne.
//
// Décision, contraire à celle de la P144 (grand livre) : **un tableau qui n'a
// aucune action par ligne ne se « parcourt » pas**. On ne lui ajoute ni
// `tabIndex`, ni flèches, ni Entrée — un tableau de figures se lit avec les
// commandes de tableau du lecteur d'écran, et une ligne qui n'ouvre rien ne doit
// pas prétendre le contraire. Ce qu'on lui donne, c'est un **nom** et des
// **portées d'en-tête**.
//
// Lecture sur l'arbre syntaxique (`typescript`), pas au balayage de texte : les
// attributs JSX contiennent des expressions (`onClick={() => …}`, gabarits
// multilignes) qu'une expression régulière coupe.
//
// Usage : node scripts/audit-tables.mjs [--json]
// ============================================================================
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import ts from "typescript";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith(".tsx")) out.push(p);
  }
  return out;
}

function nomDeBalise(node, source) {
  return node.tagName.getText(source);
}

/** Un tableau doit porter un nom : `aria-label` ou `aria-labelledby`. */
function aUnNom(node) {
  return node.attributes.properties.some(
    (a) => a.name?.getText() === "aria-label" || a.name?.getText() === "aria-labelledby",
  );
}

/**
 * P157 — un tableau de chiffres dit aussi où sont ses **en-têtes**.
 *
 * Mesure avant d'écrire : **12 tableaux sur 56** n'avaient aucune ligne
 * d'en-tête — les bilans, le compte de résultat et le TAFIRE imprimés, la
 * balance générale imprimée, la liste des comptes et le rapprochement bancaire.
 * Un lecteur d'écran y lisait « 2 500 000 » sans jamais savoir de quelle colonne.
 * Le `<thead>` manquant est donc une anomalie, pas un détail de mise en page.
 */
function aUnEntete(table) {
  return table.children.some(
    (enfant) => ts.isJsxElement(enfant) && nomDeBalise(enfant.openingElement, undefined) === "thead",
  );
}

/** Un `<th>` doit dire ce qu'il coiffe. */
function aUnePortee(node) {
  return node.attributes.properties.some((a) => a.name?.getText() === "scope");
}

/**
 * Analyse un dossier : rend les tableaux vus, nommés, et les en-têtes sans
 * portée. Aucune tolérance : un tableau sans nom est une anomalie, point.
 */
export function analyserTables(dossier = join(ROOT, "src")) {
  const fichiers = [];
  const tables = [];
  const entetes = [];
  const anomalies = [];
  for (const fichier of walk(dossier)) {
    if (fichier.includes("__tests__")) continue;
    const texte = readFileSync(fichier, "utf8");
    const sf = ts.createSourceFile(fichier, texte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visiter = (node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const nom = nomDeBalise(node, sf);
        if (nom === "table") {
          const rel = relative(ROOT, fichier);
          const ligne = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
          const nomme = aUnNom(node);
          tables.push({ fichier: rel, ligne, nomme });
          if (!nomme) anomalies.push({ type: "table sans nom", fichier: rel, ligne });
        }
        if (nom === "table" && ts.isJsxElement(node.parent) && !aUnEntete(node.parent)) {
          const rel = relative(ROOT, fichier);
          const ligne = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
          anomalies.push({ type: "table sans en-tête", fichier: rel, ligne });
        }
        if (nom === "th") {
          const rel = relative(ROOT, fichier);
          const ligne = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
          const portee = aUnePortee(node);
          entetes.push({ fichier: rel, ligne, portee });
          if (!portee) anomalies.push({ type: "en-tête sans portée", fichier: rel, ligne });
        }
      }
      ts.forEachChild(node, visiter);
    };
    visiter(sf);
    fichiers.push(relative(ROOT, fichier));
  }
  return {
    fichiers: fichiers.length,
    tables: tables.length,
    tablesNommees: tables.filter((t) => t.nomme).length,
    entetes: entetes.length,
    entetesPortees: entetes.filter((e) => e.portee).length,
    anomalies,
  };
}

/** P155 — `--dir` : auditer un dépôt fabriqué (la sortie en échec se prouve). */
const dossierAudite = () => {
  const i = process.argv.indexOf("--dir");
  return i >= 0 ? resolve(process.argv[i + 1]) : undefined;
};

const invocationDirecte = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (invocationDirecte) {
  const racineAuditee = dossierAudite();
  const r = analyserTables(racineAuditee ? join(racineAuditee, "src") : undefined);
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(r, null, 2));
  } else {
    console.log(`Tableaux examinés : ${r.tables} · nommés : ${r.tablesNommees}`);
    console.log(`En-têtes <th> : ${r.entetes} · avec portée : ${r.entetesPortees}`);
    console.log(`Anomalies : ${r.anomalies.length}`);
    for (const a of r.anomalies.slice(0, 20)) console.log(`  · ${a.fichier}:${a.ligne} — ${a.type}`);
    if (r.anomalies.length > 20) console.log(`  … et ${r.anomalies.length - 20} autres`);
  }
  process.exit(r.anomalies.length === 0 ? 0 : 1);
}
