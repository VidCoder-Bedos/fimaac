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
import { erreursEcriture, erreursLignes, avertissementsLignes, ligneRenseignee, ligneUtile, ORDRE_CHAMPS, type LigneSaisieBrute } from "../erreursChamps";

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

  it("une ligne vierge n'a pas d'erreur, une ligne à moitié remplie en a une", () => {
    const vierge: LigneSaisieBrute = { accountId: "", debitTexte: "", creditTexte: "", debit: 0, credit: 0 };
    expect(ligneRenseignee(vierge)).toBe(false);
    expect(erreursLignes([vierge])).toEqual([]);

    const montantSansCompte: LigneSaisieBrute = { accountId: "", debitTexte: "50000", creditTexte: "", debit: 50000, credit: 0 };
    const e = erreursLignes([vierge, montantSansCompte]);
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ ligne: 2, champ: "compte" });
    expect(e[0].message).toContain("Ligne 2");
  });

  it("dit la ligne et le champ : compte, montant, sens, lisibilité", () => {
    const lignes: LigneSaisieBrute[] = [
      { accountId: "6051", debitTexte: "", creditTexte: "", debit: 0, credit: 0 },          // compte sans montant
      { accountId: "401", debitTexte: "1000", creditTexte: "1000", debit: 1000, credit: 1000 }, // les deux côtés
      { accountId: "571", debitTexte: "-500", creditTexte: "", debit: -500, credit: 0 },    // négatif
      { accountId: "411", debitTexte: "abc", creditTexte: "", debit: 0, credit: 0 },        // illisible
    ];
    const e = erreursLignes(lignes);
    expect(e.map((x) => `${x.ligne}:${x.champ}`)).toEqual(["1:montant", "2:montant", "3:montant", "4:montant"]);
    const messages = e.map((x) => x.message).join(" | ");
    expect(messages).toContain("ni débit ni crédit");
    expect(messages).toContain("soit un débit, soit un crédit");
    expect(messages).toContain("négatif");
    expect(messages).toContain("pas un montant lisible");
  });

  it("les erreurs de ligne sortent par numéro de ligne, puis compte avant montant", () => {
    const lignes: LigneSaisieBrute[] = [
      { accountId: "", debitTexte: "1000", creditTexte: "", debit: 1000, credit: 0 },
      { accountId: "401", debitTexte: "", creditTexte: "", debit: 0, credit: 0 },
      { accountId: "", debitTexte: "2000", creditTexte: "", debit: 2000, credit: 0 },
    ];
    expect(erreursLignes(lignes).map((e) => `${e.ligne}:${e.champ}`)).toEqual(["1:compte", "2:montant", "3:compte"]);
  });

  it("l'écran ancre chaque ligne fautive, et ne dit plus seulement un compteur", () => {
    const edition = racine("src/components/EntryEditor.tsx");
    expect(edition).toContain("erreursLignes");
    expect(edition).toContain("data-ligne=");
    expect(edition).toContain("erreurLigne(i + 1, \"compte\")");
    expect(edition).toContain("erreurLigne(i + 1, \"montant\")");
    // Le focus va d'abord à la ligne fautive, avant les erreurs d'en-tête.
    expect(edition.indexOf("lignesFautives[0]")).toBeLessThan(edition.indexOf("champsInvalides()"));
  });

  it("une ligne de tiers sans tiers est signalée, pas refusée", () => {
    const sansTiers: LigneSaisieBrute = { accountId: "4011", debitTexte: "1000", creditTexte: "", debit: 1000, credit: 0 };
    const avecTiers: LigneSaisieBrute = { ...sansTiers, tierId: "tier-1" };
    const autresComptes: LigneSaisieBrute = { accountId: "6051", debitTexte: "1000", creditTexte: "", debit: 1000, credit: 0 };
    const sansMontant: LigneSaisieBrute = { accountId: "4011", tierId: "", debitTexte: "", creditTexte: "", debit: 0, credit: 0 };

    const a = avertissementsLignes([sansTiers, avecTiers, autresComptes, sansMontant]);
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ ligne: 1, champ: "tiers" });
    expect(a[0].message).toContain("compte de tiers");
    expect(a[0].message).toContain("FEC");

    // Ce n'est pas une erreur : l'écriture reste enregistrable (écritures anciennes).
    expect(erreursLignes([sansTiers, avecTiers]).filter((e) => e.champ === "tiers")).toEqual([]);
  });

  it("le sélecteur de tiers du plan réel n'est plus conditionné à « 401 » ou « 411 »", () => {
    const edition = racine("src/components/EntryEditor.tsx");
    expect(edition).toContain("isThirdPartyAccount(l.accountId)");
    expect(edition).toContain("tiersEligibles(tiers, l.accountId, companyId)");
    expect(edition).toContain('data-ligne={`${i + 1}-tiers`}');
    // L'égalité stricte qui ne matchait jamais le plan (4011/4111).
    expect(edition).not.toContain('l.accountId === "411"');
    expect(edition).not.toContain('l.accountId === "401"');
    // L'avertissement s'affiche sans bloquer.
    expect(edition).toContain("avertissementsLignes");
    expect(edition).not.toContain('role="alert" className="mt-1 text-[11px] font-medium text-amber-700"');
  });
});
