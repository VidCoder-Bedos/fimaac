import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { libelleActionAudit, libelleEntiteAudit } from "../auditLibelles";
import { seedDatabase } from "../seed";
import { texteSansRefs } from "../lettrageTrace";
import { CATALOGUE } from "../i18n";

const lire = (p: string) => readFileSync(p, "utf8");

/** Les codes d'action réellement émis : ceux des appels `audit(...)`. */
function actionsEcrites(): string[] {
  const source = lire("src/lib/actions.ts");
  const codes = new Set<string>();
  for (const appel of source.matchAll(/audit\(([^;]{0,300}?)\);/g)) {
    for (const c of appel[1].matchAll(/"([A-Z][A-Z_0-9]{3,})"/g)) codes.add(c[1]);
  }
  return [...codes].sort();
}

/** Les entités réellement désignées : les `"Entité"` des mêmes appels. */
function entitesEcrites(): string[] {
  const source = lire("src/lib/actions.ts");
  const noms = new Set<string>();
  for (const appel of source.matchAll(/audit\(([^;]{0,300}?)\);/g)) {
    const args = [...appel[1].matchAll(/"([A-Za-z][A-Za-z_]{2,})"/g)].map((m) => m[1]);
    // Le 4e champ d'un appel est l'entité, le 3e l'action : on garde celles qui
    // ressemblent à un nom d'entité (majuscule initiale, pas de souligné).
    for (const a of args) if (/^[A-Z][a-z][a-zA-Z]*$/.test(a)) noms.add(a);
  }
  return [...noms].sort();
}

describe("P162 — le journal d'audit parle la langue du dossier", () => {
  it("les gestes comptables se disent en français", () => {
    expect(libelleActionAudit("LETTER")).toBe("Lettrage");
    expect(libelleActionAudit("UNLETTER")).toBe("Délettrage");
    expect(libelleActionAudit("VALIDATE_ENTRY")).toBe("Validation d'écriture");
    expect(libelleActionAudit("COUNTER_ENTRY")).toBe("Contre-passation d'écriture");
    expect(libelleActionAudit("PLATFORM_SEED")).toBe("Initialisation de la plateforme");
    expect(libelleActionAudit("RECONCILE")).toBe("Rapprochement bancaire");
  });

  it("les entités se disent comme à l'écran : « Ligne d'écriture », pas `JournalEntryLine`", () => {
    expect(libelleEntiteAudit("JournalEntryLine")).toBe("Ligne d'écriture");
    expect(libelleEntiteAudit("JournalEntry")).toBe("Écriture");
    expect(libelleEntiteAudit("ThirdParty")).toBe("Tiers");
    expect(libelleEntiteAudit("System")).toBe("Système");
  });

  it("un code inconnu s'affiche tel quel : on ne cache pas ce que la base dit", () => {
    // Une action ajoutée sans libellé doit se voir, pas devenir « Action inconnue ».
    expect(libelleActionAudit("EXPORT_FOO")).toBe("EXPORT_FOO");
    expect(libelleEntiteAudit("QuelqueChose")).toBe("QuelqueChose");
    expect(libelleActionAudit("")).toBe("");
  });

  it("chaque action émise par le code a un libellé, et aucun ne sent le code machine", () => {
    const codes = actionsEcrites();
    expect(codes.length).toBeGreaterThan(60);
    const sansLibelle = codes.filter((c) => libelleActionAudit(c) === c);
    expect(sansLibelle).toEqual([]);
    for (const c of codes) {
      const libelle = libelleActionAudit(c);
      expect(libelle).not.toContain("_");
      expect(libelle).not.toBe(c.toLowerCase());
      expect(libelle.trim()).toBe(libelle);
      expect(libelle.length).toBeGreaterThan(3);
    }
  });

  it("chaque entité désignée par le code a un libellé", () => {
    // P170 — « Mission » est déjà le mot français : son libellé **est** son code,
    // et c'est la seule exception admise (toute autre égalité est un code brut).
    const DEJA_FRANCAIS = new Set(["Mission"]);
    const entites = entitesEcrites();
    expect(entites.length).toBeGreaterThan(15);
    expect(entites.filter((e) => libelleEntiteAudit(e) === e && !DEJA_FRANCAIS.has(e))).toEqual([]);
    expect(libelleEntiteAudit("Mission")).toBe("Mission");
  });

  it("le dossier de démonstration n'affiche plus un seul code machine", () => {
    const db = seedDatabase();
    expect(db.auditLogs.length).toBeGreaterThan(0);
    for (const l of db.auditLogs) {
      expect(libelleActionAudit(l.action)).not.toBe(l.action);
      expect(libelleEntiteAudit(l.entity)).not.toBe(l.entity);
      // Le détail est déjà nettoyé de ses identifiants depuis la P138.
      expect(texteSansRefs(l.after)).not.toContain("lignes:");
    }
    expect(db.auditLogs.map((l) => libelleActionAudit(l.action))).toContain("Lettrage");
  });

  it("l'écran nomme son tableau et cherche ce qu'il montre (gardes de source)", () => {
    const page = lire("src/pages/AdminPages.tsx");
    const journal = page.slice(page.indexOf("export function AdminAudit("));
    // Le tableau du journal s'appelait « Country packs disponibles » : copié-collé.
    expect(journal).toContain('aria-label={tr("adminAudit.table")}');
    expect(CATALOGUE.fr["adminAudit.table"]).toBe("Journal d'audit");
    expect(CATALOGUE.en["adminAudit.table"]).toBe("Audit log");
    expect(journal).not.toContain("Country packs disponibles");
    // P195 — le libellé se demande dans la langue du dossier ; le code reste
    // lisible dans la recherche (on cherche ce que l'écran montre **et** le code).
    expect(journal).toContain("{libelleActionAudit(l.action, langue)}");
    expect(journal).toContain("{libelleEntiteAudit(l.entity, langue)}");
    expect(journal).toContain("libelleActionAudit(l.action, langue), libelleActionAudit(l.action)");
    expect(journal).toContain("libelleEntiteAudit(l.entity, langue), libelleEntiteAudit(l.entity)");
    // Le fil d'activité du tableau de bord ne recopie pas le code en minuscules.
    expect(page).toContain("{libelleActionAudit(l.action, db.preferences.langue)}");
    expect(page).not.toContain('l.action.replace(/_/g, " ").toLowerCase()');
  });
});
