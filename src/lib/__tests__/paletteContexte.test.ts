/**
 * P95 — La palette part de l'écran où je suis.
 *
 * Le registre promettait, depuis la P19, des « commandes contextuelles » et un
 * « historique des dernières commandes ». Les 18 commandes de la palette étaient
 * les mêmes partout : depuis Comptabilité, chercher « balance » menait à la page
 * Comptabilité, pas à l'onglet Balance — et il fallait ensuite viser l'onglet à
 * la souris, alors que les onglets vivent dans l'URL depuis la P92.
 *
 * Ici : les liens profonds sont **vérifiés contre les écrans qui les honorent**
 * (un `?onglet=` inventé fait échouer la suite), et l'historique est éprouvé
 * pour ce qu'il est : une liste bornée, sans doublon, tolérante au stockage
 * corrompu.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { COMMANDES_ECRAN, commandesDeLEcran, nomEcran } from "../commandesEcran";

/** Forme d'une entrée de la table, sans exporter un type que seul le test lit. */
type CommandeEcran = (typeof COMMANDES_ECRAN)[number];
import {
  ajouterRecente,
  commandesRecentes,
  lireRecentes,
  serialiserRecentes,
} from "../paletteHistorique";

/** Le plafond de l'historique, écrit ici comme la promesse le dit : cinq. */
const PLAFOND_RECENTS = 5;

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

/** La source qui honore chaque destination (deux écrans vivent dans Financials). */
const DESTINATIONS: Record<string, string> = {
  "/app/comptabilite": "src/pages/Accounting.tsx",
  // P102 — les écrans sans onglets répondent par une intention (`?<geste>=1`).
  "/app/documents": "src/pages/Documents.tsx",
  "/app/banque": "src/pages/Operations.tsx",
  "/app/immobilisations": "src/pages/Operations.tsx",
  "/app/stocks": "src/pages/Operations.tsx",
  "/app/paie": "src/pages/Operations.tsx",
  "/app/entreprises": "src/pages/Companies.tsx",
  "/app/liasse": "src/pages/Liasse.tsx",
  "/app/fiscalite": "src/pages/Tax.tsx",
  "/app/etats-financiers": "src/pages/Financials.tsx",
  "/app/rapports": "src/pages/Financials.tsx",
  "/app/obligations": "src/pages/Obligations.tsx",
  "/app/conformite": "src/pages/ConformityWorkshop.tsx",
  "/app/atelier-etats": "src/pages/StatementsWorkshop.tsx",
  "/app/demandes": "src/pages/Requests.tsx",
  // P110 — l'assistant et les paramètres ont enfin des gestes.
  "/app/ia": "src/pages/AIAssistant.tsx",
  "/app/parametres": "src/pages/Settings.tsx",
};

/**
 * P110 — les identifiants d'onglet qu'un écran honore réellement : ceux qu'il
 * écrit comme onglets (`id: "…"`, cas des `Tabs`), ceux de la liste littérale
 * passée au hook d'URL (`useOngletUrl([…])`), et ceux de la constante qu'il lui
 * passe (`useOngletUrl(ONGLETS, …)` → `const ONGLETS = […]`).
 *
 * Sans cette résolution, un écran qui déclare ses sous-vues en données — les six
 * agents de l'assistant — ne pouvait pas être vérifié.
 */
const ongletsDeclares = (source: string): Set<string> => {
  const ids = new Set<string>();
  for (const m of source.matchAll(/id:\s*"([^"]+)"/g)) ids.add(m[1]);
  const litteral = /use(?:Onglet|Filtre)Url\(\s*\[([^\]]*)\]/.exec(source);
  if (litteral) for (const m of litteral[1].matchAll(/"([^"]+)"/g)) ids.add(m[1]);
  const constante = /use(?:Onglet|Filtre)Url\(\s*([A-Za-z_$][\w$]*)\s*,/.exec(source)?.[1];
  if (constante) {
    const decl = new RegExp(`(?:const|let)\\s+${constante}\\b[^=]*=\\s*\\[([^\\]]*)\\]`).exec(source);
    if (decl) for (const m of decl[1].matchAll(/"([^"]+)"/g)) ids.add(m[1]);
  }
  return ids;
};

/**
 * La garde : un lien profond n'est honoré que si (1) il vise un écran connu,
 * (2) il désigne l'écran qui l'honore, (3) cet onglet y est réellement déclaré
 * (liste d'onglets ou `tabs={[…]}`).
 */
const lienHonore = (commande: CommandeEcran, source: string) => {
  const route = commande.to.split("?")[0];
  if (!commande.to.startsWith("/app/")) return false;
  if (DESTINATIONS[route] !== commande.fichier) return false;
  // Soit l'onglet est déclaré par l'écran (P95), soit le paramètre est une
  // intention réellement consommée (`useIntention("…")`, P102).
  const onglet = /[?&]onglet=([^&]+)/.exec(commande.to)?.[1];
  if (onglet) return ongletsDeclares(source).has(onglet);
  const intention = /[?&]([a-z_]+)=1/.exec(commande.to)?.[1];
  if (!intention) return false;
  return new RegExp(`useIntention\\(\\s*"${intention}"`).test(source);
};

describe("P95 > la table des commandes d'écran", () => {
  it("déclare des commandes pour les neuf écrans à onglets", () => {
    const routes = new Set(
      COMMANDES_ECRAN.map((c) => c.to.split("?")[0]),
    );
    for (const route of [
      "/app/comptabilite",
      // P110 — deux écrans de plus répondent à la palette.
      "/app/ia",
      "/app/parametres",
      "/app/liasse",
      "/app/fiscalite",
      "/app/etats-financiers",
      "/app/rapports",
      "/app/obligations",
      "/app/conformite",
      "/app/atelier-etats",
      "/app/demandes",
    ]) {
      expect(routes.has(route), route).toBe(true);
    }
  });

  it("chaque lien est un lien profond réel de l'écran qui le déclare", () => {
    const fautifs = COMMANDES_ECRAN.filter((c) => !lienHonore(c, lire(c.fichier)));
    expect(
      fautifs.map((c) => `${c.id} → ${c.to} (${c.fichier})`),
      `onglet non déclaré par l'écran :\n${fautifs.map((c) => `${c.id} → ${c.to}`).join("\n")}`,
    ).toEqual([]);
  });

  it("la garde refuse un onglet inventé — cas fabriqué", () => {
    const AccountingSource = lire("src/pages/Accounting.tsx");
    const vrai: CommandeEcran = { id: "x", label: "x", to: "/app/comptabilite?onglet=balance", fichier: "src/pages/Accounting.tsx" };
    const faux: CommandeEcran = { id: "y", label: "y", to: "/app/comptabilite?onglet=balanceGenerale", fichier: "src/pages/Accounting.tsx" };
    expect(lienHonore(vrai, AccountingSource)).toBe(true);
    expect(lienHonore(faux, AccountingSource)).toBe(false);
    // Un lien sans onglet n'est pas un lien profond.
    expect(lienHonore({ ...vrai, to: "/app/comptabilite" }, AccountingSource)).toBe(false);
    // Une intention que l'écran ne consomme pas est refusée (P102).
    expect(lienHonore({ id: "z", label: "z", to: "/app/documents?televerser=1", fichier: "src/pages/Documents.tsx" }, lire("src/pages/Documents.tsx"))).toBe(true);
    expect(lienHonore({ id: "z2", label: "z2", to: "/app/documents?imprimer=1", fichier: "src/pages/Documents.tsx" }, lire("src/pages/Documents.tsx"))).toBe(false);
    // P110 — les agents déclarés en liste sont honorés ; un agent inventé ne l'est pas.
    const ia = lire("src/pages/AIAssistant.tsx");
    expect(lienHonore({ id: "t", label: "t", to: "/app/ia?onglet=reporting", fichier: "src/pages/AIAssistant.tsx" }, ia)).toBe(true);
    expect(lienHonore({ id: "t2", label: "t2", to: "/app/ia?onglet=comptable", fichier: "src/pages/AIAssistant.tsx" }, ia)).toBe(false);
    expect(lienHonore({ id: "t3", label: "t3", to: "/app/parametres?onglet=data", fichier: "src/pages/Settings.tsx" }, lire("src/pages/Settings.tsx"))).toBe(true);
    expect(lienHonore({ id: "t4", label: "t4", to: "/app/parametres?onglet=facturation", fichier: "src/pages/Settings.tsx" }, lire("src/pages/Settings.tsx"))).toBe(false);
    // Mauvais écran déclaré pour la destination : la garde le voit aussi.
    const malRattache: CommandeEcran = { ...vrai, fichier: "src/pages/Tax.tsx" };
    expect(lienHonore(malRattache, lire("src/pages/Tax.tsx"))).toBe(false);
  });

  it("aucune commande d'écran ne réutilise l'identifiant d'une autre", () => {
    const ids = COMMANDES_ECRAN.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("P95 > la commande de l'écran courant", () => {
  it("rend les commandes de l'écran, groupées et nommées", () => {
    const list = commandesDeLEcran("/app/liasse");
    expect(list.length).toBeGreaterThan(0);
    for (const c of list) {
      expect(c.group).toBe("Depuis cet écran");
      expect(c.hint).toBe("Liasse fiscale");
      expect(c.to).toContain("/app/");
    }
    expect(nomEcran("/app/liasse")).toBe("Liasse fiscale");
  });

  it("suit les sous-routes de l'écran", () => {
    // Les écrans à détail (`/app/entreprises/:id`) gardent l'écran courant.
    expect(nomEcran("/app/comptabilite/") ).toBe("Comptabilité");
    expect(commandesDeLEcran("/app/demandes?onglet=docs").length).toBeGreaterThan(0);
  });

  it("ne prétend rien pour un écran qui n'en déclare pas", () => {
    for (const chemin of ["/portail", "/", "/app"]) {
      expect(commandesDeLEcran(chemin), chemin).toEqual([]);
      expect(nomEcran(chemin), chemin).toBeNull();
    }
  });

  it("une fiche entreprise reste sur l'écran Entreprises", () => {
    // P102 — la sous-route hérite des gestes de son écran : « Nouvelle
    // entreprise » reste proposé depuis une fiche, et le lien ramène à la liste.
    expect(nomEcran("/app/entreprises/c-1")).toBe("Entreprises");
    expect(commandesDeLEcran("/app/entreprises/c-1")[0].to).toBe("/app/entreprises?nouvelle=1");
  });

  it("la saisie demandée par la palette est honorée par l'écran Comptabilité", () => {
    const saisie = COMMANDES_ECRAN.find((c) => c.id === "ecr-new-entry");
    expect(saisie?.to).toBe("/app/comptabilite?onglet=entries&nouvelle=1");
    const src = lire("src/pages/Accounting.tsx");
    // Le paramètre ouvre l'éditeur ET se consomme : pas de réouverture au
    // rechargement. La consommation est écrite une fois (`useIntention`) et non
    // recopiée dans l'écran — c'est la garde de la P82.
    expect(src).toContain('useIntention(\n    "nouvelle"');
    expect(src).toContain('hasPermission(user?.role, "accounting.create")');
    const hook = lire("src/lib/useOngletUrl.ts");
    expect(hook).toContain('params.get(nom) === "1"');
    expect(hook).toContain("suite.delete(nom)");
  });
});

describe("P95 > l'historique des dernières commandes", () => {
  it("garde les cinq dernières, la plus récente en tête", () => {
    let suite: string[] = [];
    for (const id of ["a", "b", "c", "d", "e", "f"]) suite = ajouterRecente(suite, id);
    expect(suite).toEqual(["f", "e", "d", "c", "b"]);
    expect(suite.length).toBe(PLAFOND_RECENTS);
  });

  it("remonte une commande relancée au lieu de la dupliquer", () => {
    let suite = ["a", "b", "c"].reduce((acc, id) => ajouterRecente(acc, id), [] as string[]);
    expect(suite).toEqual(["c", "b", "a"]);
    suite = ajouterRecente(suite, "a");
    expect(suite).toEqual(["a", "c", "b"]);
    expect(new Set(suite).size).toBe(suite.length);
  });

  it("relit ce qu'il a écrit, et rien d'autre", () => {
    const suite = ajouterRecente(ajouterRecente([], "act-new-entry"), "ecr-balance");
    expect(lireRecentes(serialiserRecentes(suite), ["act-new-entry", "ecr-balance"])).toEqual(suite);
  });

  it("survit à un stockage corrompu ou à des commandes disparues", () => {
    expect(lireRecentes(null, ["a"])).toEqual([]);
    expect(lireRecentes("{pas du json", ["a"])).toEqual([]);
    expect(lireRecentes('{"a":1}', ["a"])).toEqual([]);
    expect(lireRecentes('["a", 42, null, "b"]', ["a", "b", "c"])).toEqual(["a", "b"]);
    // Une commande retirée du produit ne réapparaît pas vide.
    expect(lireRecentes('["disparue", "a"]', ["a"])).toEqual(["a"]);
    // Le plafond s'applique aussi à la relecture.
    expect(lireRecentes('["a","b","c","d","e","f"]', ["a", "b", "c", "d", "e", "f"])).toHaveLength(PLAFOND_RECENTS);
  });

  it("résout l'historique contre le catalogue courant, sans orphelin", () => {
    const catalogue = [{ id: "a", label: "A" }, { id: "b", label: "B" }];
    expect(commandesRecentes(["b", "inconnue", "a"], catalogue).map((c) => c.label)).toEqual(["B", "A"]);
  });
});

describe("P95 > la palette branche bien l'écran et l'historique", () => {
  const src = lire("src/components/GlobalSearch.tsx");

  it("lit la route courante et place ses commandes avant la navigation", () => {
    expect(src).toContain("useLocation()");
    expect(src).toContain("commandesDeLEcran(pathname)");
    // Les commandes de l'écran passent avant la navigation et les actions (la
    // sélection de la P97 vient encore avant, quand elle existe).
    expect(src.indexOf("...ecran, ...historique, ...STATIC_COMMANDS")).toBeGreaterThan(0);
  });

  it("mémorise la commande exécutée", () => {
    expect(src).toContain("ajouterRecente(recents, c.id)");
    expect(src).toContain("window.localStorage.setItem(CLE_RECENTS");
  });
});
