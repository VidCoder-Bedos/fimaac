// ============================================================================
// FIMAAC — P112 : ce qui est affiché suit l'adresse
//
// Le défaut mesuré : un hook lisait l'adresse **au montage** puis vivait sur son
// état local. Une adresse écrite par la palette (même route, autre recherche),
// par le bouton Retour ou par un lien collé ne changeait donc rien à l'écran.
// Chaque cas ci-dessous est l'un de ces gestes.
// ============================================================================
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { dossierAffiche, ongletAffiche, valeurAffichee } from "../adresseVivante";

const ONGLETS = ["entries", "balance", "grand-livre", "chart"] as const;
const DEFAUT = "entries";

describe("ongletAffiche — l'adresse fait foi", () => {
  it("un lien de la palette vers un onglet de l'écran courant l'ouvre", () => {
    // L'écran est déjà monté sur « entries » ; l'adresse dit « balance ».
    // L'ancienne règle (rendre l'état local) rendait « entries » : rien ne bougeait.
    expect(ongletAffiche("entries", "onglet=balance", ONGLETS, DEFAUT)).toBe("balance");
  });

  it("le retour du navigateur ramène l'onglet antérieur", () => {
    expect(ongletAffiche("chart", "onglet=grand-livre", ONGLETS, DEFAUT)).toBe("grand-livre");
    expect(ongletAffiche("grand-livre", "", ONGLETS, DEFAUT)).toBe(DEFAUT);
  });

  it("un onglet inconnu retombe sur le défaut, pas sur l'état local", () => {
    expect(ongletAffiche("chart", "onglet=invente", ONGLETS, DEFAUT)).toBe(DEFAUT);
  });

  it("quand les deux concordent, la valeur est inchangée (identité comprise)", () => {
    expect(ongletAffiche("balance", "onglet=balance", ONGLETS, DEFAUT)).toBe("balance");
  });
});

describe("valeurAffichee — le filtre aussi", () => {
  const VALIDES = ["all", "draft", "posted"];

  it("un lien ?statut=draft change le filtre d'un écran déjà affiché", () => {
    expect(valeurAffichee("all", "statut=draft", "statut", VALIDES, "all")).toBe("draft");
  });

  it("une valeur inconnue retombe sur le défaut", () => {
    expect(valeurAffichee("posted", "statut=archivé", "statut", VALIDES, "all")).toBe("all");
  });

  it("conserve les autres paramètres de l'adresse sans les lire", () => {
    expect(valeurAffichee("all", "statut=posted&q=orange", "statut", VALIDES, "all")).toBe("posted");
  });
});

describe("dossierAffiche — même règle, objet stable", () => {
  const DOSSIERS = ["achat", "vente"];

  it("un lien ?dossier=vente ouvre le dossier pendant qu'un autre est affiché", () => {
    expect(dossierAffiche({ folder: "achat" }, "dossier=vente", DOSSIERS)).toEqual({ folder: "vente" });
  });

  it("rend l'objet courant quand l'adresse dit la même chose", () => {
    const courant = { exercise: "2026", month: 3, folder: "achat" };
    const rendu = dossierAffiche(courant, "exercice=2026&mois=3&dossier=achat", DOSSIERS);
    expect(rendu).toBe(courant); // identité : pas de useMemo réveillé pour rien
  });

  it("rend un nouvel objet quand un seul champ change", () => {
    const courant = { exercise: "2026", month: 3, folder: "achat" };
    expect(dossierAffiche(courant, "exercice=2026&mois=4&dossier=achat", DOSSIERS)).toEqual({
      exercise: "2026",
      month: 4,
      folder: "achat",
    });
  });

  it("un dossier inconnu est ignoré, le reste de l'adresse est lu", () => {
    expect(dossierAffiche({}, "exercice=2026&dossier=inconnu", DOSSIERS)).toEqual({ exercise: "2026" });
  });
});

describe("les hooks passent bien par la règle", () => {
  const source = readFileSync(resolve(__dirname, "..", "useOngletUrl.ts"), "utf8");

  it("les trois hooks importent les trois fonctions", () => {
    expect(source).toContain("ongletAffiche");
    expect(source).toContain("valeurAffichee");
    expect(source).toContain("dossierAffiche");
  });

  it("les trois valeurs rendues sont les valeurs relues, pas l'état local", () => {
    // L'état local ne sert qu'à l'instant du clic ; il ne sort jamais du hook.
    expect(source).toContain("const onglet = ongletAffiche(ongletChoisi");
    expect(source).toContain("const valeur = valeurAffichee(valeurChoisie");
    expect(source).toContain("const dossier = dossierAffiche(dossierChoisi");
    expect(source).not.toContain("return [ongletChoisi");
    expect(source).not.toContain("return [valeurChoisie");
    expect(source).not.toContain("return [dossierChoisi");
  });

  it("l'adresse est encore écrite par les fonctions d'URL (aucune régression)", () => {
    expect(source).toContain("ecrireOnglet(");
    expect(source).toContain("ecrireValeur(");
    expect(source).toContain("ecrireDossier(");
  });
});
