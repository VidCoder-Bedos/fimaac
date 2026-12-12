/**
 * Brique sans réseau ni privilège : calcule l'empreinte des octets fournis.
 * La source ET son identité/version doivent provenir d'un lecteur Storage de
 * confiance. Ce module ne vérifie ni JWT, ni antivirus, ni immutabilité Storage.
 */
export type IdentiteOriginal = { objectId: string; version: string; size: number };
type SourceOriginal = { objectId: string; version: string; stream: ReadableStream<Uint8Array> };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const limite = 50 * 1024 * 1024;

export async function verifierOriginal(attendu: IdentiteOriginal, source: SourceOriginal, options: { signal?: AbortSignal; delaiMs?: number } = {}): Promise<{ objectId: string; version: string; size: number; sha256: Uint8Array }> {
  if (!uuid.test(attendu.objectId) || !uuid.test(source.objectId) || attendu.objectId.toLowerCase() !== source.objectId.toLowerCase() ||
      !attendu.version || attendu.version.length > 255 || attendu.version !== source.version ||
      !Number.isSafeInteger(attendu.size) || attendu.size < 1 || attendu.size > limite || !source.stream) {
    throw new Error("Identité, version ou taille de l'original invalide.");
  }
  if (!globalThis.crypto?.subtle) throw new Error("Calcul d'empreinte indisponible.");
  const delai = options.delaiMs ?? 30_000;
  if (!Number.isSafeInteger(delai) || delai < 1 || delai > 120_000) throw new Error("Délai invalide.");
  if (options.signal?.aborted) throw new Error("Vérification annulée.");
  // Une seule allocation bornée ; aucun octet ni nom de fichier n'est journalisé.
  const tampon = new Uint8Array(attendu.size);
  const lecteur = source.stream.getReader(); let total = 0; let fini = false;
  let rejeter!: (raison: Error) => void;
  const interruption = new Promise<never>((_, reject) => { rejeter = reject; });
  const annuler = () => rejeter(new Error("Vérification annulée."));
  const timer = setTimeout(() => rejeter(new Error("Délai de lecture dépassé.")), delai);
  options.signal?.addEventListener("abort", annuler, { once: true });
  // Couvre aussi une annulation survenue entre le premier test et l'abonnement.
  if (options.signal?.aborted) annuler();
  try {
    while (true) {
      const { done, value } = await Promise.race([lecteur.read(), interruption]);
      if (done) { fini = true; break; }
      if (!(value instanceof Uint8Array) || value.byteLength === 0 || value.byteLength > attendu.size - total) throw new Error("Flux d'original invalide ou trop long.");
      tampon.set(value, total); total += value.byteLength;
    }
    if (total !== attendu.size) throw new Error("Original incomplet : taille différente de la réservation.");
    clearTimeout(timer); options.signal?.removeEventListener("abort", annuler);
    const sha256 = new Uint8Array(await crypto.subtle.digest("SHA-256", tampon));
    if (options.signal?.aborted) throw new Error("Vérification annulée.");
    return { objectId: attendu.objectId, version: attendu.version, size: total, sha256 };
  } finally {
    clearTimeout(timer); options.signal?.removeEventListener("abort", annuler);
    tampon.fill(0);
    // Un producteur défaillant peut ne jamais résoudre cancel : ne pas l'attendre.
    if (!fini) { void lecteur.cancel().catch(() => {}); }
    lecteur.releaseLock();
  }
}
