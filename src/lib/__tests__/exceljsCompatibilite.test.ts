import { Readable } from "node:stream";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";

describe("Compatibilité Excel après mise à jour de sécurité", () => {
  it("exporte et relit un classeur synthétique en mémoire et en flux", async () => {
    const original = new ExcelJS.Workbook();
    const feuille = original.addWorksheet("Balance");
    feuille.addRow(["Compte", "Libellé", "Débit", "Crédit"]);
    feuille.addRow(["401", "Fournisseur test", 0, 295000]);
    feuille.addRow(["601", "Achat test", 295000, 0]);
    const fichier = await original.xlsx.writeBuffer();
    const relu = new ExcelJS.Workbook();
    await relu.xlsx.load(fichier);
    expect(relu.getWorksheet("Balance")?.getCell("B2").value).toBe("Fournisseur test");
    expect(relu.getWorksheet("Balance")?.getCell("D2").value).toBe(295000);
    const flux = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from([Buffer.from(fichier)]), {
      sharedStrings: "cache", worksheets: "emit", hyperlinks: "ignore", styles: "ignore", entries: "ignore",
    });
    const lignes: unknown[] = [];
    for await (const onglet of flux) for await (const ligne of onglet) lignes.push(ligne.values);
    expect(lignes).toHaveLength(3);
    expect(lignes[1]).toEqual([, "401", "Fournisseur test", 0, 295000]);
  });
});
