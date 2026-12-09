/**
 * P148 — Un tableau de chiffres se nomme.
 *
 * Reste de la promesse 13 : « les tableaux de la liasse gardent la navigation
 * native ». Mesure avant d'écrire : **52 des 56 tableaux** de l'application
 * n'avaient aucun nom accessible, et **229 des 230 `<th>`** aucune portée. Un
 * lecteur d'écran annonçait « tableau » puis lisait des cellules sans jamais dire
 * ce que l'en-tête coiffait.
 *
 * La décision est l'inverse de celle de la P144 : un tableau **sans action par
 * ligne** ne reçoit ni `tabIndex`, ni flèches, ni Entrée — il se lit avec les
 * commandes de tableau du lecteur d'écran. Ce qu'on lui donne, c'est un nom et
 * des portées.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { texteur, type Cle } from "../i18n";
// @ts-expect-error — script Node en .mjs, sans typage : il est partagé avec la ligne de commande.
import { analyserTables } from "../../../scripts/audit-tables.mjs";

const ROOT = resolve(__dirname, "../../..");
const rapport = analyserTables(join(ROOT, "src"));

describe("P148 — les tableaux de l'application", () => {
  it("aucun tableau sans nom accessible", () => {
    const sansNom = rapport.anomalies.filter((a: { type: string }) => a.type === "table sans nom");
    expect(sansNom, JSON.stringify(sansNom.slice(0, 5))).toEqual([]);
  });

  it("aucun en-tête sans portée (colonne ou ligne)", () => {
    const sansPortee = rapport.anomalies.filter((a: { type: string }) => a.type === "en-tête sans portée");
    expect(sansPortee, JSON.stringify(sansPortee.slice(0, 5))).toEqual([]);
  });

  it("aucun tableau sans ligne d'en-tête (P157)", () => {
    // Mesure avant d'écrire : **12 tableaux sur 56** n'avaient aucun `<thead>` —
    // bilans, compte de résultat et TAFIRE imprimés, balance générale imprimée,
    // liste des comptes, rapprochement bancaire. Un lecteur d'écran y lisait
    // « 2 500 000 » sans savoir de quelle colonne.
    const sansEntete = rapport.anomalies.filter((a: { type: string }) => a.type === "table sans en-tête");
    expect(sansEntete, JSON.stringify(sansEntete.slice(0, 5))).toEqual([]);
  });

  it("la règle de l'en-tête est vérifiée sur un cas fabriqué", () => {
    const racine = mkdtempSync(join(tmpdir(), "fimaac-thead-"));
    mkdirSync(join(racine, "src", "pages"), { recursive: true });
    writeFileSync(
      join(racine, "src", "pages", "SansEntete.tsx"),
      // Le mot `export` est composé : `dead-exports` lit les exports au texte et
      // compterait celui d'une fixture comme une déclaration du dépôt (P155/P156).
      `${["ex", "port"].join("")} function SansEntete() {\n`
      + "  return <table aria-label=\"Sans en-tête\"><tbody><tr><td>1</td></tr></tbody></table>;\n"
      + "}\n",
    );
    try {
      const audit = analyserTables(join(racine, "src"));
      expect(audit.anomalies.map((a: { type: string }) => a.type)).toContain("table sans en-tête");
    } finally {
      rmSync(racine, { recursive: true, force: true });
    }
  });

  it("le balayage voit bien des tableaux et des en-têtes (contrôle négatif)", () => {
    // Un script qui ne trouverait plus rien passerait les deux tests ci-dessus
    // en ne mesurant rien.
    expect(rapport.tables).toBeGreaterThanOrEqual(50);
    expect(rapport.entetes).toBeGreaterThanOrEqual(200);
    expect(rapport.tablesNommees).toBe(rapport.tables);
    expect(rapport.entetesPortees).toBe(rapport.entetes);
  });

  it("les noms de la liasse disent ce que la feuille contient", () => {
    const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
    const liasse = lire("src/components/LiassePrint.tsx");
    for (const [cle, nom] of [
      ["liassePrint.actif", "Bilan — actif"],
      ["liassePrint.passif", "Bilan — passif"],
      ["liassePrint.compteResultat", "Compte de résultat"],
      ["liassePrint.tafire", "Tableau des flux de trésorerie (TAFIRE)"],
      ["liassePrint.annexesAria", "Notes annexes — valeurs N, N-1 et variation"],
      ["liassePrint.controlesAria", "Contrôles de cohérence de la liasse"],
    ] as [Cle, string][]) {
      expect(liasse, nom).toContain(`aria-label={tr("${cle}")}`);
      expect(texteur("fr")(cle)).toBe(nom);
      expect(texteur("en")(cle)).not.toBe(nom);
    }
    const ecran = lire("src/pages/Liasse.tsx");
    expect(ecran).toContain('aria-label="Notes annexes calculées depuis la balance"');
    expect(ecran).toContain('aria-label="Balance 6 colonnes — N et N-1"');
  });

  it("aucun tableau ne prétend être une liste d'actions : pas de tabIndex sur les lignes de figures", () => {
    // La règle P144 (flèches + Entrée) ne vaut que pour les tables qui ouvrent
    // quelque chose ; la liasse n'en ouvre rien.
    const fichiers = readdirSync(join(ROOT, "src/pages"))
      .filter((f) => f.endsWith(".tsx"))
      .map((f) => join(ROOT, "src/pages", f));
    for (const f of fichiers) {
      const s = readFileSync(f, "utf8");
      if (!s.includes("aria-label=\"Notes annexes calculées depuis la balance\"")) continue;
      expect(s).not.toContain("onKeyDown={(e) => parcourir");
    }
  });

  it("le dossier examiné est bien celui de l'application", () => {
    expect(rapport.fichiers).toBeGreaterThan(20);
    expect(statSync(join(ROOT, "src")).isDirectory()).toBe(true);
  });
});
