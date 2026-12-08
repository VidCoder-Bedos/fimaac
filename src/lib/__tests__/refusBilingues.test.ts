/**
 * P200 — Un refus se dit dans la langue du dossier.
 *
 * `actions.ts` refusait en français, dans le corps de la fonction : **142**
 * sites `error:` (98 littéraux, 30 modèles, 14 relais). Un cabinet anglophone
 * lisait « Exercice hors bornes (1990-2100). » au milieu d'un écran anglais, et
 * traduire l'écran n'y changeait rien — le mot naissait dans l'action.
 *
 * Le lot déplace les **mots** dans `refusAction.ts` (85 codes en P200, 120 après
 * P201, deux langues) et
 * laisse dans `actions.ts` les **valeurs** (`messageRefus("COMPTE_PAS_TIERS",
 * { compte })`).
 *
 * Ce qui reste volontairement français, et pourquoi :
 *   · la **trace d'audit** (`audit(…)`), qui est enregistrée — une trace ne
 *     réécrit pas son passé (P195) ;
 *   · les **notifications** (`notify(…)`), qui sont stockées dans le dossier ;
 *   · les **rapports d'import** (`issues`), qui sont un compte rendu de ce qui
 *     s'est passé à une date donnée.
 * Un refus, lui, est **prononcé** : il se dit maintenant, dans la langue de
 * maintenant.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { messageRefus } from "../refusAction";
import { setLangue } from "../actions";
import { attendreMutations, getDB } from "../store";

const ROOT = resolve(__dirname, "../../..");
const actions = readFileSync(join(ROOT, "src/lib/actions.ts"), "utf8");
const module = readFileSync(join(ROOT, "src/lib/refusAction.ts"), "utf8");

/**
 * Les codes, lus dans la table elle-même (c'est la source de vérité).
 *
 * Le plancher porte sur le lot P200 (85) : les lots suivants ajoutent des
 * codes, aucun n'en retire.
 */
const CODES = [...module.matchAll(/^ {2}([A-Z][A-Z0-9_]+): \{ fr: /gm)].map((m) => m[1]);

const placer = (modele: string) => [...modele.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/** Le texte d'un modèle d'expression qui n'est **pas** dans une `${…}`. */
function horsInterpolations(modele: string): string {
  let sortie = "";
  let i = 0;
  while (i < modele.length) {
    if (modele[i] === "$" && modele[i + 1] === "{") {
      let profondeur = 0;
      i += 1;
      do {
        if (modele[i] === "{") profondeur += 1;
        if (modele[i] === "}") profondeur -= 1;
        i += 1;
      } while (i < modele.length && profondeur > 0);
    } else {
      sortie += modele[i];
      i += 1;
    }
  }
  return sortie;
}

afterEach(() => {
  setLangue("fr");
});

describe("P200 > un refus se dit dans la langue du dossier", () => {
  it("le français reste le défaut", () => {
    expect(messageRefus("DOSSIER_MANQUANT")).toBe("Dossier manquant.");
    expect(messageRefus("EXERCICE_HORS_BORNES", undefined, "fr")).toBe("Exercice hors bornes (1990-2100).");
  });

  it("l'anglais dit ses mots, pas les nôtres", () => {
    expect(messageRefus("DOSSIER_MANQUANT", undefined, "en")).toBe("Missing file.");
    expect(messageRefus("EXERCICE_HORS_BORNES", undefined, "en")).toBe("Financial year out of range (1990-2100).");
    expect(messageRefus("COMPTE_PAS_TIERS", { compte: "411" }, "en")).toBe("Account 411 is not a third-party account.");
    expect(messageRefus("COMPTE_PAS_TIERS", { compte: "411" }, "fr")).toBe("Le compte 411 n'est pas un compte de tiers.");
  });

  it("les valeurs d'un refus se placent, dans les deux langues", () => {
    expect(messageRefus("COMPTE_NON_IMPUTABLE", { code: "401", libelle: "Fournisseurs" }, "fr"))
      .toBe("Le compte 401 (Fournisseurs) n'est pas imputable.");
    expect(messageRefus("COMPTE_NON_IMPUTABLE", { code: "401", libelle: "Suppliers" }, "en"))
      .toBe("Account 401 (Suppliers) cannot be posted to.");
    expect(messageRefus("ECRITURE_DESEQUILIBREE", { ecart: 1000 }, "en")).toContain("1000");
  });

  it("une place non fournie reste visible : un refus ne perd pas son numéro", () => {
    expect(messageRefus("COMPTE_PAS_TIERS", undefined, "fr")).toContain("{compte}");
    expect(messageRefus("COMPTE_PAS_TIERS", {}, "en")).toContain("{compte}");
  });

  it("un code inconnu rend son code : mieux qu'un refus muet", () => {
    expect(messageRefus("CODE_QUI_N_EXISTE_PAS" as never, undefined, "fr")).toBe("CODE_QUI_N_EXISTE_PAS");
  });

  it("la langue vient du dossier quand on ne l'impose pas", async () => {
    setLangue("en");
    await attendreMutations();
    expect(getDB().preferences.langue).toBe("en");
    expect(messageRefus("DOSSIER_MANQUANT")).toBe("Missing file.");
    setLangue("fr");
    await attendreMutations();
    expect(messageRefus("DOSSIER_MANQUANT")).toBe("Dossier manquant.");
  });
});

describe("P200 > le catalogue des refus est complet et paritaire", () => {
  it("85 codes au moins, deux formulations non vides, l'anglais n'est pas du français", () => {
    expect(CODES.length).toBeGreaterThanOrEqual(85);
    const marquesFrancaises = /[éèêëàâçùûôîïœ]|\b(d'|l'|une|des|du|aux?|d'un|d'une)\b/i;
    const fautifs: string[] = [];
    for (const code of CODES) {
      const fr = messageRefus(code as never, undefined, "fr");
      const en = messageRefus(code as never, undefined, "en");
      if (!fr.trim() || !en.trim()) fautifs.push(`${code} : libellé vide`);
      if (marquesFrancaises.test(en)) fautifs.push(`${code} : anglais en français`);
    }
    expect(fautifs, fautifs.join(" · ")).toEqual([]);
  });

  it("les deux langues portent les mêmes places", () => {
    const modeles = [...module.matchAll(/^ {2}([A-Z][A-Z0-9_]+): \{ fr: "((?:[^"\\]|\\.)*)", en: "((?:[^"\\]|\\.)*)" \},/gm)];
    expect(modeles.length).toBe(CODES.length);
    const ecarts = modeles
      .filter(([, , fr, en]) => placer(fr).join(",") !== placer(en).join(","))
      .map(([, code]) => code);
    expect(ecarts, `places différentes : ${ecarts.join(", ")}`).toEqual([]);
  });

  it("chaque code est réellement prononcé quelque part", () => {
    // P201 : les refus ne naissent plus seulement dans `actions.ts`, mais aussi
    // dans les modules de calcul (`periods`, `thirdParties`, corbeille…).
    const sources = ["src/lib/actions.ts", "src/lib/periods.ts", "src/lib/thirdParties.ts",
      "src/lib/delettragePartiel.ts", "src/lib/registreParCode.ts", "src/lib/corbeilleRegles.ts",
      "src/lib/versionsRegle.ts"].map((f) => readFileSync(join(ROOT, f), "utf8")).join("\n");
    // Un code peut être choisi par un ternaire (`messageRefus(cond ? "A" : "B")`) :
    // on exige qu'il soit cité sur une ligne qui appelle `messageRefus`.
    const muets = CODES.filter((code) =>
      !sources.split("\n").some((l) => l.includes("messageRefus(") && l.includes(`"${code}"`)),
    );
    expect(muets, `codes jamais employés : ${muets.join(", ")}`).toEqual([]);
  });
});

describe("P200 > l'action ne garde plus de phrase française dans ses refus", () => {
  it("aucun `error:` littéral ne reste", () => {
    const litteraux = [...actions.matchAll(/error:\s*(['"])((?:(?!\1).)*)\1/g)].map((m) => m[2]);
    expect(litteraux, `refus en dur : ${litteraux.join(" · ")}`).toEqual([]);
  });

  it("les deux modèles restants ne sont que des compositions, pas des phrases", () => {
    // `${prefixe} ${message}` et `${controle.blocages…}` assemblent des messages
    // produits ailleurs : ils n'apportent aucun mot à traduire.
    const modeles = [...actions.matchAll(/error:\s*`([^`]*)`/g)].map((m) => m[1]);
    expect(modeles).toHaveLength(2);
    for (const modele of modeles) {
      // Sans les valeurs interpolées (accolades imbriquées comprises), il ne
      // reste que de la ponctuation : aucune phrase à traduire ici.
      expect(horsInterpolations(modele).trim(), `${modele} : mots en dur`).toMatch(/^[\s.]*$/);
    }
  });

  it("le français qui reste est nommé : traces, notifications, rapports d'import", () => {
    // Ce qui est **enregistré** garde son mot (P195) ; la garde le vérifie en
    // refusant un refus français, pas en exigeant zéro accent dans le fichier.
    const refusFrancais = [...actions.matchAll(/messageRefus\("([A-Z_]+)"/g)].map((m) => m[1]);
    expect(refusFrancais.length).toBeGreaterThanOrEqual(98);
    expect(actions).toContain("audit(");
    expect(actions).toContain("notify(");
  });

  it("le module de refus n'écrit pas en base", () => {
    expect(module).not.toContain("mutate(");
    expect(module).not.toContain("persist(");
  });
});
