#!/usr/bin/env node
// ============================================================================
// FIMAAC — Inventaire des exports jamais utilisés (point 21 du registre).
//
// Un export mort n'est pas une faute de style : c'est une promesse. Quelqu'un
// lit `export function validerLiasse()` et croit que le logiciel valide une
// liasse. Mais l'audit d'origine comptait « 478 exports sans usage » et
// mélangeait trois choses très différentes :
//
//   1. un export que **personne** ne référence, pas même son propre fichier —
//      celui-là est mort et peut disparaître ;
//   2. un export que son fichier **utilise déjà** (par exemple une constante
//      regroupée dans un tableau exporté) : le code est vivant, c'est le mot
//      `export` qui ne sert à rien ;
//   3. un export utilisé **seulement par les tests** : le code est vivant, mais
//      son usage applicatif a disparu.
//
// P83 — l'audit distingue ces trois cas, ne relit plus chaque fichier une fois
// par export (le cache fait passer la mesure de ~13 s à moins d'une seconde) et
// publie un compte défendable. `--morts` ne liste que le cas 1.
//
// Usage : node scripts/dead-exports.mjs [--json] [--morts]
// ============================================================================
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    // Les déclarations ambiantes (`.d.ts`) ne sont pas des exports de
    // l'application : elles décrivent du code qui vit ailleurs.
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/** Échappe un nom d'export pour l'utiliser dans une RegExp. */
const mot = (name) => new RegExp(`\\b${name.replace(/\$/g, "\\$")}\\b`, "g");

/**
 * Analyse les exports de `src/`. Rend, pour chaque export, sa catégorie :
 *   · `mort`     — aucune référence hors de sa déclaration ;
 *   · `interne`  — référencé seulement dans son propre fichier ;
 *   · `tests`    — référencé ailleurs, mais uniquement par des tests ;
 *   · `vivant`   — référencé par au moins un module applicatif.
 */
export function analyserExports(racine = ROOT) {
  const SRC = join(racine, "src");
  const fichiers = walk(SRC);
  // Une seule lecture par fichier : l'audit d'origine relisait tout le dépôt
  // pour chaque export (478 × 1 200 fichiers).
  const sources = new Map(fichiers.map((f) => [f, stripComments(readFileSync(f, "utf8"))]));

  const exportsParFichier = new Map();
  for (const [f, src] of sources) {
    const noms = new Set();
    for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|const|class|type|interface|enum)\s+([A-Za-z0-9_$]+)/g)) noms.add(m[1]);
    for (const m of src.matchAll(/export\s*\{([^}]+)\}/g)) {
      for (const part of m[1].split(",")) {
        const nom = part.trim().split(/\s+as\s+/).pop().trim();
        if (nom) noms.add(nom);
      }
    }
    if (noms.size) exportsParFichier.set(f, [...noms]);
  }

  const lignes = new Map([...sources.keys()].map((f) => [f, readFileSync(f, "utf8").split("\n").length]));
  const resultat = [];
  let archives = 0;
  for (const [fichier, noms] of exportsParFichier) {
    for (const nom of noms) {
      const re = mot(nom);
      let app = 0;
      let tests = 0;
      let interne = 0;
      for (const [autre, src] of sources) {
        const hits = (src.match(re) || []).length;
        if (!hits) continue;
        if (autre === fichier) {
          // La déclaration elle-même compte pour une occurrence.
          interne += Math.max(0, hits - 1);
        } else if (autre.includes("__tests__")) tests += hits;
        else app += hits;
      }
      // Les modules `archive/` sont conservés pour mémoire : leurs exports ne
      // sont pas des promesses vivantes, on les compte à part.
      const archive = relative(racine, fichier).includes("/archive/");
      const categorie = archive
        ? "archive"
        : app > 0
          ? "vivant"
          : tests > 0
            ? "tests"
            : interne > 0
              ? "interne"
              : "mort";
      if (categorie === "archive") {
        archives++;
      } else if (categorie !== "vivant") {
        resultat.push({ fichier: relative(racine, fichier), nom, categorie, interne, tests, lignes: lignes.get(fichier) });
      }
    }
  }
  const total = [...exportsParFichier.values()].flat().length;
  const compte = { total, vivant: 0, mort: 0, interne: 0, tests: 0, archive: 0 };
  for (const r of resultat) compte[r.categorie]++;
  compte.archive = archives;
  compte.vivant = total - resultat.length - archives;
  return { resultat, compte };
}

export function rapportTexte({ resultat, compte }, seulementMorts = false) {
  const lignes = [];
  lignes.push(`Exports analysés : ${compte.total}`);
  lignes.push(`  · vivants (au moins un module applicatif) : ${compte.vivant}`);
  lignes.push(`  · vivants mais utilisés seulement par des tests : ${compte.tests}`);
  lignes.push(`  · vivants mais référencés seulement dans leur fichier (export inutile) : ${compte.interne}`);
  lignes.push(`  · MORTS (aucune référence nulle part) : ${compte.mort}`);
  if (compte.archive) lignes.push(`  · modules archivés (conservés pour mémoire, non comptés) : ${compte.archive}`);
  const liste = seulementMorts ? resultat.filter((r) => r.categorie === "mort") : resultat;
  if (liste.length) lignes.push("");
  const parFichier = new Map();
  for (const r of liste) {
    if (!parFichier.has(r.fichier)) parFichier.set(r.fichier, []);
    parFichier.get(r.fichier).push(r);
  }
  for (const [fichier, items] of [...parFichier.entries()].sort((a, b) => b[1].length - a[1].length)) {
    lignes.push(`${fichier}  (${items.length})`);
    for (const i of items) lignes.push(`   - ${i.nom}  [${i.categorie}${i.tests ? `, tests: ${i.tests}` : ""}]`);
  }
  return lignes.join("\n");
}

/** P155 — `--dir` : auditer un dépôt fabriqué (la sortie en échec se prouve). */
const dossierAudite = () => {
  const i = process.argv.indexOf("--dir");
  return i >= 0 ? resolve(process.argv[i + 1]) : undefined;
};

const direct = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (direct) {
  const analyse = analyserExports(dossierAudite());
  if (process.argv.includes("--json")) console.log(JSON.stringify(analyse.resultat, null, 2));
  else console.log(rapportTexte(analyse, process.argv.includes("--morts")));
  // P155 — deux cas doivent faire échouer la vérification : un export que
  // personne n'utilise (promesse morte) et un `export` inutile (le mot promet
  // quelque chose que le fichier n'offre pas). L'export de test seul reste
  // compté, mais il est vivant : il ne fait pas échouer.
  const morts = analyse.compte.mort;
  const inutiles = analyse.compte.interne;
  if (morts > 0 || inutiles > 0) {
    console.error(`audit:dead — ${morts} export(s) mort(s), ${inutiles} export(s) inutile(s) : supprimer ou rendre interne.`);
    process.exit(1);
  }
}
