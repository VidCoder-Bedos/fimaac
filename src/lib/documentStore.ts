// ============================================================================
// FIMAAC — Registre mémoire des fichiers téléversés (session)
// Le store persistant ne conserve que les métadonnées (name, size…). Les
// objets `File` ne peuvent pas être sérialisés en localStorage : ils vivent
// en mémoire le temps de la session.
// ⚠️ Après un rechargement de page, l'aperçu est indisponible — on le signale
//    explicitement à l'utilisateur, sans jamais en déduire le contenu.
// ============================================================================
const registry = new Map<string, File>();
let sortieProtegee = false;

/** Le navigateur décide s'il affiche un avertissement générique. */
function avertirAvantSortie(event: BeforeUnloadEvent): void {
  event.preventDefault();
  event.returnValue = "";
}

function protegerSortie(): void {
  if (!sortieProtegee && typeof window !== "undefined") {
    window.addEventListener("beforeunload", avertirAvantSortie);
    sortieProtegee = true;
  }
}

/** Enregistre le fichier réel d'une pièce (session courante). */
export function putDocumentFile(docId: string, file: File): void {
  registry.set(docId, file);
  // Le téléchargement d'un ZIP ne garantit pas qu'il a été conservé :
  // maintenir l'avertissement tant que ces octets vivent dans la page.
  protegerSortie();
}

/** Remplit seulement les emplacements vides, en un seul passage synchrone. */
export function restaurerDocumentFiles(fichiers: ReadonlyArray<{id: string; fichier: File}>): boolean {
  if (!fichiers.length || new Set(fichiers.map(x => x.id)).size !== fichiers.length || fichiers.some(x => !x.id || registry.has(x.id))) return false;
  for (const {id, fichier} of fichiers) registry.set(id, fichier);
  protegerSortie();
  return true;
}

/** Les remplacements de base doivent d'abord laisser l'utilisateur sauver ces originaux. */
export function contientOriginauxSession(): boolean { return registry.size > 0; }

/** Retrouve le fichier réel d'une pièce (null si session rechargée). */
export function getDocumentFile(docId: string): File | null {
  return registry.get(docId) ?? null;
}




