/**
 * P196 — Le portail client parle la langue du dossier.
 *
 * La P194 a posé la mécanique (catalogue typé, langue choisie, bascule), la P195
 * l'a appliquée au journal d'audit. Ici, **un écran entier** passe : les cinq
 * écrans du portail (`PortalHome`, `…Documents`, `…Requests`, `…Statements`,
 * `…Invoices`), les quatre vides de `videPortail.ts` et les cinq étiquettes de
 * statut de facture.
 *
 * Mesure avant ce lot : **57 phrases françaises** écrites en dur dans
 * `src/pages/Portal.tsx`, dont un `aria-label` écrit **dans** le bouton (donc
 * affiché) — le bouton d'envoi du message n'avait aucun nom accessible.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOGUE, LANGUES, t, type Cle } from "../i18n";
import {
  raisonSansEntreprisePortail,
  raisonVideDemandesCabinet,
  raisonVideDocumentsPortail,
  raisonVideFactures,
  raisonVideMesDemandes,
} from "../videPortail";

const ROOT = resolve(__dirname, "../../..");
const ecran = readFileSync(join(ROOT, "src/pages/Portal.tsx"), "utf8");

/** Le source sans ses commentaires : un commentaire n'est pas affiché. */
const sansCommentaires = ecran
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "");

const clefsDuPortail = Object.keys(CATALOGUE.fr).filter((k) => k.startsWith("portail.")) as Cle[];

describe("P196 > l'écran ne garde aucune phrase en dur", () => {
  it("aucun accent français ne subsiste hors commentaire", () => {
    const restes = [...sansCommentaires.matchAll(/[À-ÿ]/g)].map((m) => {
      const ligne = sansCommentaires.slice(0, m.index).split("\n").length;
      return `${ligne}: ${sansCommentaires.slice(m.index - 30, m.index + 30)}`;
    });
    expect(restes, `phrases en dur :\n${restes.join("\n")}`).toEqual([]);
  });

  it("les phrases retirées ne reviennent pas, même sans accent", () => {
    const retirees = [
      "Mes demandes",
      "En cours",
      "Pièces à fournir",
      "Nouvelle demande",
      "Demandes du cabinet",
      "Fournir",
      "Pièce transmise au cabinet.",
      "Nouvelle",
      "Annuler",
      "Envoyer",
      "Historique",
      "Discussion",
      "Aucun message",
      "Joindre une pièce",
      "Mes documents",
      "Téléverser",
      "Cliquez ou glissez vos fichiers",
      "Factures",
      "Mes factures",
      "Payée",
      "En retard",
      "Brouillon",
      "Produits",
      "Charges",
      "Résultat",
      "Trésorerie",
      "Synthèse",
      "Centre de demandes",
    ];
    const revenues = retirees.filter((p) => ecran.includes(`"${p}"`) || ecran.includes(`>${p}<`));
    expect(revenues, `phrases revenues : ${revenues.join(" · ")}`).toEqual([]);
  });

  it("le bouton d'envoi porte son nom en attribut, pas dans son texte", () => {
    // Défaut mesuré : `<Button …> aria-label="Envoyer le message"<Send/></Button>`
    // — l'étiquette était rendue à l'écran, le bouton n'avait plus de nom.
    expect(ecran).not.toMatch(/>\s*aria-label="/);
    expect(ecran).toContain('aria-label={tr("portail.envoyerMessage")}');
  });

  it("l'écran lit la langue du dossier, dans chaque écran du portail", () => {
    const lectures = ecran.split("db.preferences.langue").length - 1;
    expect(lectures).toBeGreaterThanOrEqual(4);
    // Aucune langue en dur : ni « fr » ni « en » comme argument.
    expect(ecran).not.toMatch(/texteur\("(fr|en)"\)/);
  });
});

describe("P196 > le catalogue du portail est complet et paritaire", () => {
  it("chaque clé du portail existe dans les deux langues, non vide", () => {
    expect(clefsDuPortail.length).toBeGreaterThanOrEqual(50);
    for (const cle of clefsDuPortail) {
      for (const langue of LANGUES) {
        expect(CATALOGUE[langue][cle]?.trim(), `${cle} (${langue})`).toBeTruthy();
      }
    }
  });

  it("l'anglais n'est pas du français recopié", () => {
    const marquesFrancaises = /[éèêëàâçùûôîïœ]|\b(d'|l'|une|des|du|aux?|d'un|d'une)\b/i;
    for (const cle of clefsDuPortail) {
      expect(CATALOGUE.en[cle], `${cle} : le libellé anglais contient du français`).not.toMatch(marquesFrancaises);
    }
  });

  it("aucune clé du portail n'est morte, et l'écran n'invente aucune clé", () => {
    const citees = new Set([...ecran.matchAll(/"(portail\.[A-Za-z]+)"/g)].map((m) => m[1]));
    expect([...citees].filter((c) => !clefsDuPortail.includes(c as Cle))).toEqual([]);
    const inutilisees = clefsDuPortail.filter((c) => !citees.has(c));
    expect(inutilisees, `clés jamais lues : ${inutilisees.join(", ")}`).toEqual([]);
  });

  it("les deux langues disent des choses différentes là où c'est attendu", () => {
    expect(t("portail.mesDocuments", "fr")).toBe("Mes documents");
    expect(t("portail.mesDocuments", "en")).toBe("My documents");
    expect(t("portail.televerser", "en")).toBe("Upload");
    expect(t("portail.fournir", "en")).toBe("Provide");
    expect(t("portail.payee", "en")).toBe("Paid");
    expect(t("portail.aucuneFactureEmise", "en")).toBe("No invoice issued");
  });
});

describe("P196 > les vides du portail se disent dans la langue du dossier", () => {
  it("le français reste le défaut : aucun appel existant ne change de texte", () => {
    expect(raisonVideDocumentsPortail().titre).toBe("Aucun document déposé");
    expect(raisonVideDocumentsPortail("fr").geste).toBe("Téléverser");
    expect(raisonSansEntreprisePortail().geste).toBeNull();
    expect(raisonVideMesDemandes().geste).toBe("Nouvelle demande");
  });

  it("l'anglais dit la même chose, dans ses mots", () => {
    expect(raisonVideDocumentsPortail("en").titre).toBe("No document uploaded");
    expect(raisonVideDocumentsPortail("en").geste).toBe("Upload");
    expect(raisonVideDemandesCabinet("en").titre).toBe("Your firm has not asked for anything yet");
    expect(raisonVideMeDemandesEnAnglais()).toBe("New request");
  });

  it("le vide des factures compte les brouillons à part, dans les deux langues", () => {
    const fr = raisonVideFactures(0, 2)!;
    const en = raisonVideFactures(0, 2, "en")!;
    expect(fr.description).toContain("2 facture(s) en brouillon");
    expect(en.description).toContain("2 draft invoice(s)");
    expect(fr.titre).toBe("Aucune facture émise");
    expect(en.titre).toBe("No invoice issued");
    // Une facture émise : plus rien à dire, dans les deux langues.
    expect(raisonVideFactures(1, 2, "en")).toBeNull();
  });

  it("une langue inconnue retombe sur le français", () => {
    expect(raisonVideDocumentsPortail("de" as never).titre).toBe("Aucun document déposé");
    expect(raisonVideFactures(0, 0, "klingon" as never)!.titre).toBe("Aucune facture émise");
  });
});

/** Petit détour : garder l'assertion lisible plus haut. */
function raisonVideMeDemandesEnAnglais(): string | null {
  return raisonVideMesDemandes("en").geste;
}
