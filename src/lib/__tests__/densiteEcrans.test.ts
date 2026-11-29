/**
 * P68 — La densité des écrans : dix onglets, ce n'est pas une navigation.
 *
 * L'audit (§D, point 13) demandait « ≤ 5 onglets + sous-navigation » ; la Liasse
 * en affichait dix, la Comptabilité huit. Ce garde-fou lit les écrans et compte :
 * aucune liste d'onglets ne doit dépasser cinq entrées, aucun écran ne doit
 * déclarer plus de trois groupes. La densité devient un invariant, pas un vœu.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const PAGES = join(process.cwd(), "src/pages");
const MAX_ONGLETS = 5;
const MAX_GROUPES = 3;

/** Extrait le contenu d'un tableau littéral à partir de son `[` (bracket-counting). */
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

interface Liste {
  fichier: string;
  onglets: string[];
}

/**
 * Toutes les listes d'onglets d'un fichier : `<Tabs tabs={[…]}` (forme en
 * ligne) et `tabs: […]` (forme d'un groupe). Le `\{?` n'est pas cosmétique :
 * sans lui, la forme `tabs={[` — celle de huit écrans — échappait au garde-fou.
 */
function listesDonglets(fichier: string): Liste[] {
  const texte = readFileSync(join(PAGES, fichier), "utf8");
  const out: Liste[] = [];
  const motif = /tabs\s*[:=]\s*\{?\s*\[/g;
  let m: RegExpExecArray | null;
  while ((m = motif.exec(texte))) {
    const debut = m.index + m[0].length - 1;
    const contenu = tableauDepuis(texte, debut);
    const onglets = [...contenu.matchAll(/id:\s*"([^"]+)"/g)].map((x) => x[1]);
    if (onglets.length > 0) out.push({ fichier, onglets });
  }
  return out;
}

const fichiers = readdirSync(PAGES).filter((f) => f.endsWith(".tsx"));

describe("P68 — densité de navigation", () => {
  it("aucune liste d'onglets ne dépasse cinq entrées", () => {
    const trop: string[] = [];
    for (const f of fichiers) {
      for (const l of listesDonglets(f)) {
        if (l.onglets.length > MAX_ONGLETS) trop.push(`${f} : ${l.onglets.length} (${l.onglets.join(", ")})`);
      }
    }
    expect(trop).toEqual([]);
  });

  it("aucun écran ne déclare plus de trois groupes", () => {
    const trop: string[] = [];
    for (const f of fichiers) {
      const texte = readFileSync(join(PAGES, f), "utf8");
      const groupes = (texte.match(/groups=\{\[/g) || []).length;
      if (groupes > MAX_GROUPES) trop.push(`${f} : ${groupes}`);
    }
    expect(trop).toEqual([]);
  });

  it("la Comptabilité et la Liasse passent par les groupes, avec leurs anciens identifiants", () => {
    const comptabilite = readFileSync(join(PAGES, "Accounting.tsx"), "utf8");
    const liasse = readFileSync(join(PAGES, "Liasse.tsx"), "utf8");
    expect(comptabilite).toContain("<GroupedTabs");
    expect(liasse).toContain("<GroupedTabs");
    // Les contenus n'ont pas bougé : mêmes identifiants, mêmes conditions.
    for (const id of ["chart", "journals", "tiers", "entries", "lettrage", "cloture", "ledger", "balance"]) {
      expect(comptabilite).toContain(`tab === "${id}"`);
    }
    for (const id of ["univ", "reconst", "bal6", "fourni", "edit", "checks", "coherence", "tafire", "notes", "plan"]) {
      expect(liasse).toContain(`tab === "${id}"`);
    }
  });

  it("le garde-fou voit aussi les listes en ligne (`tabs={[…]}`)", () => {
    // Un garde-fou qui ne lit que les groupes ne garde rien : il faut prouver
    // qu'il voit les listes d'onglets classiques, y compris à la limite de cinq.
    expect(listesDonglets("Tax.tsx").map((l) => l.onglets.length)).toEqual([5]);
    expect(listesDonglets("Requests.tsx").map((l) => l.onglets.length)).toEqual([5]);
    expect(listesDonglets("StatementsWorkshop.tsx").map((l) => l.onglets.length)).toEqual([4]);
  });

  it("les écrans groupés comptent bien 3 groupes et un onglet par défaut dans le premier groupe de travail", () => {
    const liasseListes = listesDonglets("Liasse.tsx");
    expect(liasseListes.map((l) => l.onglets.length)).toEqual([4, 3, 3]);
    expect(liasseListes[1].onglets[0]).toBe("edit");

    const comptaListes = listesDonglets("Accounting.tsx");
    expect(comptaListes.map((l) => l.onglets.length)).toEqual([3, 3, 2]);
    expect(comptaListes[1].onglets).toEqual(["entries", "lettrage", "cloture"]);
  });
});
