# P88 — Un contrôle sans nom ne dit rien à personne

> Prompt archivé avant exécution. Lot livré sur la base de la P87 (PR #102).

## Le constat

Le registre portait, depuis l'audit de phase 0 : « ~199 champs sans
`aria-label` ». Le chiffre n'avait jamais été vérifié. Mesure faite, il était
**faux dans les deux sens** :

- **Trop haut** : la plupart des champs sont nommés **implicitement**. `<Field>`
  rend un `<label>` qui enveloppe le contrôle (association valide), et les
  `<label>` d'import de fichiers portent leur texte visible. Un balayage qui
  cherche `aria-label` les compte tous comme muets : 227 contrôles, 134 nommés
  par un `Field`.
- **Trop bas** : un balayage **de texte** rate précisément les cas qu'il doit
  trouver. `onClick={() => …}` contient un `>` qui coupe la balise en deux, et
  une paire `<button>…</button>` mal appariée blanchit les boutons-icônes. Le
  premier passage, fait ainsi, ne voyait **qu'un** bouton sans nom ; l'arbre
  syntaxique en trouve **19**.

Le défaut réel : **55 contrôles et boutons n'avaient aucun nom** — ni pour un
lecteur d'écran, ni pour la commande vocale. Exemples concrets : la recherche de
comptes, les quatre champs d'une ligne d'écriture, la corbeille « supprimer la
ligne », la flèche « mois précédent », le sélecteur de dossier actif, les cases à
cocher de sélection, les trois champs du formulaire de demande du portail.

## La décision

> Ce qu'un contrôle **est** se dit dans son nom, pas dans son voisinage. Un
> contrôle sans nom est un contrôle qu'on ne peut pas utiliser sans voir.

1. **`scripts/audit-aria.mjs`** — mesure rejouable (`npm run audit:aria`), lue
   sur l'**arbre syntaxique** TypeScript, jamais au balayage de texte. Un
   contrôle est nommé s'il porte `aria-label`/`aria-labelledby`/`title`, s'il
   est enveloppé par `<label>` ou `<Field>`, ou si un `htmlFor` du même fichier
   le désigne par son `id`. Un bouton est nommé s'il porte ces attributs ou si
   son contenu **visible** contient un mot (une icône ne parle pas ; une valeur
   interpolée si). Deux exceptions nommées : les primitives de `ui.tsx`
   (nommées par `Field`) et `type="hidden"` (hors arbre d'accessibilité).
2. **Nommage explicite** des 55 oublis : libellés qui disent la **ligne**
   (« Compte de la ligne 2 »), l'**objet** (« Supprimer le tiers SARL … »), ou la
   **fonction** (« Mois précédent ») — jamais un « bouton » générique.
3. **Garde-fou** : `nomsAccessibles.test.ts` exige **0 anomalie**, avec un
   contrôle négatif sur un cas fabriqué (un fichier nommé correctement doit
   passer, un fichier fautif doit être signalé deux fois).

## Périmètre

- `scripts/audit-aria.mjs` (nouveau), `package.json` (`npm run audit:aria`),
  `src/scripts.d.ts` (déclaration pour les tests).
- **18 fichiers d'écran et de composants** : `AppLayout`, `GlobalSearch`,
  `DocumentViewer`, `EntryEditor`, `AccountInquiry`, `AIAssistant`, `Accounting`,
  `AdminPages`, `Companies`, `Documents`, `Liasse`, `Obligations`, `Operations`,
  `Portal`, `Requests`, `StatementsWorkshop`, `Tax`, `WorkbookExtractor`.
- `src/lib/__tests__/nomsAccessibles.test.ts` (nouveau).

## Hors périmètre

- Pas de `htmlFor`/`id` ajoutés à la main hors `Field` : les champs sans
  enveloppe reçoivent `aria-label`, ce qui nomme sans réordonner le DOM.
- Pas de test de rendu (pas de DOM de test dans ce dépôt) : la vérification est
  statique, sur l'arbre syntaxique, plus un cas fabriqué.
- Aucun changement de disposition, de style ou de comportement.

## Critères d'acceptation

1. `npm run audit:aria` → **0 anomalie** sur 227 contrôles, 260 boutons, 4 images.
2. Le cas fabriqué : `<Field><Input/></Field>`, `<label>texte<input/></label>`,
   `<label htmlFor>` + `id`, `aria-label`, `<button>mot</button>` passent ;
   `<input/>` nu et `<button><Trash2/></button>` sont signalés.
3. `tsc --noEmit` 0 erreur, `vitest run` vert (841 tests), `vite build` vert,
   `check:conflicts` propre, `audit:dead` toujours **0 mort, 0 interne**.
4. Le registre ne porte plus « ~199 champs sans aria-label » mais le chiffre
   mesuré, avec la commande qui le rejoue.
