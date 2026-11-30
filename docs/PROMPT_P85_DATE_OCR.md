# P85 — Une date qu'on ne sait pas lire n'est pas une date lue

> Prompt archivé avant exécution, 28/11/2026. Lot P85.

## Le constat

L'extracteur de pièces (`ocr.ts`) applique la règle « ne rien inventer », et la
P71 lui a confié la date au lecteur unique (`date.ts`) : un texte illisible n'est
jamais converti en date devinée. Mais il restait une incohérence de **statut** :
quand `parseDate` échouait, le texte brut était conservé — c'était voulu, « un
humain doit pouvoir la corriger » — et le champ était quand même rangé en
`read`, avec la confiance du motif (85 %). Mesuré avant ce lot, sur
`Date : 32/13/2026` :

| Ce que l'écran affichait | Ce que c'était |
|---|---|
| « Date de la pièce · **Lu** · 32/13/2026 » | une date impossible, comptée comme acquise |
| `readCount` +1 | une pièce qui paraît complète |
| aucun avertissement | rien à corriger, donc rien ne sera corrigé |

Même chose pour `05/13/2026` (mois 13) : le motif accepte deux chiffres, la
validation les refuse, et le refus se perdait.

## La décision

**Le statut suit la lecture, pas le motif.**

| Élément | Rôle |
|---|---|
| `extractFromText` | si `parseDate(raw)` échoue : champ `unreadable`, `confidence: 0`, valeur = texte brut, note « Date non reconnue : « … » — à saisir manuellement. » |
| date lisible | inchangée : `read`, forme canonique (`2026-03-15`), confiance du motif |
| `avertissementsDeChamps(fields)` (interne) | rend les avertissements des champs **présents mais non lus** ; appelée par les trois lecteurs de texte (PDF texte, CSV/TXT, classeur) |
| écran Documents | rien à changer : le badge `unreadable` s'appelle déjà « Illisible » (rose) et le champ sort du décompte des données lues |

Ce qui n'a pas changé : le texte brut reste affiché (on ne cache pas ce qu'on a
vu), et aucun chemin ne complète une date manquante par la date du jour.

## Le garde-fou

`src/lib/__tests__/ocrDate.test.ts` (6 tests), sur de vrais `File` :

- `Date : 32/13/2026` → statut `unreadable`, valeur brute, confiance **0**, note
  « non reconnue » ; le numéro de pièce et le TTC restent lus (la pièce n'est pas
  jetée pour une date) ;
- le champ date **n'est pas** dans les champs lus, et `readCount` vaut le nombre
  de champs `read` ;
- l'avertissement nomme le libellé (« Date de la pièce »), la valeur
  (« 32/13/2026 ») et l'action (« à saisir manuellement ») ;
- `15/03/2026` → `read`, valeur `2026-03-15`, **aucun** avertissement de date ;
- `05/13/2026` (mois 13) → `unreadable`, valeur brute ;
- garde-fou de source : la date passe par `parseDate`, `avertissementsDeChamps`
  est branchée sur les trois lecteurs, et **aucun** `new Date().toISOString()` ne
  sert à inventer une date.

## Ce qui n'est pas fait

- Pas de reconnaissance d'un mois en lettres (« 15 mars 2026 ») : refusé, donc
  signalé — l'ajouter est une décision de lecture, pas un correctif ;
- pas de score de confiance intermédiaire (une date rejetée vaut 0, pas 30) ;
- pas de DOM de test : l'affichage du badge reste vérifié par le type et le
  source, l'extraction l'est par les tests.
