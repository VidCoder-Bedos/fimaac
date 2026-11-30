/**
 * P96 — Le journal se sélectionne, puis se traite.
 *
 * Le registre promet une « sélection de ligne » depuis le point 12 ; le tri a
 * été livré (P45), l'activation au clavier aussi (P109), la sélection jamais :
 * les 20 pièces d'un import se validaient en 20 clics sur 20 boutons.
 *
 * Ici : la mécanique pure (ce qui est coché, ce qui reste traitable, ce que la
 * barre doit annoncer) et la garde sur l'écran, pour que la promesse ne
 * redevienne pas un commentaire.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  basculer,
  basculerPage,
  etatPage,
  phraseResultat,
  resumeSelection,
  retirerDeLaSelection,
  selectionnables,
  traiterEnLot,
} from "../selection";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const ligne = (id: string, status: string, debit = 1000) => ({ id, status, debit });

describe("P96 > cocher", () => {
  it("coche puis décoche une ligne, sans muter l'ensemble d'origine", () => {
    const vide = new Set<string>();
    const un = basculer(vide, "a");
    expect([...un]).toEqual(["a"]);
    expect([...vide]).toEqual([]);
    expect([...basculer(un, "a")]).toEqual([]);
  });

  it("l'en-tête coche toute la page, puis la décoche au second clic", () => {
    const ids = ["a", "b", "c"];
    const toutes = basculerPage(new Set(), ids);
    expect(etatPage(toutes, ids)).toBe("toutes");
    const apres = basculerPage(toutes, ids);
    expect(etatPage(apres, ids)).toBe("aucune");
  });

  it("distingue partielle, toutes et aucune", () => {
    const ids = ["a", "b", "c"];
    expect(etatPage(new Set(), ids)).toBe("aucune");
    expect(etatPage(new Set(["a"]), ids)).toBe("partielle");
    expect(etatPage(new Set(["a", "b", "c"]), ids)).toBe("toutes");
    // Une page vide n'a rien à cocher.
    expect(etatPage(new Set(["a"]), [])).toBe("aucune");
  });

  it("n'envoie au moteur que l'intersection avec ce qui est affiché", () => {
    const sel = new Set(["a", "b", "c"]);
    // « b » a été filtré : il est coché mais hors de la vue.
    expect(selectionnables(sel, ["a", "c", "d"])).toEqual(["a", "c"]);
    expect(selectionnables(sel, [])).toEqual([]);
  });
});

describe("P96 > ce que la sélection pèse", () => {
  const lignes = [ligne("a", "draft", 500), ligne("b", "validated", 1500), ligne("c", "rejected", 0), ligne("d", "in_review", 200)];

  it("compte les écritures affichées et leur débit, statut par statut", () => {
    const r = resumeSelection(new Set(["a", "b", "c"]), lignes, ["a", "b", "c", "d"]);
    expect(r).toEqual({ total: 3, debit: 2000, brouillons: 1, validees: 1, rejetees: 1, autres: 0 });
  });

  it("ignore une écriture cochée mais filtrée hors de la vue", () => {
    const r = resumeSelection(new Set(["a", "b", "d"]), lignes, ["a", "b"]);
    expect(r.total).toBe(2);
    expect(r.debit).toBe(2000);
    expect(r.autres).toBe(0);
  });

  it("compte les statuts rares sans les fondre dans les autres", () => {
    const r = resumeSelection(new Set(["d"]), lignes, ["d"]);
    expect(r.autres).toBe(1);
    expect(r.brouillons).toBe(0);
  });

  it("rend un résumé vide quand rien n'est coché", () => {
    expect(resumeSelection(new Set(), lignes, ["a"])).toEqual({ total: 0, debit: 0, brouillons: 0, validees: 0, rejetees: 0, autres: 0 });
  });

  it("retire de la sélection ce qui vient d'être traité, et seulement cela", () => {
    const reste = retirerDeLaSelection(new Set(["a", "b", "c"]), ["a", "c"]);
    expect([...reste]).toEqual(["b"]);
  });
});

describe("P96 > traiter en lot", () => {
  it("rapporte les refus nommés au lieu de les perdre", () => {
    const { traitees, refus } = traiterEnLot(["a", "b", "c"], (id) => (id === "b" ? { ok: false, error: "période close" } : { ok: true }));
    expect(traitees).toEqual(["a", "c"]);
    expect(refus).toEqual([{ id: "b", error: "période close" }]);
  });

  it("traitement entièrement refusé : rien n'est annoncé comme fait", () => {
    const { traitees, refus } = traiterEnLot(["a"], () => ({ ok: false }));
    expect(traitees).toEqual([]);
    expect(refus[0].error).toBe("Refus sans motif.");
  });

  it("la phrase de résultat dit le nombre, puis nomme les refus", () => {
    const nommer = (id: string) => `pièce ${id.toUpperCase()}`;
    expect(phraseResultat("validée(s)", 3, [], nommer)).toBe("3 validée(s)");
    expect(phraseResultat("validée(s)", 1, [{ id: "a", error: "période close" }], nommer)).toBe(
      "1 validée(s) · 1 refusée(s) : pièce A — période close",
    );
    const cinq = ["a", "b", "c", "d", "e"].map((id) => ({ id, error: "refus" }));
    expect(phraseResultat("rejetée(s)", 0, cinq, nommer)).toContain("+2 autre(s)");
  });
});

describe("P96 > la garde sur l'écran", () => {
  const src = lire("src/pages/Accounting.tsx");

  it("chaque ligne et l'en-tête portent une case nommée", () => {
    expect(src).toContain("aria-label={`Sélectionner l'écriture ${e.number}`}");
    expect(src).toContain("aria-label={`Sélectionner les ${idsAffiches.length} écritures affichées`}");
    // L'en-tête est indéterminée quand la sélection est partielle.
    expect(src).toContain("enteteRef.current.indeterminate = etatCaseEntete === \"partielle\"");
  });

  it("la barre annonce son état et n'emploie que les actions gardées", () => {
    expect(src).toContain('aria-live="polite"');
    expect(src).toMatch(/aria-live="polite"[\s\S]{0,1200}accounting\.validate/);
    expect(src).toContain("traiterSelection(\"validated\")");
    expect(src).toContain("traiterSelection(\"rejected\")");
  });

  it("le lot passe par le même moteur que le bouton de ligne", () => {
    expect(src).toContain("traiterEnLot(ids, (id) => setEntryStatus(id, cible))");
    // Trois appels en tout : le lot, et les deux boutons de ligne (valider,
    // rejeter). Aucun quatrième chemin de validation écrit à la main.
    expect(src.match(/setEntryStatus\(/g)?.length).toBe(3);
  });

  it("Échap efface la sélection", () => {
    expect(src).toContain('if (e.key === "Escape") setSel(new Set())');
  });

  it("le compteur de la barre vient du résumé, pas d'un calcul local", () => {
    expect(src).toContain("resumeSelection(sel,");
    expect(src).toContain("{resume.total} écriture");
  });
});
