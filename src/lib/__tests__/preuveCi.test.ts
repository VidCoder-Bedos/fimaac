import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const lire = (f: string) => readFileSync(join(process.cwd(), f), "utf8");
const workflow = () => lire(".github/workflows/verify.yml");
const vite = () => lire("vite.config.ts");

/**
 * P192 — la CI garde la preuve de son échec.
 *
 * Deux fois (P189, P191), `verify` est passé rouge en CI puis vert à la relance
 * sans qu'une ligne change, et **aucun journal n'était lisible** : l'API rendait
 * une erreur de stockage. Le diagnostic s'est fait à l'aveugle, en rejouant la
 * même commande — deux fois de suite la question « pourquoi ? » est restée sans
 * réponse. Ces tests tiennent la garde qui rend la réponse possible.
 */
describe("P192 — la CI garde la preuve de son échec", () => {
  it("la sortie de `verify` est écrite dans un fichier", () => {
    expect(workflow()).toContain("npm run verify 2>&1 | tee verify.log");
    // Sans `pipefail`, le code de sortie serait celui de `tee` : la CI serait
    // verte sur un échec. C'est le piège classique du tube.
    expect(workflow()).toContain("set -o pipefail");
  });

  it("l'échec dépose un artefact lisible après coup", () => {
    const yml = workflow();
    expect(yml).toContain("actions/upload-artifact");
    expect(yml).toContain("if: failure()");
    expect(yml).toContain("path: verify.log");
  });

  it("un `verify` bloqué ne tient pas un runner indéfiniment", () => {
    expect(workflow()).toMatch(/timeout-minutes: \d+/);
  });

  it("la chaîne tourne toujours sur chaque pull request", () => {
    const yml = workflow();
    expect(yml).toContain("pull_request:");
    expect(yml).toContain("npm ci");
    expect(yml).toContain("npm run verify");
  });

  it("le délai d'un test supporte un runner partagé sans masquer une boucle infinie", () => {
    const delai = Number(vite().match(/testTimeout:\s*([\d_]+)/)?.[1]?.replace(/_/g, "") ?? 0);
    expect(delai).toBeGreaterThanOrEqual(10_000);
    expect(delai).toBeLessThanOrEqual(60_000);
  });
});
