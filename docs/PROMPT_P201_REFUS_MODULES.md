# P201 — Les modules frères parlent aussi la langue du dossier

> La P200 avait retiré les refus écrits en dur d'`actions.ts`. Mais un refus ne
> naît pas toujours dans une action : il naît aussi dans les modules qui
> **calculent** — `periods`, `thirdParties`, `corbeilleRegles`, `versionsRegle`,
> `registreParCode`, `delettragePartiel`. Eux refusaient encore en français, et
> `periods.ts` nommait même les mois en français au milieu d'un écran anglais.

## Le défaut, mesuré

| Mesure | Avant | Après |
|---|---|---|
| refus en dur dans les six modules | **30** | **0** |
| phrases d'écran françaises dans ces modules | **8** | **0** |
| mois nommés (`janvier`, `février`…) | **1 seule liste** | **2 listes** (fr/en) |
| codes de refus traduits | **85** | **120** puis **137** |
| accents hors commentaires, six modules | **38** | **8** (données et journal) |

Un exemple du défaut, pris sur un écran anglais : la saisie d'une écriture au
20 janvier dans une période clôturée rendait
`Période janvier 2026 clôturée` — mois français, phrase française, écran anglais.

## La règle

> **Un module de calcul ne compose pas de phrases seul : il rend un code, et le
> mois se dit dans la langue du refus.**

Trois conséquences, toutes appliquées :

1. **Le mot vit dans la table.** `refusAction.ts` passe de 85 à 137 codes
   (`DELETTRAGE_*`, `REGISTRE_*`, `OUBLI_*`, `PLACEMENT_*`, `TIERS_*`,
   `VERSION_*`, `ANOMALIE_*`…). Un module n'écrit plus de phrase : il appelle
   `messageRefus("CODE", { valeurs })`.
2. **La langue ne traverse pas les modules en paramètre.** Elle se lit au moment
   du refus — mais la table ne peut pas importer `store` : cela fermait le cycle
   `store → periods → refusAction → store` et faisait tomber `NOW` à
   l'initialisation (`ReferenceError: Cannot access 'NOW' before initialization`,
   vu sur **67** fichiers de test). La lecture vit donc dans `i18n.ts`
   (`langueDuDossier`), et `store` la **branche une fois** au chargement
   (`brancherLangueDossier`). Sans branchement, on répond `fr` : un refus se dit
   toujours, il ne lève jamais.
3. **Un mois est un mot.** `MONTHS` / `MONTHS_EN`, `monthLabel(iso, langue)`,
   `describeFiscalYears(years, langue)`.

## Ce qui reste français, nommé

| Ce qui reste | Pourquoi | Combien |
|---|---|---|
| `phraseDelettragePartiel` | **écrite au journal** — une trace ne réécrit pas son passé (P195) | 2 phrases |
| `phraseOubliTrace` | idem, journal d'un oubli | 1 phrase |
| `MONTHS` (`janvier`…) | ce sont des **données**, pas des phrases : le libellé anglais est dans `MONTHS_EN` | 12 mots |

Les phrases d'**écran** de ces modules sont, elles, traduites : `phraseOubli`
(badge de corbeille, aussi inséré dans le refus `OUBLI_TROP_TOT`), `phraseEntree`,
`phraseGroupe`, `phraseDoublons`, `libelleVersion`, et les motifs du constat
d'héritage (`auditFiscalYearPlacement`, affichés dans Comptabilité).

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/refusAction.ts` | **137** codes × 2 langues ; `langueDuDossier` ré-exportée, lue depuis `i18n` |
| `src/lib/i18n.ts` | `langueDuDossier()` + `brancherLangueDossier()` — lecture sans cycle |
| `src/lib/store.ts` | branche la lecture une fois, au chargement |
| `src/lib/periods.ts` | `MONTHS_EN`, `monthLabel(iso, langue)`, `describeFiscalYears(years, langue)`, 11 refus, 4 motifs d'anomalie |
| `src/lib/thirdParties.ts` | 3 refus d'incohérence + `describeAssignment` (pluriel par deux codes) |
| `src/lib/corbeilleRegles.ts` | 7 refus, `phraseOubli` / `phraseEntree` localisées |
| `src/lib/versionsRegle.ts` | 4 refus, `libelleVersion` localisé |
| `src/lib/registreParCode.ts` | 4 refus, `phraseGroupe` / `phraseDoublons` localisées |
| `src/lib/delettragePartiel.ts` | 3 refus ; la phrase de journal reste française, à dessein |
| `src/lib/actions.ts` | le dernier littéral oublié par P200 (« Période clôturée. », l. 2951) passe à la table |
| `src/lib/__tests__/refusModules.test.ts` | **13 tests** |
| `src/lib/__tests__/refusBilingues.test.ts` | plancher à 85 codes au lieu d'une égalité, « prononcé » élargi aux six modules |

## Gardes (exécutées en échec avant d'être vertes)

| Geste | Résultat |
|---|---|
| `monthLabel` ignorant la langue (toujours `MONTHS`) | **1 rouge** |
| `tiers inconnu du dossier` remis en dur dans `thirdParties` | **1 rouge** |
| `OUBLI_POSSIBLE` remis en français dans `corbeilleRegles` | **1 rouge** |
| `langueDuDossier()` répondant toujours `fr` | **7 rouges** |
| restauré | **13/13** |

Deux gardes de source nouvelles : **aucun `error:` littéral** dans les six modules,
et **la table n'importe pas `store`** (c'est `store` qui branche la langue). La
garde P200 « chaque code est réellement prononcé » lit désormais les six modules
aussi : un code que personne n'emploie est une promesse vide.

## Vérifications

- `npx tsc --noEmit` : **0** ;
- `npx vitest run` : **2027/2027** (190 fichiers) ;
- `npm run verify` : vert — exports **1051 / 905 / 107 / 0 / 0**, aria **0**,
  tables **0**, trace **113 / 108 / 5** ;
- build : **13,79 s / 2 715,72 kB** (gzip 773,61) ;
- accents hors commentaires : `actions.ts` **294** (inchangé), six modules
  **38 → 8**.

## Reste

- 32 fichiers d'écrans (plafond **2 603** accents, inchangé ce lot) ;
- `error: "Période clôturée."` (l. 2951 d'`actions.ts`) : **traité ici** ;
- les messages d'erreur des **autres** modules de calcul non couverts
  (`tax.ts`, `import*.ts`, `liasse*.ts`) — à mesurer avant le prochain lot ;
- libellés de données restants : types stockés, priorités, catégories de documents ;
- dates et montants monolingues ; seules fr et en existent ;
- traces et notifications restent françaises **par décision**, pas par oubli.
