/**
 * P82 — L'onglet se partage partout.
 *
 * La P77 avait mis l'onglet dans l'URL de deux écrans ; les huit autres
 * faisaient encore `useState("...")`. Recopier la mécanique huit fois aurait
 * donné huit variantes : elle vit donc dans `useOngletUrl`. Le garde-fou
 * ci-dessous vérifie les deux choses qui peuvent silencieusement diverger :
 * aucun écran ne garde un onglet hors URL, et **la liste qui affiche est celle
 * qui valide** (les identifiants rendus par `Tabs` sont déclarés dans la
 * constante qui valide `?onglet=`).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const PAGES = join(process.cwd(), "src/pages");
const lire = (f: string) => readFileSync(join(PAGES, f), "utf8");

/** Les huit écrans à onglets simples, plus les deux écrans groupés de la P77. */
const ECRANS = [
  "ConformityWorkshop.tsx",
  "Financials.tsx",
  "Obligations.tsx",
  "Portal.tsx",
  "Requests.tsx",
  "Settings.tsx",
  "StatementsWorkshop.tsx",
  "Tax.tsx",
  "Accounting.tsx",
  "Liasse.tsx",
];

const SIMPLES = ECRANS.filter((f) => f !== "Accounting.tsx" && f !== "Liasse.tsx");

/** Contenu d'un tableau littéral à partir de son `[` (bracket-counting). */
function tableauDepuis(texte: string, debut: number): string {
  let profondeur = 0;
  for (let i = debut; i < texte.length; i++) {
    if (texte[i] === "[") profondeur += 1;
    else if (texte[i] === "]") {
      profondeur -= 1;
      if (profondeur === 0) return texte.slice(debut, i + 1);
    }
  }
  return texte.slice(debut);
}

/** Identifiants effectivement rendus comme onglets par un écran. */
function ongletsAffiches(src: string): string[] {
  const out: string[] = [];
  const motif = /tabs\s*[:=]\s*\{?\s*\[/g;
  let m: RegExpExecArray | null;
  while ((m = motif.exec(src))) {
    const contenu = tableauDepuis(src, m.index + m[0].length - 1);
    out.push(...[...contenu.matchAll(/id:\s*"([^"]+)"/g)].map((x) => x[1]));
  }
  return out;
}

/** Constantes `const ONGLETS…: string[] = [...]` et leurs défauts. */
function declarations(src: string): { nom: string; ids: string[]; defaut: string | null }[] {
  const out: { nom: string; ids: string[]; defaut: string | null }[] = [];
  for (const m of src.matchAll(/const (ONGLETS\w*): string\[\] = \[([^\]]*)\]/g)) {
    const nom = m[1];
    const ids = [...m[2].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    const d = src.match(new RegExp(`const ${nom}_DEFAUT = "([^"]+)"`));
    out.push({ nom, ids, defaut: d ? d[1] : null });
  }
  return out;
}

describe("P82 — plus aucun onglet hors de l'URL", () => {
  it("les dix écrans passent par le hook, aucun ne garde un `setTab` nu", () => {
    for (const f of ECRANS) {
      const src = lire(f);
      expect(src, `${f} n'utilise pas useOngletUrl`).toContain("useOngletUrl(");
      expect(src, `${f} garde onChange={setTab}`).not.toContain("onChange={setTab}");
      expect(src, `${f} garde un setTab local`).not.toMatch(/\bsetTab\b/);
    }
  });

  it("la mécanique n'existe qu'une fois", () => {
    const hook = readFileSync(join(process.cwd(), "src/lib/useOngletUrl.ts"), "utf8");
    expect(hook).toContain("lireOnglet(");
    expect(hook).toContain("ecrireOnglet(");
    expect(hook).toContain("{ replace: true }");
    // Aucun écran ne réécrit le paramètre à la main.
    for (const f of ECRANS) expect(lire(f)).not.toContain("setParams(");
  });

  it("la liste qui affiche est celle qui valide, et le défaut existe", () => {
    for (const f of SIMPLES) {
      const src = lire(f);
      const decls = declarations(src);
      expect(decls.length, `${f} ne déclare aucun ONGLETS`).toBeGreaterThan(0);
      const valides = new Set(decls.flatMap((d) => d.ids));
      for (const id of ongletsAffiches(src)) {
        expect(valides.has(id), `${f} affiche l'onglet « ${id} » qui n'est pas validé`).toBe(true);
      }
      for (const d of decls) {
        expect(d.defaut, `${f} : ${d.nom} n'a pas de défaut`).not.toBeNull();
        expect(d.ids, `${f} : défaut « ${d.defaut} » absent de ${d.nom}`).toContain(d.defaut);
      }
    }
  });

  it("l'onglet s'écrit sans détruire les autres paramètres de l'URL", () => {
    const hook = readFileSync(join(process.cwd(), "src/lib/useOngletUrl.ts"), "utf8");
    expect(hook).toContain("ecrireOnglet(id, valides, defaut, recherche)");
    expect(hook).toContain("new URLSearchParams(q.slice(1))");
  });

  it("la pilule animée ne se partage plus entre deux barres d'onglets", () => {
    const ui = readFileSync(join(process.cwd(), "src/components/ui.tsx"), "utf8");
    expect(ui).toContain("useId()");
    expect(ui).toContain("layoutId={idPilule}");
    expect(ui).not.toContain('layoutId="tab-bg"');
  });
});
