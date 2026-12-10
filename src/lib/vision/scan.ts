import { createWorker } from "tesseract.js";

type ScanLine = { text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } };
export interface ScanResult { lines: ScanLine[]; text: string; }

/** OCR navigateur, sans réseau externe et sans interprétation comptable. */
export async function lireImageLocale(file: File, progress: (value: number) => void): Promise<ScanResult> {
  if (!/\.(png|jpe?g|webp|bmp)$/i.test(file.name) || file.size > 12 * 1024 * 1024 || file.size === 0) throw new Error("Formats acceptés : PNG, JPEG, WebP, BMP jusqu'à 12 Mio.");
  const base = new URL("vision-ocr/", document.baseURI).href.replace(/\/$/, "");
  const worker = await createWorker(["fra", "eng"], 1, {
    workerPath: `${base}/worker.min.js`, corePath: base, langPath: base,
    workerBlobURL: false, cacheMethod: "none",
    logger: ({ status, progress: value }) => { if (status === "recognizing text") progress(Math.round(value * 100)); },
  });
  try {
    const { data } = await worker.recognize(file, {}, { text: true, blocks: true });
    const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).filter((l) => l.text.trim()).map((l) => ({ text: l.text.trim(), confidence: l.confidence, bbox: l.bbox }));
    return { lines, text: data.text };
  } finally { await worker.terminate(); }
}
