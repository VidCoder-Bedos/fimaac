import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getDB, resetDB, attendreMutations } from "../store";
import { letterLines, unletterMontant } from "../actions";
import { phraseDelettragePartiel, verdictDelettragePartiel } from "../delettragePartiel";
import { montantLettre, montantOuvert } from "../lettragePartiel";

const sleep = () => attendreMutations();
const lire = (p: string) => readFileSync(p, "utf8");

/**
 * Une ligne telle que la démonstration en porte déjà : validée, dans une période
 * ouverte, seule sur sa ligne — c'est sur elle qu'on lettre et qu'on délettre.
 */
function ligneDemo(n = 0) {
  const db = getDB();
  const entree = db.entries.find((e) => e.status === "validated" && e.lines.length >= 1)!;
  return { entryId: entree.id, lineId: entree.lines[n]!.id, montant: Math.abs(entree.lines[n]!.debit - entree.lines[n]!.credit) };
}
const lireLigne = (entryId: string, lineId: string) =>
  getDB().entries.find((e) => e.id === entryId)!.lines.find((l) => l.id === lineId)!;

/**
 * P186 — un délettrage peut retirer un montant, pas tout le code.
 *
 * La P150 apprit à lettrer 60 000 sur une facture de 100 000 ; le geste inverse
 * n'existait pas : `unletterLines` retire le code de toutes ses lignes, en
 * entier. Ramener un règlement de 60 000 à 40 000 obligeait donc à délettrer
 * tout puis à relettrer, et le journal perdait la nuance.
 */
describe("P186 — le délettrage partiel", () => {
  beforeEach(() => {
    resetDB();
  });

  it("le verdict refuse une ligne non lettrée, un montant nul ou plus grand que le lettrage", () => {
    expect(verdictDelettragePartiel({ debit: 100, letter: null }, 10).error).toContain("n'est pas lettrée");
    const ligne = { debit: 100, credit: 0, letter: "A", letteredAmount: 60 };
    expect(verdictDelettragePartiel(ligne, 0).error).toContain("n'est pas un montant positif");
    expect(verdictDelettragePartiel(ligne, -5).error).toContain("n'est pas un montant positif");
    expect(verdictDelettragePartiel(ligne, 70).error).toContain("70 FCFA demandés, 60 FCFA lettrés");
    expect(verdictDelettragePartiel(ligne, Number.NaN).ok).toBe(false);
  });

  it("un retrait partiel laisse un reste, un retrait total rend la ligne ouverte", () => {
    const ligne = { debit: 100_000, credit: 0, letter: "A", letteredAmount: 60_000 };
    expect(verdictDelettragePartiel(ligne, 20_000)).toEqual({ ok: true, restant: 40_000, retireTout: false });
    expect(verdictDelettragePartiel(ligne, 60_000)).toEqual({ ok: true, restant: 0, retireTout: true });
  });

  it("la phrase du journal dit le retiré et le restant", () => {
    expect(phraseDelettragePartiel("A", 20_000, 40_000)).toBe("lettrage A : 20000 FCFA retirés, 40000 FCFA restent lettrés");
    expect(phraseDelettragePartiel("A", 60_000, 0)).toBe("lettrage A : 60000 FCFA retirés — la ligne redevient ouverte");
  });

  it("retirer un montant d'un lettrage partiel laisse le reste lettré", async () => {
    const { entryId, lineId, montant } = ligneDemo();
    const lettre = Math.floor(montant / 2);
    expect(letterLines([{ entryId, lineId, montant: lettre }], "A").ok).toBe(true);
    await sleep();
    expect(montantLettre(lireLigne(entryId, lineId))).toBe(lettre);

    const retire = Math.floor(lettre / 3);
    expect(unletterMontant(entryId, lineId, retire, "règlement ramené")).toEqual({ ok: true });
    await sleep();
    const apres = lireLigne(entryId, lineId);
    expect(apres.letter).toBe("A");
    expect(montantLettre(apres)).toBe(lettre - retire);
    // La ligne reste ouverte de son reste, comme le veut la P150.
    expect(montantOuvert(apres)).toBe(montant - (lettre - retire));
  });

  it("retirer tout le montant lettré rend la ligne ouverte, code compris", async () => {
    const { entryId, lineId, montant } = ligneDemo();
    const lettre = Math.floor(montant / 2);
    letterLines([{ entryId, lineId, montant: lettre }], "B");
    await sleep();
    expect(unletterMontant(entryId, lineId, lettre, "annulation du règlement")).toEqual({ ok: true });
    await sleep();
    const ligne = lireLigne(entryId, lineId);
    expect(ligne.letter).toBeNull();
    expect(ligne.letteredAmount).toBeNull();
    expect(montantOuvert(ligne)).toBe(montant);
  });

  it("le retrait laisse une trace lisible, avec le motif et la ligne", async () => {
    const { entryId, lineId, montant } = ligneDemo();
    const lettre = Math.floor(montant / 2);
    letterLines([{ entryId, lineId, montant: lettre }], "C");
    await sleep();
    const retire = Math.floor(lettre / 3);
    unletterMontant(entryId, lineId, retire, "règlement ramené");
    await sleep();
    const trace = getDB().auditLogs[0]!;
    expect(trace.action).toBe("UNLETTER");
    expect(trace.entityId).toBe("C");
    expect(trace.after).toContain(`lettrage C : ${retire} FCFA retirés, ${lettre - retire} FCFA restent lettrés`);
    expect(trace.after).toContain("motif : règlement ramené");
    expect(trace.after).toContain(`lignes: ${entryId}:${lineId}`);
  });

  it("les refus ne touchent ni la ligne ni le journal", async () => {
    const { entryId, lineId, montant } = ligneDemo();
    const lettre = Math.floor(montant / 2);
    letterLines([{ entryId, lineId, montant: lettre }], "D");
    await sleep();
    const avantTrace = getDB().auditLogs.length;
    expect(unletterMontant(entryId, lineId, 1, "ab").error).toContain("au moins 3 caractères");
    expect(unletterMontant(entryId, lineId, lettre + 1, "trop").error).toContain("on ne retire pas plus qu'il n'y a");
    expect(unletterMontant("ecriture-inconnue", "ligne-inconnue", 10, "test").error).toContain("introuvable");
    await sleep();
    expect(montantLettre(lireLigne(entryId, lineId))).toBe(lettre);
    expect(getDB().auditLogs.length).toBe(avantTrace);
  });

  it("l'écran offre le retrait sur chaque ligne lettrée, avec montant et motif", () => {
    const page = lire("src/pages/Accounting.tsx");
    expect(page).toContain("Retirer un montant du lettrage");
    expect(page).toContain("Retirer un montant du lettrage de la ligne");
    expect(page).toContain("unletterMontant(retraitPartiel.entryId");
    expect(page).toContain("Montant à retirer du lettrage");
    expect(page).toContain("Motif du retrait partiel");
  });
});
