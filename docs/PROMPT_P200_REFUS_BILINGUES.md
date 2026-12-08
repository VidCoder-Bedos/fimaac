# P200 — Un refus se dit dans la langue du dossier

> P196–P199 avaient traduit les écrans, les bibliothèques d'affichage et les
> libellés de données. Restait la dernière source de français du produit :
> `actions.ts` — **142** refus, écrits dans le corps des actions.

## Le défaut, mesuré

| Mesure | Avant | Après |
|---|---|---|
| sites `error:` dans `actions.ts` | **142** | **142** (inchangé) |
| dont littéraux français | **98** | **0** |
| dont modèles français | **30** | **2** (compositions pures) |
| dont relais d'un message d'un autre module | **14** | **14** |
| codes de refus traduits | **0** | **85** |
| accents hors commentaires dans `actions.ts` | **459** | **294** |

Un cabinet anglophone lisait « Exercice hors bornes (1990-2100). » au milieu d'un
écran anglais, et traduire l'écran n'y changeait rien : le mot naissait dans
l'action, pas dans la page.

## La règle

> **Un refus est prononcé, pas enregistré : il se dit maintenant, dans la langue
> de maintenant.**

C'est la différence assumée avec la trace d'audit (P195). Un refus est un
événement transitoire — un toast, un bandeau —, il suit donc la langue du
dossier **au moment où il est prononcé**. Une trace, elle, est enregistrée : elle
garde le mot de son geste.

- `src/lib/refusAction.ts` : **85 codes**, chacun avec deux formulations ;
- le message porte ses valeurs par des `{places}` :
  `messageRefus("COMPTE_PAS_TIERS", { compte: "411" })` ;
- **une place non fournie reste visible** (`{compte}`) : un refus qui perd son
  numéro de compte n'aide personne ;
- **un code inconnu rend son code** : un refus technique vaut mieux qu'un refus
  muet ;
- la langue se lit dans le dossier (`getDB().preferences.langue`), et peut être
  imposée pour un test (`messageRefus(code, params, "en")`) ;
- `actions.ts` ne garde que les **valeurs** et l'ordre des gestes.

Restent en français, **nommés** et mesurés :

| Ce qui reste | Pourquoi | Combien |
|---|---|---|
| la **trace d'audit** (`audit(…)`) | enregistrée ; une trace ne réécrit pas son passé | 112 appels |
| les **notifications** (`notify(…)`) | stockées dans le dossier | 3 appels |
| les **rapports d'import** (`issues`) | compte rendu d'une date passée | — |
| les **relais** d'autres modules (`verdict.error`, `scope.message`…) | le mot vient d'ailleurs | 14 sites |

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/refusAction.ts` | 85 refus × 2 langues, places, repli sur le code |
| `src/lib/actions.ts` | 128 appels `messageRefus(...)`, plus aucun littéral de refus |
| `src/lib/__tests__/refusBilingues.test.ts` | 13 tests |

## Gardes (exécutées en échec avant d'être vertes)

| Geste | Résultat |
|---|---|
| remettre `error: "Dossier manquant."` en dur | **2 rouges** |
| laisser `DOSSIER_MANQUANT` = « Dossier manquant. » en anglais | **2 rouges** |
| perdre une place (`{compte}`) dans la traduction | **3 rouges** |
| ignorer la langue du dossier (toujours français) | **4 rouges** |
| restauré | **13/13** |

Et la garde vérifie aussi que **chaque code est réellement prononcé** : un code
traduit que personne n'emploie est une promesse vide, et un refus remis en dur
fait échouer le test « aucun `error:` littéral ».

## Reste

- 32 fichiers d'écrans (plafond 2 603 accents, inchangé ce lot) ;
- les **libellés de données** restants : types stockés, priorités, catégories de
  documents ;
- les **messages d'erreur des modules frères** (`tax.ts`, `import*.ts`,
  `corbeilleRegles.ts`…) : 14 relais visibles depuis `actions.ts`, et leurs
  propres sites ;
- traces et notifications restent françaises par décision, pas par oubli ;
- formats de date et de montant monolingues ; seules fr et en existent.
