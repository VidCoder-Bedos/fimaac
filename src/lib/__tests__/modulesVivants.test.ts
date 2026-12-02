/**
 * P137 — Aucun module ne dort.
 *
 * L'audit `audit:dead` compte les **exports** ; il ne dit rien des **fichiers**.
 * Un module entier peut donc cesser d'être importé sans que rien ne s'en aperçoive
 * (c'est arrivé quatre fois : `declarationEngine`, `financialStatements`,
 * `liasseFiller`, `formulaRegistry`, archivés en P40). Ici, une mesure
 * structurelle, sur le chemin d'exécution réel : tout module de `src/lib` et de
 * `src/components` doit être importé par un fichier applicatif, sauf une liste
 * d'oracles **justifiés un par un** et vérifiés comme tels.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../../..");
const SRC = join(ROOT, "src");

/**
 * Les seuls fichiers autorisés à n'être importés que par des tests.
 * Clé : chemin relatif au dépôt ; valeur : la raison, écrite une fois.
 */
const ORACLES: Record<string, string> = {
  "src/lib/engine/index.ts":
    "Moteur factorisé conservé comme **oracle de contre-vérification** (P98) : il ne sert pas l'application, il vérifie les calculs des autres, sous test.",
};

const toleré = (p: string) =>
  p.includes(`${sep}__tests__${sep}`) || p.includes(`${sep}archive${sep}`) || p.endsWith(".test.ts") || p.endsWith(".test.tsx");

function fichiers(dir: string, out: string[] = []): string[] {
  for (const nom of readdirSync(dir)) {
    const p = join(dir, nom);
    if (toleré(p)) continue;
    if (statSync(p).isDirectory()) fichiers(p, out);
    else if (p.endsWith(".ts") || p.endsWith(".tsx")) out.push(p);
  }
  return out;
}

const tous = fichiers(SRC);
const nomModule = (p: string) => p.slice(p.lastIndexOf(sep) + 1).replace(/\.tsx?$/, "");

/** Les imports relatifs d'un fichier, réduits au nom de module visé. */
function importsDe(p: string): string[] {
  const source = readFileSync(p, "utf8");
  const out: string[] = [];
  for (const m of source.matchAll(/from\s+"(\.[^"]+)"/g)) {
    out.push(m[1].split("/").filter(Boolean).pop()!.replace(/\.tsx?$/, ""));
  }
  return out;
}

const importes = new Map<string, Set<string>>(); // nom de module → fichiers qui l'importent
for (const f of tous) {
  for (const cible of importsDe(f)) {
    if (!importes.has(cible)) importes.set(cible, new Set());
    importes.get(cible)!.add(f);
  }
}

const modules = tous.filter((p) => p.includes(`${sep}lib${sep}`) || p.includes(`${sep}components${sep}`));
const orphelins = modules.filter((p) => {
  const utilisateurs = importes.get(nomModule(p));
  return !utilisateurs || [...utilisateurs].every((u) => u === p);
});

describe("P137 > tout module est branché ou justifié", () => {
  it("aucun module de lib/ ou components/ ne dort hors liste", () => {
    const inconnus = orphelins.map((p) => relative(ROOT, p).split(sep).join("/")).filter((p) => !(p in ORACLES));
    expect(inconnus, "module(s) plus importés par aucun fichier applicatif : les brancher, les archiver, ou les justifier dans ORACLES.").toEqual([]);
  });

  it("la liste des oracles est courte et chaque entrée existe", () => {
    expect(Object.keys(ORACLES).length).toBeLessThanOrEqual(2);
    for (const rel of Object.keys(ORACLES)) {
      expect(tous.map((p) => relative(ROOT, p).split(sep).join("/"))).toContain(rel);
    }
  });

  it("un oracle n'est pas un mensonge : il est réellement importé par un test", () => {
    // Une entrée d'ORACLES n'est légitime que si un test l'importe vraiment :
    // sinon, c'est une excuse pour garder du code mort.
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
      const importateurs = fichiersTest.filter((t) => {
        const source = readFileSync(t, "utf8");
        for (const m of source.matchAll(/from\s+"(\.[^"]+)"/g)) {
          const base = resolve(t, "..", m[1]);
          for (const essai of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
            if (essai === cible) return true;
          }
        }
        return false;
      });
      expect(importateurs.length, `${rel} est déclaré oracle mais aucun test ne l'importe.`).toBeGreaterThan(0);
    }
  });

  it("contrôle négatif : le dépôt n'a pas été vidé de ses modules", () => {
    // Un script qui supprimerait tout passerait le premier test en détruisant l'API.
    expect(modules.length).toBeGreaterThan(100);
    // 172 fichiers applicatifs hors tests au moment de ce lot.
    expect(tous.length).toBeGreaterThan(150);
  });

  it("le graphe d'imports est réel : les écrans importent bien des modules", () => {
    const ecrans = tous.filter((p) => p.includes(`${sep}pages${sep}`));
    expect(ecrans.length).toBeGreaterThan(20);
    const libsVus = new Set<string>();
    for (const e of ecrans) for (const m of importsDe(e)) libsVus.add(m);
    expect(libsVus.size).toBeGreaterThan(40);
  });
});
