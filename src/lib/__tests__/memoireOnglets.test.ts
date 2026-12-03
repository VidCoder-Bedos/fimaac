import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { cleMemoireOnglets, ecrireMemoireOnglets, lireMemoireOnglets } from "../memoireOnglets";
import { memoriser, ongletCible } from "../ongletsGroupes";

const lire = (p: string) => readFileSync(p, "utf8");

/** Un stockage en mémoire : le test ne dépend pas d'un navigateur. */
function fauxStockage(initial: Record<string, string> = {}) {
  const donnees = new Map(Object.entries(initial));
  let ecritures = 0;
  return {
    donnees,
    ecritures: () => ecritures,
    getItem: (k: string) => donnees.get(k) ?? null,
    setItem: (k: string, v: string) => {
      ecritures += 1;
      donnees.set(k, v);
    },
  };
}

const GROUPES = [
  { id: "compta", label: "Comptabilité", tabs: [{ id: "journal" }, { id: "balance" }, { id: "lettrage" }] },
  { id: "liasse", label: "Liasse", tabs: [{ id: "generation" }, { id: "notes" }] },
];

describe("P165 — la mémoire d'un groupe survit au changement d'écran", () => {
  it("la clé est lisible et déduite des groupes de l'écran", () => {
    expect(cleMemoireOnglets(GROUPES)).toBe("fimaac_onglets_compta|liasse");
    expect(cleMemoireOnglets([GROUPES[1]])).toBe("fimaac_onglets_liasse");
    // Deux écrans aux groupes différents ne partagent pas leur mémoire.
    expect(cleMemoireOnglets([GROUPES[0]])).not.toBe(cleMemoireOnglets([GROUPES[1]]));
  });

  it("le défaut d'hier : la mémoire mourait au démontage", () => {
    // Avant P165, la mémoire était un `useState({})` : au remontage, on relisait
    // un objet vide et le groupe repartait de son premier onglet.
    const avant = {};
    expect(ongletCible(GROUPES, "liasse", "balance", avant as Record<string, string>)).toBe("generation");
  });

  it("avec le stockage de session, le retour sur l'écran retrouve l'onglet", () => {
    const stockage = fauxStockage();
    const cle = cleMemoireOnglets(GROUPES);
    // Session 1 : on travaille dans « notes » (groupe Liasse).
    ecrireMemoireOnglets(cle, memoriser(GROUPES, "notes", {}), stockage);
    // Session 2 : l'écran est remonté, l'onglet actif est revenu au journal.
    const memoire = lireMemoireOnglets(cle, stockage);
    expect(memoire).toEqual({ liasse: "notes" });
    expect(ongletCible(GROUPES, "liasse", "journal", memoire)).toBe("notes");
    // ... et le groupe Comptabilité, jamais visité, garde son premier onglet.
    expect(ongletCible(GROUPES, "compta", "journal", memoire)).toBe("journal");
  });

  it("un onglet mémorisé qui n'existe plus retombe sur le premier du groupe", () => {
    const stockage = fauxStockage({ fimaac_onglets_compta: JSON.stringify({ compta: "supprime" }) });
    const memoire = lireMemoireOnglets(cleMemoireOnglets([GROUPES[0]]), stockage);
    expect(ongletCible([GROUPES[0]], "compta", "journal", memoire)).toBe("journal");
  });

  it("rien de lisible ne devient jamais une mémoire inventée", () => {
    const cas: [string, string | null][] = [
      ["absent", null],
      ["vide", ""],
      ["illisible", "{pas du json"],
      ["tableau", "[1,2,3]"],
      ["nombre", "42"],
      ["null", "null"],
    ];
    for (const [nom, valeur] of cas) {
      const stockage = fauxStockage(valeur === null ? {} : { fimaac_onglets_compta: valeur });
      expect(lireMemoireOnglets("fimaac_onglets_compta", stockage), nom).toEqual({});
    }
  });

  it("seules les valeurs qui désignent un onglet sont retenues", () => {
    const stockage = fauxStockage({
      k: JSON.stringify({ compta: "balance", liasse: 3, autre: "", chose: null, __proto__: "pollue" }),
    });
    // `__proto__` d'un littéral JSON n'est pas une clé propre : on vérifie surtout
    // qu'aucune pollution ni valeur non textuelle ne passe.
    expect(lireMemoireOnglets("k", stockage)).toEqual({ compta: "balance" });
  });

  it("un stockage qui refuse d'écrire ne casse pas l'écran", () => {
    const refuse = { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } };
    expect(ecrireMemoireOnglets("k", { compta: "balance" }, refuse)).toBe(false);
    const muet = { getItem: () => { throw new Error("SecurityError"); }, setItem: () => {} };
    expect(lireMemoireOnglets("k", muet)).toEqual({});
    // Sans stockage du tout (test, navigateur verrouillé), l'écran fonctionne.
    expect(lireMemoireOnglets("k", null)).toEqual({});
    expect(ecrireMemoireOnglets("k", { compta: "balance" }, null)).toBe(false);
  });

  it("l'écran relit et réécrit la mémoire (gardes de source)", () => {
    const page = lire("src/components/ui.tsx");
    expect(page).toContain("cleMemoireOnglets(groups)");
    expect(page).toContain("useState<Record<string, string>>(() => lireMemoireOnglets(cle))");
    expect(page).toContain("ecrireMemoireOnglets(cle, suite)");
    // L'onglet venu de l'URL entre aussi dans la mémoire.
    expect(page).toContain("retenir(active)");
    // Une préférence de session ne s'écrit pas dans le stockage local (P108).
    const module = lire("src/lib/memoireOnglets.ts");
    expect(module).toContain("sessionStorage");
    expect(module).not.toContain("localStorage");
  });
});
