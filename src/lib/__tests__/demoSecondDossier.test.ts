import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { seedDatabase } from "../seed";
import { tiersEligibles, tiersForAccount } from "../thirdParties";

const db = seedDatabase();
const dossier2 = db.companies[1];
const dossier1 = db.companies[0];
const tiersDe = (companyId: string) => db.tiers.filter((t) => t.companyId === companyId);

describe("P166 — le second dossier de la démonstration a ses tiers", () => {
  it("le défaut mesuré d'avant : un dossier sans un seul tiers", () => {
    // Mesure du dossier 1 : c'est ce que le dossier 2 ne montrait pas.
    expect(tiersDe(dossier1.id).length).toBe(9);
    expect(tiersDe(dossier2.id).length).toBe(6);
    // ... et le total ne se confond pas avec un seul dossier.
    expect(db.tiers.length).toBe(15);
  });

  it("le second dossier a des clients ET des fournisseurs, pas une liste d'un seul côté", () => {
    const clients = tiersDe(dossier2.id).filter((t) => t.type === "customer");
    const fournisseurs = tiersDe(dossier2.id).filter((t) => t.type === "supplier");
    expect(clients).toHaveLength(3);
    expect(fournisseurs).toHaveLength(3);
    // Chacun sur son collectif : un client ne se paie pas sur un compte fournisseur.
    for (const c of clients) expect(c.collective).toBe("4111");
    for (const f of fournisseurs) expect(f.collective).toBe("4011");
  });

  it("les tiers du second dossier sont nommés, situés et réglés : pas des coquilles", () => {
    for (const t of tiersDe(dossier2.id)) {
      expect(t.name.trim().length).toBeGreaterThan(3);
      expect((t.city ?? "").trim().length).toBeGreaterThan(1);
      expect((t.paymentTerms ?? "").trim().length).toBeGreaterThan(3);
      expect(t.code).toMatch(/^(CLI|FOU)\d{3}$/);
      expect(t.organizationId).toBe(dossier1.organizationId);
    }
  });

  it("les codes auxiliaires ne se mélangent pas d'un dossier à l'autre", () => {
    for (const companyId of [dossier1.id, dossier2.id]) {
      const codes = tiersDe(companyId).map((t) => t.code);
      expect(new Set(codes).size).toBe(codes.length);
    }
    // Deux dossiers peuvent avoir chacun un CLI001 : c'est le dossier qui fait foi.
    expect(tiersDe(dossier1.id)[0].code).toBe("CLI001");
    expect(tiersDe(dossier2.id)[0].code).toBe("CLI001");
  });

  it("les tiers du dossier 2 ne fuient pas dans les écrans du dossier 1", () => {
    const clients1 = tiersEligibles(db.tiers, "4111", dossier1.id);
    const clients2 = tiersEligibles(db.tiers, "4111", dossier2.id);
    expect(clients1.map((t) => t.id)).not.toContain("tier2-client-1");
    expect(clients2.map((t) => t.id).sort()).toEqual(["tier2-client-1", "tier2-client-2", "tier2-client-3"]);
    // La liste d'affectation reste celle du dossier, ni plus ni moins.
    expect(tiersForAccount(db.tiers, "4011", dossier2.id)).toHaveLength(6);
  });

  it("le dossier 1 ne bouge pas d'un franc : 102 écritures, aucun tiers déplacé", () => {
    // Le second dossier est un dossier de **tiers** : il n'apporte aucune écriture.
    expect(db.entries.filter((e) => e.companyId === dossier2.id)).toHaveLength(0);
    expect(db.entries.filter((e) => e.companyId === dossier1.id)).toHaveLength(102);
    // Aucune écriture ne désigne un tiers du second dossier.
    const ids2 = new Set(tiersDe(dossier2.id).map((t) => t.id));
    const fuites = db.entries.flatMap((e) => e.lines).filter((l) => l.thirdPartyId && ids2.has(l.thirdPartyId));
    expect(fuites).toHaveLength(0);
  });

  it("la démonstration est branchée dans le seed (garde de source)", () => {
    const seed = readFileSync("src/lib/seed.ts", "utf8");
    expect(seed).toContain("tiersSecondDossier");
    expect(seed).toContain("tiers: [...tiers, ...tiersSecondDossier]");
  });
});
