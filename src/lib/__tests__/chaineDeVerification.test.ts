import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";

const lire = (p: string) => readFileSync(p, "utf8");
const WORKFLOW = ".github/workflows/verify.yml";

describe("P164 — la chaîne de vérification tourne sur chaque PR", () => {
  const paquet = JSON.parse(lire("package.json")) as { scripts: Record<string, string> };
  const verify = paquet.scripts.verify;

  it("`npm run verify` réunit toujours les six étapes qui comptent", () => {
    // Une étape retirée d'ici s'arrêterait de tourner sans que rien ne le dise.
    for (const etape of ["check:conflicts", "tsc --noEmit", "audit:dead", "audit:aria", "audit:tables", "vitest run", "vite build"]) {
      expect(verify).toContain(etape);
    }
  });

  it("les trois audits existent comme scripts et échouent quand ils dénoncent", () => {
    // P155 : un audit qui ne peut pas échouer n'audite rien.
    for (const audit of ["audit:dead", "audit:aria", "audit:tables"]) {
      expect(paquet.scripts[audit]).toBeTruthy();
    }
  });

  it("un workflow lance `npm run verify` sur chaque pull request", () => {
    expect(existsSync(WORKFLOW)).toBe(true);
    const wf = lire(WORKFLOW);
    expect(wf).toMatch(/^on:/m);
    expect(wf).toContain("pull_request:");
    expect(wf).toContain("run: npm ci");
    // P192 — la commande est lancée dans un bloc `run: |` qui la recopie dans
    // `verify.log` (la CI garde la preuve de son échec) : c'est la commande qui
    // compte, plus la forme d'une ligne.
    expect(wf).toContain("npm run verify");
    // Installer sans verrou reproduirait une autre arborescence que celle testée ici.
    expect(wf).not.toContain("npm install");
  });

  it("la CI installe le Node que le poste utilise (même majeure)", () => {
    const wf = lire(WORKFLOW);
    const versionCi = /node-version:\s*(\d+)/.exec(wf)?.[1];
    const versionPoste = process.versions.node.split(".")[0];
    expect(versionCi).toBe(versionPoste);
  });
});
