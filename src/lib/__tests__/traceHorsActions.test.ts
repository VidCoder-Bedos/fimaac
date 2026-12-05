import { describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const EXPORT = "exp" + "ort";

/** Un dépôt fabriqué : les fichiers écrits comptent pour l'audit des traces. */
function depot(fichiers: Record<string, string>): string {
  const racine = mkdtempSync(join(tmpdir(), "fimaac-trace-hors-"));
  for (const [chemin, contenu] of Object.entries(fichiers)) {
    const complet = join(racine, chemin);
    mkdirSync(join(complet, ".."), { recursive: true });
    writeFileSync(complet, contenu);
  }
  return racine;
}

const lancer = (racine: string, json = false) =>
  spawnSync(process.execPath, ["scripts/audit-trace.mjs", "--racine", racine, ...(json ? ["--json"] : [])], {
    encoding: "utf8",
  });

const muet = (nom: string) => `${EXPORT} function ${nom}(){ mutate((s) => { s.compteur = 1; }); }`;
const trace = (nom: string) => `${EXPORT} function ${nom}(){ mutate((s) => { audit(s, "u", "o", "GESTE", "E", "1", "fait"); }); }`;

/**
 * P187 — aucun geste n'écrit hors du module d'actions, ou il est nommé.
 *
 * La garde de la P174/P175 ne lisait que `src/lib/actions.ts` : un module neuf
 * pouvait importer `mutate` et écrire dans l'état sans que rien ne le voie. Elle
 * lit désormais tout `src/`, exige que chaque module mutant soit nommé avec son
 * motif, et vérifie que **chacun de ses gestes** trace (par `audit(` ou par
 * `pushAudit(`).
 */
describe("P187 — la garde des traces couvre tout le dépôt", () => {
  it("le dépôt réel sort en 0 et nomme les modules hors actions", () => {
    const sortie = execFileSync(process.execPath, ["scripts/audit-trace.mjs"], { encoding: "utf8" });
    expect(sortie).toContain("Modules hors actions.ts : 2 (src/lib/auth.ts, src/lib/store.ts)");
    expect(sortie).toMatch(/Gestes mutants : \d+ · tracés : \d+ · exemptions motivées : \d+/);
  });

  it("les modules hors actions sont motivés dans le script, pas dans un commentaire", () => {
    const sortie = execFileSync(process.execPath, ["scripts/audit-trace.mjs", "--json"], { encoding: "utf8" });
    const rapport = JSON.parse(sortie) as { modulesHorsActions: string[]; problemes: string[] };
    expect(rapport.modulesHorsActions).toEqual(["src/lib/auth.ts", "src/lib/store.ts"]);
    expect(rapport.problemes).toEqual([]);
  });

  it("un module qui écrit hors d'actions.ts sans être nommé fait échouer la garde", () => {
    const racine = depot({
      "src/lib/actions.ts": trace("geste"),
      "src/lib/ailleurs.ts": trace("autreGeste"),
    });
    const r = lancer(racine);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("src/lib/ailleurs.ts — écrit dans l'état sans passer par actions.ts, et n'est pas nommé");
  });

  it("un geste muet dans un module nommé est signalé avec son fichier", () => {
    const racine = depot({
      "src/lib/actions.ts": trace("geste"),
      "src/lib/auth.ts": muet("oubli"),
    });
    const r = lancer(racine);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("src/lib/auth.ts:oubli — écrit dans le dossier sans laisser de trace");
  });

  it("un geste de session qui trace par pushAudit est accepté", () => {
    const racine = depot({
      "src/lib/actions.ts": trace("geste"),
      "src/lib/auth.ts": `${EXPORT} function connexion(){ mutate((s) => { pushAudit(s, "u", "o", "LOGIN", "Session", "1", "ok"); }); }`,
    });
    expect(lancer(racine).status).toBe(0);
  });

  it("les pages sont lues aussi : une écriture depuis un écran se voit", () => {
    const racine = depot({
      "src/lib/actions.ts": trace("geste"),
      "src/pages/Ecran.tsx": muet("ecritureDirecte"),
    });
    const r = lancer(racine);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("src/pages/Ecran.tsx — écrit dans l'état sans passer par actions.ts");
  });

  it("les tests ne sont pas comptés comme des gestes", () => {
    const racine = depot({
      "src/lib/actions.ts": trace("geste"),
      "src/lib/__tests__/faux.test.ts": muet("gesteDeTest"),
    });
    expect(lancer(racine).status).toBe(0);
  });
});
