import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getDB, resetDB, attendreMutations } from "../store";
import { enregistrerVersionRegle } from "../actions";
import { estDateEffetValide, libelleDateEffet } from "../dateEffet";
import { resolveTaxRule, profileOfCompany } from "../taxRegime";

const sleep = () => attendreMutations();
const lire = (p: string) => readFileSync(p, "utf8");
/**
 * P179 — la date ne se pose plus par un geste à part : elle s'enregistre avec
 * le taux. Ces cas restent des cas de **date** (le taux ne bouge pas), donc la
 * date se corrige sur place et la trace reste `TAX_RULE_DATE`.
 */
const dater = (id: string, date: string | null) => {
  const r = getDB().taxRules.find((x) => x.id === id);
  return enregistrerVersionRegle(id, { taux: r ? r.rate : 0, dateEffet: date, verifie: r ? r.verified : false });
};

/**
 * P177 — une règle datée se voit et s'édite là où on la lit.
 *
 * La P172 faisait respecter `effectiveFrom` au calcul ; l'écran n'en montrait
 * rien et n'en écrivait rien, et le registre de démonstration n'en portait
 * aucune. Ce lot pose la main qui manquait — et refuse les dates qui n'existent
 * pas.
 */
describe("P177 — la date d'effet se pose à l'écran", () => {
  beforeEach(() => {
    resetDB();
  });

  it("une date d'effet est une date réelle, au format de la base", () => {
    expect(estDateEffetValide("2026-07-01")).toBe(true);
    expect(estDateEffetValide("2026-02-28")).toBe(true);
    expect(estDateEffetValide("2028-02-29")).toBe(true); // année bissextile
    expect(estDateEffetValide("2026-02-30")).toBe(false);
    expect(estDateEffetValide("2026-13-01")).toBe(false);
    expect(estDateEffetValide("2026-04-31")).toBe(false);
    expect(estDateEffetValide("01/07/2026")).toBe(false);
    expect(estDateEffetValide("1899-12-31")).toBe(false);
    expect(estDateEffetValide("")).toBe(false);
    expect(estDateEffetValide(null)).toBe(false);
  });

  it("le libellé dit la date, ou dit qu'il n'y en a pas", () => {
    expect(libelleDateEffet("2026-07-01")).toBe("en vigueur depuis le 2026-07-01");
    expect(libelleDateEffet(undefined)).toBe("aucune date — vaut sur toute période");
    expect(libelleDateEffet("pas une date")).toBe("aucune date — vaut sur toute période");
  });

  it("la démonstration porte ses dates d'effet : le registre n'est plus muet", () => {
    const regles = getDB().taxRules;
    expect(regles).toHaveLength(3);
    for (const r of regles) expect(estDateEffetValide(r.effectiveFrom)).toBe(true);
    // Et la règle reste celle qui calcule : la datation n'a rien déplacé.
    const res = resolveTaxRule(getDB().taxRules, "TVA", profileOfCompany(getDB().companies[0]!), Number(getDB().taxRules[0]!.version), "2026-12-31");
    expect(res.rule?.code).toBe("TVA");
    expect(res.rule?.rate).toBe(18);
    expect(res.message).not.toContain("écartée");
  });

  it("une règle inconnue est refusée, sans trace", async () => {
    const avant = getDB().auditLogs.length;
    const r = dater("regle-inexistante", "2026-07-01");
    await sleep();
    expect(r.ok).toBe(false);
    expect(r.error).toContain("Règle fiscale inconnue");
    expect(getDB().auditLogs.length).toBe(avant);
  });

  it("une date qui n'existe pas est refusée, et la règle ne bouge pas", async () => {
    const regle = getDB().taxRules[0]!;
    const avantDate = regle.effectiveFrom;
    const avant = getDB().auditLogs.length;
    const r = dater(regle.id, "2026-02-30");
    await sleep();
    expect(r.ok).toBe(false);
    expect(r.error).toContain("n'est pas une date réelle");
    expect(getDB().taxRules[0]!.effectiveFrom).toBe(avantDate);
    expect(getDB().auditLogs.length).toBe(avant);
  });

  it("poser une date l'écrit et la trace, avec l'avant et l'après", async () => {
    const regle = getDB().taxRules[0]!;
    const avantDate = regle.effectiveFrom!;
    expect(dater(regle.id, "2026-07-01").ok).toBe(true);
    await sleep();
    expect(getDB().taxRules[0]!.effectiveFrom).toBe("2026-07-01");
    const trace = getDB().auditLogs[0]!;
    expect(trace.action).toBe("TAX_RULE_DATE");
    expect(trace.entity).toBe("TaxRule");
    expect(trace.after).toBe(`${regle.code} — date d'effet : ${avantDate} → 2026-07-01`);
  });

  it("retirer la date se dit en clair (« aucune — toute période »)", async () => {
    const regle = getDB().taxRules[0]!;
    expect(dater(regle.id, null).ok).toBe(true);
    await sleep();
    expect(getDB().taxRules[0]!.effectiveFrom).toBeUndefined();
    expect(getDB().auditLogs[0]!.after).toBe(`${regle.code} — date d'effet : ${regle.effectiveFrom} → aucune (toute période)`);
  });

  it("reposer la même date ne trace rien", async () => {
    const regle = getDB().taxRules[0]!;
    const avant = getDB().auditLogs.length;
    expect(dater(regle.id, regle.effectiveFrom!).ok).toBe(true);
    await sleep();
    expect(getDB().auditLogs.length).toBe(avant);
  });

  it("une règle datée au 1er juillet ne vaut pas pour juin — la P172 le dit à l'écran", async () => {
    const regle = getDB().taxRules.find((r) => r.code === "TVA")!;
    dater(regle.id, "2026-07-01");
    await sleep();
    const profil = profileOfCompany(getDB().companies[0]!);
    const juin = resolveTaxRule(getDB().taxRules, "TVA", profil, 2026, "2026-06-30");
    expect(juin.message).toContain("Aucune règle n'est encore en vigueur");
    expect(juin.indicativeOnly).toBe(true);
    const juillet = resolveTaxRule(getDB().taxRules, "TVA", profil, 2026, "2026-07-31");
    expect(juillet.rule?.id).toBe(regle.id);
    // `indicativeOnly` reste vrai : le taux du seed n'est **pas vérifié** (section
    // 5 du registre) — ce n'est pas la date qui le rend indicatif.
    expect(juillet.message).not.toContain("Aucune règle n'est encore en vigueur");
  });

  it("une datation tardive ne recalcule aucune déclaration — mais change la lecture", async () => {
    const regle = getDB().taxRules.find((r) => r.code === "IS")!;
    const avant = getDB().taxDeclarations.map((d) => `${d.taxCode}:${d.periodLabel}:${d.amount}:${d.base}`);
    dater(regle.id, "2027-01-01");
    await sleep();
    // Les déclarations déjà générées sont figées : la date ne les retouche pas.
    expect(getDB().taxDeclarations.map((d) => `${d.taxCode}:${d.periodLabel}:${d.amount}:${d.base}`)).toEqual(avant);
    // En revanche, la lecture du moteur change : plus aucune règle IS en vigueur
    // au 31/12/2026, et elle le dit.
    const res = resolveTaxRule(getDB().taxRules, "IS", profileOfCompany(getDB().companies[0]!), 2026, "2026-12-31");
    expect(res.message).toContain("Aucune règle n'est encore en vigueur au 2026-12-31");
    expect(res.indicativeOnly).toBe(true);
  });

  it("l'écran pose la date, et le moteur réglementaire l'affiche", () => {
    const tax = lire("src/pages/Tax.tsx");
    expect(tax).toContain("enregistrerVersionRegle");
    expect(tax).toContain("Date d'effet de la règle ${rule.code}");
    expect(tax).toContain("Une déclaration déjà générée n&apos;est pas recalculée");
    const admin = lire("src/pages/AdminPages.tsx");
    expect(admin).toContain("libelleDateEffet(r.effectiveFrom)");
  });
});
