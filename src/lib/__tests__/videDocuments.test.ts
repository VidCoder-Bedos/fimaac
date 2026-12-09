/**
 * P119 — Un dossier de pièces dit lequel est vide, et pourquoi.
 *
 * Défaut mesuré avant ce lot : une seule phrase pour cinq situations —
 * `aClasser ? "Rien à classer 🎉" : "Aucune pièce dans ce dossier"`. Une
 * recherche sans résultat, un mois vide ou un dossier client jamais alimenté
 * recevaient la même réponse, et « ce dossier » ne nommait rien.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { raisonSansDossierDocumente, raisonVideDocuments } from "../videDocuments";
import { seedDatabase } from "../seed";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const base = {
  total: 12,
  filtrees: 0,
  nonClasse: 3,
  aClasser: false,
  recherche: "",
  libelleSelection: "",
};

describe("P119 > la recherche qui ne trouve rien n'est pas un dossier vide", () => {
  it("elle est citée telle quelle, et le dossier est compté", () => {
    const r = raisonVideDocuments({ ...base, recherche: "EDF" })!;
    expect(r.titre).toBe("Aucune pièce ne correspond à « EDF »");
    expect(r.description).toContain("12 pièce(s) dans ce dossier");
    expect(r.geste).toBe("effacer_recherche");
    expect(r.description).not.toContain("Téléversez");
  });

  it("en vue « À classer », elle compte les pièces restant à classer, pas le dossier", () => {
    const r = raisonVideDocuments({ ...base, aClasser: true, recherche: "zzz" })!;
    expect(r.description).toContain("3 pièce(s) restent à classer");
    expect(r.geste).toBe("effacer_recherche");
  });

  it("une recherche d'espaces n'est pas une recherche", () => {
    const r = raisonVideDocuments({ ...base, total: 0, recherche: "   " })!;
    expect(r.titre).toBe("Aucune pièce dans ce dossier");
  });
});

describe("P119 > « Rien à classer » est la seule félicitation vraie", () => {
  it("elle dit sur combien de pièces, et ce qu'une pièce non classée empêche", () => {
    const r = raisonVideDocuments({ ...base, aClasser: true, nonClasse: 0 })!;
    expect(r.titre).toBe("Rien à classer 🎉");
    expect(r.description).toContain("12 pièce(s)");
    expect(r.description).toContain("ni imputée ni rapprochée");
    expect(r.geste).toBeNull();
  });

  it("sans aucune pièce dans le dossier, pas de félicitation", () => {
    const r = raisonVideDocuments({ ...base, aClasser: true, total: 0, nonClasse: 0 })!;
    expect(r.titre).toBe("Rien à classer 🎉");
    expect(r.description).toContain("0 pièce(s)");
  });
});

describe("P119 > un dossier ouvert est nommé", () => {
  it("le libellé de la sélection est dans le titre, et le reste du dossier est compté", () => {
    const r = raisonVideDocuments({ ...base, libelleSelection: "Exercice 2026 › Mars › Achats" })!;
    expect(r.titre).toBe("Aucune pièce dans « Exercice 2026 › Mars › Achats »");
    expect(r.description).toContain("12 pièce(s) existent dans le dossier client");
    expect(r.geste).toBe("vider_selection");
  });

  it("la recherche passe avant la sélection : c'est le geste le plus récent", () => {
    const r = raisonVideDocuments({ ...base, recherche: "x", libelleSelection: "Exercice 2026" })!;
    expect(r.titre).toContain("« x »");
    expect(r.geste).toBe("effacer_recherche");
  });
});

describe("P119 > le dossier client vraiment vide", () => {
  it("propose le téléversement et dit où les pièces se rangent", () => {
    const r = raisonVideDocuments({ ...base, total: 0, nonClasse: 0 })!;
    expect(r.titre).toBe("Aucune pièce dans ce dossier");
    expect(r.description).toContain("exercice");
    expect(r.description).toContain("portail");
    expect(r.geste).toBe("televerser");
  });

  it("des pièces affichées ne produisent aucune raison", () => {
    expect(raisonVideDocuments({ ...base, filtrees: 4 })).toBeNull();
  });

  it("l'écran sans dossier nomme le geste", () => {
    const r = raisonSansDossierDocumente();
    expect(r.titre).toBe("Aucune entreprise sélectionnée");
    expect(r.description).toContain("en-tête");
  });
});

describe("P119 > les cas réels de la démo", () => {
  it("le dossier de démonstration a des pièces, dont certaines non classées", () => {
    const db = seedDatabase();
    const docs = db.documents.filter((d) => d.companyId === db.companies[0].id);
    expect(docs.length).toBeGreaterThan(0);
    const nonClasse = docs.filter((d) => d.docStatus === "non_classe").length;
    const r = raisonVideDocuments({
      total: docs.length,
      filtrees: 0,
      nonClasse,
      aClasser: false,
      recherche: "introuvable-xyz",
      libelleSelection: "",
    })!;
    expect(r.description).toContain(`${docs.length} pièce(s) dans ce dossier`);
  });

  it("un exercice sans pièce est nommé avec le libellé du dossier", () => {
    const db = seedDatabase();
    const docs = db.documents.filter((d) => d.companyId === db.companies[0].id);
    const exercices = new Set(docs.map((d) => d.exercise));
    expect(exercices.has("2019")).toBe(false);
    const r = raisonVideDocuments({ ...base, total: docs.length, libelleSelection: "Exercice 2019" })!;
    expect(r.titre).toContain("Exercice 2019");
    expect(r.description).toContain(`${docs.length} pièce(s)`);
  });
});

describe("P119 > l'écran passe par ces fonctions (garde de source)", () => {
  const source = lire("src/pages/Documents.tsx");

  it("la raison reçoit l'état réel de la liste", () => {
    expect(source).toContain("const videDocuments = raisonVideDocuments({");
    expect(source).toContain("total: docs.length,");
    expect(source).toContain("filtrees: filtered.length,");
    expect(source).toContain("nonClasse: nonClasse.length,");
    expect(source).toContain("libelleSelection,\n  }, langue);");
  });

  it("le libellé de sélection nomme exercice, mois et catégorie", () => {
    expect(source).toContain('tr("documents.exercice", { annee: sel.exercise })');
    expect(source).toContain("MONTHS[sel.month - 1]");
    expect(source).toContain("folderLabel(sel.folder, langue)");
  });

  it("le vide est piloté par la raison, et le geste suit la raison", () => {
    expect(source).toContain('title={videDocuments?.titre ?? tr("documents.aucunePiece")}');
    expect(source).toContain("description={videDocuments?.description}");
    expect(source).toContain('videDocuments?.geste === "televerser"');
    expect(source).toContain('videDocuments?.geste === "effacer_recherche"');
    expect(source).toContain('videDocuments?.geste === "vider_selection"');
    expect(source).not.toContain('title={aClasser ? "Rien à classer 🎉" : "Aucune pièce dans ce dossier"}');
  });

  it("l'écran sans dossier passe par sa raison", () => {
    expect(source).toContain("const sans = raisonSansDossierDocumente(langue);");
    expect(source).not.toContain('title="Sélectionnez une entreprise"');
  });
});

describe("P206 > les raisons de vide parlent la langue demandée", () => {
  const contexte = { total: 7, filtrees: 0, nonClasse: 2, aClasser: false, recherche: "" };

  it("traduit les deux recherches sans perdre le terme, le nombre ou le geste", () => {
    const normale = raisonVideDocuments({ ...contexte, recherche: " facture " }, "en")!;
    expect(normale.titre).toBe("No document matches “facture”");
    expect(normale.description).toContain("7 document(s)");
    expect(normale.geste).toBe("effacer_recherche");
    const classement = raisonVideDocuments({ ...contexte, aClasser: true, recherche: "X" }, "en")!;
    expect(classement.description).toContain("2 document(s)");
    expect(classement.geste).toBe("effacer_recherche");
  });

  it("traduit les autres raisons et conserve les gestes", () => {
    const aClasser = raisonVideDocuments({ ...contexte, aClasser: true }, "en")!;
    expect(aClasser.titre).toBe("Nothing to file 🎉");
    expect(aClasser.geste).toBeNull();
    const selection = raisonVideDocuments({ ...contexte, libelleSelection: "2026 › March" }, "en")!;
    expect(selection.titre).toBe("No document in “2026 › March”");
    expect(selection.geste).toBe("vider_selection");
    const vide = raisonVideDocuments({ ...contexte, total: 0 }, "en")!;
    expect(vide.titre).toBe("No document in this client file");
    expect(vide.geste).toBe("televerser");
    expect(raisonSansDossierDocumente("en").titre).toBe("No company selected");
    expect(raisonVideDocuments({ ...contexte, filtrees: 1 }, "en")).toBeNull();
  });

  it("garde le français par défaut et pour une langue inconnue", () => {
    expect(raisonVideDocuments(contexte)).toEqual(raisonVideDocuments(contexte, "fr"));
    expect(raisonVideDocuments(contexte, "de" as never)).toEqual(raisonVideDocuments(contexte, "fr"));
    expect(raisonSansDossierDocumente("de" as never)).toEqual(raisonSansDossierDocumente());
  });
});
