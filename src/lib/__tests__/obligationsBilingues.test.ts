/**
 * P203 — Un cinquième écran, et la bibliothèque qui parle pour lui.
 *
 * `Obligations.tsx` agrège quatre sources (échéances fiscales, demandes
 * documentaires, déclarations, paiements, tâches) et affiche trois onglets
 * (matrice, calendrier, calendrier légal). Mesure avant : **97** accents hors
 * commentaires, et deux choses qui n'étaient pas que des mots :
 *
 *   · la **catégorie** était un libellé (« Fiscal », « Documentaire »…) qui
 *     servait aussi de valeur de filtre dans l'URL (`?categorie=Fiscal`) — la
 *     traduire aurait cassé un lien partagé. Elle devient un **code** stable
 *     (`fiscal`, `document`…) et le mot s'affiche par une table ;
 *   · les trois phrases du vide venaient de `videObligations.ts`, en français :
 *     un écran anglais rendait « Tout est à jour ». La bibliothèque prend une
 *     langue, avec le français pour défaut (aucun appelant existant ne change).
 */
import { globSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOGUE, LANGUES, t, texteur, type Cle } from "../i18n";
import { raisonVideObligations } from "../videObligations";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const ecran = lire("src/pages/Obligations.tsx");

const sansCommentaires = ecran.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
/** « Aïd el-Fitr » est un nom propre : il s'écrit pareil dans les deux langues. */
const NOMS_PROPRES = ["Aïd el-Fitr"];
const sansNoms = NOMS_PROPRES.reduce((s, v) => s.split(v).join(""), sansCommentaires);

const clefsDeLEcran = (Object.keys(CATALOGUE.fr) as Cle[]).filter((k) => k.startsWith("obligations."));

const LIBELLES = { categorie: "Tax", etat: "Overdue" };

describe("P203 > l'écran des obligations ne garde aucune phrase en dur", () => {
  it("aucun accent hors commentaire, hors nom propre", () => {
    const restes = [...sansNoms.matchAll(/[À-ÿ]/g)].map((m) => {
      const ligne = sansNoms.slice(0, m.index).split("\n").length;
      return `${ligne}: ${sansNoms.slice(m.index - 30, m.index + 30)}`;
    });
    expect(restes, `phrases en dur :\n${restes.join("\n")}`).toEqual([]);
  });

  it("les phrases retirées ne reviennent pas, même sans accent", () => {
    const retirees = [
      "Centre des Obligations",
      "Matrice des obligations",
      "Calendrier légal",
      "Toutes catégories",
      "Tous statuts",
      "Retirer les filtres",
      "J restants",
      "Total",
      "Client",
      "Obligation",
      "Organisme",
      "Report",
      "Statut",
      "Sous 30 jours",
      "Plus tard",
      "Déclarer",
      "Référence",
      "Entreprise",
      "Période",
      "Montant",
    ];
    const revenues = retirees.filter((p) => ecran.includes(`"${p}"`) || ecran.includes(`>${p}<`) || ecran.includes(`> ${p}<`));
    expect(revenues, `phrases revenues : ${revenues.join(" · ")}`).toEqual([]);
  });

  it("la catégorie est un code stable, pas un libellé traduit", () => {
    // Une valeur de filtre dans l'URL ne change pas avec la langue (P104/P203).
    expect(ecran).toContain('category: "fiscal"');
    expect(ecran).toContain('category: "document"');
    expect(ecran).toContain('category: "declaration"');
    expect(ecran).toContain('category: "payment"');
    expect(ecran).toContain('category: "task"');
    expect(ecran).toContain("const CATEGORIE: Record<string, Cle> = {");
    // Un code inconnu s'affiche tel quel : il ne disparaît pas de l'écran.
    expect(ecran).toContain("CATEGORIE[cat] ? tr(CATEGORIE[cat]) : cat");
  });

  it("les statuts portent une clé, jamais un mot en dur", () => {
    expect(ecran).toContain("const STATUS_META: Record<string, { tone: BadgeTone; cle: Cle;");
    expect(ecran).not.toMatch(/STATUS_META[\s\S]{0,40}label: "/);
    expect(ecran).toContain("tr(meta.cle)");
  });

  it("les mois du calendrier suivent la langue de l'écran", () => {
    // Un calendrier anglais dont l'en-tête dit « décembre » est à moitié traduit.
    expect([...ecran.matchAll(/Intl\.DateTimeFormat\(langue === "en" \? "en-GB" : "fr-FR"/g)]).toHaveLength(1);
    expect(ecran).toContain('db.preferences.langue === "en" ? "en-GB" : "fr-FR"');
  });
});

describe("P203 > les trois vides se disent dans la langue du dossier", () => {
  it("le français reste le défaut", () => {
    const r = raisonVideObligations(12, 0, { categorie: "all", etat: "all" }, LIBELLES)!;
    expect(r.titre).toBe("Tout est à jour");
    expect(r.description).toBe("Les 12 obligation(s) de ce dossier sont terminées. 🎉");
  });

  it("l'anglais dit ses mots, pas les nôtres", () => {
    const r = raisonVideObligations(12, 0, { categorie: "all", etat: "all" }, LIBELLES, "en")!;
    expect(r.titre).toBe("Everything is up to date");
    expect(r.description).toContain("All 12 obligation(s)");
    expect(r.description).not.toContain("terminées");
  });

  it("un filtre se nomme dans la langue, avec la bonne conjonction", () => {
    const fr = raisonVideObligations(12, 0, { categorie: "fiscal", etat: "en_retard" }, { categorie: "Fiscal", etat: "En retard" })!;
    expect(fr.description).toContain("catégorie « Fiscal » et statut « En retard »");
    const en = raisonVideObligations(12, 0, { categorie: "fiscal", etat: "en_retard" }, LIBELLES, "en")!;
    expect(en.description).toContain("category “Tax” and status “Overdue”");
    expect(en.description).toContain("exist outside the filter");
  });

  it("un dossier vide renvoie à sa cause, dans les deux langues", () => {
    expect(raisonVideObligations(0, 0, { categorie: "all", etat: "all" }, LIBELLES)!.titre).toBe("Aucune obligation pour ce dossier");
    expect(raisonVideObligations(0, 0, { categorie: "all", etat: "all" }, LIBELLES, "en")!.titre).toBe("No obligation for this file");
  });
});

describe("P203 > le catalogue des obligations est complet et paritaire", () => {
  it("chaque clé existe dans les deux langues, non vide", () => {
    expect(clefsDeLEcran.length).toBeGreaterThanOrEqual(80);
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

  it("les deux langues portent les mêmes places", () => {
    const placer = (modele: string) => [...modele.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    const ecarts = clefsDeLEcran.filter((cle) => placer(CATALOGUE.fr[cle]) !== placer(CATALOGUE.en[cle]));
    expect(ecarts, `places différentes : ${ecarts.join(", ")}`).toEqual([]);
  });

  it("aucune clé n'est morte, et l'écran n'invente aucune clé", () => {
    const citees = new Set([...ecran.matchAll(/"obligations\.[A-Za-z0-9._]+"/g)].map((m) => m[0].slice(1, -1)));
    expect([...citees].filter((c) => !clefsDeLEcran.includes(c as Cle))).toEqual([]);
    // Les statuts et les catégories sont lus par table : leurs clés sont dans
    // `STATUS_META` / `CATEGORIE`, pas dans un appel `tr("…")` littéral.
    const parTable = new Set([...ecran.matchAll(/(STATUS_META|CATEGORIE)[\s\S]*?^};/gm)]
      .flatMap((bloc) => [...bloc[0].matchAll(/"(obligations\.[A-Za-z0-9._]+)"/g)].map((m) => m[1])));
    const inutilisees = clefsDeLEcran.filter((c) => !citees.has(c) && !parTable.has(c));
    expect(inutilisees, `clés jamais lues : ${inutilisees.join(", ")}`).toEqual([]);
  });

  it("les deux langues disent la même chose, chacune dans ses mots", () => {
    expect(t("obligations.titre", "en")).toBe("Obligations centre");
    expect(t("obligations.statut.a_deposer", "en")).toBe("To file");
    expect(t("obligations.cat.declaration", "en")).toBe("Return");
    expect(texteur("fr")("obligations.joursRetard", { n: 4 })).toBe("4j de retard");
    expect(texteur("en")("obligations.joursRetard", { n: 4 })).toBe("4d late");
  });
});

describe("P203 > le thermomètre ne remonte pas", () => {
  it("les fichiers d'écran restent sous le plafond du lot", () => {
    const PLAFOND = 2380;
    const compte = (rel: string) => {
      const src = lire(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      return [...src.matchAll(/[À-ÿ]/g)].length;
    };
    const fichiers = [...globSync("src/pages/*.tsx", { cwd: ROOT }), ...globSync("src/components/*.tsx", { cwd: ROOT })];
    const total = fichiers.reduce((s, f) => s + compte(f), 0);
    expect(total, `reste ${total} accents (plafond ${PLAFOND})`).toBeLessThanOrEqual(PLAFOND);
  });

  it("Obligations est passé sous le plafond d'un seul tenant", () => {
    const src = lire("src/pages/Obligations.tsx").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const reste = NOMS_PROPRES.reduce((s, v) => s.split(v).join(""), src).match(/[À-ÿ]/g) ?? [];
    expect(reste).toEqual([]);
  });
});
