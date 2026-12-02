/**
 * P136 — Une nature sans compte ne se calcule pas : elle se déclare.
 *
 * Dette ouverte depuis la P61 : « les charges non justifiées n'ont aucun compte
 * dédié ». Ce n'est pas un oubli de plan comptable — une charge non justifiée
 * n'est pas un compte, c'est une qualification : une dépense qui existe au 6xx
 * et dont la pièce manque. Aucune balance ne peut la désigner ; une personne,
 * oui, à condition de nommer ce qui manque.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { NATURES_RETRAITEMENT, natureRetraitement, validerDeclaration } from "../naturesRetraitement";
import { suggestAdjustments } from "../taxSuggestions";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("P136 > le catalogue nomme les deux origines", () => {
  it("les natures calculables ont des comptes, les déclarées n'en ont aucun", () => {
    const comptes = NATURES_RETRAITEMENT.filter((n) => n.origine === "compte");
    expect(comptes.map((n) => n.id)).toEqual(["penalites", "dons", "jetons"]);
    for (const n of comptes) expect(n.prefixes.length).toBeGreaterThan(0);

    const declarees = NATURES_RETRAITEMENT.filter((n) => n.origine === "declaree");
    expect(declarees.map((n) => n.id)).toEqual(["charges-non-justifiees"]);
    expect(declarees[0].prefixes).toEqual([]);
  });

  it("la charge non justifiée est une réintégration, et sa référence est exigée", () => {
    const nature = natureRetraitement("charges-non-justifiees")!;
    expect(nature.type).toBe("reintegration");
    expect(nature.referenceRequise).toBe(true);
    expect(nature.reference).toBe("");
    expect(nature.rationale).toContain("pièce justificative");
  });

  it("une nature inconnue ne s'invente pas", () => {
    expect(natureRetraitement("amendes-non-fiscales")).toBeUndefined();
    expect(natureRetraitement("")).toBeUndefined();
  });

  it("chaque identifiant est unique", () => {
    const ids = NATURES_RETRAITEMENT.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("P136 > une déclaration incomplète est refusée, avec sa raison", () => {
  const base = { natureId: "charges-non-justifiees", label: "Frais de mission sans note", montant: 450_000, reference: "Note absente — mars 2026" };

  it("une déclaration complète passe", () => {
    expect(validerDeclaration(base)).toEqual({ ok: true });
  });

  it("sans référence, une charge non justifiée n'est qu'une affirmation", () => {
    const verdict = validerDeclaration({ ...base, reference: "   " });
    expect(verdict.ok).toBe(false);
    expect(verdict.error).toContain("Référence requise");
  });

  it("sans libellé, on ne sait pas de quelles charges on parle", () => {
    const verdict = validerDeclaration({ ...base, label: " " });
    expect(verdict.ok).toBe(false);
    expect(verdict.error).toContain("libellé");
  });

  it("un montant nul ou négatif n'est pas une réintégration", () => {
    expect(validerDeclaration({ ...base, montant: 0 }).ok).toBe(false);
    expect(validerDeclaration({ ...base, montant: -1 }).ok).toBe(false);
    expect(validerDeclaration({ ...base, montant: Number.NaN }).ok).toBe(false);
  });

  it("une nature inconnue est refusée avant tout le reste", () => {
    const verdict = validerDeclaration({ ...base, natureId: "libre" });
    expect(verdict.ok).toBe(false);
    expect(verdict.error).toContain("Nature");
  });

  it("une nature à compte ne réclame pas de référence", () => {
    expect(validerDeclaration({ natureId: "penalites", label: "Amendes", montant: 10_000, reference: "" }).ok).toBe(true);
  });
});

describe("P136 > les propositions ne reprennent que les natures à compte", () => {
  it("la charge non justifiée n'est jamais proposée par la balance", () => {
    const suggestions = suggestAdjustments([{ code: "647", label: "Pénalités", debit: 200_000, credit: 0 }], [], "2026");
    expect(suggestions.map((s) => s.id)).toEqual(["penalites/2026"]);
    expect(suggestions.some((s) => s.id.startsWith("charges-non-justifiees"))).toBe(false);
  });
});

describe("P136 > l'écran demande la nature et la référence (garde de source)", () => {
  const page = lire("src/pages/Tax.tsx");

  it("le formulaire propose le catalogue et préremplit la nature choisie", () => {
    expect(page).toContain("{NATURES_RETRAITEMENT.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}");
    expect(page).toContain("const nature = natureRetraitement(e.target.value);");
  });

  it("la référence est exigée quand la nature l'exige", () => {
    expect(page).toContain("required={natureAdj?.referenceRequise}");
    expect(page).toContain("validerDeclaration({ natureId: adj.nature, label: adj.label, montant, reference: adj.reference })");
  });

  it("le catalogue est unique : les propositions lisent la même source", () => {
    expect(lire("src/lib/taxSuggestions.ts")).toContain('NATURES_RETRAITEMENT.filter((n) => n.origine === "compte")');
  });
});
