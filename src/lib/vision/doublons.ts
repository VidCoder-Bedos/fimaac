import { getDocumentFile } from "../documentStore";
import type { DocumentItem } from "../types";

/** Limite mémoire : Web Crypto doit charger le fichier complet. */
const MAX_BYTES = 20 * 1024 * 1024;
type DocumentReference = Pick<DocumentItem, "id" | "companyId" | "name">;
export type DuplicateResult = {
  state: "ok" | "source_missing" | "source_too_large" | "unsupported" | "source_error";
  matches: DocumentReference[];
  compared: number;
  unavailable: number;
  ignoredLarge: number;
  failed: number;
};

/** Compare les octets originaux accessibles dans cette session, sans persister ni transmettre les données. */
export async function exactDuplicates(source: DocumentReference, documents: DocumentReference[]): Promise<DuplicateResult> {
  const result: DuplicateResult = { state: "ok", matches: [], compared: 0, unavailable: 0, ignoredLarge: 0, failed: 0 };
  if (!globalThis.crypto?.subtle) return { ...result, state: "unsupported" };
  const file = getDocumentFile(source.id);
  if (!file) return { ...result, state: "source_missing" };
  if (file.size > MAX_BYTES) return { ...result, state: "source_too_large" };
  let hash: string;
  const digest = async (f: File) => {
    const bytes = await f.arrayBuffer();
    const value = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(value), (b) => b.toString(16).padStart(2, "0")).join("");
  };
  try { hash = await digest(file); } catch { return { ...result, state: "source_error" }; }
  for (const other of documents) {
    if (other.id === source.id || other.companyId !== source.companyId) continue;
    const candidate = getDocumentFile(other.id);
    if (!candidate) { result.unavailable++; continue; }
    if (candidate.size > MAX_BYTES) { result.ignoredLarge++; continue; }
    // Une taille différente exclut un doublon binaire sans lire le fichier.
    if (candidate.size !== file.size) { result.compared++; continue; }
    try {
      const same = await digest(candidate) === hash;
      result.compared++;
      if (same) result.matches.push(other);
    } catch { result.failed++; }
  }
  return result;
}
