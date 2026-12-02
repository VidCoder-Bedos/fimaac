/**
 * P131 — Le compte qu'on regardait se retrouve dans la balance.
 *
 * Défaut mesuré : le grand livre s'ouvre depuis la balance (`?compte=401`, P115)
 * et n'avait **aucun retour**. L'aller simple était à sens unique : pour revoir
 * la balance du compte, il fallait retrouver l'onglet, puis la classe, puis la
 * ligne — au milieu d'une centaine.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { classeDuCompte, compteSurligne } from "../balanceAdressee";
import { lienEcran } from "../lienEcran";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const ONGLETS = ["chart", "balance", "grand-livre", "plan"];
/** L'onglet par défaut de l'écran Comptabilité (aucun paramètre quand il est choisi). */
const ONGLET_DEFAUT = "chart";
const CLASSES = ["", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

describe("P131 > le retour garde le compte dans l'adresse", () => {
  it("revenir à la balance pose la classe du compte — et garde `compte`", () => {
    const cible = lienEcran("balance", ONGLETS, ONGLET_DEFAUT, "classe", "4", CLASSES, "", "onglet=grand-livre&compte=401");
    expect(cible).toContain("onglet=balance");
    // L'ancien onglet ne doit surtout pas rester dans l'adresse.
    expect(cible).not.toContain("grand-livre");
    expect(cible).toContain("classe=4");
    expect(cible).toContain("compte=401");
  });

  it("un compte de classe 6 revient sur la classe 6", () => {
    expect(classeDuCompte("601")).toBe("6");
    const cible = lienEcran("balance", ONGLETS, ONGLET_DEFAUT, "classe", classeDuCompte("601"), CLASSES, "", "compte=601");
    expect(cible).toContain("classe=6");
    expect(cible).toContain("compte=601");
  });

  it("un code inhabituel ne fabrique pas de classe", () => {
    expect(classeDuCompte("")).toBe("");
    expect(classeDuCompte("X99")).toBe("");
  });
});

describe("P131 > on ne surligne que ce qui est visible", () => {
  it("le compte reçu est surligné s'il est affiché", () => {
    expect(compteSurligne("401", ["401", "411", "512"])).toBe("401");
  });

  it("un compte hors filtre n'est pas surligné — l'écran ne prétend rien", () => {
    expect(compteSurligne("401", ["601", "641"])).toBe("");
  });

  it("sans compte reçu, rien n'est surligné", () => {
    expect(compteSurligne("", ["401"])).toBe("");
    expect(compteSurligne("   ", ["401"])).toBe("");
  });
});

describe("P131 > l'écran câble le retour et le surlignage (garde de source)", () => {
  const page = lire("src/pages/Accounting.tsx");

  it("le grand livre propose le retour, sur la classe du compte", () => {
    expect(page).toContain('onRetour={(code: string) => retourBalance("balance", classeDuCompte(code))}');
    expect(page).toContain("Voir dans la balance");
  });

  it("la balance relit `?compte=` et surligne la ligne, une fois", () => {
    expect(page).toContain('const [compteRecu] = useFiltreUrl("compte", rows.map((r) => r.code), "");');
    expect(page).toContain("const surligne = compteSurligne(compteRecu, codesAffiches);");
    expect(page).toContain('aria-current={surligne === r.code ? "true" : undefined}');
    expect(page).toContain("sa ligne est surlignée");
  });
});
