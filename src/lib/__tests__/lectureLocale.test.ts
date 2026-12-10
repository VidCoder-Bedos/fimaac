// @vitest-environment jsdom
import JSZip from "jszip";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ recognize: vi.fn(), terminate: vi.fn(), createWorker: vi.fn(), getDocument: vi.fn() }));
vi.mock("tesseract.js", () => ({ createWorker: mocks.createWorker }));
vi.mock("pdfjs-dist", () => ({ GlobalWorkerOptions: {}, getDocument: mocks.getDocument }));
import { lectureLocalePossible, lireDocumentLocal } from "../lectureLocale";

const fichier = (name: string, size = 10) => ({ name, size, arrayBuffer: async () => new ArrayBuffer(1) }) as File;

describe("lecture locale des pièces", () => {
  beforeEach(() => {
    vi.stubGlobal("document", { baseURI: "https://example.invalid/" });
    mocks.recognize.mockReset().mockResolvedValue({ data: { text: "FACTURE 123" } });
    mocks.terminate.mockReset().mockResolvedValue(undefined);
    mocks.createWorker.mockReset().mockResolvedValue({ recognize: mocks.recognize, terminate: mocks.terminate });
    mocks.getDocument.mockReset();
  });
  it("refuse les formats ou tailles non pris en charge sans lancer de moteur", async () => {
    expect(lectureLocalePossible("facture.pdf")).toBe(true);
    expect(lectureLocalePossible("facture.tiff")).toBe(false);
    await expect(lireDocumentLocal(fichier("x.exe"), () => {})).rejects.toThrow();
    await expect(lireDocumentLocal(fichier("x.pdf", 16 * 1024 * 1024), () => {})).rejects.toThrow();
    expect(mocks.createWorker).not.toHaveBeenCalled();
  });
  it("affiche les textes bruts sans interprétation et signale la troncature", async () => {
    const file = { name: "facture.txt", size: 200001, text: async () => "x".repeat(200001) } as File;
    const result = await lireDocumentLocal(file, () => {});
    expect(result.pages[0].texte).toHaveLength(200000);
    expect(result.texteTronque).toBe(true);
    expect(mocks.createWorker).not.toHaveBeenCalled();
  });
  it("lit le corps Word sans suivre les liens ni lire les images embarquées", async () => {
    const zip = new JSZip();
    zip.file("word/document.xml", '<w:document xmlns:w="urn:word"><w:body><w:p><w:r><w:t>Facture 123</w:t></w:r></w:p><w:p><w:r><w:t>Montant 250000</w:t></w:r></w:p></w:body></w:document>');
    zip.file("word/header1.xml", "NE DOIT PAS APPARAITRE");
    const bytes = await zip.generateAsync({ type: "uint8array" });
    const result = await lireDocumentLocal({ name: "facture.docx", size: bytes.byteLength, arrayBuffer: async () => bytes.buffer } as File, () => {});
    expect(result.pages[0]).toMatchObject({ methode: "word", texte: "Facture 123\nMontant 250000" });
    expect(result.pages[0].texte).not.toContain("NE DOIT PAS APPARAITRE");
  });
  it("refuse une archive Word dont le texte décompressé dépasse la limite", async () => {
    const zip = new JSZip();
    zip.file("word/document.xml", "x".repeat(5 * 1024 * 1024 + 1));
    const bytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
    await expect(lireDocumentLocal({ name: "trop-grand.docx", size: bytes.byteLength, arrayBuffer: async () => bytes.buffer } as File, () => {})).rejects.toThrow("volumineux");
  });
  it("lit une image dans le navigateur avec des ressources locales et ferme le moteur", async () => {
    const result = await lireDocumentLocal(fichier("scan.png"), () => {});
    expect(result.pages[0]).toMatchObject({ texte: "FACTURE 123", methode: "ocr" });
    expect(mocks.createWorker.mock.calls[0][2]).toMatchObject({ workerPath: "https://example.invalid/lecture-locale/worker.min.js", cacheMethod: "none" });
    expect(mocks.terminate).toHaveBeenCalledOnce();
  });
  it("ferme le moteur en cas d'erreur de reconnaissance", async () => {
    mocks.recognize.mockRejectedValue(new Error("échec"));
    await expect(lireDocumentLocal(fichier("x.jpg"), () => {})).rejects.toThrow();
    expect(mocks.terminate).toHaveBeenCalledOnce();
  });
  it("lit la couche texte des dix premières pages et signale la troncature", async () => {
    const cleanup = vi.fn(); const destroy = vi.fn();
    const getPage = vi.fn().mockResolvedValue({ getTextContent: async () => ({ items: [{ str: "Facture et texte de plus de trente caractères", hasEOL: true }] }), cleanup });
    mocks.getDocument.mockReturnValue({ promise: Promise.resolve({ numPages: 12, getPage }), destroy });
    const result = await lireDocumentLocal(fichier("texte.pdf"), () => {});
    expect(result.pages).toHaveLength(10);
    expect(result.tronque).toBe(true);
    expect(result.pages[0].methode).toBe("texte");
    expect(cleanup).toHaveBeenCalledTimes(10);
    expect(destroy).toHaveBeenCalledOnce();
    expect(mocks.createWorker).not.toHaveBeenCalled();
  });
  it("rasterise une page scannée et libère ses ressources après OCR", async () => {
    const canvas = { width: 0, height: 0, getContext: () => ({}) };
    vi.stubGlobal("document", { baseURI: "https://example.invalid/", createElement: () => canvas });
    const cleanup = vi.fn(); const destroy = vi.fn();
    const pdfPage = { getTextContent: async () => ({ items: [] }), getViewport: () => ({ width: 800, height: 1000 }), render: () => ({ promise: Promise.resolve() }), cleanup };
    mocks.getDocument.mockReturnValue({ promise: Promise.resolve({ numPages: 1, getPage: async () => pdfPage }), destroy });
    const result = await lireDocumentLocal(fichier("scan.pdf"), () => {});
    expect(result.pages[0]).toMatchObject({ texte: "FACTURE 123", methode: "ocr" });
    expect(mocks.recognize).toHaveBeenCalledWith(canvas);
    expect(canvas.width).toBe(0);
    expect(cleanup).toHaveBeenCalledOnce();
    expect(mocks.terminate).toHaveBeenCalledOnce();
    expect(destroy).toHaveBeenCalledOnce();
  });
  it("signale une page illisible sans la transformer en succès", async () => {
    const destroy = vi.fn();
    mocks.getDocument.mockReturnValue({ promise: Promise.resolve({ numPages: 1, getPage: async () => { throw new Error("x"); } }), destroy });
    const result = await lireDocumentLocal(fichier("x.pdf"), () => {});
    expect(result.pages[0].erreur).toBeTruthy();
    expect(result.pages[0].texte).toBe("");
    expect(destroy).toHaveBeenCalledOnce();
  });
});
