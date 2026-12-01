/**
 * P110 — La palette sait demander à l'assistant, et ouvrir les paramètres.
 *
 * Le registre laissait, après la P102 : « l'assistant IA et les paramètres n'ont
 * pas de geste à proposer ». Deux écrans, aucune commande. Et, plus gênant,
 * l'agent actif de l'assistant vivait dans un `useState` : impossible d'envoyer
 * « l'agent fiscal » à un collègue, alors que tous les autres sous-niveaux du
 * produit sont des adresses (P77, P104).
 *
 * Règles verrouillées : six agents adressables et **identiques** à `AGENTS`,
 * une intention pour écrire une question, quatre onglets de paramètres, et des
 * commandes de palette qui pointent réellement sur ces adresses.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { AGENTS } from "../ai";
import { COMMANDES_ECRAN } from "../commandesEcran";
import { memoriser } from "../ongletsGroupes";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const assistant = lire("src/pages/AIAssistant.tsx");
const parametres = lire("src/pages/Settings.tsx");

/** La liste passée au hook d'URL par l'écran de l'assistant. */
const idsAssistant = (): string[] => {
  const liste = /useOngletUrl\(\s*\[([^\]]*)\]/.exec(assistant)?.[1] ?? "";
  return [...liste.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
};

describe("P110 > l'agent est une adresse", () => {
  it("le défaut d'avant : l'agent venait d'un état local, donc l'URL n'en savait rien", () => {
    expect(assistant).not.toContain('useState("assistant")');
    expect(assistant).toContain("useOngletUrl([");
    expect(assistant).toContain("choisirAgent(a.id)");
  });

  it("les six identifiants d'URL sont exactement ceux des agents", () => {
    // Garde de dérive : un agent ajouté dans `ai.ts` sans adresse (ou l'inverse)
    // rend le lien profond muet.
    expect(idsAssistant()).toEqual(AGENTS.map((a) => a.id));
    expect(idsAssistant()).toHaveLength(6);
  });

  it("le défaut non écrit : l'assistant est la première adresse, donc l'URL reste propre", () => {
    const defaut = /useOngletUrl\(\s*\[[^\]]*\],\s*"([^"]+)"\s*\)/.exec(assistant)?.[1];
    expect(defaut).toBe("assistant");
    expect(idsAssistant()[0]).toBe(defaut);
  });

  it("écrire une question est un geste, pas un onglet", () => {
    expect(assistant).toContain('useIntention("demander"');
    expect(assistant).toContain("champ.current?.focus()");
    expect(assistant).toContain("ref={champ}");
  });
});

describe("P110 > la palette propose ces gestes", () => {
  const commandes = COMMANDES_ECRAN.filter((c) => c.to.startsWith("/app/ia") || c.to.startsWith("/app/parametres"));

  it("les six agents, plus le geste d'écrire", () => {
    const agents = commandes.filter((c) => c.to.startsWith("/app/ia?onglet=")).map((c) => c.to.split("onglet=")[1]);
    expect(agents).toEqual(AGENTS.map((a) => a.id));
    const intention = commandes.find((c) => c.to === "/app/ia?demander=1");
    expect(intention?.label).toContain("question");
  });

  it("les quatre onglets de paramètres, nommés un par un", () => {
    const ids = commandes.filter((c) => c.to.startsWith("/app/parametres?onglet=")).map((c) => c.to.split("onglet=")[1]);
    expect(ids).toEqual(["profile", "security", "org", "data"]);
    // « Sauvegarde des données » se cherche par son nom, pas par « Paramètres ».
    const donnees = commandes.find((c) => c.to.endsWith("onglet=data"))!;
    expect(donnees.label).toContain("Sauvegarde");
    expect(donnees.keywords).toContain("export");
  });

  it("chaque commande vise l'écran qui l'honore", () => {
    for (const c of commandes) {
      expect(c.fichier).toBe(c.to.startsWith("/app/ia") ? "src/pages/AIAssistant.tsx" : "src/pages/Settings.tsx");
    }
    // Les quatre onglets existent bien dans la liste lue par l'écran.
    expect(parametres).toContain('const ONGLETS: string[] = ["profile", "security", "org", "data"]');
  });
});

describe("P110 > ce que la mémoire d'onglets ne fait pas ici", () => {
  it("un groupe n'existe pas sur l'assistant : rien à mémoriser, rien à écraser", () => {
    // L'assistant n'a qu'un niveau. La règle de la P108 ne s'y applique pas, et
    // la mémoire vide reste vide (aucun état fantôme).
    expect(memoriser([{ id: "ia", tabs: idsAssistant().map((id) => ({ id })) }], "tax", {})).toEqual({ ia: "tax" });
    expect(assistant).not.toContain("GroupedTabs");
  });
});
