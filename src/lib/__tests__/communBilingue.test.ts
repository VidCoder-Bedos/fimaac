/**
 * P205 — les composants partagés parlent la langue du dossier.
 *
 * Ce sont les morceaux que **tous** les écrans affichent : l'en-tête de tableau
 * triable, les graphiques vides, la coquille (démo, notifications, panneau
 * d'erreur), le bandeau de stockage, la carte d'amorçage et la consultation de
 * compte. Mesure avant : **48** accents hors commentaires sur huit fichiers.
 *
 * Deux gestes ne se voient pas à l'œil :
 *
 *   · un `aria-label` se traduit comme le reste (P202) — « Filtrer les
 *     mouvements par tiers » n'est pas un identifiant, c'est une phrase lue ;
 *   · une heure se présente selon la langue du lecteur (`fr-FR` / `en-GB`),
 *     comme un montant (P204) — « 14:32 » ne se lit pas de la même façon.
 *
 * Le panneau d'erreur est une **classe** : pas de hook possible, la langue est
 * lue au rendu par la même fonction que partout ailleurs (P197).
 */
import { globSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOGUE, LANGUES, texteur, type Cle } from "../i18n";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const sansCommentaires = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/** Les huit fichiers du lot — un écran qui les utilise en hérite partout. */
const FICHIERS = [
  "src/components/AppLayout.tsx",
  "src/components/SortableTh.tsx",
  "src/components/charts.tsx",
  "src/components/ErrorBoundary.tsx",
  "src/components/StorageNotice.tsx",
  "src/components/OnboardingCard.tsx",
  "src/components/AccountInquiry.tsx",
  "src/components/Toaster.tsx",
];

const sources = FICHIERS.map((f) => ({ f, src: sansCommentaires(lire(f)) }));
const clefsCommunes = (Object.keys(CATALOGUE.fr) as Cle[]).filter((k) => k.startsWith("commun."));

/** Les clés dont l'anglais porte une marque française, selon les filtres donnés. */
function clefsFiltrees(...filtres: RegExp[]): Cle[] {
  return clefsCommunes.filter((cle) => filtres.some((f) => f.test(CATALOGUE.en[cle])));
}

describe("P205 > les composants partagés ne gardent aucune phrase en dur", () => {
  it("aucun accent hors commentaire, dans aucun des huit fichiers", () => {
    const restes: string[] = [];
    for (const { f, src } of sources) {
      for (const m of src.matchAll(/[À-ÿ]/g)) {
        const ligne = src.slice(0, m.index).split("\n").length;
        restes.push(`${f}:${ligne} ${src.slice(Math.max(0, m.index! - 25), m.index! + 25)}`);
      }
    }
    // `Toaster` n'en garde qu'un : le signe `×` d'un compteur, pas une phrase.
    const fautifs = restes.filter((r) => !(r.startsWith("src/components/Toaster.tsx") && r.includes("×")));
    expect(fautifs, `phrases en dur :\n${fautifs.join("\n")}`).toEqual([]);
  });

  it("les phrases retirées ne reviennent pas, même sans accent", () => {
    const retirees = [
      "Trier sur cette colonne",
      "Tri croissant",
      "Aucune donnée",
      "Aucune notification",
      "Tout marquer lu",
      "Une erreur est survenue",
      "Réessayer",
      "Exporter la sauvegarde",
      "Masquer le bandeau",
      "Exporter",
      "Imprimer",
      "TOTAUX",
      "Solde débiteur",
      "Solde créditeur",
      "Total débit",
      "Total crédit",
      "Aucun mouvement sur ce compte",
    ];
    const revenues: string[] = [];
    for (const { f, src } of sources) {
      for (const p of retirees) {
        if (src.includes(`"${p}"`) || src.includes(`>${p}<`) || src.includes(`> ${p}<`)) revenues.push(`${f} · ${p}`);
      }
    }
    expect(revenues, `phrases revenues : ${revenues.join(" · ")}`).toEqual([]);
  });

  it("un libellé lu à voix haute est une clé, pas un texte", () => {
    const app = sources.find((s) => s.f.endsWith("AppLayout.tsx"))!.src;
    expect(app).toContain('aria-label={n.read ? n.title : tr("commun.notification.nonLue", { titre: n.title })}');
    const compte = sources.find((s) => s.f.endsWith("AccountInquiry.tsx"))!.src;
    expect(compte).toContain('aria-label={tr("commun.compte.filtrerTiers")}');
    expect(compte).toContain('aria-label={tr("commun.compte.mouvements")}');
    const stockage = sources.find((s) => s.f.endsWith("StorageNotice.tsx"))!.src;
    expect(stockage).toContain('aria-label={tr("commun.stockage.masquer")}');
  });

  it("l'heure suit la langue du lecteur, comme un montant", () => {
    const stockage = sources.find((s) => s.f.endsWith("StorageNotice.tsx"))!.src;
    expect(stockage).toContain('toLocaleTimeString(langue === "en" ? "en-GB" : "fr-FR"');
    expect(stockage).not.toContain('toLocaleTimeString("fr-FR"');
  });

  it("le panneau d'erreur lit la langue au rendu, sans hook", () => {
    const err = sources.find((s) => s.f.endsWith("ErrorBoundary.tsx"))!.src;
    expect(err).toContain("private tr = texteur(langueDuDossier());");
  });
});

describe("P205 > le catalogue commun est complet et paritaire", () => {
  it("chaque clé existe dans les deux langues, non vide", () => {
    expect(clefsCommunes.length).toBeGreaterThanOrEqual(46);
    for (const cle of clefsCommunes) {
      for (const langue of LANGUES) {
        expect(CATALOGUE[langue][cle]?.trim(), `${cle} (${langue})`).toBeTruthy();
      }
    }
  });

  it("l'anglais n'est pas du français recopié", () => {
    // Le double filtre de P204 : accents et petits mots d'abord, puis les mots
    // français sans accent — « Crédit » passe le premier, « Solde » non.
    const marquesFrancaises = /[éèêëàâçùûôîïœ]|\b(d'|l'|une|des|du|aux?|d'un|d'une)\b/i;
    const motsFrancaisSeulement =
      /\b(solde|débiteurs?|créditeurs?|totaux|pièce|libellé|mouvements?|compte|tiers|aucune?|aucuns?|masquer|bandeau|erreur|réessayer|sauvegarde|tri|croissant|décroissant)\b/i;
    const restes = clefsFiltrees(marquesFrancaises, motsFrancaisSeulement);
    expect(restes, `libellés anglais en français : ${restes.join(" · ")}`).toEqual([]);
  });

  it("les deux langues portent les mêmes places", () => {
    const placer = (modele: string) => [...modele.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    const ecarts = clefsCommunes.filter((cle) => placer(CATALOGUE.fr[cle]) !== placer(CATALOGUE.en[cle]));
    expect(ecarts, `places différentes : ${ecarts.join(", ")}`).toEqual([]);
  });

  it("aucune clé n'est morte, et un composant n'invente aucune clé", () => {
    const citees = new Set<string>();
    for (const { src } of sources) {
      for (const m of src.matchAll(/"commun\.[A-Za-z0-9._]+"/g)) citees.add(m[0].slice(1, -1));
    }
    expect([...citees].filter((c) => !clefsCommunes.includes(c as Cle))).toEqual([]);
    const inutilisees = clefsCommunes.filter((c) => !citees.has(c));
    expect(inutilisees, `clés jamais lues : ${inutilisees.join(", ")}`).toEqual([]);
  });

  it("les deux langues disent la même chose, chacune dans ses mots", () => {
    expect(texteur("en")("commun.tri.colonne")).toBe("Sort by this column");
    expect(texteur("en")("commun.aucuneDonnee")).toBe("No data");
    expect(texteur("fr")("commun.erreur.reessayer")).toBe("Réessayer");
    expect(texteur("en")("commun.notification.nonLue", { titre: "Clôture" })).toBe(
      "Clôture — unread, click to mark as read",
    );
    expect(texteur("fr")("commun.compte.solde", { sens: "débiteur" })).toBe("Solde (débiteur)");
    expect(texteur("en")("commun.onboarding.titre", { fait: 2, total: 6 })).toBe("Getting started — 2/6 steps");
  });
});

describe("P205 > le thermomètre descend", () => {
  it("les fichiers d'écran tiennent sous le nouveau plafond", () => {
    const PLAFOND = 1566;
    const compte = (rel: string) => (sansCommentaires(lire(rel)).match(/[À-ÿ]/g) ?? []).length;
    const fichiers = [...globSync("src/pages/*.tsx", { cwd: ROOT }), ...globSync("src/components/*.tsx", { cwd: ROOT })];
    const total = fichiers.reduce((s, f) => s + compte(f), 0);
    expect(total, `reste ${total} accents (plafond ${PLAFOND})`).toBeLessThanOrEqual(PLAFOND);
  });

  it("les huit fichiers du lot restent à zéro (hors le compteur de Toaster)", () => {
    for (const { f, src } of sources) {
      const restes = (src.match(/[À-ÿ]/g) ?? []).filter((c) => !(f.endsWith("Toaster.tsx") && c === "×"));
      expect(restes, `${f} : ${restes.length} accent(s)`).toEqual([]);
    }
  });
});
