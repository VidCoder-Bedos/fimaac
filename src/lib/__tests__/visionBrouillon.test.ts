import { beforeEach, describe, expect, it } from "vitest";
import { addDocument, creerBrouillonPiece, type BrouillonPieceInput } from "../actions";
import { attendreMutations, getDB, mutate, resetDB } from "../store";

async function setup(): Promise<BrouillonPieceInput> {
  const db = getDB();
  const company = db.companies[0];
  const admin = db.users.find((u) => u.role === "super_admin")!;
  const journal = db.journals.find((j) => j.companyId === company.id && j.type === "purchases")!;
  const period = db.periods.find((p) => p.companyId === company.id && p.status === "open")!;
  const supplier = db.tiers.find((t) => t.companyId === company.id && t.type === "supplier")!;
  const charge = db.accounts.find((a) => a.postable && a.code.startsWith("6"))!;
  const tva = db.accounts.find((a) => a.postable && a.code.startsWith("445"))!;
  const fournisseur = db.accounts.find((a) => a.postable && a.code.startsWith("401"))!;
  const docId = addDocument(company.id, { name: "achat.txt", size: 10, folder: "achat" });
  mutate((s) => { s.session.userId = admin.id; });
  await attendreMutations();
  return { docId, companyId: company.id, nature: "achat", date: period.startDate, journalId: journal.id, reference: "TEST-001", libelle: "Achat confirmé", ht: 250000, tva: 45000, ttc: 295000, compteCharge: charge.code, compteTva: tva.code, compteTiers: fournisseur.code, tierId: supplier.id };
}

describe("Brouillon de pièce explicite et sérialisé", () => {
  beforeEach(async () => { await attendreMutations(); resetDB(); });
  it("crée une seule écriture équilibrée, liée et non validée", async () => {
    const input = await setup();
    const [a, b] = await Promise.all([creerBrouillonPiece(input), creerBrouillonPiece(input)]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    const entry = getDB().entries.find((e) => e.id === (a.entryId || b.entryId))!;
    expect(entry.status).toBe("draft");
    expect(entry.lines.reduce((s, l) => s + l.debit, 0)).toBe(295000);
    expect(entry.lines.reduce((s, l) => s + l.credit, 0)).toBe(295000);
    expect(entry.sourceDocumentId).toBe(input.docId);
    expect(getDB().documents.find((d) => d.id === input.docId)?.linkedEntryId).toBe(entry.id);
    expect(getDB().documents.find((d) => d.id === input.docId)?.docStatus).not.toBe("comptabilise");
    expect(entry.lines.find((l) => l.accountId === input.compteTiers)?.thirdPartyId).toBe(input.tierId);
  });
  it("refuse montants incohérents, invalides, et comptes manquants", async () => {
    const input = await setup();
    for (const patch of [{ ttc: 1 }, { ht: Number.NaN }, { tva: -1 }, { compteCharge: "inexistant" }, { compteTva: "inexistant" }]) {
      expect((await creerBrouillonPiece({ ...input, ...patch })).ok).toBe(false);
    }
    expect(getDB().documents.find((d) => d.id === input.docId)?.linkedEntryId).toBeNull();
  });
  it("refuse journal étranger, période close, fournisseur étranger et référence dupliquée", async () => {
    const input = await setup();
    expect((await creerBrouillonPiece({ ...input, journalId: "autre" })).ok).toBe(false);
    expect((await creerBrouillonPiece({ ...input, tierId: "autre" })).ok).toBe(false);
    const existing = getDB().entries.find((e) => e.companyId === input.companyId && e.reference.trim())!;
    expect((await creerBrouillonPiece({ ...input, reference: existing.reference })).ok).toBe(false);
    mutate((s) => { const p = s.periods.find((x) => x.companyId === input.companyId && x.startDate === input.date)!; p.status = "closed"; });
    await attendreMutations();
    expect((await creerBrouillonPiece(input)).ok).toBe(false);
  });
  it("refuse les utilisateurs absents ou non autorisés", async () => {
    const input = await setup();
    mutate((s) => { s.session.userId = null; });
    await attendreMutations();
    expect((await creerBrouillonPiece(input)).ok).toBe(false);
  });
});

describe("Contrôles complémentaires du brouillon", () => {
  beforeEach(async () => { await attendreMutations(); resetDB(); });
  it("refuse des périodes chevauchantes au lieu de choisir arbitrairement", async () => {
    const input = await setup();
    mutate((s) => { const p = s.periods.find((x) => x.companyId === input.companyId && x.startDate === input.date)!; s.periods.push({ ...p, id: "overlap" }); });
    await attendreMutations();
    expect((await creerBrouillonPiece(input)).ok).toBe(false);
  });
  it("refuse une pièce archivée et une entreprise différente", async () => {
    const input = await setup();
    expect((await creerBrouillonPiece({ ...input, companyId: "autre" })).ok).toBe(false);
    mutate((s) => { s.documents.find((d) => d.id === input.docId)!.docStatus = "archive"; });
    await attendreMutations();
    expect((await creerBrouillonPiece(input)).ok).toBe(false);
  });
  it("accepte une TVA explicitement nulle sans inventer de ligne", async () => {
    const input = await setup();
    const result = await creerBrouillonPiece({ ...input, tva: 0, ttc: input.ht, compteTva: "" });
    expect(result.ok).toBe(true);
    expect(getDB().entries.find((e) => e.id === result.entryId)?.lines).toHaveLength(2);
  });
});


describe("Facture de vente manuelle", () => {
  beforeEach(async () => { await attendreMutations(); resetDB(); });
  it("crée un brouillon client équilibré sans comptabiliser un règlement", async () => {
    const achat = await setup();
    const db = getDB();
    const journal = db.journals.find((j) => j.companyId === achat.companyId && j.type === "sales")!;
    const client = db.tiers.find((t) => t.companyId === achat.companyId && t.type === "customer")!;
    const produit = db.accounts.find((a) => a.postable && a.code.startsWith("7"))!;
    const compteClient = db.accounts.find((a) => a.postable && a.code.startsWith("411"))!;
    const tva = db.accounts.find((a) => a.postable && a.code.startsWith("443"))!;
    const docId = addDocument(achat.companyId, { name: "vente.txt", size: 10, folder: "vente" });
    await attendreMutations();
    const input: BrouillonPieceInput = { ...achat, nature: "vente", docId, journalId: journal.id, tierId: client.id, compteCharge: produit.code, compteTva: tva.code, compteTiers: compteClient.code, reference: "VENTE-UNIQUE" };
    expect((await creerBrouillonPiece({ ...input, journalId: achat.journalId })).ok).toBe(false);
    expect((await creerBrouillonPiece({ ...input, tierId: achat.tierId })).ok).toBe(false);
    expect((await creerBrouillonPiece({ ...input, nature: "achat" })).ok).toBe(false);
    const result = await creerBrouillonPiece(input);
    expect(result.ok).toBe(true);
    const entry = getDB().entries.find((e) => e.id === result.entryId)!;
    expect(entry.status).toBe("draft");
    expect(entry.lines.find((l) => l.accountId === compteClient.code)).toMatchObject({ debit: 295000, credit: 0, thirdPartyId: client.id });
    expect(entry.lines.find((l) => l.accountId === produit.code)).toMatchObject({ debit: 0, credit: 250000 });
    expect(entry.lines.find((l) => l.accountId === tva.code)).toMatchObject({ debit: 0, credit: 45000 });
    expect(entry.lines.reduce((n, l) => n + l.debit - l.credit, 0)).toBe(0);
  });
});
