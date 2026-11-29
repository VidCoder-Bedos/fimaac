/**
 * P77 — L'onglet se met dans l'URL.
 *
 * La P68 avait laissé sa limite écrite : « l'onglet actif n'est pas dans l'URL
 * — un rechargement revient au premier onglet, et le lien profond vers
 * "Contrôles de base" est impossible ». Ici : lire l'onglet demandé en le
 * validant, l'écrire sans détruire les autres paramètres, et ne rien écrire
 * quand c'est l'onglet par défaut.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CLE_ONGLET, ecrireOnglet, lireOnglet, urlAvecOnglet } from "../ongletUrl";

const IDS = ["edit", "checks", "coherence", "univ"];

const lire = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

describe("P77 — l'onglet dans l'URL", () => {
  it("lit l'onglet demandé, et refuse un onglet qui n'existe pas", () => {
    expect(lireOnglet("?onglet=checks", IDS, "edit")).toBe("checks");
    expect(lireOnglet("onglet=coherence", IDS, "edit")).toBe("coherence");
    expect(lireOnglet("?onglet=balance", IDS, "edit")).toBe("edit"); // inconnu → défaut
    expect(lireOnglet("", IDS, "edit")).toBe("edit");
    expect(lireOnglet("?autre=1", IDS, "edit")).toBe("edit");
  });

  it("écrit l'onglet courant sans détruire les autres paramètres", () => {
    expect(ecrireOnglet("checks", IDS, "edit")).toBe(`?${CLE_ONGLET}=checks`);
    expect(ecrireOnglet("checks", IDS, "edit", "dossier=c1")).toBe(`?dossier=c1&${CLE_ONGLET}=checks`);
  });

  it("ne pollue pas l'URL avec l'onglet par défaut", () => {
    expect(ecrireOnglet("edit", IDS, "edit")).toBe("");
    // Retour au défaut : le paramètre disparaît, les autres restent.
    expect(ecrireOnglet("edit", IDS, "edit", "onglet=checks&dossier=c1")).toBe("?dossier=c1");
    // Onglet inconnu dans l'URL : on écrit le défaut, donc rien.
    expect(ecrireOnglet("inconnu", IDS, "edit", "onglet=inconnu")).toBe("");
  });

  it("l'aller-retour est stable", () => {
    for (const id of IDS) {
      const q = ecrireOnglet(id, IDS, "edit");
      expect(lireOnglet(q, IDS, "edit")).toBe(id);
    }
  });

  it("l'URL complète garde le chemin et l'ancre", () => {
    expect(urlAvecOnglet("/liasse", "", "#/liasse", "checks", IDS, "edit")).toBe("/liasse?onglet=checks#/liasse");
  });

  it("les deux écrans lisent et écrivent l'onglet, et les onglets sont de vrais onglets", () => {
    // P82 — la mécanique est désormais dans `useOngletUrl` (une seule copie) ;
    // le garde-fou exige donc le hook, pas les deux fonctions recopiées.
    for (const page of ["src/pages/Accounting.tsx", "src/pages/Liasse.tsx"]) {
      const src = lire(page);
      expect(src).toContain("useOngletUrl(");
      expect(src).toContain("choisirOnglet");
      // Le tableau d'onglets est une constante : ses identifiants servent à valider l'URL.
      expect(src).toContain("ONGLETS_IDS");
    }
    const ui = lire("src/components/ui.tsx");
    expect(ui).toContain('role="tablist"');
    expect(ui).toContain('role="tab"');
    expect(ui).toContain('role="tabpanel"');
    expect(ui).toContain("ArrowRight");
    expect(ui).toContain("Home");
  });
});
