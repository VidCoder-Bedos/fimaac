/**
 * P118 — Trois vides de l'écran Entreprises.
 *
 * Défaut mesuré avant ce lot : une recherche sans résultat affichait « Aucune
 * entreprise — Ajoutez votre première entreprise cliente. » alors que le
 * portefeuille en contenait deux (et le sous-titre disait « 0 client(s) »). La
 * fiche introuvable et la fiche hors périmètre n'offraient aucun retour.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { raisonFicheEntreprise, raisonListeEntreprises } from "../videEntreprises";
import { seedDatabase } from "../seed";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("P118 > une recherche qui ne trouve rien n'est pas un portefeuille vide", () => {
  it("le défaut d'avant : 2 entreprises + une recherche « zzz » ne proposent pas de créer", () => {
    const r = raisonListeEntreprises(2, 0, "zzz")!;
    expect(r.titre).toBe("Aucune entreprise ne correspond à « zzz »");
    expect(r.description).toContain("2 entreprise(s) existent");
    expect(r.description).not.toContain("Ajoutez votre première");
    expect(r.reinitialiser).toBe(true);
  });

  it("le portefeuille vide propose la création, et ne parle pas de recherche", () => {
    const r = raisonListeEntreprises(0, 0, "")!;
    expect(r.titre).toBe("Aucune entreprise");
    expect(r.description).toContain("première entreprise");
    expect(r.reinitialiser).toBe(false);
  });

  it("sans texte de recherche mais tout masqué, la phrase ne cite pas de chaîne vide", () => {
    const r = raisonListeEntreprises(2, 0, "   ")!;
    expect(r.titre).toBe("Aucune entreprise affichée");
    expect(r.titre).not.toContain("« »");
  });

  it("des résultats ne produisent aucune raison", () => {
    expect(raisonListeEntreprises(2, 1, "tech")).toBeNull();
    expect(raisonListeEntreprises(0, 0, "x")).not.toBeNull(); // portefeuille vide : toujours muet sinon
  });

  it("la recherche est citée telle quelle, pas reformatée", () => {
    expect(raisonListeEntreprises(5, 0, "SARL Tech")!.titre).toContain("« SARL Tech »");
  });
});

describe("P118 > les deux fiches muettes proposent un retour", () => {
  it("l'identifiant inconnu dit les deux causes possibles", () => {
    const r = raisonFicheEntreprise("introuvable");
    expect(r.titre).toBe("Entreprise introuvable");
    expect(r.description).toContain("supprimé");
    expect(r.description).toContain("recopiée");
    expect(r.retour).toBe(true);
  });

  it("le dossier hors périmètre dit que le dossier existe", () => {
    const r = raisonFicheEntreprise("hors_perimetre");
    expect(r.titre).toBe("Accès non autorisé");
    expect(r.description).toContain("existe");
    expect(r.description).toContain("rattachée à votre cabinet");
    expect(r.retour).toBe(true);
  });

  it("les deux titres diffèrent : ce n'est pas la même cause", () => {
    expect(raisonFicheEntreprise("introuvable").titre).not.toBe(raisonFicheEntreprise("hors_perimetre").titre);
  });
});

describe("P118 > le cas de la démo", () => {
  it("le portefeuille du cabinet contient 2 dossiers, donc une recherche vide les cite", () => {
    const db = seedDatabase();
    const cabinet = db.organizations.find((o) => o.id === "org-cabinet-demo")!;
    const total = db.companies.filter((c) => c.organizationId === cabinet.id).length;
    expect(total).toBe(2);
    expect(raisonListeEntreprises(total, 0, "zzz")!.description).toContain("2 entreprise(s)");
  });

  it("un identifiant absent ne correspond à aucun dossier (cas de l'adresse mal copiée)", () => {
    const db = seedDatabase();
    expect(db.companies.some((c) => c.id === "co-fantome")).toBe(false);
    expect(raisonFicheEntreprise("introuvable").titre).toBe("Entreprise introuvable");
  });
});

describe("P118 > l'écran passe par ces fonctions (garde de source)", () => {
  const source = lire("src/pages/Companies.tsx");

  it("la liste est pilotée par la raison, y compris pour le geste", () => {
    expect(source).toContain("const videListe = raisonListeEntreprises(portefeuille.length, list.length, q);");
    expect(source).toContain("title={videListe?.titre");
    expect(source).toContain("description={videListe?.description}");
    expect(source).toContain("videListe?.reinitialiser ?");
    expect(source).toContain('onClick={() => setQ("")}');
    expect(source).not.toContain('title="Aucune entreprise" description="Ajoutez votre première entreprise cliente."');
  });

  it("les deux fiches muettes passent par la raison et offrent le retour", () => {
    expect(source).toContain('raisonFicheEntreprise("introuvable")');
    expect(source).toContain('raisonFicheEntreprise("hors_perimetre")');
    expect(source.split('navigate("/app/entreprises")').length - 1).toBe(2);
    expect(source).not.toContain('title="Entreprise introuvable"');
    expect(source).not.toContain('title="Accès non autorisé"');
  });

  it("le compteur dit combien sur combien quand une recherche est active", () => {
    expect(source).toContain("`${list.length} sur ${portefeuille.length} client(s)`");
  });
});
