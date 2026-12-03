/**
 * P137 — Aucun module ne dort. **P156** — et la garde regarde tout le dépôt.
 *
 * L'audit `audit:dead` compte les **exports** ; il ne dit rien des **fichiers**.
 * Un module entier peut donc cesser d'être importé sans que rien ne s'en aperçoive
 * (c'est arrivé quatre fois : `declarationEngine`, `financialStatements`,
 * `liasseFiller`, `formulaRegistry`, archivés en P40).
 *
 * P156 — mesure de la garde elle-même, avant de la croire :
 *   · elle ne regardait que `src/lib` et `src/components` : un **écran** ou un
 *     utilitaire orphelin n'était jamais vu (23 fichiers de `src/pages` hors
 *     regard, et `src/utils`) ;
 *   · elle ne lisait que `from "./…"` : un module chargé par `import("./…")`
 *     (chargement paresseux) ou par un import d'effet de bord `import "./…"`
 *     passait pour mort ;
 *   · elle comparait des **noms de fichier**, pas des chemins : trois fichiers
 *     nommés `types.ts` et deux nommés `fiscalite.ts` se confondaient — un
 *     `types.ts` mort restait couvert par un `types.ts` vivant.
 *
 * La garde résout désormais chaque import vers un **chemin réel**, compte les
 * trois formes d'import, et couvre `src` entier.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../../..");
const SRC = join(ROOT, "src");

/**
 * Les seuls fichiers autorisés à n'être importés par personne.
 * Clé : chemin relatif au dépôt ; valeur : la raison, écrite une fois.
 */
const ORACLES: Record<string, string> = {
  "src/lib/engine/index.ts":
    "Moteur factorisé conservé comme **oracle de contre-vérification** (P98) : il ne sert pas l'application, il vérifie les calculs des autres, sous test.",
};

/** Le point d'entrée n'est importé par personne : c'est le navigateur qui l'appelle. */
const ENTREES = ["src/main.tsx"];

const tolere = (p: string) =>
  p.includes(`${sep}__tests__${sep}`)
  || p.includes(`${sep}archive${sep}`)
  || /\.test\.tsx?$/.test(p)
  || p.endsWith(".d.ts");

function fichiersDe(dir: string, out: string[] = []): string[] {
  for (const nom of readdirSync(dir)) {
    const p = join(dir, nom);
    if (tolere(p)) continue;
    if (statSync(p).isDirectory()) fichiersDe(p, out);
    else if (p.endsWith(".ts") || p.endsWith(".tsx")) out.push(p);
  }
  return out;
}

/** Les trois formes d'import d'un module : `from "…"`, `import "…"`, `import("…")`. */
function specificateurs(source: string): string[] {
  const sansTypes = source.replace(/import\(\s*"[^"]+"\s*\)\s*\./g, ""); // `import("./t").T` : type
  const out: string[] = [];
  for (const m of sansTypes.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)) out.push(m[1]);
  return out;
}

/** Résout un spécificateur relatif vers le fichier réel (extension et `index`). */
function resoudre(depuis: string, spec: string): string | null {
  if (!spec.startsWith(".")) return null; // paquet externe
  const base = resolve(dirname(depuis), spec);
  for (const essai of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    try {
      if (statSync(essai).isFile()) return essai;
    } catch {
      // candidat absent : on essaie le suivant
    }
  }
  return null;
}

interface AnalyseModules {
  fichiers: string[];
  orphelins: string[];
  parDossier: Record<string, number>;
}

/** Quels fichiers ne sont importés par personne ? Mesuré, pas supposé. */
function analyserModules(src: string): AnalyseModules {
  const fichiers = fichiersDe(src);
  const importes = new Set<string>();
  for (const f of fichiers) {
    for (const spec of specificateurs(readFileSync(f, "utf8"))) {
      const cible = resoudre(f, spec);
      if (cible) importes.add(cible);
    }
  }
  const orphelins = fichiers.filter((f) => !importes.has(f));
  const parDossier: Record<string, number> = {};
  for (const f of fichiers) {
    const dossier = relative(src, dirname(f)).split(sep)[0];
    parDossier[dossier] = (parDossier[dossier] ?? 0) + 1;
  }
  return { fichiers, orphelins, parDossier };
}

const analyse = analyserModules(SRC);
const relatif = (p: string) => relative(ROOT, p).split(sep).join("/");
const toleree = (p: string) => ORACLES[relatif(p)] !== undefined || ENTREES.includes(relatif(p));

describe("P137/P156 > tout module est branché ou justifié", () => {
  it("aucun module de `src` ne dort hors liste", () => {
    const inconnus = analyse.orphelins.filter((p) => !toleree(p)).map(relatif);
    expect(
      inconnus,
      "module(s) plus importés par aucun fichier applicatif : les brancher, les archiver, ou les justifier dans ORACLES.",
    ).toEqual([]);
  });

  it("la garde couvre tout le dépôt, pas seulement lib/ et components/", () => {
    // Avant P156 : 150 fichiers vus. Après : les écrans et les utilitaires aussi.
    expect(analyse.fichiers.length).toBeGreaterThan(180);
    expect(analyse.parDossier.pages ?? 0).toBeGreaterThan(20);
    expect(analyse.parDossier.utils ?? 0).toBeGreaterThan(0);
  });

  it("la liste des oracles est courte et chaque entrée existe", () => {
    expect(Object.keys(ORACLES).length).toBeLessThanOrEqual(2);
    const tous = analyse.fichiers.map(relatif);
    for (const rel of Object.keys(ORACLES)) expect(tous).toContain(rel);
  });

  it("un oracle n'est pas un mensonge : il est réellement importé par un test", () => {
    const fichiersTest: string[] = [];
    const collecte = (dir: string) => {
      for (const nom of readdirSync(dir)) {
        const p = join(dir, nom);
        if (statSync(p).isDirectory()) collecte(p);
        else if (/\.test\.tsx?$/.test(nom)) fichiersTest.push(p);
      }
    };
    collecte(SRC);

    for (const rel of Object.keys(ORACLES)) {
      const cible = join(ROOT, rel);
      const importateurs = fichiersTest.filter((t) =>
        specificateurs(readFileSync(t, "utf8")).some((spec) => resoudre(t, spec) === cible),
      );
      expect(importateurs.length, `${rel} est déclaré oracle mais aucun test ne l'importe.`).toBeGreaterThan(0);
    }
  });

  it("contrôle négatif : le dépôt n'a pas été vidé de ses modules", () => {
    expect(analyse.fichiers.length).toBeGreaterThan(150);
  });

  it("le graphe d'imports est réel : les écrans importent bien des modules", () => {
    const ecrans = analyse.fichiers.filter((p) => p.includes(`${sep}pages${sep}`));
    expect(ecrans.length).toBeGreaterThan(20);
    const cibles = new Set<string>();
    for (const e of ecrans) {
      for (const spec of specificateurs(readFileSync(e, "utf8"))) {
        const c = resoudre(e, spec);
        if (c) cibles.add(c);
      }
    }
    expect(cibles.size).toBeGreaterThan(40);
  });
});

describe("P156 > la garde voit ce qu'elle prétend voir (dépôt fabriqué)", () => {
  /**
   * `dead-exports` lit les exports **au texte** : écrit d'un seul tenant dans une
   * chaîne, le mot d'une déclaration serait compté comme un export du dépôt.
   * Il est donc composé à l'exécution — ici comme dans les fixtures P155.
   */
  const E = ["ex", "port"].join("");
  const depot = (fichiers: Record<string, string>) => {
    const racine = mkdtempSync(join(tmpdir(), "fimaac-modules-"));
    for (const [chemin, contenu] of Object.entries(fichiers)) {
      const complet = join(racine, "src", chemin);
      mkdirSync(dirname(complet), { recursive: true });
      writeFileSync(complet, contenu);
    }
    return racine;
  };
  // Le point d'entrée d'un dépôt fabriqué n'est importé par personne, comme
  // `src/main.tsx` : on le met de côté pour ne juger que les modules.
  const orphelinsDe = (racine: string) =>
    analyserModules(join(racine, "src")).orphelins
      .map((p) => relative(join(racine, "src"), p).split(sep).join("/"))
      .filter((p) => p !== "main.tsx");

  it("un écran que personne n'importe est vu", () => {
    const racine = depot({
      "main.tsx": `import { A } from "./a";\n`,
      "a.ts": `${E} const A = 1;\n`,
      "pages/Morte.tsx": `${E} function Morte() { return null; }\n`,
    });
    try {
      expect(orphelinsDe(racine)).toContain("pages/Morte.tsx");
    } finally {
      rmSync(racine, { recursive: true, force: true });
    }
  });

  it("un import dynamique et un import d'effet de bord comptent tous les deux", () => {
    const racine = depot({
      "main.tsx": [
        `import "./styles-effet";`,
        `${E} async function charger() { return import("./paresseux"); }`,
        "",
      ].join("\n"),
      "styles-effet.ts": `${E} const rien = 0;\n`,
      "paresseux.ts": `${E} const charge = 1;\n`,
      "vraimentMort.ts": `${E} const mort = 2;\n`,
    });
    try {
      const orphelins = orphelinsDe(racine);
      expect(orphelins).toContain("vraimentMort.ts");
      expect(orphelins).not.toContain("styles-effet.ts");
      expect(orphelins).not.toContain("paresseux.ts");
    } finally {
      rmSync(racine, { recursive: true, force: true });
    }
  });

  it("deux fichiers de même nom ne se confondent plus", () => {
    const racine = depot({
      "main.tsx": `import { T } from "./lib/types";\n`,
      "lib/types.ts": `${E} const T = 1;\n`,
      "engine/types.ts": `${E} const U = 2;\n`,
    });
    try {
      // Le `types.ts` vivant ne couvre plus le `types.ts` mort : la garde compare
      // des chemins, pas des noms — le dépôt réel en compte trois et deux.
      expect(orphelinsDe(racine)).toEqual(["engine/types.ts"]);
    } finally {
      rmSync(racine, { recursive: true, force: true });
    }
  });

  it("la résolution suit `index.ts` d'un dossier", () => {
    const racine = depot({
      "main.tsx": `import { X } from "./boite";\n`,
      "boite/index.ts": `${E} const X = 1;\n`,
    });
    try {
      expect(orphelinsDe(racine)).toEqual([]);
    } finally {
      rmSync(racine, { recursive: true, force: true });
    }
  });
});
