/**
 * P97 — La palette agit sur ce que j'ai sélectionné.
 *
 * Le registre donne l'exemple exact (point 15) : « valider l'écriture
 * sélectionnée ». La P95 a livré les commandes d'écran, la P96 la sélection :
 * il manquait le fil entre les deux, et le reste écrit après la P96 le disait —
 * « il faudrait un état de sélection partagé ».
 *
 * Ici : ce fil, et sa règle. Une sélection **appartient à un écran** : la
 * palette ne peut pas valider des écritures depuis la page Paramètres, et un
 * écran qui se démonte n'efface pas la sélection d'un autre.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { effacerSelection, publierSelection, selectionDeLEcran } from "../selectionPartagee";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const ECRAN = "/app/comptabilite";

describe("P97 > l'état partagé", () => {
  it("publie ce que l'écran a coché", () => {
    effacerSelection();
    publierSelection(ECRAN, ["a", "b"]);
    expect(selectionDeLEcran(ECRAN)).toEqual(["a", "b"]);
  });

  it("ne propose rien à un autre écran", () => {
    effacerSelection();
    publierSelection(ECRAN, ["a"]);
    expect(selectionDeLEcran("/app/parametres")).toEqual([]);
    expect(selectionDeLEcran("/app")).toEqual([]);
  });

  it("une liste vide efface la sélection (et l'écran qui la portait)", () => {
    effacerSelection();
    publierSelection(ECRAN, ["a"]);
    publierSelection(ECRAN, []);
    expect(selectionDeLEcran(ECRAN)).toEqual([]);
    // L'écran qui la portait est oublié : plus personne ne la revendique.
    expect(selectionDeLEcran("/app/parametres")).toEqual([]);
  });

  it("republier la même chose ne change rien (la palette ne se redessine pas pour rien)", () => {
    effacerSelection();
    publierSelection(ECRAN, ["a", "b"]);
    publierSelection(ECRAN, ["a", "b"]);
    expect(selectionDeLEcran(ECRAN)).toEqual(["a", "b"]);
    publierSelection(ECRAN, ["b", "a"]);
    expect(selectionDeLEcran(ECRAN)).toEqual(["b", "a"]);
  });

  it("un écran n'efface que ce qui lui appartient", () => {
    effacerSelection();
    publierSelection(ECRAN, ["a"]);
    effacerSelection("/app/parametres");
    expect(selectionDeLEcran(ECRAN)).toEqual(["a"]);
    effacerSelection(ECRAN);
    expect(selectionDeLEcran(ECRAN)).toEqual([]);
    // Effacer sans nom d'écran efface tout (déconnexion, remise à zéro).
    publierSelection(ECRAN, ["b"]);
    effacerSelection();
    expect(selectionDeLEcran(ECRAN)).toEqual([]);
  });

  it("rend une copie : l'appelant ne peut pas muter l'état par effet de bord", () => {
    effacerSelection();
    publierSelection(ECRAN, ["a"]);
    const vus = selectionDeLEcran(ECRAN);
    vus.push("b");
    expect(selectionDeLEcran(ECRAN)).toEqual(["a"]);
  });
});

describe("P97 > les commandes de la palette", () => {
  const src = lire("src/components/GlobalSearch.tsx");

  it("n'existent que sur l'écran qui a publié la sélection", () => {
    expect(src).toContain("selectionDeLEcran(pathname)");
    expect(src).toContain("useSelectionPartagee();");
  });

  it("sont réservées aux rôles qui peuvent valider", () => {
    expect(src).toContain('hasPermission(user?.role, "accounting.validate")');
  });

  it("passent par le moteur de la barre, pas par un second chemin", () => {
    expect(src).toContain("traiterEnLot(ids, (id) => setEntryStatus(id, cible))");
    expect(src).toContain("phraseResultat(");
  });

  it("vider la sélection fait partie des commandes, et elle dit ce qu'elle vide", () => {
    // P147 — le libellé nomme la nature : « Effacer la sélection (3 comptes) ».
    expect(src).toContain("label: `Effacer la sélection (${libelleSelection(nature, n)})`");
  });

  it("l'écran publie sa sélection et l'efface en sortant (par le câblage commun P147)", () => {
    const cablage = lire("src/lib/usePublierSelection.ts");
    expect(cablage).toContain("publierSelection(pathname,");
    expect(cablage).toContain("effacerSelection(pathname)");
    // Un seul chemin : plus d'effet écrit à la main dans l'écran.
    const ecran = lire("src/pages/Accounting.tsx");
    expect(ecran).not.toContain("publierSelection(pathname,");
    expect(ecran).toContain('usePublierSelection(selectionnables(sel, idsAffiches), "ecritures");');
  });
});
