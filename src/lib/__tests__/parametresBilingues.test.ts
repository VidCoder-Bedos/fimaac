/**
 * P197 — Un deuxième écran entier, et la langue qui cesse d'être recopiée.
 *
 * P196 avait traduit le portail et laissé dans le fichier une petite fonction
 * locale `texteur(langue)`. Un deuxième écran allait la copier : elle est
 * remontée dans `i18n.ts`, à côté de `t()`, avant que la copie n'existe.
 *
 * Portée du lot : `src/pages/Settings.tsx` — les écrans **Paramètres**
 * (profil, sécurité, organisation, données) et **Facturation** (abonnement,
 * plans, factures), la politique de tiers du cabinet et le panneau de sécurité.
 *
 * Mesure avant : **95 phrases françaises** en dur, dont l'offre commerciale
 * (« 3 utilisateurs », « Clients illimités ») écrite dans la constante `PLANS`.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOGUE, LANGUES, t, texteur, type Cle } from "../i18n";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const ecran = lire("src/pages/Settings.tsx");
const i18n = lire("src/lib/i18n.ts");

/** Le source sans ses commentaires : un commentaire n'est pas affiché. */
const sansCommentaires = ecran.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const prefixes = ["parametres.", "facturation."];
const clefsDeLEcran = (Object.keys(CATALOGUE.fr) as Cle[]).filter((k) => prefixes.some((p) => k.startsWith(p)));

describe("P197 > l'écran ne garde aucune phrase en dur", () => {
  it("aucun accent français ne subsiste hors commentaire", () => {
    const restes = [...sansCommentaires.matchAll(/[À-ÿ]/g)].map((m) => {
      const ligne = sansCommentaires.slice(0, m.index).split("\n").length;
      return `${ligne}: ${sansCommentaires.slice(m.index - 30, m.index + 30)}`;
    });
    expect(restes, `phrases en dur :\n${restes.join("\n")}`).toEqual([]);
  });

  it("les phrases retirées ne reviennent pas, même sans accent", () => {
    const retirees = [
      "Paramètres",
      "Profil",
      "Sécurité",
      "Organisation",
      "Données",
      "Profil utilisateur",
      "Statut",
      "Actif",
      "Inactif",
      "Nom",
      "Pays",
      "Plan actuel",
      "Importer",
      "Réinitialiser",
      "Annuler",
      "Aucune facture.",
      "Choisir",
      "Factures",
      "Payée",
      "Plans disponibles",
      "Exigée",
      "Non exigée",
      "Erreur",
      "Ancien mot de passe",
      "Nouveau mot de passe",
      "Nouvel e-mail",
      "3 utilisateurs",
      "Clients illimités",
      "Tous les modules",
    ];
    const revenues = retirees.filter((p) => ecran.includes(`"${p}"`) || ecran.includes(`>${p}<`) || ecran.includes(`> ${p}<`));
    expect(revenues, `phrases revenues : ${revenues.join(" · ")}`).toEqual([]);
  });

  it("l'offre commerciale lit ses noms et ses arguments dans le catalogue", () => {
    // Avant : `{ id: "trial", name: "Essai", features: ["1 cabinet", …] }`.
    expect(ecran).toContain("const PLANS: { id: \"trial\" | \"starter\" | \"pro\" | \"enterprise\"; nom: Cle; price: number; features: Cle[] }[]");
    // Aucun argument de plan n'est du texte libre : ce sont des clés.
    const args = [...ecran.matchAll(/features: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/"([^"]*)"/g)].map((x) => x[1]));
    expect(args.length).toBe(12);
    expect(args.filter((a) => !/^facturation\.[A-Za-z0-9]+$/.test(a)), `texte libre : ${args.join(" · ")}`).toEqual([]);
    expect(ecran).toContain("{tr(p.nom)}");
    expect(ecran).toContain("{tr(f)}");
  });

  it("chaque écran lit la langue du dossier, aucune langue en dur", () => {
    const lectures = ecran.split("db.preferences.langue").length - 1;
    expect(lectures).toBeGreaterThanOrEqual(3);
    expect(ecran).not.toMatch(/texteur\("(fr|en)"\)/);
  });
});

describe("P197 > la langue n'est plus recopiée d'écran en écran", () => {
  it("`texteur` vit dans i18n.ts, à côté de t()", () => {
    // P202 : `texteur` remplit aussi les `{places}` — même signature d'appel,
    // un paramètre optionnel de plus ; les écrans existants n'ont pas bougé.
    expect(i18n).toContain("export function texteur(langue: Langue): (cle: Cle, params?: Record<string, string | number>) => string");
    expect(i18n).toContain("export function remplirPlaces(");
    expect(t("parametres.titre", "en")).toBe("Settings");
    expect(texteur("en")("parametres.statut")).toBe("Status");
    expect(texteur("fr")("parametres.statut")).toBe("Statut");
  });

  it("aucun écran ne redéfinit sa propre fonction", () => {
    for (const page of ["src/pages/Portal.tsx", "src/pages/Settings.tsx"]) {
      const src = lire(page);
      expect(src, page).not.toContain("function texteur(");
      expect(src, page).toContain("texteur(");
    }
  });
});

describe("P197 > le catalogue des paramètres est complet et paritaire", () => {
  it("chaque clé existe dans les deux langues, non vide", () => {
    expect(clefsDeLEcran.length).toBeGreaterThanOrEqual(90);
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
    const citees = new Set([...ecran.matchAll(/"(parametres|facturation)\.[A-Za-z0-9]+"/g)].map((m) => m[0].slice(1, -1)));
    expect([...citees].filter((c) => !clefsDeLEcran.includes(c as Cle))).toEqual([]);
    const inutilisees = clefsDeLEcran.filter((c) => !citees.has(c));
    expect(inutilisees, `clés jamais lues : ${inutilisees.join(", ")}`).toEqual([]);
  });

  it("les deux langues disent la même chose, chacune dans ses mots", () => {
    expect(t("facturation.planEssai", "en")).toBe("Trial");
    expect(t("facturation.fClientsIllimites", "en")).toBe("Unlimited clients");
    expect(t("facturation.parMois", "en")).toBe("/month");
    expect(t("parametres.politiqueTitre", "en")).toBe("Firm third-party policy");
    expect(t("parametres.nif", "en")).toBe("TIN");
    expect(t("parametres.resetTitre", "en")).toBe("Reset the demonstration data?");
  });
});
