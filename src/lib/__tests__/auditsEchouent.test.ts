/**
 * P155 — Un audit qui ne peut pas échouer n'audite rien.
 *
 * Constat mesuré : `audit:aria` et `audit:dead` affichaient leur rapport puis
 * sortaient **toujours en 0** — un écran muet ou un export mort passait une
 * vérification verte. Seul `audit:tables` sortait en échec, et aucun des trois
 * n'était branché dans `npm run verify` : les trois gardes ne gardaient que
 * lorsqu'un humain les lançait et lisait la sortie.
 *
 * Décision : chaque audit **échoue** sur ce qu'il dénonce, et `verify` les
 * exécute avant les tests. Les scripts acceptent `--dir <racine>` pour qu'on
 * puisse prouver la sortie en échec sur un dépôt fabriqué, pas seulement
 * constater un zéro sur le dépôt réel.
 */
import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(__dirname, "../../..");
/**
 * Le mot `export` est composé à l'exécution : écrit d'un seul tenant dans une
 * chaîne, il serait lu par `dead-exports` comme une vraie déclaration — l'audit
 * compte les exports par balayage de texte, fixtures comprises.
 */
const EXPORT = ["ex", "port"].join("");

const lancer = (script: string, args: string[] = []) => {
  const r = spawnSync(process.execPath, [join(ROOT, "scripts", script), ...args], { cwd: ROOT, encoding: "utf8" });
  return { code: r.status, sortie: `${r.stdout || ""}${r.stderr || ""}` };
};

/** Un faux dépôt : `src/` et les fichiers qu'on veut y voir audités. */
function fauxDepot(fichiers: Record<string, string>): string {
  const racine = mkdtempSync(join(tmpdir(), "fimaac-audit-"));
  for (const [chemin, contenu] of Object.entries(fichiers)) {
    const complet = join(racine, chemin);
    mkdirSync(join(complet, ".."), { recursive: true });
    writeFileSync(complet, contenu);
  }
  return racine;
}

describe("P155 — la vérification branche les audits", () => {
  it("`npm run verify` exécute les trois audits, avant les tests", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
    const verify: string = pkg.scripts.verify;
    for (const audit of ["audit:dead", "audit:aria", "audit:tables"]) {
      expect(verify, `verify n'exécute pas ${audit}`).toContain(audit);
    }
    // Les audits passent avant les tests : une garde qui coûte 3 s doit arrêter
    // la vérification avant les 2 minutes de Vitest, pas après.
    expect(verify.indexOf("audit:dead")).toBeLessThan(verify.indexOf("vitest run"));
    expect(verify).toContain("vite build");
  });
});

describe("P155 — les audits sortent en 0 sur le dépôt réel", () => {
  it("aria, exports et tableaux : le dépôt est propre, et le dit en sortant en 0", () => {
    for (const script of ["audit-aria.mjs", "dead-exports.mjs", "audit-tables.mjs"]) {
      const { code } = lancer(script);
      expect(code, `${script} devrait sortir en 0 sur un dépôt propre`).toBe(0);
    }
  });
});

describe("P155 — la sortie en échec se prouve sur un dépôt fabriqué", () => {
  it("un contrôle sans nom fait échouer audit:aria", () => {
    const racine = fauxDepot({
      "src/pages/Faux.tsx": `${EXPORT} function Faux() {\n  return <div><input value="x" /></div>;\n}\n`,
    });
    try {
      const { code, sortie } = lancer("audit-aria.mjs", ["--dir", racine]);
      expect(code).toBe(1);
      expect(sortie).toContain("Anomalies");
      expect(sortie).toContain("anomalie(s)");
    } finally {
      rmSync(racine, { recursive: true, force: true });
    }
  });

  it("un export que personne n'utilise fait échouer audit:dead", () => {
    const racine = fauxDepot({
      "src/lib/mort.ts": `${EXPORT} function jamaisUtilisee(): number {\n  return 1;\n}\n`,
    });
    try {
      const { code, sortie } = lancer("dead-exports.mjs", ["--dir", racine]);
      expect(code).toBe(1);
      expect(sortie).toContain("MORTS");
      expect(sortie).toContain("export(s) mort(s)");
    } finally {
      rmSync(racine, { recursive: true, force: true });
    }
  });

  it("un tableau sans nom fait échouer audit:tables", () => {
    const racine = fauxDepot({
      "src/pages/Faux.tsx":
        `${EXPORT} function Faux() {\n  return <table><tbody><tr><td>1</td></tr></tbody></table>;\n}\n`,
    });
    try {
      const { code, sortie } = lancer("audit-tables.mjs", ["--dir", racine]);
      expect(code).toBe(1);
      // Depuis la P157, ce tableau cumule deux défauts (sans nom **et** sans
      // en-tête) : on vérifie l'échec et le défaut nommé, pas un total figé.
      expect(sortie).toContain("Anomalies : 2");
      expect(sortie).toContain("table sans nom");
    } finally {
      rmSync(racine, { recursive: true, force: true });
    }
  });

  it("un dépôt fabriqué propre sort en 0 : l'échec ne vient pas du lancement", () => {
    const racine = fauxDepot({
      "src/pages/Propre.tsx":
        `${EXPORT} function Propre() {\n  return <table aria-label="Compte de résultat"><thead><tr><th scope="col">Poste</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>;\n}\n`,
    });
    try {
      expect(lancer("audit-tables.mjs", ["--dir", racine]).code).toBe(0);
      expect(lancer("audit-aria.mjs", ["--dir", racine]).code).toBe(0);
    } finally {
      rmSync(racine, { recursive: true, force: true });
    }
  });
});
