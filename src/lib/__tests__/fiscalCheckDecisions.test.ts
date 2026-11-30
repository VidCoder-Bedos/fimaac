/**
 * P52 — le suivi des écarts fiscaux : « justifié » ou « corrigé ».
 *
 * Un écart constaté ne s'efface pas parce qu'on l'a commenté. La décision est
 * une trace (note obligatoire, auteur, horodatage, audit) posée **à côté** du
 * montant, jamais à la place : une décision « corrigé » dont l'écart persiste
 * redevient critique et se signale comme obsolète.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { seedDatabase } from "../seed";
import { getDB, resetDB, mutate } from "../store";
import { COLLECTION_KEYS, DB_VERSION } from "../store";
import { applyDecisions, fiscalChecksPourDossier, isCheckResolved, runCabinetFiscalChecks } from "../fiscalCoherence";
import { decideFiscalCheck, resetFiscalCheckDecision, fiscalCheckDecisionsFor, generateTvaDeclaration } from "../actions";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const lire = (rel: string) => readFileSync(join(resolve(__dirname, "../../.."), rel), "utf8");

const sleep = (ms = 120) => new Promise((r) => setTimeout(r, ms));
const YEAR = new Date().getFullYear();
const EXERCICE = String(YEAR);

function dossierDe(companyIndex = 0) {
  const db = getDB();
  const c = db.companies[companyIndex];
  return {
    company: { id: c.id, name: c.tradeName || c.name, tvaPeriodicity: c.tvaPeriodicity },
    entries: db.entries.filter((e) => e.companyId === c.id),
    accounts: db.accounts,
    declarations: db.taxDeclarations.filter((d) => d.companyId === c.id),
    taxAdjustments: db.taxAdjustments.filter((a) => a.companyId === c.id),
    tvaRate: db.taxRules.find((r) => r.code === "TVA")?.rate ?? 18,
    exercise: EXERCICE,
    decisions: db.fiscalCheckDecisions.filter((d) => d.companyId === c.id && d.exercise === EXERCICE),
  };
}

const cid = () => getDB().companies[0].id;

describe("décisions sur les contrôles fiscaux (P52)", () => {
  beforeEach(() => {
    resetDB();
    seedDatabase();
  });

  it("refuse une note vide : un écart ne se clôt pas sans motif", async () => {
    const r = decideFiscalCheck(cid(), "tva-somme", EXERCICE, { status: "justifie", note: "   " });
    expect(r.ok).toBe(false);
    expect(r.error).toContain("note est obligatoire");
    await sleep(60);
    expect(getDB().fiscalCheckDecisions).toHaveLength(0);
  });

  it("enregistre statut, note, auteur et horodatage, et scelle une trace d'audit", async () => {
    decideFiscalCheck(cid(), "tva-somme", EXERCICE, { status: "justifie", note: "Déclaration de démonstration du seed, hors période contrôlée" });
    await sleep(120);

    const db = getDB();
    expect(db.fiscalCheckDecisions).toHaveLength(1);
    const d = db.fiscalCheckDecisions[0];
    expect(d).toMatchObject({ checkId: "tva-somme", exercise: EXERCICE, status: "justifie" });
    expect(d.note).toContain("démonstration");
    expect(d.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(typeof d.authorId).toBe("string");
    const trace = db.auditLogs.find((l) => l.action === "FISCAL_CHECK_DECISION");
    expect(trace).toBeTruthy();
    expect(trace!.after).toContain("Justifié");
  });

  it("sort l'écart justifié des critiques, sans jamais retoucher les montants", async () => {
    const avant = fiscalChecksPourDossier(dossierDe());
    const ecart = avant.checks.find((c) => c.id === "tva-somme")!;
    expect(ecart.status).toBe("critical");
    expect(ecart.expected).toBe(2_473_332);
    expect(ecart.actual).toBe(90_000);

    decideFiscalCheck(cid(), "tva-somme", EXERCICE, { status: "justifie", note: "Déclaration de démonstration à retirer par le client" });
    await sleep(140);

    const apres = fiscalChecksPourDossier(dossierDe());
    const traite = apres.checks.find((c) => c.id === "tva-somme")!;
    // Montants intacts : seule la décision est ajoutée.
    expect(traite.expected).toBe(2_473_332);
    expect(traite.actual).toBe(90_000);
    expect(traite.diff).toBe(-2_383_332);
    expect(traite.status).toBe("critical");
    expect(traite.decision).toMatchObject({ status: "justifie", stale: false });
    expect(apres.traites).toBe(1);
    expect(apres.criticals).toBe(avant.criticals - 1);
    expect(isCheckResolved(traite)).toBe(true);
  });

  it("ne blanchit pas un « corrigé » quand l'écart est toujours là", async () => {
    decideFiscalCheck(cid(), "tva-somme", EXERCICE, { status: "corrige", note: "Déclaration de mars redressée à 2 473 332" });
    await sleep(140);

    const summary = fiscalChecksPourDossier(dossierDe());
    const c = summary.checks.find((x) => x.id === "tva-somme")!;
    expect(c.decision!.stale).toBe(true);
    expect(isCheckResolved(c)).toBe(false);
    expect(summary.traites).toBe(0);
    expect(summary.criticals).toBeGreaterThan(0);
    expect(summary.status).toBe("critical");
    // Le constat reste celui du grand livre, pas celui de la note.
    expect(c.actual).toBe(90_000);
  });

  it("admet un « corrigé » quand la correction a réellement eu lieu", async () => {
    // On corrige la donnée : la déclaration de démonstration est remplacée par
    // la déclaration complète de l'exercice, puis on enregistre la décision.
    mutate((s) => { s.taxDeclarations = s.taxDeclarations.filter((d) => d.taxCode !== "TVA"); });
    await sleep(80);
    for (let m = 0; m < 12; m++) {
      generateTvaDeclaration(cid(), { year: YEAR, month: m });
      await sleep(40);
    }
    await sleep(120);
    decideFiscalCheck(cid(), "tva-somme", EXERCICE, { status: "corrige", note: "Les 12 déclarations ont été régénérées depuis le grand livre" });
    await sleep(140);

    const summary = fiscalChecksPourDossier(dossierDe());
    const c = summary.checks.find((x) => x.id === "tva-somme")!;
    expect(c.status).toBe("ok");
    expect(c.decision!.stale).toBe(false);
    expect(isCheckResolved(c)).toBe(true);
    expect(summary.traites).toBe(1);
  });

  it("garde une seule décision par contrôle : la dernière gagne", async () => {
    decideFiscalCheck(cid(), "tva-somme", EXERCICE, { status: "justifie", note: "Premier motif avancé" });
    await sleep(100);
    decideFiscalCheck(cid(), "tva-somme", EXERCICE, { status: "corrige", note: "Finalement corrigée côté déclaration" });
    await sleep(140);

    const list = fiscalCheckDecisionsFor(getDB().fiscalCheckDecisions, cid(), EXERCICE);
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe("corrige");
    expect(list[0].note).toContain("Finalement");
  });

  it("retire une décision : l'écart redevient à traiter", async () => {
    decideFiscalCheck(cid(), "tva-somme", EXERCICE, { status: "justifie", note: "Motif provisoire du cabinet" });
    await sleep(120);
    expect(fiscalChecksPourDossier(dossierDe()).traites).toBe(1);

    resetFiscalCheckDecision(cid(), "tva-somme", EXERCICE);
    await sleep(140);
    const summary = fiscalChecksPourDossier(dossierDe());
    expect(summary.traites).toBe(0);
    expect(summary.checks.find((c) => c.id === "tva-somme")!.decision).toBeUndefined();
    expect(getDB().auditLogs.some((l) => l.action === "FISCAL_CHECK_DECISION_RESET")).toBe(true);
  });

  it("ne fait pas fuiter une décision d'un exercice sur un autre", async () => {
    decideFiscalCheck(cid(), "tva-somme", EXERCICE, { status: "justifie", note: "Motif propre à l'exercice courant" });
    await sleep(120);

    const autre = fiscalChecksPourDossier({ ...dossierDe(), exercise: String(YEAR - 1), decisions: getDB().fiscalCheckDecisions.filter((d) => d.exercise === String(YEAR - 1)) });
    expect(autre.checks.every((c) => c.decision === undefined)).toBe(true);
    expect(autre.traites).toBe(0);
  });

  it("applique les décisions sans en inventer pour les contrôles non concernés", () => {
    const summary = fiscalChecksPourDossier(dossierDe());
    const avec = applyDecisions(summary.checks, [{
      id: "x", companyId: cid(), checkId: "tva-somme", exercise: EXERCICE,
      status: "justifie", note: "Note de test suffisante", authorId: "u1", updatedAt: "2026-11-28T10:00:00.000Z",
    }]);
    expect(avec.filter((c) => c.decision)).toHaveLength(1);
    expect(avec.find((c) => c.id === "tva-somme")!.decision!.updatedAt).toBe("2026-11-28T10:00:00.000Z");
  });
});

describe("suivi des écarts dans la vue cabinet (P52)", () => {
  beforeEach(() => {
    resetDB();
    seedDatabase();
  });

  it("retire des points à traiter l'écart justifié et compte le dossier comme traité", async () => {
    const avant = runCabinetFiscalChecks([dossierDe()])[0];
    expect(avant.points.some((p) => p.id === "tva-somme")).toBe(true);
    expect(avant.summary.traites).toBe(0);

    decideFiscalCheck(cid(), "tva-somme", EXERCICE, { status: "justifie", note: "Pièce fournie par le client, écart assumé" });
    await sleep(140);

    const apres = runCabinetFiscalChecks([dossierDe()])[0];
    expect(apres.points.some((p) => p.id === "tva-somme")).toBe(false);
    expect(apres.summary.traites).toBe(1);
    // Conséquence chiffrée : la ligne critique du contrôle disparaît du total.
    expect(apres.summary.criticals).toBe(avant.summary.criticals - 1);
  });

  it("laisse le dossier critique quand le « corrigé » n'a rien corrigé", async () => {
    const avant = runCabinetFiscalChecks([dossierDe()])[0];
    decideFiscalCheck(cid(), "tva-somme", EXERCICE, { status: "corrige", note: "Correction annoncée mais non constatée" });
    await sleep(140);

    const apres = runCabinetFiscalChecks([dossierDe()])[0];
    expect(apres.summary.criticals).toBe(avant.summary.criticals);
    expect(apres.summary.traites).toBe(0);
    const point = apres.points.find((p) => p.id === "tva-somme")!;
    expect(point.decision!.stale).toBe(true);
  });

  it("expose la collection dans le store et la version de base incrémentée", () => {
    expect(COLLECTION_KEYS).toContain("fiscalCheckDecisions");
    // La version ne fait que croître : ce test vérifie qu'elle a bien été
    // incrémentée à la P52, pas qu'elle s'est arrêtée là (P66 l'a portée à 8).
    expect(DB_VERSION).toBeGreaterThanOrEqual(7);
    expect(Array.isArray(getDB().fiscalCheckDecisions)).toBe(true);
  });
});

/**
 * P91 — une seule lecture des décisions, pour les deux écrans.
 *
 * `Financials` et `Tax` refiltraient le même tableau à la main, chacun sa copie,
 * pendant que `fiscalCheckDecisionsFor` — la troisième copie — n'était appelée
 * que par ce fichier de test. Elle devient la lecture unique.
 */
describe("P91 — une seule lecture des décisions de contrôle fiscal", () => {
  it("les deux écrans passent par le sélecteur", () => {
    for (const page of ["src/pages/Financials.tsx", "src/pages/Tax.tsx"]) {
      const src = lire(page);
      expect(src, page).toContain("fiscalCheckDecisionsFor(");
      expect(src, `${page} refiltre à la main`).not.toContain("db.fiscalCheckDecisions.filter(");
    }
  });
});
