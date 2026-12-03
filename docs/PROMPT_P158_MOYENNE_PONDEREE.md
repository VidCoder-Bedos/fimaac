# P158 — Une moyenne de portefeuille dit ce qu'elle pèse

> Reste de l'inventaire : « moyenne de conformité non pondérée ». Mesure avant
> d'écrire.

## Le défaut, mesuré

`src/lib/scoreDossier.ts` :

```ts
export function scoreMoyen(scores: readonly (number | null)[]): number | null {
  const evalues = scores.filter((s): s is number => s !== null);
  return Math.round(evalues.reduce((t, s) => t + s, 0) / evalues.length);
}
```

Moyenne **arithmétique** : chaque dossier évalué pèse autant, quel que soit son
volume. Sur un portefeuille de deux dossiers — 100 % sur **2** écritures, 20 % sur
**2 000** — l'écran « Atelier de conformité » annonçait **60 %**, alors que
2 000 des 2 002 écritures du portefeuille étaient dans le dossier à 20 %.

Le défaut n'était pas visible à l'écran : la carte s'appelait « Score moyen » et
rien ne disait ce que ce nombre pesait.

## La règle

> **Une moyenne de portefeuille dit ce qu'elle pèse.**

- la moyenne est **pondérée par le nombre d'écritures évaluées** ;
- un dossier **sans score** (aucune écriture) ne pèse rien, même s'il en a un ;
- l'écran nomme le poids : « Score moyen **pondéré** » et une ligne
  « Moyenne pondérée par les écritures : **2 002** écritures évaluées — un dossier
  de 2 écritures ne pèse pas comme un dossier de 2 000 ».

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/scoreDossier.ts` | `ScorePondere { score, ecritures }`, `poidsMoyenne`, `scoreMoyen` pondérée |
| `src/pages/ConformityWorkshop.tsx` | moyenne pondérée, carte renommée, ligne de poids affichée |
| `src/lib/__tests__/scoreDossier.test.ts` | 3 tests P130 réécrits + 3 tests P158 (dont l'écart mesuré 60 % → 20 %) |

## Mesures

- `[{100, 2}, {20, 2 000}]` → **20** (l'ancienne moyenne arithmétique : 60), poids **2 002** ;
- `[{90, 300}, {60, 100}]` → **83** (82,5 arrondi), identique quel que soit l'ordre ;
- `[{100, 0}, {40, 50}]` → **40** ; `poidsMoyenne([{100, 0}])` → **0** ;
- `[{100,10}, {null,0}, {50,10}]` → **75** (comportement P130 conservé) ;
- aucun dossier évalué → `null` (l'écran écrit « — »).

## Gardes exécutées en échec

| Injection | Rouges |
|---|---|
| retour à la moyenne arithmétique (`/ evalues.length`) | **2** |
| restauration | **15/15** |

## Vérifications

`tsc --noEmit` 0 erreur · `vitest` **1641/1641** (149 fichiers) · `npm run verify`
vert (conflits, `tsc`, trois audits, tests, build 14,81 s / 2 618,07 kB, gzip
742,92) · `audit:dead` **965 exports, 821 vivants, 105 de test seul, 0 inutile,
0 mort** · `audit:aria` **0** · `audit:tables` **0**.

## Reste

- le poids est le **nombre d'écritures**, pas le nombre de lignes ni les montants :
  un dossier de 2 écritures de 10 millions pèse moins qu'un dossier de 200
  écritures de 1 000 F ;
- `ScorePondere` n'est pas exporté (aucun autre module n'en a besoin) : un
  appelant doit construire la forme `{ score, ecritures }` sans le type ;
- le score d'un dossier reste une moyenne **interne** 60/30/10 non vérifiée
  (cf. registre, point 5) : la pondération de portefeuille ne rend pas la formule
  plus juste ;
- aucune trace d'audit ne conserve la moyenne affichée : deux lectures à deux
  moments peuvent donner deux nombres sans qu'on sache lesquels ont été montrés.
