import { describe, expect, it } from "vitest";
import { createWorker } from "tesseract.js";
import { resolve } from "node:path";

/** Test d'intégration du moteur et des modèles locaux, pas une mesure sur factures réelles. */
describe("Lecture OCR locale sur image synthétique", () => {
  it("reconnaît du texte et restitue des coordonnées de lignes", async () => {
    const worker = await createWorker(["fra", "eng"], 1, { langPath: resolve("public/vision-ocr"), cacheMethod: "none" });
    try {
      const { data } = await worker.recognize(resolve("src/lib/__tests__/fixtures/vision-facture-synthetique.png"), {}, { text: true, blocks: true });
      expect(data.text).toContain("FACTURE TEST");
      expect(data.text).toContain("295000");
      const line = data.blocks?.flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).find((l) => l.text.includes("295000"));
      expect(line).toBeDefined();
      expect(line!.bbox.x1).toBeGreaterThan(line!.bbox.x0);
      expect(line!.bbox.y1).toBeGreaterThan(line!.bbox.y0);
    } finally { await worker.terminate(); }
  }, 30_000);
});
