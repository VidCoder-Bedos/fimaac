/**
 * P204 — La page publique se dit dans la langue du dossier.
 *
 * `Landing.tsx` est la seule page qu'un visiteur voit **avant** de se connecter :
 * argumentaire, huit modules, six engagements, quatre plans, cinq pays. Mesure
 * avant : **115** accents hors commentaires, et trois structures qui portaient
 * des mots là où il fallait des clés :
 *
 *   · `MODULES` (8 titres + 8 descriptions) ;
 *   · `PLANS` (période, description, prestations, appel à l'action) ;
 *   · `COUNTRIES` (des noms de pays, dont un change d'orthographe en anglais :
 *     « Côte d'Ivoire » → « Ivory Coast »).
 *
 * Deux détails qui comptent : le **titre animé** découpait la phrase en quatre
 * mots avec `i < 3` — il découpe désormais selon la longueur de la traduction ;
 * et le **séparateur des montants** suit la langue (`fr-FR` / `en-GB`).
 */
import { globSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOGUE, LANGUES, texteur, type Cle } from "../i18n";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const page = lire("src/pages/Landing.tsx");

const sansCommentaires = page.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const clefsDeLaPage = (Object.keys(CATALOGUE.fr) as Cle[]).filter((k) => k.startsWith("landing."));

/** Les clés dont l'anglais porte une marque française, selon les filtres donnés. */
function clefsDeLEcranFiltre(...filtres: RegExp[]): Cle[] {
  return clefsDeLaPage.filter((cle) => filtres.some((f) => f.test(CATALOGUE.en[cle])));
}

describe("P204 > la page publique ne garde aucune phrase en dur", () => {
  it("aucun accent hors commentaire", () => {
    const restes = [...sansCommentaires.matchAll(/[À-ÿ]/g)].map((m) => {
      const ligne = sansCommentaires.slice(0, m.index).split("\n").length;
      return `${ligne}: ${sansCommentaires.slice(m.index - 30, m.index + 30)}`;
    });
    expect(restes, `phrases en dur :\n${restes.join("\n")}`).toEqual([]);
  });

  it("les phrases retirées ne reviennent pas, même sans accent", () => {
    const retirees = [
      "Modules",
      "Tarifs",
      "Connexion",
      "Démarrer",
      "Clients",
      "Cabinet",
      "Client",
      "Populaire",
      "Score 94/100",
      "Chiffre d'affaires",
      "En direct",
      "Créer mon cabinet",
      "Se connecter",
    ];
    const revenues = retirees.filter((p) => page.includes(`"${p}"`) || page.includes(`>${p}<`) || page.includes(`> ${p}<`));
    expect(revenues, `phrases revenues : ${revenues.join(" · ")}`).toEqual([]);
  });

  it("les trois listes portent des clés, pas des mots", () => {
    // Un module ou une prestation ajoutés sans traduction ne compilent pas.
    expect(page).toContain("const MODULES: { icon: React.ReactNode; t: Cle; d: Cle }[]");
    expect(page).toContain("features: Cle[]; cta: Cle;");
    expect(page).toContain("const COUNTRIES: Cle[]");
    expect(page).toContain("const ATOUTS: { icon: React.ReactNode; t: Cle; d: Cle }[]");
  });

  it("le titre animé se découpe selon la traduction, pas selon quatre mots figés", () => {
    // Défaut évité : `i < 3` collait les espaces d'une phrase française.
    expect(page).toContain('{tr("landing.hero.titre1").split(" ").map((w, i, mots) => (');
    expect(page).toContain('{w}{i < mots.length - 1 ? " " : ""}');
    expect(page).not.toContain("i < 3 ?");
  });

  it("le séparateur des montants suit la langue du lecteur", () => {
    expect(page).toContain('new Intl.NumberFormat(langue === "en" ? "en-GB" : "fr-FR")');
    expect(page).toContain("format={(n) => fcfaShort(n, langue)}");
  });
});

describe("P204 > le catalogue de la page est complet et paritaire", () => {
  it("chaque clé existe dans les deux langues, non vide", () => {
    expect(clefsDeLaPage.length).toBeGreaterThanOrEqual(105);
    for (const cle of clefsDeLaPage) {
      for (const langue of LANGUES) {
        expect(CATALOGUE[langue][cle]?.trim(), `${cle} (${langue})`).toBeTruthy();
      }
    }
  });

  it("l'anglais n'est pas du français recopié", () => {
    // Deux marques : les accents et les petits mots, puis les mots **français
    // seulement** — « Petits cabinets » recopié en anglais ne porte ni accent
    // ni article, et passerait sous le premier filtre.
    const marquesFrancaises = /[éèêëàâçùûôîïœ]|\b(d'|l'|une|des|du|aux?|d'un|d'une)\b/i;
    const motsFrancaisSeulement = /\b(petits?|grands?|utilisateurs?|jours?|mois|choisir|commencer|contacter|données|tous|toutes|aucun|découvrez|créez)\b/i;
    const restes = clefsDeLEcranFiltre(marquesFrancaises, motsFrancaisSeulement);
    expect(restes, `libellés anglais en français : ${restes.join(" · ")}`).toEqual([]);
  });

  it("les deux langues portent les mêmes places", () => {
    const placer = (modele: string) => [...modele.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    const ecarts = clefsDeLaPage.filter((cle) => placer(CATALOGUE.fr[cle]) !== placer(CATALOGUE.en[cle]));
    expect(ecarts, `places différentes : ${ecarts.join(", ")}`).toEqual([]);
  });

  it("aucune clé n'est morte, et la page n'invente aucune clé", () => {
    const citees = new Set([...page.matchAll(/"landing\.[A-Za-z0-9._]+"/g)].map((m) => m[0].slice(1, -1)));
    expect([...citees].filter((c) => !clefsDeLaPage.includes(c as Cle))).toEqual([]);
    const inutilisees = clefsDeLaPage.filter((c) => !citees.has(c));
    expect(inutilisees, `clés jamais lues : ${inutilisees.join(", ")}`).toEqual([]);
  });

  it("les deux langues disent la même chose, chacune dans ses mots", () => {
    expect(texteur("en")("landing.hero.titre2")).toBe("accounting firm");
    expect(texteur("en")("landing.pays.ci")).toBe("🇨🇮 Ivory Coast");
    expect(texteur("fr")("landing.plan.pro.cta")).toBe("Choisir Pro");
    expect(texteur("en")("landing.footer.mention", { n: 2026 })).toContain("Revised SYSCOHADA");
  });
});

describe("P204 > le thermomètre ne remonte pas", () => {
  it("les fichiers d'écran restent sous le plafond du lot", () => {
    const PLAFOND = 1598;
    const compte = (rel: string) => {
      const src = lire(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      return [...src.matchAll(/[À-ÿ]/g)].length;
    };
    const fichiers = [...globSync("src/pages/*.tsx", { cwd: ROOT }), ...globSync("src/components/*.tsx", { cwd: ROOT })];
    const total = fichiers.reduce((s, f) => s + compte(f), 0);
    expect(total, `reste ${total} accents (plafond ${PLAFOND})`).toBeLessThanOrEqual(PLAFOND);
  });

  it("la page publique est à zéro accent", () => {
    const src = lire("src/pages/Landing.tsx").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    expect(src.match(/[À-ÿ]/g) ?? []).toEqual([]);
  });
});
