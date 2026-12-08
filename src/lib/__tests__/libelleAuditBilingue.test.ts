import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { libelleActionAudit, libelleEntiteAudit } from "../auditLibelles";

const source = () => readFileSync(join(process.cwd(), "src/lib/auditLibelles.ts"), "utf8");

/** Les clés d'une table du module, lues dans le texte (aucun export de plus). */
function clesDe(nom: string): string[] {
  const texte = source();
  // `const ACTIONS` doit désigner la table française, pas `ACTIONS_EN`.
  const debut = new RegExp(`const ${nom}(?:: [^=]+)? = \\{`).exec(texte)?.index ?? -1;
  expect(debut, `table ${nom} introuvable`).toBeGreaterThan(-1);
  const fin = Math.min(
    ...["\n};", "\n} as const;"].map((m) => texte.indexOf(m, debut)).filter((i) => i > 0),
  );
  const bloc = texte.slice(debut, fin);
  return [...bloc.matchAll(/^\s+([A-Za-z_]+):/gm)].map((m) => m[1]);
}

/**
 * P195 — le journal se lit dans la langue choisie, la base ne change pas.
 *
 * La P194 a appris à l'interface à parler deux langues pour la navigation. Le
 * journal d'audit restait français : « Ajustement de stock » pour un lecteur
 * anglophone. Le code machine (`ADJUST_STOCK`), lui, ne doit **jamais** changer
 * de langue : c'est ce que la base enregistre.
 */
describe("P195 — les libellés du journal en deux langues", () => {
  it("les deux tables d'actions portent exactement les mêmes codes", () => {
    const fr = clesDe("ACTIONS");
    const en = clesDe("ACTIONS_EN");
    expect(fr.length).toBeGreaterThan(100);
    expect(en.sort()).toEqual(fr.sort());
  });

  it("les deux tables d'entités portent exactement les mêmes codes", () => {
    expect(clesDe("ENTITES_EN").sort()).toEqual(clesDe("ENTITES").sort());
  });

  it("chaque code a un libellé anglais, et aucun n'est une copie du français", () => {
    /**
     * Un mot identique dans les deux langues existe (« Mission », « Note ») :
     * l'égalité seule ne prouve donc rien. Ce qui trahit une copie, c'est le
     * **français dans l'anglais** : accents, élisions, articles.
     */
    const marquesFrancaises = /[éèêëàâçùûôîïœ]|\b(d'|l'|une|des|du|aux?|d'un|d'une)\b/i;
    const verifier = (code: string, en: string) => {
      expect(en.trim(), code).not.toBe("");
      expect(en, `${code} : le libellé anglais contient du français`).not.toMatch(marquesFrancaises);
    };
    for (const code of clesDe("ACTIONS")) verifier(code, libelleActionAudit(code, "en"));
    for (const code of clesDe("ENTITES")) verifier(code, libelleEntiteAudit(code, "en"));
  });

  it("le français ne bouge pas : c'est le texte de référence", () => {
    expect(libelleActionAudit("ADJUST_STOCK")).toBe("Ajustement de stock");
    expect(libelleActionAudit("ADJUST_STOCK", "fr")).toBe("Ajustement de stock");
    expect(libelleEntiteAudit("JournalEntryLine")).toBe("Ligne d'écriture");
    expect(libelleEntiteAudit("JournalEntryLine", "fr")).toBe("Ligne d'écriture");
  });

  it("l'anglais dit la même chose, dans ses mots", () => {
    expect(libelleActionAudit("ADJUST_STOCK", "en")).toBe("Stock adjustment");
    expect(libelleActionAudit("LETTER", "en")).toBe("Lettering");
    expect(libelleActionAudit("VALIDATE_ENTRY", "en")).toBe("Entry validated");
    expect(libelleActionAudit("TAX_RULE_FORGET", "en")).toBe("Withdrawn version forgotten (trash)");
    expect(libelleEntiteAudit("JournalEntryLine", "en")).toBe("Entry line");
    expect(libelleEntiteAudit("TaxRule", "en")).toBe("Tax rule");
  });

  it("un code inconnu s'affiche tel qu'il est enregistré, dans les deux langues", () => {
    // Une trace d'audit qui afficherait « action inconnue » cacherait le seul
    // mot que la base sait dire.
    expect(libelleActionAudit("CODE_INVENTE", "fr")).toBe("CODE_INVENTE");
    expect(libelleActionAudit("CODE_INVENTE", "en")).toBe("CODE_INVENTE");
    expect(libelleEntiteAudit("EntiteInventee", "en")).toBe("EntiteInventee");
  });

  it("une langue inconnue se lit en français, jamais en clé", () => {
    expect(libelleActionAudit("LETTER", "xx" as never)).toBe("Lettrage");
    expect(libelleEntiteAudit("TaxRule", "xx" as never)).toBe("Règle fiscale");
  });
});
