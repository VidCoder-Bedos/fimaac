import type { DocumentItem } from "./types";

const MAX_OCTETS = 100 * 1024 * 1024;
const MAX_DOCUMENTS = 1000;
type DocumentExport = Pick<DocumentItem, "id" | "companyId" | "name" | "size">;
type Entree = { documentId: string; nomDeclare: string; tailleDeclaree: number; statut: "absent" } | { documentId: string; nomDeclare: string; tailleDeclaree: number; statut: "inclus"; chemin: string; tailleOctets: number; sha256: string };

/**
 * Export de secours limité aux fichiers réellement présents dans la session.
 * Ne constitue ni sauvegarde complète ni restauration automatique ; aucune donnée réseau.
 */
export async function exporterOriginauxSession(companyId: string, documents: DocumentExport[], retrouver: (id: string) => File | null) {
  if (!companyId || documents.length > MAX_DOCUMENTS || documents.some((d) => d.companyId !== companyId) || new Set(documents.map((d) => d.id)).size !== documents.length) throw new Error("Périmètre ou nombre de documents invalide.");
  const fichiers = documents.map((d) => ({ document: d, fichier: retrouver(d.id) }));
  const presents = fichiers.filter((x) => x.fichier !== null);
  const octets = presents.reduce((n, x) => n + x.fichier!.size, 0);
  if (!Number.isSafeInteger(octets) || octets > MAX_OCTETS) throw new Error("Export refusé : les fichiers disponibles dépassent 100 Mio.");
  if (presents.length === 0) return { archive: null, inclus: 0, absents: documents.length };
  if (!globalThis.crypto?.subtle) throw new Error("Contrôle d'intégrité indisponible dans ce navigateur.");
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const entrees: Entree[] = [];
  for (const [index, { document, fichier }] of fichiers.entries()) {
    const base = { documentId: document.id, nomDeclare: document.name, tailleDeclaree: document.size };
    if (!fichier) { entrees.push({ ...base, statut: "absent" }); continue; }
    const bytes = await fichier.arrayBuffer();
    if (bytes.byteLength !== fichier.size) throw new Error("Lecture incomplète d'un original : aucune archive créée.");
    const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
    // Chemin construit uniquement à partir d'un compteur : aucun nom fourni ne devient un chemin ZIP.
    const chemin = `originaux/${String(index + 1).padStart(6, "0")}`;
    zip.file(chemin, bytes, { binary: true });
    entrees.push({ ...base, statut: "inclus", chemin, tailleOctets: bytes.byteLength, sha256 });
  }
  zip.file("inventaire.json", JSON.stringify({ version: 1, companyId, avertissement: "Export partiel de session : fichiers absents non récupérables ici. L'import automatique n'est pas disponible.", documents: entrees }, null, 2));
  const archive = await zip.generateAsync({ type: "uint8array", compression: "STORE" });
  return { archive, inclus: presents.length, absents: documents.length - presents.length };
}
