import { mkdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";
const target = "public/lecture-locale";
mkdirSync(target, { recursive: true });
const assets = [
  ["node_modules/tesseract.js/dist/worker.min.js", "worker.min.js"],
  ...["lstm", "simd-lstm", "relaxedsimd-lstm"].map((v) => [`node_modules/tesseract.js-core/tesseract-core-${v}.wasm.js`, `tesseract-core-${v}.wasm.js`]),
  ...["fra", "eng"].map((lang) => [`node_modules/@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`, `${lang}.traineddata.gz`]),
  ["node_modules/pdfjs-dist/build/pdf.worker.min.mjs", "pdf.worker.min.mjs"],
];
for (const [source, dest] of assets) copyFileSync(source, join(target, dest));
console.log("Ressources locales de lecture préparées.");
