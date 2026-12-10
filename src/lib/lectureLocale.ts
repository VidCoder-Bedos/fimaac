/** Lecture locale à la demande. Les résultats sont consultatifs et ne modifient aucun document. */
const MAX_BYTES = 15 * 1024 * 1024;
const MAX_PAGES = 10;
const MAX_PIXELS = 12_000_000;
const MAX_TEXT = 200_000;
const textTypes = /\.(txt|csv|md|json|xml)$/i;
const wordTypes = /\.docx$/i;
const imageTypes = /\.(png|jpe?g|webp|bmp)$/i;

interface PageLue { numero: number; texte: string; methode: "texte" | "ocr" | "word"; erreur?: string }
interface LectureResultat { pages: PageLue[]; totalPages: number; tronque: boolean; texteTronque?: boolean }

/** Types pris en charge : Word limité au texte principal ; TIFF et fichiers protégés exclus. */
export function lectureLocalePossible(name: string): boolean {
  return imageTypes.test(name) || textTypes.test(name) || wordTypes.test(name) || /\.pdf$/i.test(name);
}

export async function lireDocumentLocal(file: File, progres: (message: string) => void): Promise<LectureResultat> {
  if (!lectureLocalePossible(file.name)) throw new Error("Format non pris en charge par cette lecture locale.");
  if (!file.size || file.size > MAX_BYTES) throw new Error("Le fichier doit être non vide et ne pas dépasser 15 Mio.");
  if (wordTypes.test(file.name)) {
    progres("Lecture du texte Word…");
    const { default: JSZip } = await import("jszip");
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    if (Object.keys(zip.files).length > 500) throw new Error("Archive Word trop complexe.");
    const entry = zip.file("word/document.xml");
    if (!entry) throw new Error("Document Word protégé, invalide ou sans texte principal.");
    // La limite s'applique pendant la décompression, pas après : une archive
    // compressée ne peut pas gonfler indéfiniment en mémoire.
    const xml = await new Promise<Uint8Array>((resolve, reject) => {
      // JSZip 3 expose internalStream à l'exécution mais pas dans ses types.
      const stream = (entry as unknown as { internalStream: (type: "uint8array") => {
        on: (event: string, handler: (...args: never[]) => void) => void;
        pause: () => void; resume: () => void;
      } }).internalStream("uint8array");
      const chunks: Uint8Array[] = [];
      let length = 0;
      stream.on("data", (chunk: Uint8Array) => {
        length += chunk.length;
        if (length > 5 * 1024 * 1024) { stream.pause(); reject(new Error("Texte Word trop volumineux.")); return; }
        chunks.push(chunk);
      });
      stream.on("error", (error: Error) => reject(error));
      stream.on("end", () => {
        const bytes = new Uint8Array(length);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
        resolve(bytes);
      });
      stream.resume();
    });
    const parsed = new DOMParser().parseFromString(new TextDecoder().decode(xml), "application/xml");
    if (parsed.getElementsByTagName("parsererror").length) throw new Error("Document Word invalide.");
    const paragraphs = [...parsed.getElementsByTagNameNS("*", "p")];
    const text = paragraphs.map((paragraph) => [...paragraph.getElementsByTagNameNS("*", "t")].map((node) => node.textContent || "").join("")).join("\n");
    return { pages: [{ numero: 1, texte: text.slice(0, MAX_TEXT), methode: "word" }], totalPages: 1, tronque: false, texteTronque: text.length > MAX_TEXT };
  }
  if (textTypes.test(file.name)) {
    const text = await file.text();
    return { pages: [{ numero: 1, texte: text.slice(0, MAX_TEXT), methode: "texte" }], totalPages: 1, tronque: false, texteTronque: text.length > MAX_TEXT };
  }
  const base = new URL("lecture-locale/", document.baseURI).href.replace(/\/$/, "");
  let worker: Awaited<ReturnType<typeof import("tesseract.js").createWorker>> | undefined;
  const ocr = async (image: File | HTMLCanvasElement) => {
    if (!worker) {
      progres("Chargement du moteur de lecture locale…");
      const { createWorker } = await import("tesseract.js");
      worker = await createWorker(["fra", "eng"], 1, { workerPath: `${base}/worker.min.js`, corePath: base, langPath: base, workerBlobURL: false, cacheMethod: "none" });
    }
    const { data } = await worker.recognize(image);
    return data.text.trim();
  };
  try {
    if (imageTypes.test(file.name)) {
      progres("Lecture de l'image…");
      return { pages: [{ numero: 1, texte: await ocr(file), methode: "ocr" }], totalPages: 1, tronque: false };
    }
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = `${base}/pdf.worker.min.mjs`;
    const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false, useSystemFonts: true });
    try {
      const pdf = await loadingTask.promise;
      const pages: PageLue[] = [];
      for (let n = 1; n <= Math.min(pdf.numPages, MAX_PAGES); n++) {
        progres(`Lecture de la page ${n} sur ${pdf.numPages}…`);
        try {
          const page = await pdf.getPage(n);
          try {
            const content = await page.getTextContent();
            const text = content.items.map((item) => "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "").join("").trim();
            if (text.length >= 30) { pages.push({ numero: n, texte: text, methode: "texte" }); continue; }
            const viewport = page.getViewport({ scale: 1.5 });
            if (viewport.width * viewport.height > MAX_PIXELS) throw new Error("Page trop grande pour une lecture locale sûre.");
            const canvas = document.createElement("canvas");
            canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
            const ctx = canvas.getContext("2d", { alpha: false });
            if (!ctx) throw new Error("Le navigateur ne peut pas afficher cette page.");
            try {
              await page.render({ canvasContext: ctx, viewport }).promise;
              pages.push({ numero: n, texte: await ocr(canvas), methode: "ocr" });
            } finally { canvas.width = 0; canvas.height = 0; }
          } finally { page.cleanup(); }
        } catch { pages.push({ numero: n, texte: "", methode: "ocr", erreur: "Page non lue : vérifiez le fichier ou complétez manuellement." }); }
      }
      return { pages, totalPages: pdf.numPages, tronque: pdf.numPages > MAX_PAGES };
    } finally { await loadingTask.destroy(); }
  } finally { if (worker) await worker.terminate(); }
}

export const TEXTES_LECTURE_LOCALE = {
  titre: "Lire le document localement",
  aide: "Lecture à la demande dans votre navigateur : PNG, JPEG, WebP, BMP, PDF DOCX et fichiers texte (TXT, CSV, MD, JSON, XML) jusqu’à 15 Mio ; PDF limité à 10 pages. Les ressources sont chargées depuis ce site ; le document n'est pas transmis au moteur.",
  avertissement: "Résultat non vérifié : la lecture peut omettre ou modifier des chiffres, surtout sur les scans difficiles ou manuscrits. Les images d’un PDF contenant déjà du texte peuvent ne pas être reconnues. Comparez chaque valeur à l’original. Rien n'est enregistré ni reporté automatiquement dans les champs ou les écritures.",
  action: "Lancer la lecture locale", attente: "Lecture en cours…", absent: "Fichier original indisponible dans cette session.",
  erreur: "Lecture impossible. Le fichier est peut-être protégé, invalide ou trop volumineux ; vérifiez-le et complétez manuellement.",
  vide: "Aucun texte reconnu sur cette page.", tronque: "Seules les 10 premières pages ont été analysées.",
  texte: "Texte du fichier", ocr: "Lecture OCR locale", word: "Texte principal Word", wordLimite: "Les images, en-têtes, pieds de page et autres contenus intégrés ne sont pas lus. Vérifiez le document complet.", page: "Page", document: "Document", texteTronque: "Affichage limité aux 200 000 premiers caractères.",
} as const;
