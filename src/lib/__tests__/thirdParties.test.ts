/**
 * P14 — Les lignes de tiers sans auxiliaire doivent pouvoir être complétées.
 * Le FEC les comptait (62 sur 67 dans le seed) ; aucune action ne permettait de
 * les corriger : le contrôle était vrai et inutile.
 */
import { describe, it, expect, beforeEach } from "vitest";
import {
  isThirdPartyAccount, expectedTierType, collectiveOf,
  missingThirdPartyLines, groupMissingTiers, tiersForAccount, describeAssignment,
  tierCompatibleAvecCompte, tiersEligibles,
} from "../thirdParties";
import { assignThirdPartyToAccount, assignThirdPartyToLine } from "../actions";
import { seedDatabase } from "../seed";
import { getDB, resetDB } from "../store";
import type { ThirdParty } from "../types";

const tier = (o: Partial<ThirdParty>): ThirdParty => ({
  id: "t", organizationId: "o", companyId: "c", code: "X", collective: "401", type: "supplier",
  name: "T", createdAt: "", ...o,
} as ThirdParty);

describe("Tiers — lecture des comptes", () => {
  it("reconnaît les comptes de tiers et leur nature attendue", () => {
    expect(isThirdPartyAccount("4011")).toBe(true);
    expect(isThirdPartyAccount("411")).toBe(true);
    expect(isThirdPartyAccount("5211")).toBe(false);
    expect(isThirdPartyAccount("701")).toBe(false);
    expect(expectedTierType("4011")).toBe("supplier");
    expect(expectedTierType("4112")).toBe("customer");
    expect(expectedTierType("601")).toBeNull();
  });

  it("regroupe sur le collectif à trois chiffres", () => {
    expect(collectiveOf("4011")).toBe("401");
    expect(collectiveOf("4112")).toBe("411");
  });
});

describe("Tiers — lignes à compléter sur le seed", () => {
  const db = seedDatabase();
  const cid = db.companies[0].id;
  const entries = db.entries.filter((e) => e.companyId === cid);
  const missing = missingThirdPartyLines(entries, cid);

  // P107 — la démonstration respecte désormais la règle du produit : 62 lignes
  // sans auxiliaire sont devenues 1, laissée à dessein (règlements de décembre
  // non rapprochés, libellé « Fournisseurs (à ventiler) »). Les lignes de tiers
  // passent de 67 à 90 : les dettes agrégées ont été réparties par fournisseur.
  it("ne laisse qu'une ligne sans auxiliaire, sur 90 lignes de tiers", () => {
    expect(missing).toHaveLength(1);
    const withTier = entries.flatMap((e) => e.lines).filter((l) => /^(40|41)/.test(l.accountId) && (l.debit || l.credit));
    expect(withTier.length).toBe(90);
    expect(missing[0].label).toContain("à ventiler");
  });

  it("l'unique reste est un compte fournisseur, à un seul endroit de l'année", () => {
    const groups = groupMissingTiers(missing);
    expect(groups.map((g) => [g.accountId, g.lines.length])).toEqual([["4011", 1]]);
    expect(groups[0].expectedType).toBe("supplier");
    expect(groups[0].totalAmount).toBe(369_709);
  });

  it("ne retient pas les lignes nulles ni les lignes déjà rattachées", () => {
    const sample = [
      { id: "e1", companyId: "c", number: "AC-1", date: "2026-01-05", label: "Vente",
        lines: [{ accountId: "4111", debit: 0, credit: 0, label: "" }, { accountId: "4111", debit: 1000, credit: 0, label: "Client" }] },
    ] as never as Parameters<typeof missingThirdPartyLines>[0];
    expect(missingThirdPartyLines(sample, "c")).toHaveLength(1);
  });

  it("trie dans l'ordre chronologique", () => {
    const dates = missing.map((l) => l.date);
    expect([...dates].sort()).toEqual(dates);
  });
});

describe("Tiers — propositions", () => {
  it("place d'abord le tiers du bon collectif", () => {
    const list = [
      tier({ id: "a", code: "CLI", collective: "411", type: "customer", name: "Alpha" }),
      tier({ id: "b", code: "FOU", collective: "401", type: "supplier", name: "Zêta" }),
      tier({ id: "c", code: "DIV", collective: "4011", type: "supplier", name: "Bêta" }),
    ];
    expect(tiersForAccount(list, "4011")[0].id).toBe("c");
    expect(tiersForAccount(list, "4111")[0].id).toBe("a");
  });

  it("décrit l'affectation avant de l'exécuter", () => {
    const group = { accountId: "4011", collective: "401", expectedType: "supplier" as const, lines: [1, 2, 3].map(() => ({ entryId: "e", entryNumber: "n", date: "", accountId: "4011", lineIndex: 0, label: "", amount: 1 })), totalAmount: 3 };
    expect(describeAssignment(group, tier({ code: "FOU001", name: "MatInfo" }))).toContain("3 lignes du compte 4011");
  });
});

describe("Tiers — affectation tracée", () => {
  // `seedDatabase()` fabrique un état neuf ; `resetDB()` remet **le store** à neuf.
  // Sans cela, l'affectation d'un test précédent restait dans l'état courant.
  beforeEach(() => {
    resetDB();
  });

  it("rattache une ligne et l'inscrit au journal d'audit", async () => {
    const db = getDB();
    const cid = db.companies[0].id;
    const target = missingThirdPartyLines(db.entries, cid)[0];
    const r = assignThirdPartyToLine(target.entryId, target.lineIndex, "tier-fourn-1");
    expect(r.ok).toBe(true);
    await new Promise((res) => setTimeout(res, 150));
    const after = getDB();
    const line = after.entries.find((e) => e.id === target.entryId)!.lines[target.lineIndex];
    expect(line.thirdPartyId).toBe("tier-fourn-1");
    expect(after.auditLogs[0].action).toBe("AFFECT_TIER");
    expect(after.auditLogs[0].after).toContain("Tiers FOU001 affecté");
  });

  it("rattache en masse toutes les lignes d'un compte, sans toucher aux autres", async () => {
    const cid = getDB().companies[0].id;
    const r = assignThirdPartyToAccount(cid, "4011", "tier-fourn-1");
    expect(r.ok).toBe(true);
    // P107 — une seule ligne fournisseur reste à affecter dans la démonstration.
    expect(r.count).toBe(1);
    await new Promise((res) => setTimeout(res, 150));
    const remaining = missingThirdPartyLines(getDB().entries, cid);
    expect(remaining.every((l) => l.accountId !== "4011")).toBe(true);
    expect(remaining).toHaveLength(0); // les lignes clients portaient déjà leur tiers
  });

  it("ne réaffecte jamais silencieusement une ligne déjà rattachée", async () => {
    const cid = getDB().companies[0].id;
    assignThirdPartyToAccount(cid, "4011", "tier-fourn-1");
    await new Promise((res) => setTimeout(res, 150));
    const second = assignThirdPartyToAccount(cid, "4011", "tier-fourn-2");
    expect(second.count).toBe(0);
  });

  it("refuse un tiers d'une autre société, un compte non-tiers et une société inconnue", () => {
    const cid = getDB().companies[0].id;
    const otherCompany = getDB().companies[1].id;
    const otherTier = getDB().tiers.find((t) => t.companyId === otherCompany);
    if (otherTier) {
      expect(assignThirdPartyToAccount(cid, "4011", otherTier.id).ok).toBe(false);
    }
    expect(assignThirdPartyToAccount(cid, "5211", "tier-fourn-1").ok).toBe(false);
    expect(assignThirdPartyToAccount(cid, "4011", "tier-inexistant").ok).toBe(false);
    expect(assignThirdPartyToLine("entree-inexistante", 0, "tier-fourn-1").ok).toBe(false);
  });

  it("P75 — les options de la saisie ne proposent que les tiers compatibles", () => {
    const db = seedDatabase();
    const cid = db.companies[0].id;
    // Le compte fournisseur 4011 ne propose pas le client ; le compte client 4111
    // ne propose pas les fournisseurs. Avant : trois tiers pour les deux comptes.
    const fournisseurs = tiersEligibles(db.tiers, "4011", cid);
    const clients = tiersEligibles(db.tiers, "4111", cid);
    // P107 — la démonstration a maintenant 6 fournisseurs et 3 clients nommés.
    expect(fournisseurs.map((t) => t.code).sort()).toEqual(["FOU001", "FOU002", "FOU003", "FOU004", "FOU005", "FOU006"]);
    expect(clients.map((t) => t.code).sort()).toEqual(["CLI001", "CLI002", "CLI003"]);
    // P166 — la démonstration a deux dossiers : le second a ses 6 tiers, sans
    // écriture. Ce compte-ci se juge donc sur les tiers de **son** dossier.
    const duDossier = db.tiers.filter((t) => t.companyId === cid).length;
    expect(duDossier).toBe(9);
    expect(tiersForAccount(db.tiers, "4011", cid)).toHaveLength(duDossier); // la liste d'affectation reste complète

    // La compatibilité est une seule règle : collectif, sinon nature.
    expect(tierCompatibleAvecCompte(tier({ collective: "4011", type: "customer" }), "4011")).toBe(true);
    expect(tierCompatibleAvecCompte(tier({ collective: "4111", type: "customer" }), "4011")).toBe(false);
    expect(tierCompatibleAvecCompte(tier({ collective: "", type: "supplier" }), "4012")).toBe(true);
  });
});
