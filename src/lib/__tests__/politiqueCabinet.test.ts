/**
 * P84 — Une règle de cabinet ne se répète pas dans chaque dossier.
 *
 * La P79 avait donné au **dossier** le droit d'exiger un tiers avant validation.
 * Un cabinet applique la même règle à cinquante dossiers : la régler cinquante
 * fois, c'est ne pas la régler. Ici la politique se résout — dossier d'abord,
 * cabinet ensuite — et l'écran dit toujours d'où vient la règle.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { politiqueTiersDe, libelleOrigine } from "../politiqueTiers";
import { addEntry, setEntryStatus, setExigerTiers, setExigerTiersCabinet } from "../actions";
import { getDB, mutate, resetDB, attendreMutations } from "../store";

const vider = () => attendreMutations();
const lire = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

function pieceMuette() {
  const db = getDB();
  return addEntry(db.companies[0].id, {
    date: "2026-06-15",
    journalId: db.journals[0].id,
    reference: "P84",
    label: "Pièce sans auxiliaire",
    status: "draft",
    lines: [
      { accountId: "4011", label: "Achat", debit: 100000, credit: 0, tierId: null },
      { accountId: "5211", label: "Banque", debit: 0, credit: 100000, tierId: null },
    ],
  });
}

const orgDeLaDemo = () => {
  const db = getDB();
  const c = db.companies[0];
  return db.organizations.find((o) => o.id === c.organizationId)!;
};

describe("P84 — la résolution dossier puis cabinet", () => {
  it("le dossier prime, le cabinet prend le relais, le silence n'exige rien", () => {
    expect(politiqueTiersDe({ exigerTiersALaValidation: true }, { exigerTiersALaValidation: false })).toEqual({ exige: true, origine: "dossier" });
    // Un dossier qui a dit « non » n'est pas forcé par un changement de cabinet.
    expect(politiqueTiersDe({ exigerTiersALaValidation: false }, { exigerTiersALaValidation: true })).toEqual({ exige: false, origine: "dossier" });
    expect(politiqueTiersDe({}, { exigerTiersALaValidation: true })).toEqual({ exige: true, origine: "cabinet" });
    expect(politiqueTiersDe({}, {})).toEqual({ exige: false, origine: "aucune" });
    expect(politiqueTiersDe(null, null)).toEqual({ exige: false, origine: "aucune" });
  });

  it("l'écran dit d'où vient la règle", () => {
    expect(libelleOrigine("dossier")).toContain("ce dossier");
    expect(libelleOrigine("cabinet")).toContain("hérité du cabinet");
    expect(libelleOrigine("aucune")).toContain("signale sans bloquer");
  });
});

describe("P84 — le cabinet se règle une fois, et pas à moitié", () => {
  beforeEach(() => resetDB());

  it("activer est refusé quand un dossier héritier porte déjà des pièces validées sans auxiliaire", () => {
    const org = orgDeLaDemo();
    const r = setExigerTiersCabinet(org.id, true);
    expect(r.ok).toBe(false);
    expect(r.error).toContain("héritier");
    expect(r.error).toContain(getDB().companies[0].name);
    expect(getDB().organizations.find((o) => o.id === org.id)!.exigerTiersALaValidation).toBeFalsy();
  });

  it("désactiver est toujours accepté, et tracé", async () => {
    const org = orgDeLaDemo();
    expect(setExigerTiersCabinet(org.id, false).ok).toBe(true);
    await vider();
    const org2 = getDB().organizations.find((o) => o.id === org.id)!;
    expect(org2.exigerTiersALaValidation).toBe(false);
    expect(getDB().auditLogs.some((l) => JSON.stringify(l).includes("POLITIQUE_TIERS_CABINET"))).toBe(true);
  });

  it("un dossier héritier applique la règle du cabinet à la validation", async () => {
    const org = orgDeLaDemo();
    // La démonstration n'a que des pièces validées : on force la politique pour
    // observer l'effet sur une pièce neuve, sans passer par le refus d'activation.
    mutate((s) => {
      s.organizations.find((o) => o.id === org.id)!.exigerTiersALaValidation = true;
    });
    await vider();
    const id = pieceMuette();
    await vider();
    const r = setEntryStatus(id, "validated");
    await vider();
    expect(r.ok).toBe(false);
    expect(r.error).toContain("Validation refusée");
    expect(getDB().entries.find((e) => e.id === id)!.status).toBe("draft");
  });
});

describe("P84 — un dossier peut toujours dire non", () => {
  beforeEach(() => resetDB());

  it("un réglage explicite du dossier l'emporte sur le cabinet", async () => {
    const org = orgDeLaDemo();
    const cid = getDB().companies[0].id;
    mutate((s) => {
      s.organizations.find((o) => o.id === org.id)!.exigerTiersALaValidation = true;
    });
    await vider();
    expect(setExigerTiers(cid, false).ok).toBe(true);
    await vider();
    const id = pieceMuette();
    await vider();
    const r = setEntryStatus(id, "validated");
    await vider();
    expect(r.ok).toBe(true);
    expect(getDB().entries.find((e) => e.id === id)!.status).toBe("validated");
  });

  it("effacer le réglage du dossier rend l'héritage, et l'écran le dit", async () => {
    const cid = getDB().companies[0].id;
    expect(setExigerTiers(cid, true).ok).toBe(false); // refusé : pièces validées fautives
    mutate((s) => {
      s.companies.find((c) => c.id === cid)!.exigerTiersALaValidation = false;
    });
    await vider();
    expect(getDB().companies.find((c) => c.id === cid)!.exigerTiersALaValidation).toBe(false);
    expect(setExigerTiers(cid, null).ok).toBe(true);
    await vider();
    expect(getDB().companies.find((c) => c.id === cid)!.exigerTiersALaValidation).toBeUndefined();
    const page = lire("src/pages/Accounting.tsx");
    expect(page).toContain("Revenir au réglage du cabinet");
    expect(page).toContain("libelleOrigine(");
  });

  it("la validation et l'écran lisent la même résolution", () => {
    const src = lire("src/lib/actions.ts");
    expect(src).toContain("politiqueTiersDe(");
    expect(src).toContain("setExigerTiersCabinet(");
    const reglages = lire("src/pages/Settings.tsx");
    expect(reglages).toContain("PolitiqueCabinetCard");
    expect(reglages).toContain("setExigerTiersCabinet(");
  });
});
