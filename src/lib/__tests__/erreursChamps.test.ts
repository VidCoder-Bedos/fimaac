/**
 * P73 — L'erreur se dit à l'endroit où elle se corrige.
 *
 * Audit (§E, point 12) : « les erreurs de formulaire au niveau du champ
 * (aujourd'hui une notification globale) ». La saisie d'écriture validait
 * quatre choses et n'en affichait qu'une — la première — dans un bandeau en bas
 * de la modale. Ici : toutes les erreurs, dans l'ordre de lecture, chacune
 * rattachée à son champ.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { erreursEcriture, ligneUtile, ORDRE_CHAMPS } from "../erreursChamps";

const racine = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
const vide = { date: "2026-06-15", journalId: "", label: "", lignes: [] };

describe("P73 — erreurs de champ d'une écriture", () => {
  it("rend toutes les erreurs à la fois, pas la première", () => {
    const erreurs = erreursEcriture(vide);
    expect(erreurs.map((e) => e.champ)).toEqual(["journal", "label", "lignes"]);
  });

  it("les rend dans l'ordre de lecture du formulaire", () => {
    const erreurs = erreursEcriture({ ...vide, date: "", journalId: "", label: "", lignes: [] });
    expect(erreurs.map((e) => e.champ)).toEqual(["date", "journal", "label", "lignes"]);
    expect(ORDRE_CHAMPS).toEqual(["date", "journal", "label", "lignes"]);
  });

  it("une saisie complète n'a aucune erreur", () => {
    const erreurs = erreursEcriture({
      date: "2026-06-15",
      journalId: "jrn-od",
      label: "Achat de fournitures",
      lignes: [
        { accountId: "6051", debit: 50000, credit: 0 },
        { accountId: "401", debit: 0, credit: 50000 },
      ],
    });
    expect(erreurs).toEqual([]);
  });

  it("une ligne sans compte ou sans montant ne compte pas, et le dit avec son chiffre", () => {
    const erreurs = erreursEcriture({
      ...vide,
      journalId: "jrn-od",
      label: "Deux lignes dont une bancale",
      lignes: [
        { accountId: "6051", debit: 50000, credit: 0 },
        { accountId: "", debit: 50000, credit: 0 },
        { accountId: "401", debit: 0, credit: 0 },
      ],
    });
    expect(erreurs).toHaveLength(1);
    expect(erreurs[0].champ).toBe("lignes");
    expect(erreurs[0].message).toContain("1 pour l'instant");
  });

  it("un montant nul n'est pas un montant", () => {
    expect(ligneUtile({ accountId: "401", debit: 0, credit: 0 })).toBe(false);
    expect(ligneUtile({ accountId: "401", debit: 0, credit: 1 })).toBe(true);
    expect(ligneUtile({ accountId: "", debit: 1, credit: 0 })).toBe(false);
  });

  it("l'écran pose l'erreur sur le champ, et le champ dit qu'il est invalide", () => {
    const edition = racine("src/components/EntryEditor.tsx");
    // Chaque champ des erreurs est un point d'ancrage pour le message et le focus.
    for (const champ of ["date", "journal", "label", "lignes"]) {
      expect(edition).toContain(`data-champ="${champ}"`);
    }
    expect(edition).toContain("erreursEcriture");
    expect(edition).toContain("erreurDe(");
    // Le composant de champ porte l'erreur : annoncée, décrite, et invalide.
    const ui = racine("src/components/ui.tsx");
    expect(ui).toContain('"aria-invalid": error ? true : undefined');
    expect(ui).toContain('role="alert"');
    // Le bandeau ne sert plus aux erreurs de champ.
    expect(edition).not.toContain('setError(v.error');
  });
});
