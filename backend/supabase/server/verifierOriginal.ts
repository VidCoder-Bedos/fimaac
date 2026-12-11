/**
 * Brique sans réseau ni privilège : calcule l'empreinte des octets fournis.
 * La source ET son identité/version doivent provenir d'un lecteur Storage de
 * confiance. Ce module ne vérifie ni JWT, ni antivirus, ni immutabilité Storage.
 */
export type IdentiteOriginal = { objectId: string; version: string; size: number };
type SourceOriginal = { objectId: string; version: string; stream: ReadableStream<Uint8Array> };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const limite = 50 * 1024 * 1024;

export async function verifierOriginal(attendu: IdentiteOriginal, source: SourceOriginal): Promise<{ objectId: string; version: string; size: number; sha256: Uint8Array }> {
  if (!uuid.test(attendu.objectId) || !uuid.test(source.objectId) || attendu.objectId.toLowerCase() !== source.objectId.toLowerCase() ||
      !attendu.version || attendu.version.length > 255 || attendu.version !== source.version ||
      !Number.isSafeInteger(attendu.size) || attendu.size < 1 || attendu.size > limite || !source.stream) {
    throw new Error("Identité, version ou taille de l'original invalide.");
  }
  if (!globalThis.crypto?.subtle) throw new Error("Calcul d'empreinte indisponible.");
  // Une seule allocation bornée ; aucun octet ni nom de fichier n'est journalisé.
  const tampon = new Uint8Array(attendu.size);
  const lecteur = source.stream.getReader(); let total = 0; let fini = false;
  try {
    while (true) {
      const { done, value } = await lecteur.read();
      if (done) { fini = true; break; }
      if (!(value instanceof Uint8Array) || value.byteLength === 0 || value.byteLength > attendu.size - total) throw new Error("Flux d'original invalide ou trop long.");
      tampon.set(value, total); total += value.byteLength;
    }
    if (total !== attendu.size) throw new Error("Original incomplet : taille différente de la réservation.");
    const sha256 = new Uint8Array(await crypto.subtle.digest("SHA-256", tampon));
    return { objectId: attendu.objectId, version: attendu.version, size: total, sha256 };
  } finally {
    tampon.fill(0);
    if (!fini) { try { await lecteur.cancel(); } catch { /* le flux peut déjà être rompu */ } }
    lecteur.releaseLock();
  }
}
