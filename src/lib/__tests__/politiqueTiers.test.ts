/**
 * P79 — Une politique de tiers qui ne vaut que pour demain.
 *
 * La P75 signalait sans bloquer, à juste titre pour les écritures anciennes.
 * Mais un dossier peut vouloir davantage : « pas de validation sans
 * auxiliaire ». Le réglage est par dossier, explicite, tracé — et **refusé**
 * s'il rendrait fautives des pièces déjà validées, sinon la règle ne vaudrait
 * que pour la suite.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { addEntry, setEntryStatus, setExigerTiers } from "../actions";
import { getDB, mutate, resetDB, attendreMutations } from "../store";
import { missingThirdPartyLines } from "../thirdParties";

const vider = () => attendreMutations();
const lire = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

function brouillonAvecTiersMuets(tierId: string | null) {
  const db = getDB();
  const cid = db.companies[0].id;
  const id = addEntry(cid, {
    date: "2026-06-15",
    journalId: db.journals[0].id,
    reference: "P79",
    label: "Pièce à valider",
    status: "draft",
    lines: [
      { accountId: "4011", label: "Achat", debit: 100000, credit: 0, tierId },
      { accountId: "5211", label: "Banque", debit: 0, credit: 100000, tierId: null },
    ],
  });
  return id;
}

async function activerPolitique() {
  mutate((s) => {
    s.companies[0].exigerTiersALaValidation = true;
  });
  await vider();
}

describe("P79 — le réglage refuse de se retourner contre le dossier", () => {
  beforeEach(() => resetDB());

  it("activé sur la démonstration, il est refusé : une pièce validée porte une ligne de tiers muette", () => {
    // P107 — la démonstration ne laisse qu'une pièce fautive (règlements de
    // décembre non rapprochés) : une seule suffit, et elle est nommée.
    const cid = getDB().companies[0].id;
    const validees = getDB().entries.filter((e) => e.companyId === cid && e.status === "validated");
    const fautives = validees.filter((e) => missingThirdPartyLines([e], cid).length > 0);
    expect(fautives).toHaveLength(1);

    const r = setExigerTiers(cid, true);
    expect(r.ok).toBe(false);
    expect(r.error).toContain("1 pièce(s)");
    expect(r.error).toContain(fautives[0].number);
    expect(r.error).toContain("ne vaudrait que pour les pièces suivantes");
    // Le réglage n'a pas bougé.
    expect(getDB().companies[0].exigerTiersALaValidation).toBeFalsy();
  });

  it("ne rien exiger est toujours accepté (et tracé)", async () => {
    const cid = getDB().companies[0].id;
    const r = setExigerTiers(cid, false);
    expect(r.ok).toBe(true);
    await vider();
    expect(getDB().companies.find((c) => c.id === cid)!.exigerTiersALaValidation).toBe(false);
  });
});

describe("P79 — sans le réglage, la P75 reste vraie", () => {
  beforeEach(() => resetDB());

  it("une pièce de tiers sans tiers se valide quand le dossier ne l'exige pas", async () => {
    const id = brouillonAvecTiersMuets(null);
    await vider();
    const r = setEntryStatus(id, "validated");
    await vider();
    expect(r.ok).toBe(true);
    expect(getDB().entries.find((e) => e.id === id)!.status).toBe("validated");
  });
});

describe("P79 — avec le réglage, la validation refuse et nomme", () => {
  beforeEach(async () => {
    resetDB();
    await activerPolitique();
  });

  it("refuse la pièce fautive et nomme le compte, sans changer le statut", async () => {
    const id = brouillonAvecTiersMuets(null);
    await vider();
    const r = setEntryStatus(id, "validated");
    await vider();
    expect(r.ok).toBe(false);
    expect(r.error).toContain("Validation refusée");
    expect(r.error).toContain("4011");
    expect(r.error).toContain("1 ligne(s)");
    expect(getDB().entries.find((e) => e.id === id)!.status).toBe("draft");
  });

  it("accepte la même pièce dès qu'elle porte un tiers compatible", async () => {
    const id = brouillonAvecTiersMuets("tier-fourn-1");
    await vider();
    const r = setEntryStatus(id, "validated");
    await vider();
    expect(r.ok).toBe(true);
    expect(getDB().entries.find((e) => e.id === id)!.status).toBe("validated");
  });

  it("la règle vit dans le module des tiers, pas recopiée dans l'action", () => {
    const src = lire("src/lib/actions.ts");
    expect(src).toContain("missingThirdPartyLines(");
    expect(src).toContain("exigerTiersALaValidation");
    // P84 — la fenêtre s'élargit : la politique se **résout** désormais
    // (dossier puis cabinet) avant d'appeler la règle, donc le contrôle est un
    // peu plus loin dans la fonction. On regarde le corps, pas une distance fixe.
    const corps = src.slice(src.indexOf("export function setEntryStatus"), src.indexOf("export function setEntryStatus") + 4000);
    expect(corps).toContain("missingThirdPartyLines(");
    const page = lire("src/pages/Accounting.tsx");
    expect(page).toContain("PolitiqueTiersCard");
    expect(page).toContain("setExigerTiers(");
  });
});
