/**
 * P101 — Réparer plusieurs groupes de tiers d'un coup, à la carte.
 *
 * Le registre (point 16) laissait « sélection à la carte entre plusieurs
 * comptes ». La réparation existe à trois échelles (ligne P93, couple
 * compte+tiers P96, compte entier P95) mais se fait groupe par groupe : dans un
 * dossier repris, cela veut dire un choix de tiers et un clic par groupe, donc
 * en pratique rien n'est réparé.
 *
 * Ce que ce test défend :
 *   · l'unité est le couple (compte, tiers fautif) ;
 *   · un tiers de remplacement n'est proposé que s'il convient à **tous** les
 *     comptes sélectionnés (jamais un fournisseur sur un compte client) ;
 *   · un refus est nommé, et le total de lignes est le total **réel**, pas le
 *     total théorique de la sélection.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  basculerGroupe,
  basculerTousLesGroupes,
  cleGroupe,
  groupesSelectionnes,
  reparerLaSelection,
  resumeGroupes,
  tiersCommuns,
} from "../reparationGroupee";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const groupes = [
  { accountId: "4011", tierId: "t-client", tierCode: "CL-001", tierName: "Alpha", lignes: 4 },
  { accountId: "4012", tierId: "t-client", tierCode: "CL-001", tierName: "Alpha", lignes: 2 },
  { accountId: "4111", tierId: "t-four", tierCode: "FO-001", tierName: "Beta", lignes: 3 },
];

const eligibles: Record<string, { id: string }[]> = {
  "4011": [{ id: "fo-a" }, { id: "fo-b" }],
  "4012": [{ id: "fo-b" }, { id: "fo-c" }],
  "4111": [{ id: "cl-a" }],
};

describe("P101 > cocher des groupes", () => {
  it("l'unité est le couple (compte, tiers fautif)", () => {
    expect(cleGroupe("4011", "t-client")).toBe("4011|t-client");
    const sel = basculerGroupe(new Set(), cleGroupe("4011", "t-client"));
    expect([...sel]).toEqual(["4011|t-client"]);
    expect([...basculerGroupe(sel, cleGroupe("4011", "t-client"))]).toEqual([]);
  });

  it("l'en-tête coche tous les groupes, puis les décoche", () => {
    const tous = basculerTousLesGroupes(new Set(), groupes);
    expect(tous.size).toBe(3);
    expect(basculerTousLesGroupes(tous, groupes).size).toBe(0);
  });

  it("un groupe coché pour un autre compte ne compte pas", () => {
    const sel = new Set([cleGroupe("4011", "t-client")]);
    expect(groupesSelectionnes(groupes, sel).map((g) => g.accountId)).toEqual(["4011"]);
    expect(resumeGroupes(groupes, sel)).toEqual({ groupes: 1, lignes: 4 });
  });

  it("le résumé additionne les lignes réellement cochées", () => {
    const sel = new Set(groupes.map((g) => cleGroupe(g.accountId, g.tierId)));
    expect(resumeGroupes(groupes, sel)).toEqual({ groupes: 3, lignes: 9 });
  });
});

describe("P101 > le tiers de remplacement", () => {
  it("ne propose que l'intersection des comptes sélectionnés", () => {
    const sel = groupesSelectionnes(groupes, new Set([cleGroupe("4011", "t-client"), cleGroupe("4012", "t-client")]));
    expect(tiersCommuns(sel, (a) => eligibles[a] ?? [])).toEqual(["fo-b"]);
  });

  it("aucun tiers commun entre un compte client et un compte fournisseur — cas fabriqué", () => {
    const sel = groupesSelectionnes(groupes, new Set(groupes.map((g) => cleGroupe(g.accountId, g.tierId))));
    expect(tiersCommuns(sel, (a) => eligibles[a] ?? [])).toEqual([]);
  });

  it("rien de sélectionné : rien n'est proposé", () => {
    expect(tiersCommuns([], (a) => eligibles[a] ?? [])).toEqual([]);
  });
});

describe("P101 > réparer la sélection", () => {
  it("enchaîne le geste unitaire et compte les lignes réelles", () => {
    const sel = new Set([cleGroupe("4011", "t-client"), cleGroupe("4012", "t-client")]);
    const appels: string[] = [];
    const bilan = reparerLaSelection(groupes, sel, "fo-b", (accountId, depuis, vers) => {
      appels.push(`${accountId}:${depuis}->${vers}`);
      return { ok: true, count: accountId === "4011" ? 4 : 2 };
    });
    expect(appels).toEqual(["4011:t-client->fo-b", "4012:t-client->fo-b"]);
    expect(bilan.lignes).toBe(6);
    expect(bilan.refusees).toEqual([]);
    expect(bilan.phrase).toBe("2 groupe(s) réparé(s) · 6 ligne(s)");
  });

  it("nomme les refus au lieu de les fondre dans un OK global", () => {
    const sel = new Set(groupes.map((g) => cleGroupe(g.accountId, g.tierId)));
    const bilan = reparerLaSelection(groupes, sel, null, (accountId) =>
      accountId === "4111" ? { ok: false, error: "période close" } : { ok: true, count: 1 },
    );
    expect(bilan.faites).toHaveLength(2);
    expect(bilan.lignes).toBe(2);
    expect(bilan.refusees).toEqual([{ cle: "4111|t-four", accountId: "4111", tierId: "t-four", motif: "période close" }]);
    expect(bilan.phrase).toContain("1 refusé(s)");
    expect(bilan.phrase).toContain("4111/t-four — période close");
  });

  it("détacher ne demande aucun tiers et le dit", () => {
    const sel = new Set([cleGroupe("4011", "t-client")]);
    const bilan = reparerLaSelection(groupes, sel, null, () => ({ ok: true, count: 4 }));
    expect(bilan.phrase).toContain("détaché(s)");
  });

  it("un refus sans motif n'invente pas de raison vide", () => {
    const bilan = reparerLaSelection(groupes, new Set([cleGroupe("4011", "t-client")]), "fo-a", () => ({ ok: false }));
    expect(bilan.refusees[0].motif).toBe("Refus sans motif.");
  });
});

describe("P101 > l'écran branche la sélection", () => {
  const src = lire("src/pages/Accounting.tsx");

  it("une case nommée par couple compte / tiers fautif", () => {
    expect(src).toContain("aria-label={`Sélectionner le groupe ${accountId} / ${f.tierCode}`}");
    expect(src).toContain("setSelGroupes(basculerGroupe(selGroupes, cleGroupe(accountId, f.tierId)))");
  });

  it("la barre annonce groupes et lignes, et le dit quand aucun tiers ne convient", () => {
    expect(src).toContain("${resumeLot.groupes} groupe(s) · ${resumeLot.lignes} ligne(s)");
    expect(src).toContain("Aucun tiers ne convient à tous ces comptes");
  });

  it("les deux issues passent par le même enchaînement", () => {
    expect(src).toContain("reparerLaSelection(groupesPlats, selGroupes, versTierId");
    expect(src).toContain("reparerGroupeTiers(companyId, accountId, depuisTierId, tierId)");
    // Un refus reste coché : la sélection ne garde que les groupes réussis.
    expect(src).toContain("for (const f of bilan.faites) restants.delete(f.cle);");
  });
});
