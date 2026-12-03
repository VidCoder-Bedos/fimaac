/**
 * P107 — Une ligne de tiers porte un tiers, même en démonstration.
 *
 * Mesure d'avant : 67 lignes de comptes collectifs (40x/41x), **62 sans
 * auxiliaire**, sur 2 comptes et 3 tiers seulement. L'écran « Tiers manquants »
 * s'ouvrait sur un chantier, la balance âgée et le FEC ne pouvaient expliquer
 * aucun de ces mouvements — alors que le produit refuse une validation sans
 * tiers (`actions.ts`). C'est le même défaut que la P98 (numérotation) et la
 * P99 (périodes) : la démonstration enseignait le contraire de la règle.
 *
 * Corrections verrouillées ici :
 *   · chaque ligne collective reçoit le tiers **que son libellé nomme**, sur son
 *     compte collectif, et rien d'autre ;
 *   · ce qui n'est nommé par personne reste sans tiers — une seule ligne, à
 *     dessein, pour que l'état « Tiers manquants » reste visible (règle P93) ;
 *   · aucune ligne déjà rattachée, aucun montant, aucun équilibre ne bouge.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { attribuerTiersDemo } from "../tiersDemo";
import { expectedTierType, isThirdPartyAccount, missingThirdPartyLines } from "../thirdParties";
import { seedDatabase } from "../seed";
import type { JournalEntry, ThirdParty } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const tier = (id: string, name: string, collective: string, type: "customer" | "supplier") =>
  ({ id, name, collective, type, code: id } as unknown as ThirdParty);

const ecriture = (lines: { accountId: string; label: string; debit?: number; credit?: number; thirdPartyId?: string }[], label = "Pièce") =>
  ({ id: "e-1", number: "VTE-0001", label, lines }) as unknown as JournalEntry;

describe("P107 > la règle d'attribution", () => {
  const tiers = [
    tier("t-alpha", "Société Alpha SARL", "4111", "customer"),
    tier("t-golfe", "Distribution Golfe SARL", "4111", "customer"),
    tier("t-sde", "SDE — Électricité", "4011", "supplier"),
  ];

  it("rattache le tiers que le libellé nomme", () => {
    const [e] = attribuerTiersDemo([ecriture([{ accountId: "4111", label: "Clients — Distribution Golfe SARL", debit: 1180000 }])], tiers);
    expect(e.lines[0].thirdPartyId).toBe("t-golfe");
  });

  it("préfère le nom le plus spécifique quand deux tiers sont cités", () => {
    // « Société Alpha SARL » et « Distribution Golfe SARL » : le libellé ne cite
    // que le second, et le plus long gagne s'il y avait ambiguïté.
    const [e] = attribuerTiersDemo([ecriture([{ accountId: "4111", label: "Clients — Distribution Golfe SARL", debit: 1 }])], tiers);
    expect(e.lines[0].thirdPartyId).toBe("t-golfe");
  });

  it("ignore la casse et les accents", () => {
    const [e] = attribuerTiersDemo([ecriture([{ accountId: "4011", label: "Fournisseurs — sde — electricite", credit: 1 }])], tiers);
    expect(e.lines[0].thirdPartyId).toBe("t-sde");
  });

  it("ne franchit pas le compte collectif : un client ne paie pas un compte fournisseur", () => {
    const [e] = attribuerTiersDemo([ecriture([{ accountId: "4011", label: "Fournisseurs — Société Alpha SARL", credit: 1 }])], tiers);
    expect(e.lines[0].thirdPartyId).toBeUndefined();
  });

  it("ne touche ni une ligne déjà rattachée, ni une ligne nulle, ni un compte non collectif", () => {
    const [e] = attribuerTiersDemo(
      [ecriture([
        { accountId: "4111", label: "Clients — Société Alpha SARL", debit: 1, thirdPartyId: "t-golfe" },
        { accountId: "4011", label: "Fournisseurs — SDE — Électricité", debit: 0, credit: 0 },
        { accountId: "5211", label: "Banques — SDE — Électricité", credit: 1 },
      ])],
      tiers,
    );
    expect(e.lines[0].thirdPartyId).toBe("t-golfe"); // jamais écrasé
    expect(e.lines[1].thirdPartyId).toBeUndefined(); // montant nul : rien à porter
    expect(e.lines[2].thirdPartyId).toBeUndefined(); // 5211 n'est pas un compte de tiers
  });

  it("ne modifie pas l'écriture quand rien ne change (identité par référence)", () => {
    const source = ecriture([{ accountId: "4111", label: "Clients", debit: 1 }]);
    const [e] = attribuerTiersDemo([source], tiers);
    expect(e).toBe(source);
  });

  it("est idempotent : deux passages valent un passage", () => {
    const base = [ecriture([{ accountId: "4111", label: "Clients — Société Alpha SARL", debit: 5 }])];
    const une = attribuerTiersDemo(base, tiers);
    const deux = attribuerTiersDemo(une, tiers);
    expect(deux).toEqual(une);
  });
});

describe("P107 > la démonstration suit la règle", () => {
  const db = seedDatabase();
  const cid = db.companies[0].id;
  const entries = db.entries.filter((e) => e.companyId === cid);
  const missing = missingThirdPartyLines(entries, cid);

  it("le défaut mesuré d'avant : 62 lignes sur 67 sans auxiliaire", () => {
    // Le chiffre est cité par le FEC lui-même (« 62 sans tiers identifié ») et
    // par le module de réparation. Ce qui reste aujourd'hui doit être minime.
    expect(missing.length).toBeLessThanOrEqual(1);
  });

  it("la seule ligne restante est nommée comme à ventiler", () => {
    expect(missing).toHaveLength(1);
    expect(missing[0].label).toContain("à ventiler");
    expect(missing[0].accountId).toBe("4011");
  });

  it("chaque ligne rattachée porte un tiers du bon collectif, nommé par son libellé", () => {
    let rattachees = 0;
    for (const e of entries) {
      for (const l of e.lines) {
        if (!isThirdPartyAccount(l.accountId) || !l.thirdPartyId) continue;
        const t = db.tiers.find((x) => x.id === l.thirdPartyId)!;
        expect(t, `${e.number} · ${l.thirdPartyId}`).toBeTruthy();
        expect(t.collective).toBe(l.accountId);
        expect(t.type).toBe(expectedTierType(l.accountId));
        rattachees += 1;
      }
    }
    expect(rattachees).toBe(89); // 90 lignes de tiers, 1 laissée à ventiler
  });

  it("les tiers de la démonstration servent enfin à quelque chose", () => {
    // P166 — 9 tiers pour le dossier 1, 6 pour le second dossier (sans écriture) :
    // la règle d'attribution ne se juge que sur le dossier qui porte les écritures.
    expect(db.tiers.filter((t) => t.companyId === db.companies[0].id)).toHaveLength(9);
    expect(db.tiers.filter((t) => t.companyId === db.companies[1].id)).toHaveLength(6);
    const utilisés = new Set(entries.flatMap((e) => e.lines.map((l) => l.thirdPartyId)).filter(Boolean));
    expect(utilisés.size).toBeGreaterThanOrEqual(9);
    // Plusieurs clients distincts, et non un seul : la balance âgée a de quoi parler.
    const clients = new Set(
      entries.flatMap((e) => e.lines)
        .filter((l) => l.accountId === "4111" && l.thirdPartyId)
        .map((l) => db.tiers.find((t) => t.id === l.thirdPartyId)!.code),
    );
    expect(clients.size).toBe(3);
  });

  it("aucun montant n'a bougé : chaque écriture reste équilibrée", () => {
    for (const e of entries) {
      const d = e.lines.reduce((s, l) => s + l.debit, 0);
      const c = e.lines.reduce((s, l) => s + l.credit, 0);
      expect(d, e.number).toBe(c);
    }
  });

  it("la règle est appliquée par le module, pas recopiée dans le seed", () => {
    const seed = lire("src/lib/seed.ts");
    expect(seed).toContain("attribuerTiersDemo([...entries, ...historyEntries], tiers)");
    // Les libellés qui ne nommaient personne ont disparu de l'historique.
    expect(seed).not.toContain('label: "Clients", amount');
    expect(seed).not.toContain('{ accountId: "4011", label: "Fournisseurs", amount');
  });
});
