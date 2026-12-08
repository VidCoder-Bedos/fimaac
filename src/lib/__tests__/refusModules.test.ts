/**
 * P201 — Un module de calcul ne compose pas de phrases seul.
 *
 * La P200 avait retiré les refus écrits en dur d'`actions.ts`. Restaient les
 * modules de calcul : `periods`, `thirdParties`, `delettragePartiel`,
 * `registreParCode`, `corbeilleRegles`, `versionsRegle`. Eux aussi refusaient
 * en français — **30** messages — et `periods.ts` nommait même les mois en
 * français au milieu d'un écran anglais (« déc. 2025 »).
 *
 * Le lot tient en une règle : un module pur **rend un code**, il ne compose pas
 * de phrase ; et quand il faut nommer un mois, il le nomme dans la langue du
 * refus. `refusAction.ts` est sans état (aucun import de `store`), donc les
 * modules purs peuvent l'importer sans dépendre du dossier.
 *
 * Ce qui reste français, et pourquoi : rien. Un module de calcul ne produit que
 * des refus — il n'écrit ni trace ni notification.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { messageRefus } from "../refusAction";
import { setLangue } from "../actions";
import { attendreMutations } from "../store";
import { auditFiscalYearPlacement, describeFiscalYears, resolveAccountingDate } from "../periods";
import { describeAssignment, motifIncoherenceLigne } from "../thirdParties";
import { phraseDelettragePartiel } from "../delettragePartiel";
import { phraseDoublons, phraseGroupe } from "../registreParCode";
import { phraseEntree, phraseOubli, phraseOubliTrace } from "../corbeilleRegles";
import { libelleVersion } from "../versionsRegle";
import type { AccountingPeriod, FiscalYear, ThirdParty } from "../types";

const ROOT = resolve(__dirname, "../../..");
/** Les six modules du lot : la table des refus est leur seule source de mots. */
const MODULES = [
  "src/lib/periods.ts",
  "src/lib/thirdParties.ts",
  "src/lib/delettragePartiel.ts",
  "src/lib/registreParCode.ts",
  "src/lib/corbeilleRegles.ts",
  "src/lib/versionsRegle.ts",
];
const lire = (f: string) => readFileSync(join(ROOT, f), "utf8");

const fy = (id: string, start: string, end: string, status: FiscalYear["status"] = "open"): FiscalYear =>
  ({ id, companyId: "c1", label: `Exercice ${start.slice(0, 4)}`, startDate: start, endDate: end, status });
const period = (id: string, y: number, m: number, status: AccountingPeriod["status"] = "open"): AccountingPeriod => ({
  id, fiscalYearId: "fy2026", companyId: "c1", label: `${m}/${y}`, month: m, year: y,
  startDate: `${y}-${String(m).padStart(2, "0")}-01`, endDate: `${y}-${String(m).padStart(2, "0")}-28`, status,
});
const annees = [fy("fy2026", "2026-01-01", "2026-12-31"), fy("fy2027", "2027-01-01", "2027-12-31")];
const fournisseur = (id: string, code: string, type: ThirdParty["type"]): ThirdParty =>
  ({ id, companyId: "c1", code, name: `Tiers ${code}`, type, collective: "401" } as ThirdParty);

afterEach(async () => {
  setLangue("fr");
  await attendreMutations();
});

describe("P201 > un module ne compose pas de phrases seul", () => {
  it("aucun module ne garde de phrase de refus en dur", () => {
    // La garde refuse un `error:` littéral, pas un accent : un commentaire peut
    // expliquer en français, un refus ne peut pas naître en français.
    const fautifs = MODULES.flatMap((f) =>
      [...lire(f).matchAll(/error:\s*(['"])/g)].map(() => f),
    );
    expect(fautifs, `refus en dur : ${fautifs.join(", ")}`).toEqual([]);
  });

  it("chaque module passe bien par la table", () => {
    const sansTable = MODULES.filter((f) => !lire(f).includes("messageRefus("));
    expect(sansTable, `modules muets : ${sansTable.join(", ")}`).toEqual([]);
  });

  it("la table ne lit pas l'état : c'est `store` qui branche la langue", () => {
    // Importer `store` depuis la table fermait le cycle
    // `store → periods → refusAction → store` : `NOW` tombait au chargement.
    // La lecture vit donc dans `i18n`, branchée une fois par `store`.
    const table = lire("src/lib/refusAction.ts");
    expect(table).not.toMatch(/from "\.\/store"/);
    expect(table).not.toContain("mutate(");
    expect(table).not.toContain("persist(");
    const i18n = lire("src/lib/i18n.ts");
    expect(i18n).toMatch(/try \{[\s\S]*lireLangueDossier[\s\S]*\} catch/);
    const store = lire("src/lib/store.ts");
    expect(store).toContain("brancherLangueDossier(");
  });
});

describe("P201 > un mois se dit dans la langue du refus", () => {
  it("nomme le mois anglais dans un refus anglais", async () => {
    setLangue("en");
    await attendreMutations();
    const r = resolveAccountingDate("2026-01-20", annees, [period("p1", 2026, 1, "closed")], { companyId: "c1" });
    expect(r.ok).toBe(false);
    expect(r.message).toContain("January 2026");
    expect(r.message).not.toContain("janvier");
  });

  it("garde le mois français par défaut", () => {
    const r = resolveAccountingDate("2026-01-20", annees, [period("p1", 2026, 1, "closed")], { companyId: "c1" });
    expect(r.message).toContain("janvier 2026");
  });

  it("nomme les exercices dans la langue demandée", () => {
    expect(describeFiscalYears([], "fr")).toBe(messageRefus("EXERCICES_AUCUN", undefined, "fr"));
    expect(describeFiscalYears([], "en")).toBe(messageRefus("EXERCICES_AUCUN", undefined, "en"));
    expect(describeFiscalYears([], "en")).not.toMatch(/exercice/i);
    expect(describeFiscalYears([fy("f", "2026-01-01", "2026-12-31", "closed")], "en")).toContain(", closed");
    expect(describeFiscalYears([fy("f", "2026-01-01", "2026-12-31", "closed")], "fr")).toContain(", clos");
  });
});

describe("P201 > le constat d'héritage parle aussi la langue du dossier", () => {
  const ecritures = [
    { id: "e1", number: "J1", date: "2026-02-10", fiscalYearId: "absente", periodId: "absente" },
    { id: "e2", number: "J2", date: "2026-02-10", fiscalYearId: "fy2026", periodId: "p1" },
  ];
  const periodes = [period("p1", 2026, 1)];

  it("nomme les écarts en français par défaut", () => {
    const a = auditFiscalYearPlacement(ecritures, annees, periodes);
    expect(a.anomalies.map((x) => x.reason)).toEqual(["exercice inconnu", "période 2026-01"]);
  });

  it("nomme les mêmes écarts en anglais", async () => {
    setLangue("en");
    await attendreMutations();
    const a = auditFiscalYearPlacement(ecritures, annees, periodes);
    expect(a.anomalies.map((x) => x.reason)).toEqual(["unknown financial year", "period 2026-01"]);
  });
});

describe("P201 > les autres modules disent leur refus dans la langue du dossier", () => {
  it("rattachement en masse : la phrase suit la langue", async () => {
    const groupe = { accountId: "401000", tierId: "", lines: [{ entryId: "e1", lineId: "l1" }] } as never;
    const tiers = fournisseur("t1", "F001", "supplier");
    expect(describeAssignment(groupe, tiers)).toContain("1 ligne du compte 401000");
    setLangue("en");
    await attendreMutations();
    expect(describeAssignment(groupe, tiers)).toContain("1 line on account 401000");
  });

  it("tiers inconnu, compte non-tiers, nature incompatible : trois refus traduits", async () => {
    const tiers = [fournisseur("t1", "F001", "supplier")];
    expect(motifIncoherenceLigne("401000", "absent", tiers))
      .toBe(messageRefus("TIERS_INCONNU_DOSSIER", { id: "absent" }, "fr"));
    setLangue("en");
    await attendreMutations();
    const inconnu = motifIncoherenceLigne("401000", "absent", tiers)!;
    const nonTiers = motifIncoherenceLigne("512000", "t1", tiers)!;
    const nature = motifIncoherenceLigne("411000", "t1", tiers)!;
    expect(inconnu).toBe(messageRefus("TIERS_INCONNU_DOSSIER", { id: "absent" }, "en"));
    expect(nonTiers).toBe(messageRefus("TIERS_COMPTE_NON_TIERS", { compte: "512000" }, "en"));
    expect(nature).toContain("supplier");
    expect(nature).not.toContain("fournisseur");
  });

  it("corbeille et registre : les phrases d'écran suivent la langue", async () => {
    const entree = { retireeLe: "2026-01-05", motif: "doublon", regle: { id: "r1", code: "TVA", name: "TVA", rate: 20, effectiveFrom: "2026-01-01" } } as never;
    const fr = phraseOubli(entree, "2026-02-10");
    expect(fr).toContain("oubliable à partir du");
    // Trois états, trois phrases : trop récent, oubliable, date illisible.
    expect(phraseOubli(entree, "2026-06-01")).toBe("oubliable dès maintenant");
    const illisible = { retireeLe: "date inconnue", motif: "doublon", regle: (entree as never as { regle: unknown }).regle } as never;
    expect(phraseOubli(illisible, "2026-06-01")).toContain("illisible");
    expect(phraseEntree(entree)).toContain("retirée le 2026-01-05");

    setLangue("en");
    await attendreMutations();
    const en = phraseOubli(entree, "2026-02-10");
    expect(en).toContain("discardable from 2026-04-05");
    expect(en).not.toContain("oubliable");
    expect(phraseOubli(entree, "2026-06-01")).toBe("discardable now");
    expect(phraseOubli(illisible, "2026-06-01")).toContain("unreadable");
    expect(phraseEntree(entree)).toContain("removed on 2026-01-05");
  });

  it("registre et versions : les libellés de version se lisent dans la langue", async () => {
    const groupe = {
      code: "TVA", versions: [{ effectiveFrom: "2026-01-01", rate: 20 }],
      enVigueur: { effectiveFrom: "2026-01-01", rate: 20 }, doublons: ["2026-01-01"],
    } as never;
    expect(phraseGroupe(groupe, "2026-06-01")).toContain("1 version · en vigueur au 2026-06-01 : 20 % depuis le 2026-01-01");
    expect(phraseDoublons(groupe)).toContain("Deux versions portent la même date d'effet (2026-01-01)");
    expect(libelleVersion({ effectiveFrom: "2026-01-01", rate: 20, verified: true } as never)).toBe("au 2026-01-01 · 20 % · vérifiée");

    setLangue("en");
    await attendreMutations();
    expect(phraseGroupe(groupe, "2026-06-01")).toContain("in force on 2026-06-01: 20 % since 2026-01-01");
    expect(phraseDoublons(groupe)).toContain("Two versions carry the same effective date");
    expect(libelleVersion({ effectiveFrom: "2026-01-01", rate: 20, verified: true } as never)).toBe("on 2026-01-01 · 20 % · verified");
  });

  it("ce qui part au journal garde son mot : le délettrage et l'oubli tracés", async () => {
    // P195 : une trace ne réécrit pas son passé. Ces deux phrases sont écrites
    // dans le journal — elles restent françaises même quand l'écran est anglais.
    setLangue("en");
    await attendreMutations();
    expect(phraseDelettragePartiel("ABC", 100, 50)).toBe("lettrage ABC : 100 FCFA retirés, 50 FCFA restent lettrés");
    expect(phraseOubliTrace(
      { retireeLe: "2026-01-05T00:00:00.000Z", motif: "doublon", regle: { code: "TVA", rate: 20, effectiveFrom: "2026-01-01" } } as never,
      "nettoyage",
    )).toContain("oubliée de la corbeille");
  });
});
