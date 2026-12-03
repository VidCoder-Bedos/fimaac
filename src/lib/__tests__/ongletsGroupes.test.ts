/**
 * P108 — Un groupe d'onglets se souvient, et se parcourt.
 *
 * Le registre laissait « le sous-niveau coûte toujours un clic ». Dans
 * `GroupedTabs` (Comptabilité, Liasse), cliquer un groupe sautait **toujours**
 * à son premier onglet : depuis « Génération », atteindre « Notes annexes »
 * demandait deux clics, et chaque retour dans le groupe repartait de zéro. Et
 * la rangée de groupes, `role="tablist"`, n'avait ni flèches ni arrêt de
 * tabulation suiveur — alors que la rangée du dessous les a depuis la P77.
 *
 * Règles verrouillées : la mémoire (préférence de session, pas une adresse),
 * sa validation (un onglet disparu retombe sur le premier), le fait de ne pas
 * bouger quand on est déjà dans le groupe, et le clavier du sous-niveau.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { memoriser, ongletCible } from "../ongletsGroupes";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

/** Les trois groupes réels de la Liasse (P68). */
const GROUPES = [
  { id: "import", tabs: [{ id: "univ" }, { id: "reconst" }, { id: "bal6" }, { id: "fourni" }] },
  { id: "liasse", tabs: [{ id: "edit" }, { id: "checks" }, { id: "coherence" }] },
  { id: "annexes", tabs: [{ id: "tafire" }, { id: "notes" }, { id: "plan" }] },
];

describe("P108 > un groupe rouvre l'onglet où l'on travaillait", () => {
  it("le défaut d'avant : sans mémoire, le groupe saute à son premier onglet", () => {
    // Comportement de la P68, rejoué : `g.tabs[0].id` à chaque clic.
    expect(GROUPES[2].tabs[0].id).toBe("tafire");
    // Avec la mémoire, on retrouve « Notes annexes » : deux clics deviennent un.
    expect(ongletCible(GROUPES, "annexes", "edit", { annexes: "notes" })).toBe("notes");
  });

  it("sans mémoire, ou mémoire d'un onglet disparu, c'est le premier du groupe", () => {
    expect(ongletCible(GROUPES, "annexes", "edit", {})).toBe("tafire");
    expect(ongletCible(GROUPES, "annexes", "edit", { annexes: "onglet-supprime" })).toBe("tafire");
  });

  it("un lien profond n'est pas écrasé : l'onglet actif du groupe reste l'onglet actif", () => {
    // `?onglet=notes` arrive avec « notes » actif et une mémoire qui dit « plan ».
    expect(ongletCible(GROUPES, "annexes", "notes", { annexes: "plan" })).toBe("notes");
  });

  it("cliquer le groupe où l'on est ne déplace rien", () => {
    expect(ongletCible(GROUPES, "liasse", "checks", {})).toBe("checks");
  });

  it("un groupe inconnu ne rend rien (jamais un onglet inventé)", () => {
    expect(ongletCible(GROUPES, "inexistant", "edit", {})).toBeNull();
    expect(ongletCible([], "annexes", "edit", {})).toBeNull();
  });
});

describe("P108 > la mémoire", () => {
  it("retient l'onglet dans son groupe, et seulement celui-là", () => {
    const m = memoriser(GROUPES, "notes", {});
    expect(m).toEqual({ annexes: "notes" });
    expect(memoriser(GROUPES, "checks", m)).toEqual({ annexes: "notes", liasse: "checks" });
  });

  it("remplace la valeur précédente du même groupe", () => {
    const m = memoriser(GROUPES, "plan", { annexes: "notes" });
    expect(m).toEqual({ annexes: "plan" });
  });

  it("ignore un onglet inconnu et ne réécrit pas une mémoire identique", () => {
    const base = { annexes: "notes" };
    expect(memoriser(GROUPES, "onglet-fantome", base)).toBe(base);
    expect(memoriser(GROUPES, "notes", base)).toBe(base);
  });

  it("un aller-retour entre groupes retrouve les deux onglets", () => {
    let m = {};
    m = memoriser(GROUPES, "bal6", m);
    m = memoriser(GROUPES, "notes", m);
    expect(ongletCible(GROUPES, "import", "notes", m)).toBe("bal6");
    expect(ongletCible(GROUPES, "annexes", "bal6", m)).toBe("notes");
  });
});

describe("P108 > le composant suit ces règles", () => {
  const src = lire("src/components/ui.tsx");
  const composant = src.slice(src.indexOf("export function GroupedTabs("), src.indexOf("/* ---------------- StatCard"));

  it("la rangée de groupes passe par la règle au lieu de `tabs[0]`", () => {
    expect(composant).toContain("ongletCible(groups, g.id, active, memoire)");
    expect(composant).not.toContain("onChange(g.tabs[0].id)");
    // P165 — la mémoire ne s'écrit plus dans l'updater de `setState` (l'écrire
    // dans une fonction que React peut rejouer écrirait deux fois dans le
    // stockage) : elle est calculée à part, puis enregistrée.
    expect(composant).toContain("memoriser(groups, id, memoire)");
  });

  it("le sous-niveau se parcourt au clavier comme le niveau du dessus", () => {
    expect(composant).toContain('role="tablist" aria-label="Sections" onKeyDown={deplacer}');
    expect(composant).toContain('e.key === "ArrowRight"');
    expect(composant).toContain('e.key === "Home"');
    expect(composant).toContain("tabIndex={actif ? 0 : -1}");
    expect(composant).toContain("id={`groupe-onglet-${g.id}`}");
  });

  it("la rangée intérieure retient aussi l'onglet choisi", () => {
    expect(composant).toContain("<Tabs tabs={groupe.tabs} active={active} onChange={choisir} />");
  });
});
