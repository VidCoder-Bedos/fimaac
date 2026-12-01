/**
 * P108 — Un groupe d'onglets se souvient de son dernier onglet.
 *
 * `GroupedTabs` (P68, deux niveaux pour Comptabilité et Liasse) sautait
 * **toujours** au premier onglet de son groupe : depuis « Génération », aller
 * aux « Notes annexes » coûtait deux clics, et chaque retour dans le groupe
 * repartait de zéro. Le registre avait nommé le symptôme — « le sous-niveau
 * coûte toujours un clic » — sans lui donner de règle.
 *
 * La règle, la voici, et elle est pure : la mémoire d'un groupe est une
 * **préférence de session**, pas une adresse (elle ne s'écrit pas dans l'URL,
 * contrairement à l'onglet actif — P77). Un onglet mémorisé qui n'existe plus
 * retombe sur le premier du groupe, et cliquer le groupe où l'on est ne déplace
 * rien.
 */

interface OngletMinimal {
  id: string;
}
interface GroupeMinimal {
  id: string;
  tabs: OngletMinimal[];
}

/** Mémoire : identifiant de groupe → identifiant du dernier onglet visité. */
type Memoire = Record<string, string>;

/**
 * L'onglet à ouvrir quand on clique sur l'en-tête d'un groupe.
 *
 * Ordre des raisons :
 *   1. l'onglet actif est **déjà dans ce groupe** → on ne bouge pas ;
 *   2. la mémoire du groupe désigne un onglet qui **existe encore** → on y va ;
 *   3. sinon le premier onglet du groupe.
 */
export function ongletCible(groupes: readonly GroupeMinimal[], groupeId: string, actif: string, memoire: Memoire): string | null {
  const groupe = groupes.find((g) => g.id === groupeId);
  if (!groupe || groupe.tabs.length === 0) return null;
  if (groupe.tabs.some((t) => t.id === actif)) return actif;
  const retenu = memoire[groupeId];
  if (retenu && groupe.tabs.some((t) => t.id === retenu)) return retenu;
  return groupe.tabs[0].id;
}

/**
 * Met à jour la mémoire quand un onglet devient actif. Un identifiant inconnu
 * (ou une liste vide) laisse la mémoire telle quelle : on ne mémorise jamais un
 * onglet qui n'existe pas.
 */
export function memoriser(groupes: readonly GroupeMinimal[], actif: string, memoire: Memoire): Memoire {
  const groupe = groupes.find((g) => g.tabs.some((t) => t.id === actif));
  if (!groupe) return memoire;
  if (memoire[groupe.id] === actif) return memoire;
  return { ...memoire, [groupe.id]: actif };
}
