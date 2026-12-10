import { mkdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";

// Copie uniquement les ressources OCR locales à partir des dépendances verrouillées.
const target = "public/vision-ocr";
mkdirSync(target, { recursive: true });
const files = [
  ["node_modules/tesseract.js/dist/worker.min.js", "worker.min.js"],
  ...["lstm", "simd-lstm", "relaxedsimd-lstm"].map((variant) => [`node_modules/tesseract.js-core/tesseract-core-${variant}.wasm.js`, `tesseract-core-${variant}.wasm.js`]),
  ...["fra", "eng"].map((lang) => [`node_modules/@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`, `${lang}.traineddata.gz`]),
];
for (const [source, dest] of files) copyFileSync(source, join(target, dest));
console.log("Ressources OCR locales préparées (français et anglais).");

// Runtime ONNX local : le navigateur ne télécharge que les poids du modèle à distance.
const iaTarget = "public/vision-ia";
mkdirSync(iaTarget, { recursive: true });
for (const file of ["ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"]) copyFileSync(join("node_modules/onnxruntime-web/dist", file), join(iaTarget, file));
