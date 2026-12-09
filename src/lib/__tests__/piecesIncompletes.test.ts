/**
 * P109 — Une pièce incomplète se demande.
 *
 * La P106 a nommé le manque (« Il manque le montant — à saisir à la main ») et
 * le registre a gardé le reste : « `incomplet` n'a pas d'action en lot
 * (demander les montants manquants aux clients) ». Le cabinet avait l'outil de
 * demande de pièces (P29) et le verdict ; il manquait le pont.
 *
 * Règles verrouillées : la demande se construit **à partir des champs
 * réellement absents**, la période suit les pièces (pas la date du jour),
 * l'échéance est à sept jours, et sans pièce incomplète il n'y a **rien** à
 * envoyer.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { piecesIncompletes, projetDeDemande, resumeManques } from "../piecesIncompletes";
import { seedDatabase } from "../seed";
import type { DocumentItem } from "../types";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const champ = (status: string, confidence: number) => ({ status, confidence });

/** Pièce de test : lisibilité minimale, ce que l'extracteur écrirait. */
const piece = (name: string, readability: Record<string, { status: string; confidence: number }>, extra: Partial<DocumentItem> = {}) =>
  ({ id: name, name, folder: "achat", exercise: "2026", month: 2, extraction: { readability, fields: {}, ocrSimulated: true, confidence: 80 }, ...extra }) as unknown as DocumentItem;

/** Numéro lu, montant **et** date absents : le cas de la P106. */
const INCOMPLETE_MONTANT = piece("FF-001.csv", { numero: champ("read", 90) });
const COMPLETE = piece("FAC-002.csv", { date: champ("read", 90), ht: champ("read", 90), ttc: champ("read", 90) }, { id: "b" });

describe("P109 > quelles pièces se demandent", () => {
  it("une pièce sans montant ni date est incomplète ; une pièce complète ne l'est pas", () => {
    const liste = piecesIncompletes([INCOMPLETE_MONTANT, COMPLETE]);
    expect(liste).toHaveLength(1);
    expect(liste[0].doc.name).toBe("FF-001.csv");
    expect(liste[0].manque).toEqual(["le montant", "la date"]);
  });

  it("une pièce sans extraction n'est pas « incomplète » : elle n'a pas été lue", () => {
    const sansLecture = { id: "c", name: "SCAN.jpg", companyId: "x", extraction: null } as unknown as DocumentItem;
    expect(piecesIncompletes([sansLecture])).toHaveLength(0);
  });

  it("un montant seulement « à confirmer » ne se demande pas : la valeur existe", () => {
    const àConfirmer = piece("FF-003.csv", { date: champ("read", 90), ht: champ("uncertain", 45) });
    expect(piecesIncompletes([àConfirmer])).toHaveLength(0);
  });

  it("une pièce entièrement illisible n'est pas réclamée au client", () => {
    // Le service OCR externe est en cause, pas la pièce fournie : la sortir de
    // la demande évite d'accuser le client d'un fichier que la machine n'ouvre pas.
    const scan = piece("SCAN.jpg", { date: champ("unreadable", 0), ht: champ("unreadable", 0), numero: champ("unreadable", 0) }, { id: "s" });
    expect(piecesIncompletes([scan])).toHaveLength(0);
    expect(piecesIncompletes([scan, INCOMPLETE_MONTANT])).toHaveLength(1);
  });

  it("le résumé compte par famille de manque", () => {
    const deux = [INCOMPLETE_MONTANT, piece("FF-002.csv", { numero: champ("read", 90) }, { id: "d" })];
    expect(resumeManques(piecesIncompletes(deux))).toBe("2 pièce(s) — le montant × 2, la date × 2");
    expect(resumeManques(piecesIncompletes(deux), "en")).toBe("2 document(s) — the amount × 2, the date × 2");
    expect(resumeManques(piecesIncompletes(deux), "de" as never)).toBe(resumeManques(piecesIncompletes(deux)));
    expect(resumeManques([], "en")).toBeNull();
    expect(resumeManques([])).toBeNull();
  });
});

describe("P109 > le projet de demande", () => {
  const pieces = piecesIncompletes([INCOMPLETE_MONTANT, piece("FF-002.csv", { numero: champ("read", 90) }, { id: "d", month: 2 })]);
  const depuis = new Date("2026-03-04T10:00:00Z");
  const projet = projetDeDemande(pieces, depuis)!;

  it("la période vient des pièces, pas de la date du jour", () => {
    expect(projet.periode).toBe("février 2026");
    expect(projet.objet).toBe("Compléments de pièces — février 2026 (2)");
  });

  it("prépare le même projet en anglais sans changer les codes ni les dates", () => {
    const en = projetDeDemande(pieces, depuis, "en")!;
    expect(en.periode).toBe("February 2026");
    expect(en.objet).toBe("Missing document information — February 2026 (2)");
    expect(en.corps).toContain("missing the amount and the date");
    expect(en.corps).toContain("Hello,");
    expect(en.corps).toContain("To post the documents for February 2026");
    expect(en.corps).not.toContain("Bonjour,");
    expect(en.corps).toContain("FF-001.csv");
    expect([en.categorie, en.echeance, en.nombre]).toEqual([projet.categorie, projet.echeance, projet.nombre]);
  });

  it("l'échéance est à sept jours", () => {
    expect(projet.echeance).toBe("2026-03-11");
  });

  it("le corps nomme chaque pièce et ce qui lui manque, sans rien inventer", () => {
    expect(projet.corps).toContain("FF-001.csv");
    expect(projet.corps).toContain("FF-002.csv");
    expect(projet.corps).toContain("il manque le montant et la date");
    expect(projet.corps).toContain("février 2026");
    // Aucun montant, aucune date inventés : le corps ne contient pas de chiffres
    // de valeur (FCFA, « 1 180 000 ») — seulement la période et les manques.
    expect(projet.corps).not.toMatch(/\d{3}\s?\d{3}/);
  });

  it("rien à demander : aucun projet, donc aucune demande vide", () => {
    expect(projetDeDemande([], depuis)).toBeNull();
    expect(projetDeDemande(piecesIncompletes([COMPLETE]), depuis)).toBeNull();
  });

  it("deux mois différents : le mois le plus représenté porte la demande", () => {
    const melange = piecesIncompletes([
      INCOMPLETE_MONTANT, // février
      piece("FF-004.csv", { numero: champ("read", 90) }, { id: "e", month: 3 }),
      piece("FF-005.csv", { numero: champ("read", 90) }, { id: "f", month: 3 }),
    ]);
    expect(projetDeDemande(melange, depuis)!.periode).toBe("mars 2026");
  });
});

describe("P109 > la démonstration et l'écran", () => {
  const db = seedDatabase();
  const docs = db.documents.filter((d) => d.companyId === db.companies[0].id);

  it("la démo contient une pièce à réclamer, et elle produit une demande", () => {
    const pieces = piecesIncompletes(docs);
    expect(pieces).toHaveLength(1);
    expect(pieces[0].doc.name).toContain("Brico");
    const projet = projetDeDemande(pieces, new Date("2026-02-25T09:00:00Z"))!;
    expect(projet.corps).toContain("il manque le montant");
    expect(projet.periode).toContain("2026");
  });

  it("l'écran montre le bandeau, la confirmation et passe par le geste existant", () => {
    const src = lire("src/pages/Documents.tsx");
    expect(src).toContain("piecesIncompletes(filtered)");
    expect(src).toContain("projetDeDemande(incompletes, undefined, langue)");
    expect(src).toContain("{projet && (");
    expect(src).toContain('tr("documents.demande.titre")');
    expect(src).toContain("resumeManques(incompletes, langue)");
    expect(src).toContain("projetDeDemande(incompletes, undefined, langue)");
    // La confirmation montre l'objet et le corps avant l'envoi.
    expect(src).toContain("value={projet.objet} readOnly");
    expect(src).toContain("{projet.corps}");
    // Un seul chemin d'écriture : l'action de la P29.
    expect(src).toContain("createDocumentRequest({");
    expect(src).toContain("docType: projet.objet");
  });
});
