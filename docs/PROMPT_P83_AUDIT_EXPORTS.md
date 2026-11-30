# P83 — Un export mort est une promesse : l'audit le dit, et on les retire

> Prompt archivé avant exécution, 28/11/2026. Lot P83.

## Le constat

`npm run audit:dead` annonçait **478 exports sans usage applicatif sur 1 153**
et le registre le disait déjà trompeur : « 469 exports sans usage incluent des
modules réellement consommés ». En lisant le script, la cause est simple : il
comptait comme « mort » tout export qu'aucun **autre** fichier ne nomme. Trois
situations très différentes tombaient dans le même sac :

| Cas réel | Ce que le code est | Ce que l'audit disait |
|---|---|---|
| constante regroupée dans un tableau exporté du même fichier | vivant | « sans usage » |
| fonction utilisée seulement par un test | vivant, sans consommateur | « sans usage » |
| export que **personne** ne nomme, pas même son fichier | mort | « sans usage » |

Deuxième défaut, mesurable : le script relisait **tout le dépôt** pour chaque
export — 1 153 × ~1 200 fichiers. Mesure : **12,9 s** à chaque `npm run
audit:dead`, donc un audit qu'on ne lance pas.

## La décision

**L'audit classe, et le dépôt doit rester sans export mort.**

| Élément | Rôle |
|---|---|
| `scripts/dead-exports.mjs` | lit chaque fichier **une fois** (cache), classe chaque export : `vivant`, `tests`, `interne`, `archive`, `mort` ; `--morts` ne liste que le dernier |
| `scripts/retirer-exports-morts.mjs` | retire les exports `mort` (et leur commentaire) avec l'API TypeScript — `getFullStart()`/`getEnd()`, jamais un balayage d'accolades ; `--appliquer` pour écrire |
| `src/lib/__tests__/exportsMorts.test.ts` | garde-fou : **0** export mort, contrôle négatif (les exports que l'application utilise sont vus vivants), archives comptées à part |
| `src/scripts.d.ts` | déclaration minimale pour que le garde-fou puisse charger l'audit |

Les modules de `src/lib/archive/` sont **comptés à part** (39 exports) : leur
en-tête dit qu'ils sont conservés pour mémoire, et `archive.test.ts` l'épingle.
Un export d'archive n'est pas une promesse vivante.

## Ce que le retrait a emporté (et pourquoi c'est sûr)

Les exports `mort` ont été retirés en **quatre passes** (retirer un export peut
rendre mort ce qu'il était seul à citer), puis les imports et déclarations
devenus orphelins ont été nettoyés jusqu'à `tsc` propre :

- **79 exports** morts retirés (`calculateTVM`, `IS_FIELDS`, `STANDARD_TEMPLATES`,
  `JOURNAL_GROUPS`, `currentUser`, `MiniBars`, `STORAGE_KEY`, `todayISO`…),
- **quatre modules** entièrement vides à l'arrivée, supprimés :
  `src/lib/production/{index,zones,dependencyGraph,scoring}.ts` (le reste du
  dossier — `types.ts`, `context.ts` — est bien utilisé),
- **31 fichiers** touchés, **+213 / −1 826** lignes.

## Le garde-fou, et ce qu'il a attrapé

Écrit avant le retrait, il a immédiatement trouvé un piège : la déclaration
`src/scripts.d.ts` contenait `rapportTexte`, que rien n'importe — l'audit la
classait « morte » à juste titre. Deux corrections : la déclaration ne décrit
que ce que les tests consomment, et l'audit **ignore les `.d.ts`** (une
déclaration ambiante n'est pas un export de l'application).

Piège plus grave, rencontré et corrigé avant tout commit : la première version
du retrait balayait les accolades à la main. Une apostrophe dans un commentaire
français (« l'entreprise ») passait pour une ouverture de chaîne, et le retrait
d'un `export function` a emporté **304 lignes** d'un fichier — arrêté net par un
garde-fou de 200 lignes, puis remplacé par l'API TypeScript. Leçon retenue dans
le script : on ne devine pas la fin d'un nœud, on la demande au compilateur.

## Mesures

| Avant | Après |
|---|---|
| « 478 exports sans usage » (mélange de 3 cas) | **0 mort**, 223 « export inutile » (code vivant), 111 « tests seuls », 39 archives |
| audit en **12,9 s** | audit en **1,3 s** |
| 1 153 exports analysés | 1 038 (les 79 morts et 36 d'archives en moins) |
| — | **+213 / −1 826** lignes, 31 fichiers, 4 modules supprimés |

## Ce qui n'est pas fait

- Les **223 exports « internes »** (référencés seulement dans leur fichier) ne
  sont pas retirés : c'est du code vivant, seul le mot `export` est inutile —
  décision séparée, mécanique mais sans risque nul ;
- les **111 exports « tests seuls »** restent : ils décrivent des capacités que
  l'application n'offre plus, à trancher un par un (brancher ou archiver) ;
- pas de vérification des **types exportés jamais instanciés** hors `tsc`.
