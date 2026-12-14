/**
 * Une redirection Auth ne doit jamais ouvrir le prototype local. Ne reconnaît
 * que les paramètres Auth usuels à la racine du fragment, pas tous les formats
 * de liens possibles. Ne vérifie ni n'utilise les jetons.
 */
export function retirerLienAuthEnModeLocal(adresse: Pick<Location, 'hash' | 'pathname' | 'search'>, historique: Pick<History, 'replaceState'>): boolean {
  const fragment = new URLSearchParams(adresse.hash.startsWith('#') ? adresse.hash.slice(1) : adresse.hash);
  if (!['access_token', 'refresh_token', 'error', 'error_code', 'error_description'].some((cle) => fragment.has(cle))) return false;
  // Si l'historique refuse la modification, rester bloqué malgré tout.
  try { historique.replaceState(null, '', adresse.pathname + adresse.search); } catch { /* ne jamais ouvrir le stockage local */ }
  return true;
}
