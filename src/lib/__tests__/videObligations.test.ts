/**
 * P111 — Un filtre ne félicite pas.
 *
 * L'écran Obligations affichait « Aucune obligation — Toutes les obligations
 * sont à jour 🎉 » dès que la liste filtrée était vide, quel que soit le cas :
 * dossier sans obligation, filtre actif (`?etat=`, `?categorie=` depuis la
 * P104), ou tout réellement terminé. La même phrase ne peut pas dire les trois
 * — et féliciter pour un filtre est le défaut corrigé en P105 ailleurs.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { raisonVideObligations } from "../videObligations";
import { seedDatabase } from "../seed";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const AUCUN = { categorie: "all", etat: "all" };
const LIBELLES = { categorie: "TVA", etat: "En retard" };

describe("P111 > trois vides, trois phrases", () => {
  it("le défaut d'avant : un filtre actif produisait la félicitation", () => {
    const r = raisonVideObligations(12, 0, { categorie: "all", etat: "en_retard" }, LIBELLES)!;
    expect(r.titre).not.toContain("à jour");
    expect(r.description).not.toContain("🎉");
    expect(r.titre).toBe("Aucune obligation ne correspond à ces filtres");
    expect(r.reinitialiser).toBe(true);
  });

  it("le filtre est nommé avec les mots de l'écran, et le total hors filtre est donné", () => {
    const r = raisonVideObligations(12, 0, { categorie: "TVA", etat: "en_retard" }, LIBELLES)!;
    expect(r.description).toContain("catégorie « TVA »");
    expect(r.description).toContain("statut « En retard »");
    expect(r.description).toContain("12 obligation(s) existent hors filtre");
  });

  it("un dossier sans obligation n'est pas félicité : il est renvoyé à la cause", () => {
    const r = raisonVideObligations(0, 0, AUCUN, LIBELLES)!;
    expect(r.titre).toBe("Aucune obligation pour ce dossier");
    expect(r.description).toContain("exercice");
    expect(r.reinitialiser).toBe(false);
    expect(r.description).not.toContain("🎉");
  });

  it("tout terminé : la félicitation, et elle seule", () => {
    const r = raisonVideObligations(7, 0, AUCUN, LIBELLES)!;
    expect(r.titre).toBe("Tout est à jour");
    expect(r.description).toContain("7 obligation(s)");
    expect(r.description).toContain("sont terminées");
    expect(r.reinitialiser).toBe(false);
  });

  it("une liste non vide n'a pas de raison d'être vide", () => {
    expect(raisonVideObligations(12, 3, AUCUN, LIBELLES)).toBeNull();
    expect(raisonVideObligations(12, 1, { categorie: "TVA", etat: "all" }, LIBELLES)).toBeNull();
  });

  it("filtre actif sur un dossier vide : c'est le dossier qui est en cause, pas le filtre", () => {
    // Aucun total : le bouton « Retirer les filtres » ne ferait rien réapparaître.
    const r = raisonVideObligations(0, 0, { categorie: "TVA", etat: "all" }, LIBELLES)!;
    expect(r.titre).toBe("Aucune obligation pour ce dossier");
    expect(r.reinitialiser).toBe(false);
  });
});

describe("P111 > sur la démonstration, le cas existe vraiment", () => {
  it("catégorie « Tâche » + statut « En retard » ne laisse rien — et ne félicite pas", () => {
    const db = seedDatabase();
    const taches = db.tasks.filter((t) => t.status !== "done");
    expect(taches.length).toBeGreaterThan(0);
    // Aucune tâche n'est « en retard » dans le vocabulaire de l'écran : le
    // filtre est réel, l'écran doit donc le nommer au lieu de féliciter.
    const r = raisonVideObligations(taches.length, 0, { categorie: "Tâche", etat: "en_retard" }, { categorie: "Tâche", etat: "En retard" })!;
    expect(r.titre).toBe("Aucune obligation ne correspond à ces filtres");
    expect(r.description).toContain(`${taches.length} obligation(s) existent hors filtre`);
    expect(r.reinitialiser).toBe(true);
  });
});

describe("P111 > l'écran suit ces phrases", () => {
  const src = lire("src/pages/Obligations.tsx");

  it("la félicitation en dur a disparu de l'état vide", () => {
    expect(src).not.toContain('title="Aucune obligation" description="Toutes les obligations sont à jour. 🎉"');
    expect(src).toContain("raisonVideObligations(allObligations.length, filtered.length");
    // Le titre **et** la description viennent de la raison calculée : remettre
    // un titre fixe rend l'écran menteur sans qu'aucun autre test ne le voie.
    expect(src).toContain("title={videObligations?.titre");
    expect(src).toContain("description={videObligations?.description}");
  });

  it("le bouton remet les deux filtres au défaut (donc l'URL redevient propre, P104)", () => {
    expect(src).toContain("onClick={() => { setFilterCat(\"all\"); setFilterStatus(\"all\"); }}");
    // P203 : le libellé est passé au catalogue ; l'intention reste la même.
    expect(src).toContain('{tr("obligations.retirerFiltres")}');
  });

  it("le statut est nommé avec son libellé, jamais son identifiant", () => {
    // P203 : le statut porte désormais une **clé** de catalogue, et c'est elle
    // qui est traduite — jamais l'identifiant technique.
    expect(src).toContain('tr(STATUS_META[filterStatus]?.cle ?? "obligations.statut.a_venir")');
  });
});
