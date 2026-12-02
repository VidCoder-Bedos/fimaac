# P132 — La balance âgée vieillit par échéance, pas par date de pièce

> Referme la dette « balance âgée sans échéances par facture », assumée en P107.

## Le défaut, mesuré

`agedBalance` calculait l'âge d'un encours avec la **date de l'écriture** :

```ts
const days = Math.floor((now - new Date(e.date)) / 86400000);
const idx = days <= 30 ? 0 : days <= 60 ? 1 : days <= 90 ? 2 : 3;
```

Deux conséquences fausses, dans les deux sens :

- une facture du 1er mars à **45 jours de conditions**, consultée le 20 avril,
  tombait dans « 31-60 j » alors qu'elle **n'était pas échue** (échéance 15/04 :
  5 jours de retard) ;
- une facture à **30 jours**, datée du 1er mars, consultée le 20 avril, était en
  retard de 20 jours sans que rien ne le montre (elle restait dans « 0-30 j » de
  date de pièce, comme une facture du 10 avril).

Le retard n'était pas mesuré ; la date de la pièce l'était.

## Les règles

1. **L'échéance d'un mouvement = date de pièce + conditions de règlement du tiers**
   (comptant → 0 j, « 45 jours » → 45, « mensuel » ou absent → 30).
2. **L'âge se compte à partir de l'échéance** : négatif = pas échu.
3. **Une cinquième tranche existe : « Non échu »** — sans elle, tout encours
   récent paraît en retard de zéro jour, et rien ne distingue une facture pas
   encore due d'une facture due hier.
4. **Les libellés des tranches vivent en un seul endroit** : l'export CSV et le
   tableau lisent la même liste.

## Livré

- `src/lib/conditionsPaiement.ts` (nouveau, pur) — `joursEcheance` (l'ancien
  `parseDays` privé de `ledger.ts`, nommé et testé).
- `src/lib/ageBalance.ts` (nouveau, pur) — `LIBELLES_TRANCHES`, `echeanceDuTiers`,
  `joursDeRetard`, `trancheAge` ; `echeanceDe` **interne**.
- `src/lib/ledger.ts` — `agedBalance` et `echeancier` passent par ces fonctions ;
  `parseDays`/`addDays` locaux supprimés ; l'export CSV écrit
  `Tiers ; Type ; Non échu ; 0-30 j ; 31-60 j ; 61-90 j ; +90 j ; Total`.
- `src/pages/Financials.tsx` — colonnes générées depuis `LIBELLES_TRANCHES`,
  « Non échu » en tête, `+90 j` en rose.
- `src/lib/__tests__/ageBalance.test.ts` — 13 tests.

## Mesures

- `joursEcheance` : « 30 jours » → 30, « 45 jours fin de mois » → 45, « comptant »
  → 0, « mensuel » → 30, absent → 30.
- `echeanceDuTiers("2026-03-01", "45 jours")` → `2026-04-15` ; « comptant » →
  `2026-03-01`.
- Bornes de tranche incluses en haut : `30 → 0-30`, `31 → 31-60`, `60 → 31-60`,
  `61 → 61-90`, `90 → 61-90`, `91 → +90`, `-1 → Non échu`.
- Facture 01/03 à 60 jours, consultée le 20/04 : **Non échu**, échéance 30/04,
  retard `-10`. À 45 jours : **0-30 j**, retard `5`. À 30 jours : **0-30 j**,
  échéance 31/03.
- Garde vérifiée **en échec** : échéance ramenée à la date de pièce et tranche
  « non échu » supprimée → **4 tests** tombent ; restauré → 13/13.

## Cycle

`tsc` 0 · `vitest` **1358/1358** (127 fichiers, 13 nouveaux) · build 13,78 s /
2 580,82 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne**
(919 exports, 104 de test seul) · `audit:aria` **0** (239 contrôles, 295 boutons).

## Reste

- Les tranches restent **fixes** (30/60/90) : pas de paramétrage par dossier.
- Pas de lettrage partiel : un règlement partiel reste un mouvement ouvert de son
  montant, sans imputation sur la facture qu'il paie.
- L'échéancier et la balance âgée ne partagent pas encore leurs lignes ouvertes :
  deux calculs, deux écrans (mais une seule règle d'échéance désormais).
