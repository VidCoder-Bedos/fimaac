/** Mesure locale d'OCR sur transcriptions fournies par l'utilisateur ; aucun envoi réseau. */
import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { createWorker } from "tesseract.js";

function distance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const current = [i + 1];
    for (let j = 0; j < b.length; j++) current.push(Math.min(current[j] + 1, previous[j + 1] + 1, previous[j] + (a[i] === b[j] ? 0 : 1)));
    previous = current;
  }
  return previous[b.length];
}
const normalise = (s) => s.normalize("NFC").replace(/\s+/gu, " ").trim();
async function main() {
  if (process.argv.length !== 3) throw new Error("Usage : npm run eval:vision -- chemin/manifest.json");
  const manifestPath = resolve(process.argv[2]);
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  if (!Array.isArray(manifest.documents) || !manifest.documents.length || manifest.documents.length > 1000) throw new Error("Le manifeste doit contenir entre 1 et 1000 documents.");
  for (const d of manifest.documents) if (typeof d.image !== "string" || !d.image || typeof d.transcription !== "string" || !d.transcription.trim() || d.transcription.length > 10000) throw new Error("Chaque document requiert une image et une transcription non vide (10 000 caractères maximum).");
  const worker = await createWorker(["fra", "eng"], 1, { langPath: resolve("public/vision-ocr"), cacheMethod: "none" });
  let complete = 0, failures = 0, exact = 0, charErrors = 0, charTotal = 0, wordErrors = 0, wordTotal = 0;
  const start = performance.now();
  try {
    for (const d of manifest.documents) {
      try {
        const { data } = await worker.recognize(resolve(dirname(manifestPath), d.image));
        const ref = normalise(d.transcription), out = normalise(data.text);
        charErrors += distance(Array.from(ref), Array.from(out)); charTotal += Array.from(ref).length;
        const rw = ref.split(" "), ow = out ? out.split(" ") : [];
        wordErrors += distance(rw, ow); wordTotal += rw.length;
        if (ref === out) exact++;
        complete++;
      } catch { failures++; }
    }
  } finally { await worker.terminate(); }
  console.log(JSON.stringify({ documents: manifest.documents.length, analyses: complete, echecs: failures, pagesExactes: exact, tauxErreurCaracteres: charTotal ? charErrors / charTotal : null, tauxErreurMots: wordTotal ? wordErrors / wordTotal : null, tempsAnalyseSecondes: Math.round((performance.now() - start) / 10) / 100, avertissement: "Corpus local : texte uniquement, scores non représentatifs sans échantillon réel annoté. Aucun contrôle comptable, fiscal ou de localisation." }, null, 2));
  if (failures) process.exitCode = 1;
}
main().catch((err) => { console.error(err.message); process.exitCode = 1; });
