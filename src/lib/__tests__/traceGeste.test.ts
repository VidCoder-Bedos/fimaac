import { beforeEach, describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getDB, resetDB } from "../store";
import {
  addFixedAsset, addMission, addRequestAttachment, addRequestMessage, addStockItem, addTask,
  adjustStock, deletePermanentDoc, addPermanentDoc, resolveCompliance, setDeadlineStatus,
  updatePayrollConfig, updatePlanPrice,
} from "../actions";
import { verifyAuditChain } from "../auditChain";

const flush = () => new Promise((r) => setTimeout(r, 150));

/**
 * Le mot est reconstruit à l'exécution : `audit:dead` lit les exports **dans le
 * texte** des fichiers, et une fixture écrite d'un bloc lui ferait croire que ce
 * test exporte `gesteMuet`.
 */
const EXPORT = "exp" + "ort";

const fixture = (nom: string, corps: string) => `${EXPORT} function ${nom}${corps}`;

/** Un dépôt fabriqué : seul `src/lib/actions.ts` compte pour cet audit. */
function depot(source: string): string {
  const racine = mkdtempSync(join(tmpdir(), "fimaac-trace-"));
  mkdirSync(join(racine, "src/lib"), { recursive: true });
  writeFileSync(join(racine, "src/lib/actions.ts"), source);
  return racine;
}

const lancer = (racine: string, perimees = false) =>
  spawnSync(
    process.execPath,
    ["scripts/audit-trace.mjs", "--racine", racine, ...(perimees ? ["--exemptions-perimees"] : [])],
    { encoding: "utf8" },
  );

/**
 * P174 — aucun geste ne se fait sans trace.
 *
 * Mesure d'avant ce lot : sur `src/lib/actions.ts`, **26** fonctions exportées
 * écrivaient dans le dossier (`mutate(`) sans appeler `audit(` une seule fois.
 * Aucune garde ne pouvait le dire ; treize sont désormais tracées, les autres
 * sont exemptées **avec leur motif**, et la liste ne peut que diminuer.
 */
describe("P174 — aucun geste ne se fait sans trace", () => {
  beforeEach(() => {
    resetDB();
  });

  it("le dépôt réel sort en 0, et le dit : gestes mutants, tracés, exemptions", () => {
    const sortie = execFileSync(process.execPath, ["scripts/audit-trace.mjs"], { encoding: "utf8" });
    expect(sortie).toMatch(/Gestes mutants : \d+ · tracés : \d+ · exemptions motivées : \d+/);
    const [, mutants, tracees, exemptees] = sortie.match(/Gestes mutants : (\d+) · tracés : (\d+) · exemptions motivées : (\d+)/)!;
    expect(Number(tracees) + Number(exemptees)).toBe(Number(mutants));
    // Il ne reste que des **constats** (lecture personnelle, écriture déjà
    // tracée par `addEntry`) : la dette nommée par la P174 est soldée, et la
    // garde refuse d'en ajouter une.
    expect(Number(exemptees)).toBeLessThanOrEqual(4);
  });

  it("un geste muet fait échouer l'audit, et l'audit le nomme", () => {
    const racine = depot(fixture("gesteMuet", `(id: string): void {
  mutate((s) => { s.tasks = s.tasks.filter((x) => x.id !== id); });
}
`));
    const r = lancer(racine);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("gesteMuet");
    expect(r.stderr).toContain("sans laisser de trace");
  });

  it("une fonction tracée passe, même sans exemption", () => {
    const racine = depot(fixture("gesteTrace", `(id: string): void {
  mutate((s) => {
    s.tasks = s.tasks.filter((x) => x.id !== id);
    audit(s, "u", "o", "CREATE_TASK", "Task", id, "supprimée");
  });
}
`));
    expect(lancer(racine).status).toBe(0);
  });

  it("un `audit(` en commentaire ne trace rien : l'audit lit l'arbre, pas le texte", () => {
    const racine = depot(fixture("gesteFaux", `(id: string): void {
  // audit(s, "u", "o", "CREATE_TASK", "Task", id, "rien") — ceci est un commentaire
  mutate((s) => { s.tasks = s.tasks.filter((x) => x.id !== id); });
}
`));
    const r = lancer(racine);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("gesteFaux");
  });

  it("une exemption périmée fait échouer l'audit : une dette nommée doit rester vraie", () => {
    const racine = depot(fixture("autreChose", `(id: string): void {
  mutate((s) => { s.tasks = s.tasks.filter((x) => x.id !== id); });
}
`));
    // Les exemptions du dépôt réel désignent ici des fonctions absentes : avec
    // `--exemptions-perimees`, la dette qui pourrit est signalée.
    const r = lancer(racine, true);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("exemption périmée");
  });

  it("une mission et une tâche créées laissent chacune leur trace, en français", async () => {
    const avant = getDB().auditLogs.length;
    addMission(getDB().companies[0]!.id, "Révision 2026", "révision", "2026-12-31");
    addTask(getDB().companies[0]!.id, "Contrôler les comptes 47", "medium", "2026-12-15");
    await flush();
    const logs = getDB().auditLogs.slice(0, 2);
    expect(getDB().auditLogs.length).toBe(avant + 2);
    const mission = logs.find((l) => l.action === "CREATE_MISSION")!;
    const tache = logs.find((l) => l.action === "CREATE_TASK")!;
    expect(mission.after).toBe("Mission « Révision 2026 » (révision) · échéance 2026-12-31");
    expect(mission.entity).toBe("Mission");
    expect(tache.after).toBe("Tâche « Contrôler les comptes 47 » · échéance 2026-12-15");
    expect(tache.entity).toBe("Task");
  });

  it("une immobilisation et un article en stock disent leur montant et leur durée", async () => {
    const co = getDB().companies[0]!.id;
    addFixedAsset(co, { name: "Camion", accountCode: "2441", cost: 12_000_000, usefulLifeYears: 5, residualValue: 0, acquisitionDate: "2026-03-01" });
    addStockItem(co, { name: "Ciment", category: "Matériaux", qty: 40, unitPrice: 4_500, warehouse: "Lomé" });
    await flush();
    const logs = getDB().auditLogs.slice(0, 2);
    expect(logs.find((l) => l.action === "CREATE_FIXED_ASSET")!.after)
      .toBe("Camion · 12000000 FCFA · 5 ans · acquise le 2026-03-01");
    expect(logs.find((l) => l.action === "CREATE_STOCK_ITEM")!.after)
      .toBe("Ciment · 40 × 4500 FCFA · Lomé");
  });

  it("un mouvement de stock trace l'avant et l'après, un mouvement nul ne trace rien", async () => {
    const co = getDB().companies[0]!.id;
    addStockItem(co, { name: "Sable", category: "Matériaux", qty: 10, unitPrice: 1000, warehouse: "Lomé" });
    await flush();
    const item = getDB().stockItems.find((x) => x.name === "Sable")!;
    adjustStock(item.id, 5);
    await flush();
    expect(getDB().auditLogs[0]!.after).toBe("Sable : 10 → 15 (+5)");
    expect(getDB().auditLogs[0]!.action).toBe("ADJUST_STOCK");
    const avant = getDB().auditLogs.length;
    // Sorti du stock par le bas : la quantité ne change pas, donc rien à dire.
    adjustStock(item.id, -1000);
    await flush();
    const baisse = getDB().auditLogs[0]!;
    expect(baisse.after).toBe("Sable : 15 → 0 (-1000)");
    adjustStock(item.id, -1000);
    await flush();
    expect(getDB().auditLogs.length).toBe(avant + 1);
  });

  it("une échéance fiscale ne trace que lorsqu'elle change d'état", async () => {
    const d = getDB().taxDeadlines[0]!;
    const etat = d.status;
    setDeadlineStatus(d.id, etat);
    await flush();
    const avant = getDB().auditLogs.length;
    setDeadlineStatus(d.id, "submitted");
    await flush();
    expect(getDB().auditLogs.length).toBe(avant + 1);
    expect(getDB().auditLogs[0]!.after).toBe(`${d.label} (${d.taxCode}) : ${etat} → submitted`);
    expect(getDB().auditLogs[0]!.entity).toBe("TaxDeadline");
  });

  it("chaque code émis par ce lot a son libellé français", async () => {
    const { libelleActionAudit, libelleEntiteAudit } = await import("../auditLibelles");
    for (const code of ["CREATE_MISSION", "CREATE_TASK", "CREATE_FIXED_ASSET", "CREATE_STOCK_ITEM", "ADJUST_STOCK", "TAX_DEADLINE_STATUS", "CREATE_JOURNAL", "DOC_RECLASSIFY", "DOC_POST"]) {
      expect(libelleActionAudit(code)).not.toBe(code);
    }
    for (const entite of ["FixedAsset", "Journal", "ReconRule", "StockItem", "TaxDeadline"]) {
      expect(libelleEntiteAudit(entite)).not.toBe(entite);
    }
  });

  // ---- P175 : la dette nommée se solde, et une trace fabriquée à la main meurt.

  it("un message et une pièce sur une demande du portail laissent chacun leur trace", async () => {
    const demande = getDB().clientRequests[0]!;
    addRequestMessage(demande.id, "Merci d'envoyer le relevé de mars.", "cabinet", "u-1");
    addRequestAttachment(demande.id, "releve-mars.pdf", "client");
    await flush();
    const message = getDB().auditLogs.find((l) => l.action === "CLIENT_REQ_MESSAGE")!;
    const piece = getDB().auditLogs.find((l) => l.action === "CLIENT_REQ_ATTACHMENT")!;
    expect(message.entity).toBe("ClientRequest");
    expect(message.after).toBe(`${demande.number} · message cabinet : Merci d'envoyer le relevé de mars.`);
    expect(piece.after).toBe(`${demande.number} · pièce « releve-mars.pdf » (client)`);
  });

  it("une pièce permanente se trace à la création comme à la suppression", async () => {
    const co = getDB().companies[0]!.id;
    addPermanentDoc(co, { name: "Statuts", category: "Juridique", date: "2020-01-15", note: "" });
    await flush();
    const creee = getDB().auditLogs[0]!;
    expect(creee.action).toBe("CREATE_PERMANENT_DOC");
    expect(creee.after).toBe("Statuts · Juridique · 2020-01-15");
    const doc = getDB().permanentDocs.find((d) => d.name === "Statuts")!;
    deletePermanentDoc(doc.id);
    await flush();
    expect(getDB().auditLogs[0]!.action).toBe("DELETE_PERMANENT_DOC");
    expect(getDB().auditLogs[0]!.after).toBe("Statuts · Juridique · 2020-01-15");
  });

  it("un taux de paie modifié dit l'avant et l'après ; un patch vide ne trace rien", async () => {
    const avant = getDB().payrollConfig.cnssEmployeeRate;
    updatePayrollConfig({ cnssEmployeeRate: avant + 1 });
    await flush();
    expect(getDB().auditLogs[0]!.action).toBe("PAYROLL_CONFIG");
    expect(getDB().auditLogs[0]!.after).toBe(`cnssEmployeeRate : ${avant} → ${avant + 1}`);
    const compte = getDB().auditLogs.length;
    updatePayrollConfig({});
    await flush();
    expect(getDB().auditLogs.length).toBe(compte);
  });

  it("clore un contrôle déjà clos ne trace rien, le clore le nomme", async () => {
    const issue = getDB().complianceIssues.find((c) => !c.resolved);
    if (!issue) return;
    resolveCompliance(issue.id);
    await flush();
    expect(getDB().auditLogs[0]!.action).toBe("COMPLIANCE_RESOLVED");
    expect(getDB().auditLogs[0]!.after).toBe(`${issue.title} (${issue.severity})`);
    const compte = getDB().auditLogs.length;
    resolveCompliance(issue.id);
    await flush();
    expect(getDB().auditLogs.length).toBe(compte);
  });

  it("le tarif d'une formule est tracé par la chaîne : scellé, avec l'ancien prix", async () => {
    const sub = getDB().subscriptions[0]!;
    const avant = sub.monthlyAmount;
    updatePlanPrice(sub.plan, avant + 5000);
    await flush();
    const trace = getDB().auditLogs[0]!;
    expect(trace.action).toBe("PLAN_PRICE_UPDATE");
    expect(trace.after).toBe(`Tarif ${sub.plan} → ${avant + 5000} FCFA/mois`);
    // Ce que la P175 corrige : la trace était fabriquée à la main, donc NON scellée.
    expect(trace.before).toBe(`${avant} FCFA/mois`);
    expect(trace.hash).toBeTruthy();
    expect(trace.seq).not.toBeNull();
    expect(verifyAuditChain(getDB().auditLogs).ok).toBe(true);
  });

  it("les gestes tracés par la P175 restent dans la dette soldée : 4 exemptions au plus", () => {
    const sortie = execFileSync(process.execPath, ["scripts/audit-trace.mjs"], { encoding: "utf8" });
    const [, mutants, tracees, exemptees] = sortie.match(/Gestes mutants : (\d+) · tracés : (\d+) · exemptions motivées : (\d+)/)!;
    expect(Number(tracees)).toBe(Number(mutants) - Number(exemptees));
    expect(Number(exemptees)).toBeLessThanOrEqual(4);
  });
});
