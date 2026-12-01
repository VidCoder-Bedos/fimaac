# P105 — Un filtre qui ne filtre rien

## Constat
La P104 a fait des filtres des adresses. En la relisant, un cas est resté visible
dans l'écran Demandes, onglet **Bibliothèque** (`src/pages/Requests.tsx`,
`LibraryTab`) :

```tsx
const [cat, setCat] = useState("all");
const [q, setQ] = useState("");
const catalog = all.filter((t) => t.companyId === null && !activeIds.has(t.name));
const list = catalog.filter((t) => {
  if (q && !t.name.toLowerCase().includes(q.toLowerCase())) return false;
  return true;                      // ← `cat` n'est jamais lu
});
```

Le `<Select aria-label="Filtrer par catégorie">` est donc un **faux contrôle** :
on choisit « Paie & social », la liste des 49 modèles ne bouge pas, et le badge
« N disponible(s) » ne bouge pas non plus. Pire, le catalogue sait pourtant sa
catégorie (`TEMPLATE_CATALOG`, 10 catégories, 49 modèles) : elle est perdue au
seed parce que `EntryTemplate` ne la stocke pas — mais l'identifiant du modèle
est celui du catalogue (`id: t.id`, `src/lib/seed.ts` l. 825), donc la catégorie
est retrouvable sans migration.

Trois défauts, une seule cause :
1. le filtre ne filtre rien (promesse affichée, effet nul) ;
2. il n'est pas une adresse, contrairement à la règle de la P104 ;
3. quand la liste est vide, l'écran dit « Tous les modèles sont activés » même
   si la cause est le filtre — une explication fausse.

## Décisions
1. **Une catégorie se résout par l'identifiant du catalogue**
   (`TEMPLATE_BY_ID.get(id)?.category`), pas par une nouvelle colonne : le seed
   écrit déjà l'identifiant du modèle comme identifiant de la ligne.
2. **Le filtrage est une fonction pure** (`filtrerCatalogue`), donc mesurable
   sans écran : catégorie + recherche se combinent, une catégorie inconnue ne
   filtre pas (le défaut de la P104).
3. **Le filtre est une adresse** : `?categorie=` par `useFiltreUrl` (validé
   contre les dix catégories du catalogue, défaut non écrit, autres paramètres
   conservés) — un lien vers « les modèles de paie » se partage.
4. **Un écran vide dit pourquoi il est vide** : `raisonListeVide` distingue
   « tous les modèles sont activés » (le catalogue est épuisé) de « aucun modèle
   dans cette catégorie » (le filtre cache quelque chose), nomme le nombre de
   modèles restants ailleurs et propose de retirer le filtre. On ne réutilise
   pas un message vrai dans un cas où il est faux.

## Périmètre
- `src/lib/bibliotheque.ts` (nouveau, pur) : `filtrerCatalogue`,
  `raisonListeVide`.
- `src/pages/Requests.tsx` : `LibraryTab` filtre par la fonction, catégorie
  lue dans `?categorie=`, état vide honnête avec bouton « Toutes les catégories ».
- `src/lib/__tests__/bibliotheque.test.ts`.

Hors périmètre : le champ `category` dans `EntryTemplate` (inutile, l'id suffit) ·
la recherche `q` (frappe, pas navigation, P104) · les catégories vides du
catalogue (aucune à ce jour : 3 à 7 modèles par catégorie).

## Critères d'acceptation
1. Choisir « Paie & social » affiche 5 modèles sur 49 ; le badge suit.
2. `?categorie=paie` ouvre l'onglet Bibliothèque déjà filtré ; `?categorie=xyz`
   retombe sur « Toutes catégories » et le paramètre n'est pas écrit.
3. Recherche et catégorie se combinent ; aucun résultat de recherche combinée
   n'affiche pas « tous les modèles sont activés ».
4. La somme des catégories = 49 (aucun modèle sans catégorie, aucun double).
5. Catégorie vidée par activation : l'écran propose de revenir à toutes les
   catégories au lieu d'annoncer que tout est activé.
6. Cycle complet vert, `audit:aria` 0 anomalie.
