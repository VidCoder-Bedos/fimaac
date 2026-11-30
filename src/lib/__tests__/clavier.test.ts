/**
 * P94 — Ce qui se clique à la souris se clique au clavier.
 *
 * Le registre promettait une « navigation clavier des tableaux ». Le tri a été
 * livré (PR #45), l'activation non : mesuré sur l'arbre syntaxique, **15**
 * éléments rendus en DOM portaient un `onClick` sans `role`, `tabIndex` ni
 * `onKeyDown` — dont les cartes de dossier, les formalités du portail et le
 * détail d'une écriture, c'est-à-dire les trois gestes les plus courants.
 *
 * Ici : la règle pure (`touchesClavier`) et la garde qui l'impose.
 */
import { afterAll, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { touchesClavier } from "../clavier";
import { auditerNomsAccessibles } from "../../../scripts/audit-aria.mjs";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

/** Événement clavier minimal : ce que la règle regarde vraiment. */
const touche = (key: string) => {
  let empeche = false;
  return {
    key,
    preventDefault: () => { empeche = true; },
    get empeche() { return empeche; },
  } as unknown as React.KeyboardEvent<HTMLElement> & { empeche: boolean };
};

describe("P94 > la touche qui active", () => {
  it("Entrée, Espace et l'ancienne orthographe activent ; les autres touches non", () => {
    const active = (key: string) => {
      let appels = 0;
      touchesClavier(() => { appels++; }).onKeyDown(touche(key));
      return appels === 1;
    };
    for (const k of ["Enter", " ", "Spacebar"]) expect(active(k), k).toBe(true);
    for (const k of ["a", "Tab", "Escape", "ArrowDown", "Entrée"]) expect(active(k), k).toBe(false);
  });
});

describe("P94 > touchesClavier rend un élément activable", () => {
  it("annonce un bouton, entre dans la tabulation, et écoute le clavier", () => {
    let appels = 0;
    const props = touchesClavier(() => { appels++; });
    expect(props.role).toBe("button");
    expect(props.tabIndex).toBe(0);
    expect(typeof props.onKeyDown).toBe("function");
    expect(appels).toBe(0);
  });

  it("déclenche l'action sur Entrée et sur Espace, en empêchant le défilement", () => {
    let appels = 0;
    const props = touchesClavier(() => { appels++; });
    const entree = touche("Enter");
    props.onKeyDown(entree);
    expect(appels).toBe(1);
    expect(entree.empeche).toBe(true);
    const espace = touche(" ");
    props.onKeyDown(espace);
    expect(appels).toBe(2);
    expect(espace.empeche).toBe(true);
  });

  it("ne déclenche rien sur une touche ordinaire", () => {
    let appels = 0;
    const props = touchesClavier(() => { appels++; });
    const lettre = touche("a");
    props.onKeyDown(lettre);
    expect(appels).toBe(0);
    expect(lettre.empeche).toBe(false);
  });
});

describe("P94 > la garde de l'audit", () => {
  const audit = auditerNomsAccessibles(process.cwd());

  it("le balayage voit les éléments cliquables rendus en DOM", () => {
    // Contrôle négatif : un compteur à zéro rendrait la garde verte pour rien.
    expect(audit.compte.cliquables).toBeGreaterThan(5);
  });

  it("aucun élément rendu en DOM ne s'active qu'à la souris", () => {
    const liste = audit.anomalies
      .filter((a) => a.type === "clavier")
      .map((a) => `${a.fichier}:${a.ligne} ${a.extrait}`);
    expect(liste, `activation souris seule (étaler {...touchesClavier(…)} ou aria-hidden sur un fond) :\n${liste.join("\n")}`).toEqual([]);
  });

  it("les écrans qui portent une carte activable déclarent la règle", () => {
    for (const page of [
      "src/pages/Companies.tsx",
      "src/pages/AdminPages.tsx",
      "src/pages/ConformityWorkshop.tsx",
      "src/pages/Financials.tsx",
      "src/pages/Portal.tsx",
      "src/pages/StatementsWorkshop.tsx",
    ]) {
      expect(lire(page), page).toContain("touchesClavier(");
    }
  });

  it("le journal ouvre son détail par un bouton qui annonce son état", () => {
    const src = lire("src/pages/Accounting.tsx");
    expect(src).toContain("aria-expanded={isExp}");
    // Plus de zone cliquable muette dans les cellules du journal.
    expect(src).not.toMatch(/<td className="[^"]*cursor-pointer[^"]*" onClick=/);
  });

  it("les fonds superposés sont décoratifs et se ferment avec Échap", () => {
    const layout = lire("src/components/AppLayout.tsx");
    expect(layout).toContain('aria-hidden="true" onClick={() => setNotifOpen(false)}');
    expect(layout).toContain('Escape');
    const modal = lire("src/components/ui.tsx");
    expect(modal).toMatch(/aria-hidden="true" onClick=\{onClose\}/);
    // Le fond est un frère du dialogue, jamais son enveloppe : un parent
    // `aria-hidden` masquerait la modale entière aux lecteurs d'écran.
    expect(modal).not.toContain("onClick={onClose}>");
  });
});

describe("P94 > la règle échoue aussi sur un cas fabriqué", () => {
  const racine = mkdtempSync(join(tmpdir(), "fimaac-clavier-"));
  mkdirSync(join(racine, "src", "components"), { recursive: true });
  writeFileSync(join(racine, "src", "components", "ui.tsx"), "const Card = (p) => <div {...p} />;\n");
  writeFileSync(
    join(racine, "src", "Cas.tsx"),
    `<div>
  <div onClick={() => {}}>carte muette</div>
  <div onClick={() => {}} {...touchesClavier(() => {})}>carte activable</div>
  <div aria-hidden="true" onClick={() => {}} />
  <div onClick={(e) => e.stopPropagation()} />
  <Card onClick={() => {}} />
</div>
`,
  );
  afterAll(() => rmSync(racine, { recursive: true, force: true }));

  it("ne signale que les activations vraiment souris", () => {
    const { anomalies, compte } = auditerNomsAccessibles(racine);
    const clavier = anomalies.filter((a) => a.type === "clavier");
    expect(clavier.map((a) => a.ligne)).toEqual([2, 6]);
    expect(compte.cliquables).toBe(5);
  });
});
