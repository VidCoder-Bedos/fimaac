/**
 * P147 — Une sélection publiée dit ce qu'elle est.
 *
 * La P97 publiait la sélection du journal, et la palette en déduisait
 * « valider » et « rejeter ». Publier les sélections de la balance (P123), des
 * tiers (P139), du plan comptable (P142) et du grand livre (P146) sans dire leur
 * nature aurait fait appeler `setEntryStatus` sur des **codes de compte** : la
 * palette aurait proposé de valider un « 401 ».
 *
 * Ici : la nature décide des commandes, et rien d'autre.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { actionsOffertes, libelleSelection } from "../selectionNature";
import { effacerSelection, natureDeLEcran, publierSelection, selectionDeLEcran } from "../selectionPartagee";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const ECRAN = "/app/comptabilite";

afterEach(() => effacerSelection());

describe("P147 — les commandes qu'une nature autorise", () => {
  it("des écritures : valider, rejeter, effacer — si le rôle le permet", () => {
    expect(actionsOffertes("ecritures", 3, true)).toEqual(["valider", "rejeter", "effacer"]);
  });

  it("des écritures sans la permission : seul l'effacement reste", () => {
    expect(actionsOffertes("ecritures", 3, false)).toEqual(["effacer"]);
  });

  it("des codes de compte, des fiches ou des lignes : jamais de validation", () => {
    for (const nature of ["comptes", "tiers", "lignes"] as const) {
      expect(actionsOffertes(nature, 4, true)).toEqual(["effacer"]);
    }
  });

  it("une sélection vide n'offre rien du tout", () => {
    for (const nature of ["ecritures", "comptes", "tiers", "lignes"] as const) {
      expect(actionsOffertes(nature, 0, true)).toEqual([]);
    }
  });
});

describe("P147 — ce que la palette écrit", () => {
  it("nomme la nature, au singulier comme au pluriel", () => {
    expect(libelleSelection("ecritures", 1)).toBe("1 écriture sélectionnée (journal)");
    expect(libelleSelection("ecritures", 3)).toBe("3 écritures sélectionnées (journal)");
    expect(libelleSelection("comptes", 1)).toBe("1 compte sélectionné, export à faire depuis l'écran");
    expect(libelleSelection("comptes", 3)).toBe("3 comptes sélectionnés, export à faire depuis l'écran");
    expect(libelleSelection("tiers", 2)).toBe("2 tiers sélectionnés, export à faire depuis l'écran");
    expect(libelleSelection("lignes", 2)).toBe("2 lignes sélectionnées, export à faire depuis l'écran");
  });

  it("ne dit rien d'une sélection vide", () => {
    for (const nature of ["ecritures", "comptes", "tiers", "lignes"] as const) {
      expect(libelleSelection(nature, 0)).toBe("");
    }
  });
});

describe("P147 — la nature voyage avec la sélection", () => {
  it("la palette lit la nature de l'écran qui a publié", () => {
    publierSelection(ECRAN, ["401", "512"], "comptes");
    expect(selectionDeLEcran(ECRAN)).toEqual(["401", "512"]);
    expect(natureDeLEcran(ECRAN)).toBe("comptes");
  });

  it("un autre écran ne lit ni les identifiants ni la nature", () => {
    publierSelection(ECRAN, ["401"], "comptes");
    expect(selectionDeLEcran("/app/parametres")).toEqual([]);
    // Défaut historique : la nature « écritures » est celle de l'inconnu.
    expect(natureDeLEcran("/app/parametres")).toBe("ecritures");
  });

  it("changer de nature sur les mêmes identifiants notifie (nouvel état)", () => {
    publierSelection(ECRAN, ["a"], "ecritures");
    publierSelection(ECRAN, ["a"], "lignes");
    expect(natureDeLEcran(ECRAN)).toBe("lignes");
  });

  it("vider la sélection efface aussi la nature", () => {
    publierSelection(ECRAN, ["a"], "tiers");
    publierSelection(ECRAN, []);
    expect(natureDeLEcran(ECRAN)).toBe("ecritures");
    effacerSelection(ECRAN);
    expect(selectionDeLEcran(ECRAN)).toEqual([]);
  });
});

describe("P147 — la palette ne propose que ce qui a un sens (gardes de source)", () => {
  const palette = lire("src/components/GlobalSearch.tsx");
  const ecran = lire("src/pages/Accounting.tsx");

  it("la palette passe par les règles pures, pas par un test de nature écrit à la main", () => {
    expect(palette).toContain("actionsOffertes(nature, n, peutValider)");
    expect(palette).toContain("libelleSelection(nature, n)");
    expect(palette).toContain("natureDeLEcran(pathname)");
    // Plus de `if (!hasPermission(...)) return []` global : l'effacement reste offert.
    expect(palette).not.toContain('if (!hasPermission(user?.role, "accounting.validate")) return [];');
  });

  it("les cinq écrans qui cochent publient avec leur nature", () => {
    expect(ecran).toContain('usePublierSelection(selectionnables(sel, idsAffiches), "ecritures")');
    expect(ecran).toContain('usePublierSelection(codesAffiches.filter((c) => sel.has(c)), "comptes")');
    expect(ecran).toContain('usePublierSelection(idsAffiches.filter((id) => sel.has(id)), "tiers")');
    expect(ecran).toContain('usePublierSelection(idsAffiches.filter((id) => sel.has(id)), "lignes")');
    // Deux écrans de comptes : le plan comptable et la balance.
    expect(ecran.split('"comptes")').length - 1).toBe(2);
  });

  it("le câblage est unique : un module, deux effets, un seul point de sortie", () => {
    const cablage = lire("src/lib/usePublierSelection.ts");
    expect(cablage).toContain("publierSelection(pathname, cle ? cle.split(\"|\") : [], nature)");
    expect(cablage).toContain("effacerSelection(pathname)");
  });
});
