# P120 — Un dossier vide n'est pas un dossier conforme

Cinquième lot de l'item 14, sur l'`Atelier de conformité & cohérence`. Le plus
grave de la série : ce n'était pas une phrase muette, mais **deux affirmations
fausses**.

## Les défauts, mesurés

```
conforme  = portfolio.filter(p => p.score >= 80 && p.issues === 0)
carte     = anneau de score (100 %) toujours affiché
anomalies = {live.openIssues === 0} ? "Aucune anomalie 🎉"
```

1. **« Conformes » comptait les dossiers vides.** Sur un dossier sans aucune
   écriture, les contrôles C1…C9 passent sur le vide (103 « OK! », 0 écart) et le
   score monte à 100. Un dossier qui n'a **jamais comptabilisé** était donc rangé
   parmi les conformes.
2. **La carte affichait 100 %** pour ce même dossier, sans un mot sur le fait
   qu'il n'y a rien à évaluer.
3. **« Aucune anomalie 🎉 » ne comptait que les anomalies déclarées.**
   `openIssues` = `complianceIssues` non résolues (un constat du cabinet) ; les
   écarts C1…C9 et normatifs n'y entrent pas. Un dossier peut donc afficher 0
   anomalie avec 19 écarts ouverts. La félicitation était structurellement fausse.

Mesures sur la démonstration :

```
SARL Technologie Lomé   : 102 écritures · 19 écarts C1…C9 · 0 ko normatif · 1 anomalie déclarée
Distribution Golfe SARL :   0 écriture  ·  0 écart       · 0 ko normatif · 2 anomalies déclarées
```

## Les décisions

1. **Le vide n'est pas la conformité** (`estConformeDossier`) : le compteur
   « Conformes » exige `entries > 0` **en plus** de `score >= 80` et
   `issues === 0`.
2. **La carte d'un dossier vide le dit** : à la place de l'anneau, « Aucune
   écriture : rien à évaluer. Les contrôles passent sur le vide, et un score de
   100 % sur un dossier vide ne dit rien. »
3. **Quatre vides d'anomalies, quatre phrases** (`raisonAnomalies`), chacune avec
   un ton : `neutre` « Rien à contrôler » (aucune écriture) ; `attention`
   « Aucune anomalie déclarée — mais des écarts ouverts » (les 19 écarts et les
   ko normatifs sont comptés, et l'onglet où les corriger est nommé) ;
   `attention` « Aucune anomalie déclarée » (avertissements seuls) ; `ok`
   « Aucune anomalie 🎉 » — réservé au cas où tout est vide **et** le dossier a
   des écritures. L'icône suit le ton.
4. **Le portefeuille vide dit où créer le dossier** (`raisonPortefeuilleVide`),
   et rappelle que la conformité se recalcule à chaque écriture.

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/raisonConformite.ts` | **nouveau**, pur : `estConformeDossier`, `raisonAnomalies`, `raisonPortefeuilleVide` |
| `src/pages/ConformityWorkshop.tsx` | compteur corrigé, carte de dossier vide, onglet Anomalies piloté par la raison, portefeuille vide nommé |
| `src/lib/__tests__/raisonConformite.test.ts` | **nouveau**, 16 tests |

## Les critères d'acceptation

- [x] `estConformeDossier({entries: 0, score: 100, issues: 0})` → `false` (le
      défaut d'avant) ; `entries: 40, score: 100` → `true` ; `score: 79` ou
      `issues: 1` → `false`.
- [x] Des anomalies déclarées → `null` (la liste parle d'elle-même).
- [x] Aucune écriture → « Rien à contrôler », ton `neutre`, et la phrase démentit
      le « OK! » des contrôles.
- [x] 19 écarts de cohérence → « Aucune anomalie déclarée — mais des écarts
      ouverts », ton `attention`, les deux familles d'écarts comptées.
- [x] Avertissements seuls → ton `attention`, jamais 🎉.
- [x] Tout vide **avec** écritures → « Aucune anomalie 🎉 », ton `ok`, « sur 40
      écriture(s) ».
- [x] Démo : société 1 (102 écritures, 19 écarts, 1 déclarée) et société 2
      (0 écriture) reproduites dans les tests.
- [x] L'écran garde : `estConformeDossier({…})`, la phrase « Aucune écriture :
      rien à évaluer. », `raisonAnomalies({`, `title={raison?.titre`,
      `raisonPortefeuilleVide()` ; plus de `p.score >= 80 && p.issues === 0` ni de
      `title="Aucune anomalie 🎉"`.
- [x] Garde vérifiée **en échec** : ancien filtre et ancien titre rétablis →
      2 tests tombent ; restauré → 16/16.
- [x] Types du module internes : exports de test seul à **105**, plafond non
      relevé.
- [x] Cycle complet vert : `tsc` 0, `vitest` **1220/1220** (117 fichiers), build
      12,78 s / 2 567,82 kB, `check:conflicts` propre, `audit:dead` **0 mort,
      0 interne** (890 exports, 105 de test seul), `audit:aria` **0**.

## Ce que ce lot ne fait pas

- Le **score** d'un dossier vide reste calculé (100) et affiché sur l'anneau des
  dossiers non vides ; seul le dossier vide est explicitement neutralisé. Changer
  la formule du score est un autre sujet (il faudrait décider ce que 60/30/10
  signifie sans écritures).
- Item 14 encore ouvert : `Portal` (8), `AdminPages` (2), `AIAssistant` (1),
  `StatementsWorkshop` (1, déjà avec description et action).
