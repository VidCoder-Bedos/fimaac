import { beforeEach, describe, expect, it } from "vitest";
import { addDocument, runOcr, setExtractionField } from "../actions";
import { attendreMutations, getDB, resetDB } from "../store";
import { putDocumentFile } from "../documentStore";

const file = (content: string): File => ({ name: "facture.txt", type: "text/plain", size: content.length, text: async () => content } as File);

describe("Protection des données documentaires", () => {
  beforeEach(async () => { await attendreMutations(); resetDB(); });

  it("lit un document immédiatement après son import malgré la file de mutations", async () => {
    const content = file("Facture n° : FAC-123\nFournisseur : Acme\nTotal TTC : 250000");
    const id = addDocument(getDB().companies[0].id, { name: content.name, size: content.size, file: content });
    const result = await runOcr(id);
    await attendreMutations();
    expect(result.warnings).not.toContain("Pièce introuvable.");
    expect(getDB().documents.find((d) => d.id === id)?.extraction?.fields.numero).toBe("FAC-123");
  });

  it("ne détruit pas les données existantes lorsque le fichier source a disparu", async () => {
    const doc = getDB().documents.find((d) => d.id === "doc2")!;
    const avant = structuredClone(doc.extraction);
    const result = await runOcr(doc.id);
    await attendreMutations();
    expect(result.readable).toBe(false);
    expect(getDB().documents.find((d) => d.id === doc.id)?.extraction).toEqual(avant);
  });

  it("conserve une correction humaine lors d'une nouvelle lecture", async () => {
    const companyId = getDB().companies[0].id;
    const content = file("Facture n° : FAC-123\nTotal TTC : 250000");
    const id = addDocument(companyId, { name: content.name, size: content.size, file: content });
    await runOcr(id);
    await attendreMutations();
    setExtractionField(id, "ttc", "250001");
    await attendreMutations();
    putDocumentFile(id, file("Facture n° : FAC-123\nTotal TTC : 250000"));
    await runOcr(id);
    await attendreMutations();
    const extraction = getDB().documents.find((d) => d.id === id)!.extraction!;
    expect(extraction.fields.ttc).toBe("250001");
    expect(extraction.readability?.ttc.status).toBe("manual");
    expect(extraction.warnings?.join(" ")).toContain("conservées");
  });
});
