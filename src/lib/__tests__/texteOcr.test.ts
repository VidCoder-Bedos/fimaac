import { describe, expect, it } from "vitest";
import { texteOcr } from "../texteOcr";

describe("P206 > diagnostics OCR affichés sans réécrire les données", () => {
  it("traduit les notes et les avertissements connus", () => {
    expect(texteOcr("Lu depuis le CSV", "en")).toBe("Read from CSV");
    expect(texteOcr("Aucune valeur n'a été déduite.", "en")).toBe("No value was inferred.");
    expect(texteOcr("Saisi manuellement")).toBe("Saisi manuellement");
    expect(texteOcr("Saisi manuellement", "de" as never)).toBe("Saisi manuellement");
  });
  it("garde les valeurs et détails des diagnostics dynamiques", () => {
    expect(texteOcr("Date non reconnue : « 31/02/2026 » — à saisir manuellement.", "en"))
      .toBe("Unrecognised date: “31/02/2026” — enter manually.");
    expect(texteOcr("Date de la pièce : lu avec une confiance faible (45 %) — à confirmer.", "en"))
      .toBe("Document date: read with low confidence (45 %) — confirmation required.");
    expect(texteOcr("Feuille « Budget » tronquée à 300 lignes.", "en")).toBe("Sheet “Budget” truncated to 300 rows.");
    expect(texteOcr("Classeur illisible : détail de l'erreur", "en")).toBe("Unreadable workbook: détail de l'erreur");
  });
  it("conserve une note inconnue, y compris son contenu", () => {
    const note = "Observation libre : reçu de Mme Aïda";
    expect(texteOcr(note, "en")).toBe(note);
  });
});
