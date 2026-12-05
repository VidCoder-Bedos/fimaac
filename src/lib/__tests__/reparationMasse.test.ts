/**
 * P80 — Réparer un compte, pas une ligne.
 *
 * La P78 réparait ligne par ligne. Un dossier repris en porte des dizaines par
 * compte : à la main, ce n'est pas fait, donc la faute reste. Ici le compte est
 * l'unité de réparation — toutes ses lignes incohérentes d'un geste — et une
 * ligne saine n'est jamais touchée.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { addEntry, reparerTiersDuCompte } from "../actions";
import { getDB, mutate, resetDB, attendreMutations } from "../store";
import { lignesIncoherentes } from "../thirdParties";

const vider = () => attendreMutations();
const lire = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

function piece(label: string, tierId: string | null) {
  const db = getDB();
  return addEntry(db.companies[0].id, {
    date: "2026-06-15",
    journalId: db.journals[0].id,
    reference: "P80",
    label,
    status: "draft",
    lines: [
      { accountId: "4011", label, debit: 100000, credit: 0, tierId },
      { accountId: "5211", label: "Banque", debit: 0, credit: 100000, tierId: null },
    ],
  });
}

/** Deux pièces fautives (client sur un compte fournisseur) + une pièce saine. */
async function dossierFautif() {
  const a = piece("Fautive A", null);
  const b = piece("Fautive B", null);
  const saine = piece("Saine", "tier-fourn-1");
  await vider();
  mutate((s) => {
    for (const id of [a, b]) {
      const e = s.entries.find((x) => x.id === id)!;
      e.lines[0].thirdPartyId = "tier-client-1";
    }
  });
  await vider();
  return { a, b, saine };
}

const lignesDe = () => lignesIncoherentes(getDB().entries, getDB().tiers, getDB().companies[0].id);

describe("P80 — la réparation à l'échelle du compte", () => {
  beforeEach(() => resetDB());

  it("détache toutes les lignes fautives d'un compte et laisse la ligne saine", async () => {
    const { a, b, saine } = await dossierFautif();
    expect(lignesDe()).toHaveLength(2);

    const r = reparerTiersDuCompte(getDB().companies[0].id, "4011", null);
    expect(r.ok).toBe(true);
    expect(r.count).toBe(2);
    await vider();

    const db = getDB();
    expect(db.entries.find((e) => e.id === a)!.lines[0].thirdPartyId).toBeNull();
    expect(db.entries.find((e) => e.id === b)!.lines[0].thirdPartyId).toBeNull();
    // La pièce déjà cohérente n'a pas bougé.
    expect(db.entries.find((e) => e.id === saine)!.lines[0].thirdPartyId).toBe("tier-fourn-1");
    expect(lignesDe()).toEqual([]);
  });

  it("rattache toutes les lignes fautives à un tiers compatible", async () => {
    const { a, b } = await dossierFautif();
    const r = reparerTiersDuCompte(getDB().companies[0].id, "4011", "tier-fourn-1");
    expect(r.ok).toBe(true);
    expect(r.count).toBe(2);
    await vider();
    const db = getDB();
    for (const id of [a, b]) expect(db.entries.find((e) => e.id === id)!.lines[0].thirdPartyId).toBe("tier-fourn-1");
    expect(lignesDe()).toEqual([]);
  });

  it("refuse un tiers incompatible : la réparation ne peut pas créer une faute", async () => {
    await dossierFautif();
    const r = reparerTiersDuCompte(getDB().companies[0].id, "4011", "tier-client-1");
    expect(r.ok).toBe(false);
    expect(r.count).toBe(0);
    expect(r.error).toContain("refusé");
    await vider();
    expect(lignesDe()).toHaveLength(2);
  });

  it("refuse un compte sans ligne incohérente au lieu d'annoncer un succès vide", async () => {
    await dossierFautif();
    const r = reparerTiersDuCompte(getDB().companies[0].id, "4111", null);
    expect(r.ok).toBe(false);
    expect(r.count).toBe(0);
    expect(r.error).toContain("rien à réparer");
  });

  it("ne franchit pas la frontière de société", async () => {
    await dossierFautif();
    const autre = getDB().companies[1].id;
    const r = reparerTiersDuCompte(autre, "4011", null);
    expect(r.ok).toBe(false);
    expect(r.error).toContain("rien à réparer");
    // Et le dossier fautif est intact.
    expect(lignesDe()).toHaveLength(2);
  });

  it("laisse une trace unique et comptée dans le journal d'audit", async () => {
    await dossierFautif();
    reparerTiersDuCompte(getDB().companies[0].id, "4011", null);
    await vider();
    const traces = getDB().auditLogs.filter((l) => JSON.stringify(l).includes("REPARE_TIERS_MASSE"));
    expect(traces).toHaveLength(1);
    expect(JSON.stringify(traces[0])).toContain("2 ligne(s) incohérente(s)");
  });

  it("l'écran répare par compte et l'action ne recopie pas la règle", () => {
    const page = lire("src/pages/Accounting.tsx");
    expect(page).toContain("reparerTiersDuCompte(");
    expect(page).toContain("Tout détacher");
    expect(page).toContain("Tout corriger");
    const src = lire("src/lib/actions.ts");
    expect(src).toContain("motifIncoherenceLigne(");
    expect(src).not.toContain("tierCompatibleAvecCompte");
  });
});
