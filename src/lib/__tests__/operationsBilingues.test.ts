/**
 * P202 — Un quatrième écran, et quatre modules d'un coup.
 *
 * `Operations.tsx` n'est pas un écran : c'est **quatre** entrées de
 * navigation — Banque, Immobilisations, Stocks, Paie — dans un seul fichier.
 * Mesure avant : **128** accents hors commentaires, **64** lignes portant du
 * français, et des phrases jusque dans les `aria-label` (« Supprimer l'article
 * X », « Augmenter la quantité de Y ») et les `toast`.
 *
 * Deux choses ont changé au passage, et pas seulement des mots :
 *
 *   · `texteur` sait maintenant **remplir les `{places}`** — une seule
 *     implémentation (`remplirPlaces`, dans `i18n`), partagée avec les refus
 *     (P200/P201). Une place non fournie reste visible : « Relevé ({n}) » ;
 *   · ce qui **reste** français est nommé : deux valeurs par défaut du
 *     formulaire d'article (`Fournitures`, `Lomé`) sont des **données** que
 *     l'utilisateur peut changer, pas des phrases d'écran.
 */
import { globSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOGUE, LANGUES, t, texteur, type Cle } from "../i18n";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const ecran = lire("src/pages/Operations.tsx");

/** Un commentaire n'est pas affiché ; une **valeur stockée** n'est pas une phrase. */
const sansCommentaires = ecran.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const VALEURS_STOCKEES = ["Fournitures", "Lomé"];
const sansValeurs = VALEURS_STOCKEES.reduce((s, v) => s.split(v).join(""), sansCommentaires);

/** Les clés `operations.*` du catalogue, lues dans la table (source de vérité). */
const clefsDeLEcran = (Object.keys(CATALOGUE.fr) as Cle[]).filter((k) => k.startsWith("operations."));

describe("P202 > les quatre modules d'opérations ne gardent aucune phrase en dur", () => {
  it("aucun accent hors commentaire, hors valeur stockée", () => {
    const restes = [...sansValeurs.matchAll(/[À-ÿ]/g)].map((m) => {
      const ligne = sansValeurs.slice(0, m.index).split("\n").length;
      return `${ligne}: ${sansValeurs.slice(m.index - 30, m.index + 30)}`;
    });
    expect(restes, `phrases en dur :\n${restes.join("\n")}`).toEqual([]);
  });

  it("les phrases retirées ne reviennent pas, même sans accent", () => {
    const retirees = [
      "Banque & rapprochement",
      "Pointer par lot",
      "Rapprochement auto",
      "Solde calculé",
      "Non rapprochées",
      "Relevé & pointage",
      "Selon la comptabilité",
      "Solde rapproché",
      "Nouvelle transaction",
      "Immobilisations",
      "Valeur brute",
      "Lancer la paie",
      "Masse brute",
      "Nouvel article",
      "Valeur du stock",
      "Annuler",
      "Ajouter",
      "Enregistrer",
      "Créer",
      "Règles",
      "Transaction",
      "Bulletins",
      "Effectifs",
      "Employé",
      "Poste",
      "Contrat",
      "Compte",
      "Année",
    ];
    const revenues = retirees.filter((p) => ecran.includes(`"${p}"`) || ecran.includes(`>${p}<`) || ecran.includes(`> ${p}<`));
    expect(revenues, `phrases revenues : ${revenues.join(" · ")}`).toEqual([]);
  });

  it("le texte lu par un lecteur d'écran est traduit aussi", () => {
    // Un `aria-label` français sur un écran anglais est du français non vu.
    const ariaFrancais = [...sansValeurs.matchAll(/aria-label=(?:"([^"]*)"|\{`([^`]*)`\})/g)]
      .map((m) => (m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, ""))
      .filter((v) => /[À-ÿ]/.test(v));
    expect(ariaFrancais, `aria-label français : ${ariaFrancais.join(" · ")}`).toEqual([]);
    expect(ecran).toContain("aria-label={tr(\"operations.stocks.supprimer\"");
  });

  it("les quatre modules lisent la langue du dossier", () => {
    expect([...ecran.matchAll(/const tr = texteur\(db\.preferences\.langue\);/g)]).toHaveLength(4);
  });
});

describe("P202 > le catalogue des opérations est complet et paritaire", () => {
  it("chaque clé existe dans les deux langues, non vide", () => {
    expect(clefsDeLEcran.length).toBeGreaterThanOrEqual(130);
    for (const cle of clefsDeLEcran) {
      for (const langue of LANGUES) {
        expect(CATALOGUE[langue][cle]?.trim(), `${cle} (${langue})`).toBeTruthy();
      }
    }
  });

  it("l'anglais n'est pas du français recopié", () => {
    const marquesFrancaises = /[éèêëàâçùûôîïœ]|\b(d'|l'|une|des|du|aux?|d'un|d'une)\b/i;
    const restes = clefsDeLEcran.filter((cle) => marquesFrancaises.test(CATALOGUE.en[cle]));
    expect(restes, `libellés anglais en français : ${restes.join(" · ")}`).toEqual([]);
  });

  it("aucune clé n'est morte, et l'écran n'invente aucune clé", () => {
    const citees = new Set([...ecran.matchAll(/"operations\.[A-Za-z0-9.]+"/g)].map((m) => m[0].slice(1, -1)));
    expect([...citees].filter((c) => !clefsDeLEcran.includes(c as Cle))).toEqual([]);
    const inutilisees = clefsDeLEcran.filter((c) => !citees.has(c));
    expect(inutilisees, `clés jamais lues : ${inutilisees.join(", ")}`).toEqual([]);
  });

  it("les deux langues portent les mêmes places", () => {
    const placer = (modele: string) => [...modele.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    const ecarts = clefsDeLEcran.filter((cle) => placer(CATALOGUE.fr[cle]) !== placer(CATALOGUE.en[cle]));
    expect(ecarts, `places différentes : ${ecarts.join(", ")}`).toEqual([]);
  });

  it("les deux langues disent la même chose, chacune dans ses mots", () => {
    expect(t("operations.banque.titre", "en")).toBe("Bank & reconciliation");
    expect(t("operations.stocks.titre", "en")).toBe("Inventory");
    expect(t("operations.paie.effectifs", "en")).toBe("Headcount");
    expect(t("operations.aPointer", "fr")).toBe("À pointer");
  });
});

describe("P202 > une place se remplit, et se voit quand elle manque", () => {
  it("les places reçoivent leurs valeurs", () => {
    expect(texteur("fr")("operations.releve", { n: 3 })).toBe("Relevé (3)");
    expect(texteur("en")("operations.compta521", { n: 12 })).toBe("Books 521 (12)");
    expect(texteur("en")("operations.immo.acquisLe", { compte: "218", date: "01/02/2026" })).toBe("218 · acquired on 01/02/2026");
    expect(texteur("fr")("operations.stocks.augmenter", { nom: "Stylos" })).toBe("Augmenter la quantité de Stylos");
  });

  it("une place non fournie reste visible", () => {
    expect(texteur("fr")("operations.releve")).toBe("Relevé ({n})");
    expect(texteur("en")("operations.paie.net")).toBe("Net {periode}");
  });
});

describe("P202 > le thermomètre ne remonte pas", () => {
  it("l'écran est à zéro accent, comme Portal et Settings", () => {
    const src = lire("src/pages/Operations.tsx").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    expect(VALEURS_STOCKEES.reduce((s, v) => s.split(v).join(""), src).match(/[À-ÿ]/g) ?? []).toEqual([]);
  });

  it("les fichiers d'écran restent sous le plafond du lot", () => {
    const PLAFOND = 2476;
    const compte = (rel: string) => {
      const src = lire(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      return [...src.matchAll(/[À-ÿ]/g)].length;
    };
    const fichiers = [...globSync("src/pages/*.tsx", { cwd: ROOT }), ...globSync("src/components/*.tsx", { cwd: ROOT })];
    const total = fichiers.reduce((s, f) => s + compte(f), 0);
    expect(total, `reste ${total} accents (plafond ${PLAFOND})`).toBeLessThanOrEqual(PLAFOND);
  });
});
