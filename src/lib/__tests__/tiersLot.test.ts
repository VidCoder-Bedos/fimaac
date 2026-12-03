/**
 * P139 — Une fiche tiers qui porte des écritures ne s'efface pas.
 *
 * Défaut mesuré avant ce lot, sur la démonstration : `deleteThirdParty("CLI001")`
 * laissait **10 lignes** pointant vers un tiers inexistant, l'écran « Tiers
 * incohérents » affichait alors « tiers inconnu du dossier », la balance âgée
 * perdait la fiche, le FEC perdait son `CompAuxNum` — et **aucune trace d'audit**
 * n'était écrite (2 → 2). Le bouton corbeille reposait sur une action qui ne
 * refusait rien.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ecrituresDuTiers, motifRefusSuppression, planifierSuppression } from "../suppressionTiers";
import { csvTiers, resumeSelectionTiers } from "../selectionTiers";
import { getDB, resetDB } from "../store";
import { seedDatabase } from "../seed";
import { addThirdParty, deleteThirdParties, deleteThirdParty } from "../actions";
import { incoherencesTiers } from "../thirdParties";
import { basculer, basculerPage, etatPage } from "../selection";
import type { ThirdParty } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const sleep = (ms = 30) => new Promise((r) => setTimeout(r, ms));

const tiers = [
  { id: "t1", code: "CLI001", name: "Client Un", type: "customer" },
  { id: "t2", code: "FOU001", name: "Fournisseur Un", type: "supplier" },
  { id: "t3", code: "CLI009", name: "Client Libre", type: "customer" },
] as unknown as ThirdParty[];

const ecriture = (number: string, tierIds: string[]) => ({
  id: `e-${number}`,
  number,
  lines: tierIds.map((thirdPartyId, i) => ({ id: `l-${number}-${i}`, accountId: "4111", thirdPartyId, debit: 0, credit: 0 })),
}) as never;

const ENTREES = [ecriture("VE-001", ["t1"]), ecriture("VE-002", ["t1", "t2"]), ecriture("VE-003", [])];

describe("P139 — ce qu'une fiche porte", () => {
  it("nomme les écritures, une fois chacune, dans l'ordre du journal", () => {
    expect(ecrituresDuTiers(ENTREES, "t1")).toEqual(["VE-001", "VE-002"]);
    expect(ecrituresDuTiers(ENTREES, "t2")).toEqual(["VE-002"]);
    expect(ecrituresDuTiers(ENTREES, "t3")).toEqual([]);
  });

  it("une fiche libre se supprime, une fiche utilisée non — et le refus dit quoi faire", () => {
    expect(motifRefusSuppression(ENTREES, tiers, "t3")).toBeNull();
    const motif = motifRefusSuppression(ENTREES, tiers, "t1")!;
    expect(motif).toContain("CLI001 : 2 écriture(s) sur 2 ligne(s)");
    expect(motif).toContain("VE-001, VE-002");
    expect(motif).toContain("Tiers › Lignes incohérentes");
  });

  it("une fiche déjà absente est un refus nommé, pas un silence", () => {
    expect(motifRefusSuppression(ENTREES, tiers, "t404")).toContain("fiche introuvable");
  });

  it("le lot garde l'ordre demandé, dédoublonne, et nomme chaque refus", () => {
    const plan = planifierSuppression(tiers, ENTREES, ["t3", "t1", "t3", "t404"]);
    expect(plan.supprimables).toEqual(["t3"]);
    expect(plan.refus.map((r) => r.code)).toEqual(["CLI001", "—"]);
    expect(plan.refus[0].motif).toContain("2 écriture(s)");
    expect(plan.refus[1].name).toBe("fiche inconnue");
  });
});

describe("P139 — les actions refusent, et tracent", () => {
  const dossier = () => {
    resetDB();
    seedDatabase();
    const db = getDB();
    const utilisee = db.tiers.find((t) => db.entries.some((e) => e.lines.some((l) => l.thirdPartyId === t.id)))!;
    const libre = db.tiers.find((t) => !db.entries.some((e) => e.lines.some((l) => l.thirdPartyId === t.id)));
    return { db, utilisee, libre };
  };

  it("supprimer une fiche qui porte des écritures est refusé, avec le compte des pièces", async () => {
    const { db, utilisee } = dossier();
    const avant = db.auditLogs.length;
    const r = deleteThirdParty(utilisee.id);
    await sleep();
    expect(r.ok).toBe(false);
    expect(r.error).toContain("Suppression impossible");
    expect(r.error).toContain("écriture(s)");
    expect(r.error).toContain(utilisee.code);
    expect(getDB().tiers.some((t) => t.id === utilisee.id)).toBe(true);
    expect(getDB().auditLogs.length).toBe(avant);
  });

  it("supprimer une fiche libre réussit et laisse une trace", async () => {
    const { db, libre } = dossier();
    let id = libre?.id;
    if (!id) {
      // Sur la démonstration, **toutes** les fiches portent des écritures : c'est
      // le cas qui rendait le défaut visible. On crée donc une fiche libre.
      addThirdParty(db.companies[0].id, { code: "CLI999", name: "Fiche sans écriture", type: "customer" });
      await sleep(60);
      id = getDB().tiers.find((t) => t.code === "CLI999")!.id;
    }
    const avant = getDB().auditLogs.length;
    const r = deleteThirdParty(id);
    await sleep(60);
    expect(r.ok).toBe(true);
    expect(getDB().tiers.some((t) => t.id === id)).toBe(false);
    expect(getDB().auditLogs.length).toBe(avant + 1);
    expect(getDB().auditLogs[0].action).toBe("DELETE_THIRD_PARTY");
  });

  it("le lot supprime les fiches libres, refuse les autres en les nommant", async () => {
    const { db, utilisee } = dossier();
    const company = db.companies[0];
    addThirdParty(company.id, { code: "LIB1", name: "Libre 1", type: "customer" });
    addThirdParty(company.id, { code: "LIB2", name: "Libre 2", type: "customer" });
    await sleep();
    const libres = getDB().tiers.filter((t) => t.code.startsWith("LIB")).map((t) => t.id);
    expect(libres).toHaveLength(2);
    const r = deleteThirdParties([...libres, utilisee.id]);
    await sleep();
    expect(r.supprimes).toBe(2);
    expect(r.retires.sort()).toEqual([...libres].sort());
    expect(r.refus).toHaveLength(1);
    expect(r.refus[0].code).toBe(utilisee.code);
    expect(getDB().tiers.some((t) => t.id === utilisee.id)).toBe(true);
  });

  it("après refus, aucune ligne ne pointe vers une fiche absente", async () => {
    const { utilisee } = dossier();
    deleteThirdParty(utilisee.id);
    deleteThirdParties([utilisee.id]);
    await sleep();
    const d2 = getDB();
    const orphelines = d2.entries.flatMap((e) => e.lines).filter((l) => l.thirdPartyId && !d2.tiers.some((t) => t.id === l.thirdPartyId));
    expect(orphelines).toEqual([]);
    expect(incoherencesTiers(orphelines.map((l) => ({ accountId: l.accountId, tierId: l.thirdPartyId })), d2.tiers)).toEqual([]);
  });

  it("un lot vide ne fait rien et n'écrit rien", async () => {
    const { db } = dossier();
    expect(db.tiers.length).toBeGreaterThan(0);
    const avant = db.auditLogs.length;
    expect(deleteThirdParties([])).toEqual({ supprimes: 0, retires: [], refus: [] });
    await sleep();
    expect(getDB().auditLogs.length).toBe(avant);
  });
});

describe("P139 — ce que la sélection pèse", () => {
  const L = (id: string, type: "customer" | "supplier", solde: number) => ({
    id, code: id, name: `Fiche ${id}`, type, collective: type === "customer" ? "4111" : "4011",
    nif: "", pays: "Togo", paymentTerms: "30 jours", creditLimit: 0, solde,
  });

  it("compte clients et fournisseurs, et n'additionne que les fiches affichées", () => {
    const lignes = [L("a", "customer", 1000), L("b", "supplier", -400), L("c", "customer", 50)];
    const r = resumeSelectionTiers(new Set(["a", "b", "c"]), lignes, ["a", "b"]);
    expect(r).toEqual({ total: 3, affiches: 2, clients: 1, fournisseurs: 1, solde: 600 });
  });

  it("une sélection vide ne pèse rien", () => {
    expect(resumeSelectionTiers(new Set(), [L("a", "customer", 10)], ["a"]))
      .toEqual({ total: 0, affiches: 0, clients: 0, fournisseurs: 0, solde: 0 });
  });

  it("les mêmes règles que le journal et la balance (P96/P123)", () => {
    let sel = basculer(new Set<string>(), "a");
    expect(etatPage(sel, ["a", "b"])).toBe("partielle");
    sel = basculerPage(sel, ["a", "b"]);
    expect(etatPage(sel, ["a", "b"])).toBe("toutes");
  });
});

describe("P139 — le CSV des fiches", () => {
  const ligne = {
    id: "t1", code: "CLI001", name: "Client Un", type: "customer" as const, collective: "4111",
    nif: "1234567", pays: "Togo", paymentTerms: "30 jours", creditLimit: 500000, solde: -12500,
  };

  it("l'en-tête est celui du dépôt (séparateur « ; », tout entre guillemets)", () => {
    expect(csvTiers([]).split("\n")[0]).toBe('"Code";"Nom";"Type";"Collectif";"NIF";"Pays";"Conditions";"Plafond crédit";"Solde"');
    expect(csvTiers([]).split("\n")).toHaveLength(1);
  });

  it("une ligne par fiche, type lisible, guillemets échappés", () => {
    const csv = csvTiers([{ ...ligne, name: 'Client "Un"' }]);
    expect(csv.split("\n")[1]).toBe('"CLI001";"Client ""Un""";"Client";"4111";"1234567";"Togo";"30 jours";"500000";"-12500"');
  });
});

describe("P139 — l'écran des tiers passe par cette sélection (garde de source)", () => {
  const source = lire("src/pages/Accounting.tsx");

  it("les cases existent, nommées, et l'en-tête est indéterminé entre deux", () => {
    expect(source).toContain('aria-label="Sélectionner tous les tiers affichés"');
    expect(source).toContain("aria-label={`Sélectionner le tiers ${t.name}`}");
    expect(source).toContain("enteteSelRef.current.indeterminate = etatEntete === \"partielle\";");
    expect(source).toContain("setSel(basculerPage(sel, idsAffiches))");
    expect(source).toContain("setSel(basculer(sel, t.id))");
  });

  it("Échap efface la sélection", () => {
    expect(source).toContain('if (e.key === "Escape") setSel(new Set());');
  });

  it("les deux lots existent, et la suppression passe par l'action qui refuse", () => {
    expect(source).toContain("const exporterSelection = () => {");
    expect(source).toContain("csvTiers(lignes)");
    expect(source).toContain("const { supprimes, retires, refus } = deleteThirdParties(ids);");
    expect(source).toContain("Supprimer la sélection");
    expect(source).toContain("Exporter la sélection");
    // Le bouton de ligne affiche le refus au lieu de l'avaler.
    expect(source).toContain("const r = deleteThirdParty(t.id);");
    expect(source).toContain("else toastError(r.error ?? \"Suppression impossible.\");");
  });

  it("la barre dit ce qui est hors vue et ce qu'elle emporte", () => {
    expect(source).toContain("${resumeSel.affiches} affichée(s) seulement");
    expect(source).toContain("solde {fcfa(resumeSel.solde)}");
  });
});
