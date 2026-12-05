/**
 * P81 — Un compte fautif ne se répare pas toujours d'un seul tiers.
 *
 * La P80 réparait un compte entier et l'avait écrit : c'est faux dès qu'un
 * compte collectif porte plusieurs auxiliaires (4011 avec deux fournisseurs).
 * La faute, elle, est groupée : c'est **un** mauvais tiers posé sur **un**
 * compte. L'unité de réparation est donc le couple (compte, tiers fautif).
 */
import { describe, expect, it, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { addEntry, addThirdParty, reparerGroupeTiers } from "../actions";
import { getDB, mutate, resetDB, attendreMutations } from "../store";
import { lignesIncoherentes } from "../thirdParties";

const vider = () => attendreMutations();
const lire = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

function piece(label: string) {
  const db = getDB();
  return addEntry(db.companies[0].id, {
    date: "2026-06-15",
    journalId: db.journals[0].id,
    reference: "P81",
    label,
    status: "draft",
    lines: [
      { accountId: "4011", label, debit: 100000, credit: 0, tierId: null },
      { accountId: "5211", label: "Banque", debit: 0, credit: 100000, tierId: null },
    ],
  });
}

/** Deux mauvais clients distincts posés sur le même compte fournisseur, sur deux pièces chacun. */
async function deuxFautesDistinctes() {
  const cid = getDB().companies[0].id;
  addThirdParty(cid, { code: "CLI002", collective: "4111", type: "customer", name: "Beta SARL" });
  await vider();
  const beta = getDB().tiers.find((t) => t.code === "CLI002")!;
  const ids = [piece("A1"), piece("A2"), piece("B1"), piece("B2")];
  await vider();
  mutate((s) => {
    s.entries.find((e) => e.id === ids[0])!.lines[0].thirdPartyId = "tier-client-1";
    s.entries.find((e) => e.id === ids[1])!.lines[0].thirdPartyId = "tier-client-1";
    s.entries.find((e) => e.id === ids[2])!.lines[0].thirdPartyId = beta.id;
    s.entries.find((e) => e.id === ids[3])!.lines[0].thirdPartyId = beta.id;
  });
  await vider();
  return { cid, ids, beta };
}

const tierDe = (entryId: string) =>
  getDB().entries.find((e) => e.id === entryId)!.lines[0].thirdPartyId;
const lignesDe = () => lignesIncoherentes(getDB().entries, getDB().tiers, getDB().companies[0].id);

describe("P81 — le couple (compte, tiers fautif) est l'unité de réparation", () => {
  beforeEach(() => resetDB());

  it("remplace un seul des deux mauvais tiers, et laisse l'autre intact", async () => {
    const { cid, ids, beta } = await deuxFautesDistinctes();
    expect(lignesDe()).toHaveLength(4);

    const r = reparerGroupeTiers(cid, "4011", "tier-client-1", "tier-fourn-1");
    expect(r.ok).toBe(true);
    expect(r.count).toBe(2);
    await vider();

    expect(tierDe(ids[0])).toBe("tier-fourn-1");
    expect(tierDe(ids[1])).toBe("tier-fourn-1");
    // Les deux pièces de Beta gardent leur tiers fautif : c'est un autre groupe.
    expect(tierDe(ids[2])).toBe(beta.id);
    expect(tierDe(ids[3])).toBe(beta.id);
    expect(lignesDe()).toHaveLength(2);

    // Puis le second groupe, avec un autre fournisseur : le compte en porte deux.
    addThirdParty(cid, { code: "FOU002", collective: "4011", type: "supplier", name: "Autre fournisseur" });
    await vider();
    const fou2 = getDB().tiers.find((t) => t.code === "FOU002")!;
    const r2 = reparerGroupeTiers(cid, "4011", beta.id, fou2.id);
    expect(r2.count).toBe(2);
    await vider();
    expect(tierDe(ids[2])).toBe(fou2.id);
    expect(lignesDe()).toEqual([]);
  });

  it("détache un groupe sans toucher aux lignes de l'autre mauvais tiers", async () => {
    const { cid, ids, beta } = await deuxFautesDistinctes();
    const r = reparerGroupeTiers(cid, "4011", beta.id, null);
    expect(r.ok).toBe(true);
    expect(r.count).toBe(2);
    await vider();
    expect(tierDe(ids[2])).toBeNull();
    expect(tierDe(ids[3])).toBeNull();
    expect(tierDe(ids[0])).toBe("tier-client-1");
    expect(lignesDe()).toHaveLength(2);
  });

  it("refuse un substitut incompatible : la réparation ne crée pas une faute", async () => {
    const { cid } = await deuxFautesDistinctes();
    const r = reparerGroupeTiers(cid, "4011", "tier-client-1", "tier-client-1");
    expect(r.ok).toBe(false);
    expect(r.count).toBe(0);
    expect(r.error).toContain("refusé");
    await vider();
    expect(lignesDe()).toHaveLength(4);
  });

  it("refuse un couple qui ne porte aucune ligne fautive au lieu d'annoncer un succès vide", async () => {
    const { cid } = await deuxFautesDistinctes();
    const r = reparerGroupeTiers(cid, "4011", "tier-fourn-1", null);
    expect(r.ok).toBe(false);
    expect(r.error).toContain("rien à réparer");
  });

  it("trace le remplacement avec l'ancien et le nouveau code", async () => {
    const { cid } = await deuxFautesDistinctes();
    reparerGroupeTiers(cid, "4011", "tier-client-1", "tier-fourn-1");
    await vider();
    const trace = getDB().auditLogs.filter((l) => JSON.stringify(l).includes("REPARE_TIERS_GROUPE"));
    expect(trace).toHaveLength(1);
    const texte = JSON.stringify(trace[0]);
    expect(texte).toContain("CLI001");
    expect(texte).toContain("FOU001");
    expect(texte).toContain("2 ligne(s)");
  });

  it("l'écran distingue le cas d'un seul tiers fautif et le cas de plusieurs", () => {
    const page = lire("src/pages/Accounting.tsx");
    expect(page).toContain("reparerGroupeTiers(");
    expect(page).toContain("reparerTiersDuCompte(");
    expect(page).toContain("réparation de ce tiers seulement");
    expect(page).toContain("Tiers posé à tort");
  });
});
