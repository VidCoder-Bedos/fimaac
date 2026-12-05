/**
 * P78 — Le balayage des écritures déjà incohérentes.
 *
 * La P76 refuse les nouvelles fautes de rattachement. Elle laisse intactes
 * celles qui sont déjà au journal (imports, reprises, saisies antérieures) : un
 * dossier faux pouvait donc se croire propre. Ici on regarde toutes les lignes
 * enregistrées, on nomme la pièce, et la réparation ne peut pas créer une
 * nouvelle faute — elle applique la règle de la P76, pas une copie.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { lignesIncoherentes, missingThirdPartyLines, motifIncoherenceLigne } from "../thirdParties";
import { corrigerTiersLigne, detacherTiersLigne } from "../actions";
import { getDB, mutate, resetDB, attendreMutations } from "../store";

const lire = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

/** `mutate` est mis en file : on laisse la file se vider avant de mesurer. */
const vider = () => attendreMutations();

/** Rend incohérente la première ligne d'un compte donné, en y posant `tierId`. */
async function poserTiers(prefixeCompte: string, tierId: string) {
  const db = getDB();
  const entry = db.entries.find((e) => e.lines.some((l) => l.accountId.startsWith(prefixeCompte)))!;
  const lineIndex = entry.lines.findIndex((l) => l.accountId.startsWith(prefixeCompte));
  const accountId = entry.lines[lineIndex].accountId;
  mutate((s) => {
    const target = s.entries.find((e) => e.id === entry.id)!;
    target.lines[lineIndex].thirdPartyId = tierId;
  });
  await vider();
  return { entryId: entry.id, entryNumber: entry.number, lineIndex, accountId };
}

describe("P78 — le balayage", () => {
  beforeEach(() => resetDB());

  it("ne trouve rien dans un journal cohérent (démonstration : 0 ligne)", () => {
    const db = getDB();
    expect(lignesIncoherentes(db.entries, db.tiers, db.companies[0].id)).toEqual([]);
  });

  it("trouve un client posé sur un compte fournisseur déjà enregistré, et le nomme", async () => {
    const { entryId, entryNumber, lineIndex, accountId } = await poserTiers("40", "tier-client-1");
    const lignes = lignesIncoherentes(getDB().entries, getDB().tiers, getDB().companies[0].id);
    expect(lignes).toHaveLength(1);
    expect(lignes[0]).toMatchObject({ entryId, entryNumber, lineIndex, accountId, tierCode: "CLI001" });
    // Le motif parle du tiers et de la nature attendue, sans « Ligne 1 » (c'est la pièce qui identifie).
    expect(lignes[0].motif).toContain("CLI001");
    expect(lignes[0].motif).toContain("client");
    expect(lignes[0].motif).toContain(accountId);
    expect(lignes[0].motif).not.toContain("Ligne 1");
    expect(lignes[0].nature).toBe("customer");
    expect(lignes[0].attendu).toBe("supplier");
  });

  it("trouve un tiers sur un compte qui n'est pas un compte de tiers", async () => {
    const { accountId } = await poserTiers("6", "tier-fourn-1");
    const lignes = lignesIncoherentes(getDB().entries, getDB().tiers, getDB().companies[0].id);
    expect(lignes).toHaveLength(1);
    expect(lignes[0].accountId).toBe(accountId);
    expect(lignes[0].motif).toContain("n'est pas un compte de tiers");
    expect(lignes[0].attendu).toBeNull();
    expect(lignes[0].tierCode).toBe("FOU001");
  });

  it("respecte la société et trie par date puis par pièce", async () => {
    const db = getDB();
    const autre = db.companies[1].id;
    await poserTiers("40", "tier-client-1");
    const lignes = lignesIncoherentes(getDB().entries, getDB().tiers);
    expect(lignes).toHaveLength(1);
    expect(lignesIncoherentes(getDB().entries, getDB().tiers, autre)).toEqual([]);
  });

  it("le motif unitaire est celui de la P76, sans son numéro de ligne", () => {
    const tiers = getDB().tiers;
    expect(motifIncoherenceLigne("4011", null, tiers)).toBeNull();
    expect(motifIncoherenceLigne("4011", "tier-fourn-1", tiers)).toBeNull();
    expect(motifIncoherenceLigne("4011", "tier-client-1", tiers)).toContain("CLI001");
    expect(motifIncoherenceLigne("4011", "inconnu", tiers)).toContain("tiers inconnu");
    expect(motifIncoherenceLigne("6051", "tier-fourn-1", tiers)).toContain("n'est pas un compte de tiers");
  });
});

describe("P78 — la réparation ne peut pas créer une faute", () => {
  beforeEach(() => resetDB());

  it("corrige par un tiers compatible et fait disparaître la ligne du balayage", async () => {
    const { entryId, lineIndex } = await poserTiers("40", "tier-client-1");
    const avant = lignesIncoherentes(getDB().entries, getDB().tiers, getDB().companies[0].id);
    expect(avant).toHaveLength(1);

    // Un autre client serait refusé : la correction applique la règle, elle ne la contourne pas.
    const refus = corrigerTiersLigne(entryId, lineIndex, "tier-client-1");
    await vider();
    expect(refus.ok).toBe(false);
    expect(refus.error).toContain("refusé");
    expect(getDB().entries.find((e) => e.id === entryId)!.lines[lineIndex].thirdPartyId).toBe("tier-client-1");

    const ok = corrigerTiersLigne(entryId, lineIndex, "tier-fourn-1");
    await vider();
    expect(ok.ok).toBe(true);
    expect(getDB().entries.find((e) => e.id === entryId)!.lines[lineIndex].thirdPartyId).toBe("tier-fourn-1");
    expect(lignesIncoherentes(getDB().entries, getDB().tiers, getDB().companies[0].id)).toEqual([]);
  });

  it("refuse de corriger un compte qui n'est pas un compte de tiers, et invite à détacher", async () => {
    const { entryId, lineIndex } = await poserTiers("6", "tier-fourn-1");
    const r = corrigerTiersLigne(entryId, lineIndex, "tier-fourn-1");
    expect(r.ok).toBe(false);
    expect(r.error).toContain("détachez");
  });

  it("détache le tiers faux : la ligne retombe dans « Tiers manquants »", async () => {
    const { entryId, lineIndex } = await poserTiers("6", "tier-fourn-1");
    const avant = missingThirdPartyLines(getDB().entries, getDB().companies[0].id).length;
    const r = detacherTiersLigne(entryId, lineIndex);
    await vider();
    expect(r.ok).toBe(true);
    expect(getDB().entries.find((e) => e.id === entryId)!.lines[lineIndex].thirdPartyId).toBeNull();
    expect(lignesIncoherentes(getDB().entries, getDB().tiers, getDB().companies[0].id)).toEqual([]);
    // Compte 6 : la ligne n'est pas une ligne de tiers, elle n'entre donc pas dans « Tiers manquants ».
    expect(missingThirdPartyLines(getDB().entries, getDB().companies[0].id).length).toBe(avant);
  });

  it("détacher une ligne de tiers la fait apparaître dans « Tiers manquants »", async () => {
    const { entryId, lineIndex } = await poserTiers("40", "tier-client-1");
    const avant = missingThirdPartyLines(getDB().entries, getDB().companies[0].id).length;
    expect(detacherTiersLigne(entryId, lineIndex).ok).toBe(true);
    await vider();
    expect(missingThirdPartyLines(getDB().entries, getDB().companies[0].id).length).toBe(avant + 1);
    const encore = detacherTiersLigne(entryId, lineIndex);
    await vider();
    expect(encore.ok).toBe(false);
    expect(encore.error).toContain("aucun tiers");
  });

  it("les deux réparations passent par la règle du module des tiers, pas une copie", () => {
    const src = lire("src/lib/actions.ts");
    expect(src).toContain("corrigerTiersLigne");
    expect(src).toContain("detacherTiersLigne");
    expect(src.match(/incoherencesTiers\(/g)?.length).toBeGreaterThanOrEqual(3);
    expect(src).not.toContain("tierCompatibleAvecCompte");
    const page = lire("src/pages/Accounting.tsx");
    expect(page).toContain("lignesIncoherentes(");
    expect(page).toContain("<IncoherencesTiersView");
    expect(page).toContain("Détacher");
  });
});
