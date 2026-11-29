/**
 * P66 — Une liasse déposée doit pouvoir dire qu'elle n'a pas bougé.
 *
 * La liasse se recalcule à chaque affichage. Le journal d'audit était chaîné
 * (P2), le livrable le plus opposable ne l'était pas. Ici : une empreinte
 * canonique, une comparaison qui **nomme** les postes qui ont bougé, et un
 * re-scellement qui exige un motif. C'est un contrôle local, pas une preuve —
 * et l'écran le dit.
 */
import { describe, expect, it } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB } from "../store";
import { sealLiasse } from "../actions";
import {
  empreinteCourte,
  empreinteFigures,
  figuresDeLiasse,
  libelleEcart,
  verifierScellement,
  type FigureLiasse,
} from "../scellementLiasse";

const sleep = (ms = 120) => new Promise((r) => setTimeout(r, ms));

const figures = (): FigureLiasse[] => [
  { code: "bilan.actifTotal", label: "Total actif", montant: 27_960_921 },
  { code: "bilan.passifTotal", label: "Total passif", montant: 27_960_921 },
  { code: "resultat.resultat", label: "Résultat comptable", montant: 4_500_000 },
  { code: "fiscal.impotDu", label: "Impôt sur les sociétés dû", montant: 201_900 },
];

// Fixture réduite aux postes scellés : le reste du bilan n'entre pas dans l'empreinte.
const stmt = {
  bilan: { actifTotal: 27_960_921, passifTotal: 27_960_921 },
  result: { produits: 21_000_000, charges: 16_500_000, resultat: 4_500_000 },
} as unknown as Parameters<typeof figuresDeLiasse>[0]["statements"];

describe("P66 — empreinte canonique", () => {
  it("ne dépend pas de l'ordre d'affichage", () => {
    const a = figures();
    const b = [...figures()].reverse();
    expect(empreinteFigures(a)).toBe(empreinteFigures(b));
    expect(empreinteFigures(a)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("change dès qu'un montant change", () => {
    const modifie = figures().map((f) => (f.code === "bilan.actifTotal" ? { ...f, montant: 28_100_000 } : f));
    expect(empreinteFigures(modifie)).not.toBe(empreinteFigures(figures()));
  });

  it("ignore les centimes flottants (arrondi au centime)", () => {
    const a = [{ code: "x", label: "X", montant: 10.004 }];
    const b = [{ code: "x", label: "X", montant: 10 }];
    expect(empreinteFigures(a)).toBe(empreinteFigures(b));
  });

  it("expose une empreinte courte pour l'écran", () => {
    expect(empreinteCourte("abcdef0123456789")).toBe("abcdef012345");
  });
});

describe("P66 — figures de la liasse", () => {
  it("retient bilan, résultat et liquidation, avec les codes stables", () => {
    const f = figuresDeLiasse({
      statements: stmt,
      liquidation: { resultatFiscal: 4_500_000, chiffreAffaires: 20_190_000, impotDu: 201_900, resteAPayer: 0 },
    });
    expect(f.map((x) => x.code)).toEqual([
      "bilan.actifTotal",
      "bilan.passifTotal",
      "resultat.produits",
      "resultat.charges",
      "resultat.resultat",
      "fiscal.chiffreAffaires",
      "fiscal.resultatFiscal",
      "fiscal.impotDu",
      "fiscal.resteAPayer",
    ]);
    expect(f.find((x) => x.code === "fiscal.impotDu")!.montant).toBe(201_900);
  });

  it("sans liquidation, ne scelle que les états", () => {
    expect(figuresDeLiasse({ statements: stmt })).toHaveLength(5);
  });
});

describe("P66 — verdict de scellement", () => {
  it("absent sans scellement", () => {
    const v = verifierScellement(null, figures());
    expect(v.etat).toBe("absent");
    expect(v.empreinteScellee).toBeNull();
  });

  it("intact quand rien n'a bougé", () => {
    const f = figures();
    const v = verifierScellement({ empreinte: empreinteFigures(f), figures: f }, f);
    expect(v.etat).toBe("intact");
    expect(v.ecarts).toEqual([]);
  });

  it("modifie en nommant les postes qui ont bougé", () => {
    const avant = figures();
    const apres = avant.map((f) => (f.code === "bilan.actifTotal" ? { ...f, montant: 28_100_000 } : f))
      .filter((f) => f.code !== "fiscal.impotDu");
    const v = verifierScellement({ empreinte: empreinteFigures(avant), figures: avant }, apres);
    expect(v.etat).toBe("modifie");
    expect(v.ecarts.map((e) => e.code)).toEqual(["bilan.actifTotal", "fiscal.impotDu"]);
    expect(libelleEcart(v.ecarts[0])).toBe("Total actif 27 960 921 → 28 100 000");
    expect(libelleEcart(v.ecarts[1])).toBe("Impôt sur les sociétés dû 201 900 → —");
  });
});

describe("P66 — le geste de scellement", () => {
  function dossier() {
    resetDB();
    seedDatabase();
    return getDB().companies[0].id;
  }

  it("scelle une liasse et le trace", async () => {
    const companyId = dossier();
    const r = sealLiasse({ companyId, exercise: "2026", figures: figures() });
    expect(r.ok).toBe(true);
    expect(r.etat).toBe("absent");
    await sleep();
    expect(getDB().liasseSeals).toHaveLength(1);
    const seal = getDB().liasseSeals[0];
    expect(seal.exercise).toBe("2026");
    expect(seal.empreinte).toBe(empreinteFigures(figures()));
    expect(getDB().auditLogs[0].action).toBe("SEAL_LIASSE");
    expect(getDB().auditLogs[0].after).toContain("scellée");
  });

  it("re-sceller à l'identique est idempotent (aucune trace de plus)", async () => {
    const companyId = dossier();
    sealLiasse({ companyId, exercise: "2026", figures: figures() });
    await sleep();
    const traces = getDB().auditLogs.length;
    const r = sealLiasse({ companyId, exercise: "2026", figures: [...figures()].reverse() });
    expect(r.ok).toBe(true);
    expect(r.etat).toBe("intact");
    await sleep();
    expect(getDB().liasseSeals).toHaveLength(1);
    expect(getDB().auditLogs.length).toBe(traces);
  });

  it("refuse de re-sceller une liasse modifiée sans motif, et nomme l'écart", async () => {
    const companyId = dossier();
    sealLiasse({ companyId, exercise: "2026", figures: figures() });
    await sleep();
    const empreinteAvant = getDB().liasseSeals[0].empreinte;

    const modifie = figures().map((f) => (f.code === "bilan.actifTotal" ? { ...f, montant: 28_100_000 } : f));
    const r = sealLiasse({ companyId, exercise: "2026", figures: modifie });
    expect(r.ok).toBe(false);
    expect(r.error).toContain("Total actif 27 960 921 → 28 100 000");
    expect(r.error).toContain("motif");
    await sleep();
    expect(getDB().liasseSeals[0].empreinte).toBe(empreinteAvant);
    expect(getDB().liasseSeals).toHaveLength(1);
  });

  it("re-scelle avec motif en gardant l'ancienne et la nouvelle empreinte dans l'audit", async () => {
    const companyId = dossier();
    sealLiasse({ companyId, exercise: "2026", figures: figures() });
    await sleep();
    const empreinteAvant = getDB().liasseSeals[0].empreinte;
    const modifie = figures().map((f) => (f.code === "bilan.actifTotal" ? { ...f, montant: 28_100_000 } : f));

    const r = sealLiasse({ companyId, exercise: "2026", figures: modifie, motif: "Balance rectifiée après dépôt" });
    expect(r.ok).toBe(true);
    expect(r.etat).toBe("modifie");
    await sleep();
    const seal = getDB().liasseSeals[0];
    expect(seal.empreinte).toBe(empreinteFigures(modifie));
    expect(seal.motif).toBe("Balance rectifiée après dépôt");
    const trace = getDB().auditLogs[0];
    expect(trace.action).toBe("RESEAL_LIASSE");
    expect(trace.after).toContain(empreinteAvant.slice(0, 12));
    expect(trace.after).toContain(empreinteFigures(modifie).slice(0, 12));
    expect(trace.after).toContain("Total actif 27 960 921 → 28 100 000");
  });

  it("refuse une liasse sans figure, et un motif trop court ne suffit pas", async () => {
    const companyId = dossier();
    expect(sealLiasse({ companyId, exercise: "2026", figures: [] })).toMatchObject({ ok: false });
    expect(sealLiasse({ companyId, exercise: "2026", figures: [] }).error).toContain("Rien à sceller");
    sealLiasse({ companyId, exercise: "2026", figures: figures() });
    await sleep();
    const modifie = figures().map((f) => ({ ...f, montant: f.montant + 1 }));
    expect(sealLiasse({ companyId, exercise: "2026", figures: modifie, motif: "abc" }).ok).toBe(false);
  });

  it("un scellement par société et par exercice : deux exercices coexistent", async () => {
    const companyId = dossier();
    sealLiasse({ companyId, exercise: "2026", figures: figures() });
    await sleep();
    sealLiasse({ companyId, exercise: "2025", figures: figures() });
    await sleep();
    expect(getDB().liasseSeals).toHaveLength(2);
  });

  it("la démonstration part sans scellement", () => {
    dossier();
    expect(getDB().liasseSeals).toEqual([]);
  });
});
