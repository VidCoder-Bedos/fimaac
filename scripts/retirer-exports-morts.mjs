#!/usr/bin/env node
// ============================================================================
// FIMAAC — Retirer les exports **morts** (P83).
//
// `dead-exports.mjs` classe chaque export ; celui qui n'est référencé **nulle
// part** (ni ailleurs, ni dans son fichier, ni par un test) est une promesse
// vide. Ce script le retire — par défaut il ne fait qu'annoncer ce qu'il
// retirerait (`--appliquer` pour écrire).
//
// Ce qu'il ne touche pas : un export `interne` (le code est vivant, c'est le
// mot `export` qui ne sert à rien — décision séparée) et un export `tests`.
// ============================================================================
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import ts from "typescript";
import { analyserExports } from "./dead-exports.mjs";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..");

/**
 * Retire la déclaration `export … NOM …` d'un source, **avec son commentaire**.
 *
 * Le balayage manuel d'accolades a été abandonné : une apostrophe dans un
 * commentaire français suffisait à le faire dérailler, et la version qui a
 * précédé celle-ci a emporté 300 lignes d'un fichier avant d'être arrêtée par
 * un garde-fou. Le compilateur TypeScript, lui, connaît exactement les bornes
 * des nœuds — et `getFullStart()` inclut le commentaire qui précède.
 */
export function retirerDeclaration(src, nom, chemin = "source.ts") {
  const sf = ts.createSourceFile(chemin, src, ts.ScriptTarget.Latest, true, chemin.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  let cible = null;
  const visiter = (node) => {
    const exporte = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (exporte) {
      const noms = ts.isVariableStatement(node)
        ? node.declarationList.declarations.filter((d) => ts.isIdentifier(d.name)).map((d) => d.name.text)
        : node.name && ts.isIdentifier(node.name)
          ? [node.name.text]
          : [];
      if (noms.includes(nom)) cible = node;
    }
    ts.forEachChild(node, visiter);
  };
  visiter(sf);
  if (!cible) return null;
  // `getFullStart()` inclut le commentaire contigu — mais aussi, pour la
  // **première** déclaration d'un fichier, la bannière d'en-tête (« ARCHIVÉ »,
  // rappel du remplaçant…). On ne franchit donc jamais une ligne vide : la
  // bannière survit, le commentaire collé à la déclaration part avec elle.
  let debut = cible.getFullStart();
  if (debut === 0) {
    // La déclaration ouvre le fichier : tout ce qui précède est la bannière du
    // module. On la garde telle quelle et seule la déclaration s'en va.
    debut = cible.getStart();
  } else {
    const trivia = src.slice(debut, cible.getStart());
    const coupure = trivia.lastIndexOf("\n\n");
    if (coupure >= 0) debut += coupure + 2;
  }
  return src.slice(0, debut) + src.slice(cible.getEnd());
}

/**
 * Retire un nom d'une liste `export { A, B }` ; supprime la liste si elle se vide.
 * P87 — les listes `export type { … }` sont traitées comme les autres.
 */
export function retirerDeListeExport(src, nom) {
  let change = false;
  const out = src.replace(/export\s+(?:type\s+)?\{([^}]+)\}(\s*;?)/g, (tout, corps, fin) => {
    const parts = corps.split(",").map((p) => p.trim()).filter(Boolean);
    const garde = parts.filter((p) => p.split(/\s+as\s+/).pop().trim() !== nom);
    if (garde.length === parts.length) return tout;
    change = true;
    return garde.length ? `export { ${garde.join(", ")} }${fin}` : "";
  });
  return change ? out : null;
}

/**
 * P87 — Retire le **mot** `export` d'une déclaration dont plus personne ne se
 * sert hors de son fichier (catégorie « interne »). La déclaration reste : le
 * code est vivant, c'est la promesse qui ne l'est pas.
 *
 * Trois garde-fous, tous vérifiés par le compilateur ensuite :
 *   · une déclaration qui porte plusieurs noms (`export const a, b`) n'est
 *     touchée que si **tous** ses noms sont internes — sinon on casserait `b` ;
 *   · un `export default` n'est jamais touché (c'est l'API d'une page) ;
 *   · un nom exporté par une liste (`export { X }`) est retiré de la liste,
 *     pas de sa déclaration.
 *
 * Rend `{ src, retires }` — `src` inchangé si rien n'a pu être retiré.
 */
export function retirerMotExport(src, noms, chemin = "source.ts") {
  const sf = ts.createSourceFile(chemin, src, ts.ScriptTarget.Latest, true, chemin.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const cibles = new Set(noms);
  const coupes = [];
  const visiter = (node) => {
    const mods = node.modifiers || [];
    const estExporte = mods.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    const estDefaut = mods.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
    if (estExporte && !estDefaut) {
      const declares = ts.isVariableStatement(node)
        ? node.declarationList.declarations.filter((d) => ts.isIdentifier(d.name)).map((d) => d.name.text)
        : node.name && ts.isIdentifier(node.name)
          ? [node.name.text]
          : [];
      if (declares.length && declares.every((n) => cibles.has(n))) {
        for (const m of mods) {
          if (m.kind !== ts.SyntaxKind.ExportKeyword) continue;
          let fin = m.getEnd();
          if (src[fin] === " ") fin += 1;
          coupes.push([m.getStart(sf), fin]);
        }
      }
    }
    ts.forEachChild(node, visiter);
  };
  visiter(sf);
  if (!coupes.length) return { src, retires: [] };
  let out = src;
  for (const [debut, fin] of coupes.sort((a, b) => b[0] - a[0])) out = out.slice(0, debut) + out.slice(fin);
  return { src: out, retires: [...cibles] };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const appliquer = process.argv.includes("--appliquer");
  const modeInternes = process.argv.includes("--internes");
  const { resultat } = analyserExports(ROOT);
  // Les modules `archive/` sont conservés **pour mémoire** (en-tête « ARCHIVÉ »,
  // épinglé par `archive.test.ts`) : leurs exports ne sont pas des promesses
  // vivantes, on n'y touche pas.
  const estArchive = (rel) => rel.includes("/archive/") || /^\/\/ =+\s*\n\/\/ ARCHIVÉ/.test(readFileSync(join(ROOT, rel), "utf8"));
  const categorie = modeInternes ? "interne" : "mort";
  const morts = resultat.filter((r) => r.categorie === categorie && !estArchive(r.fichier));
  const parFichier = new Map();
  for (const r of morts) {
    if (!parFichier.has(r.fichier)) parFichier.set(r.fichier, []);
    parFichier.get(r.fichier).push(r.nom);
  }
  let retires = 0;
  for (const [rel, noms] of parFichier) {
    const chemin = join(ROOT, rel);
    let src = readFileSync(chemin, "utf8");
    if (modeInternes) {
      // Un nom peut être exporté par une déclaration ou par une liste : on
      // traite d'abord les déclarations (le mot `export` s'en va), puis les
      // listes (le nom s'en va de la liste).
      const decl = retirerMotExport(src, noms, rel);
      src = decl.src;
      retires += decl.retires.length;
      for (const nom of noms) {
        if (decl.retires.includes(nom)) continue;
        const sansListe = retirerDeListeExport(src, nom);
        if (sansListe !== null) { src = sansListe; retires++; continue; }
        console.log(`! ${rel} : « ${nom} » interne mais non retirable (déclaration partagée ou export par défaut)`);
      }
    } else {
      for (const nom of noms) {
        const sansListe = retirerDeListeExport(src, nom);
        if (sansListe !== null) { src = sansListe; retires++; continue; }
        const sansDecl = retirerDeclaration(src, nom, rel);
        if (sansDecl !== null) { src = sansDecl; retires++; continue; }
        console.log(`! ${rel} : déclaration de ${nom} introuvable`);
      }
    }
    if (appliquer) writeFileSync(chemin, src);
  }
  const libelle = modeInternes ? "exports internes" : "exports morts";
  console.log(`${appliquer ? "Retirés" : "À retirer"} : ${retires} sur ${morts.length} ${libelle} (${parFichier.size} fichiers).`);
  if (!appliquer) console.log("Relancer avec --appliquer pour écrire.");
}
