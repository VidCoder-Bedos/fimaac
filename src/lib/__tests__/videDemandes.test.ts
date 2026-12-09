/**
 * P116 — Un écran vide dit d'où vient ce qu'il attend.
 *
 * Défaut mesuré avant ce lot : quatre onglets de Demandes s'affichaient vides
 * avec un titre et rien d'autre — « Aucun modèle », « Aucun paiement demandé ».
 * Un écran vide doit nommer la liste, son origine et le geste (ou dire qu'il
 * n'y en a pas ici). Deux de ces vides existent vraiment sur la démo.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { raisonSansDossier, raisonVideDemandes } from "../videDemandes";
import { seedDatabase } from "../seed";
import { availableTemplates } from "../actions";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const ONGLETS = ["docs", "templates", "tax", "client"] as const;
const TOUS = ONGLETS.map((o) => raisonVideDemandes(o));

describe("P116 > quatre vides, quatre phrases", () => {
  it("les quatre titres sont distincts (un titre seul ne dit pas la même chose)", () => {
    expect(new Set(TOUS.map((r) => r.titre)).size).toBe(4);
  });

  it("chaque vide porte une description qui explique la liste", () => {
    for (const r of TOUS) {
      expect(r.description.length).toBeGreaterThan(80);
      expect(r.description.trim()).not.toBe(r.titre.trim());
    }
  });

  it("aucune description ne félicite et aucune ne constate seulement", () => {
    for (const r of TOUS) {
      expect(r.description).not.toMatch(/à jour|🎉|Tout est|bravo/i);
    }
  });

  it("trois onglets proposent un geste, les demandes clients n'en proposent pas", () => {
    expect(raisonVideDemandes("docs").geste).toBe("Demander une pièce");
    expect(raisonVideDemandes("templates").geste).toBe("Créer un modèle");
    expect(raisonVideDemandes("tax").geste).toBe("Demander un paiement");
    expect(raisonVideDemandes("client").geste).toBeNull();
  });

  it("le vide des demandes clients dit d'où elles viennent, faute de geste ici", () => {
    const r = raisonVideDemandes("client");
    expect(r.description).toContain("portail client");
    expect(r.description).toContain("ne les crée pas");
  });

  it("les demandes documentaires disent où le client dépose, et jusqu'où on suit", () => {
    const r = raisonVideDemandes("docs");
    expect(r.description).toContain("portail");
    expect(r.description).toContain("Reçue");
  });

  it("les modèles disent qu'exécuter produit un brouillon, jamais une validation", () => {
    expect(raisonVideDemandes("templates").description).toContain("brouillon");
  });

  it("les paiements fiscaux disent que marquer payé ne comptabilise rien", () => {
    expect(raisonVideDemandes("tax").description).toContain("aucune écriture");
  });
});

describe("P116 > l'écran sans dossier dit où choisir", () => {
  it("le titre n'est plus une injonction sèche mais une cause", () => {
    const r = raisonSansDossier();
    expect(r.titre).toBe("Aucune entreprise sélectionnée");
    expect(r.description).toContain("en-tête");
    expect(r.description).toContain("dossier par dossier");
  });
});

describe("P116 > les deux vides réels de la démo", () => {
  it("société 1 : les demandes clients sont vides, et le sont pour une raison nommée", () => {
    const db = seedDatabase();
    const co = db.companies[0];
    const clients = db.clientRequests.filter((r) => r.companyId === co.id);
    expect(clients).toHaveLength(0);
    expect(raisonVideDemandes("client").description).toContain("portail client");
  });

  it("société 2 : les paiements fiscaux sont vides, alors que les demandes documentaires ne le sont pas", () => {
    const db = seedDatabase();
    const co = db.companies[1];
    expect(db.taxPaymentRequests.filter((r) => r.companyId === co.id)).toHaveLength(0);
    expect(db.documentRequests.filter((r) => r.companyId === co.id).length).toBeGreaterThan(0);
    expect(raisonVideDemandes("tax").titre).toBe("Aucun paiement fiscal demandé");
  });

  it("la société 1 a bien des modèles : le vide des modèles n'est pas le cas courant", () => {
    const db = seedDatabase();
    expect(availableTemplates(db, db.companies[0].id).length).toBeGreaterThan(0);
  });
});

describe("P116 > l'écran passe par ces fonctions (garde de source)", () => {
  const source = lire("src/pages/Requests.tsx");

  it("les quatre onglets demandent leur raison", () => {
    for (const o of ONGLETS) expect(source).toContain(`raisonVideDemandes("${o}", langue)`);
  });

  it("les vides sont pilotés par la raison, pas par un titre fixe", () => {
    const descriptions = source.split("description={vide.description}").length - 1;
    // 4 onglets de ce lot + la bibliothèque, déjà pilotée par `raisonListeVide` (P105).
    expect(descriptions).toBe(5);
    expect(source).not.toContain('title="Aucune demande documentaire"');
    expect(source).not.toContain('title="Aucun modèle"');
    expect(source).not.toContain('title="Aucun paiement demandé"');
    expect(source).not.toContain('title="Aucune demande client"');
  });

  it("les trois gestes sont des boutons qui ouvrent la modale de l'onglet", () => {
    const actions = source.split("action={vide.geste ?").length - 1;
    expect(actions).toBe(3);
    expect(source).toContain("<Plus size={15} /> {vide.geste}");
  });

  it("l'écran sans dossier passe par raisonSansDossier", () => {
    expect(source).toContain("const sans = raisonSansDossier(langue);");
    expect(source).toContain("title={sans.titre}");
    expect(source).not.toContain('title="Sélectionnez une entreprise"');
  });
});


describe("P207 > les vides des demandes suivent la langue", () => {
  it("traduit chaque onglet sans changer les possibilités de geste", () => {
    expect(raisonVideDemandes("docs", "en").geste).toBe("Request a document");
    expect(raisonVideDemandes("templates", "en").geste).toBe("Create a template");
    expect(raisonVideDemandes("tax", "en").geste).toBe("Request a payment");
    expect(raisonVideDemandes("client", "en").geste).toBeNull();
    expect(raisonVideDemandes("client", "en").description).toContain("client portal");
    expect(raisonSansDossier("en").titre).toBe("No company selected");
    for (const onglet of ONGLETS) expect(raisonVideDemandes(onglet, "de" as never)).toEqual(raisonVideDemandes(onglet));
  });
});
