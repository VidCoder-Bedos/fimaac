# P99 — La démonstration rattache chaque pièce au mois qu'elle porte

## Constat
Le registre promet, point 7, que l'héritage d'une écriture est **contrôlé** :
`auditFiscalYearPlacement` (P76) nomme les pièces dont l'exercice ou la période
ne contient pas la date. C'est le pendant période de la numérotation traitée en
P98.

Mesure sur le dossier de démonstration, avant correction :

| Constat | Valeur |
|---|---|
| Pièces rattachées à janvier (`periods[0]`) | **102 sur 102** |
| Mois couverts par les dates | **12** (janvier → décembre) |
| Onglet Clôture — colonne « Écritures » de janvier | 102 |
| … de février à décembre | 0 |
| Anomalies d'héritage signalées par le contrôle | **90** |

Deux causes distinctes, toutes deux dans `src/lib/seed.ts` :

1. `periodId: periods[0].id` dans les deux constructeurs de pièces : le mois de
   la **date** n'était jamais consulté ;
2. les périodes mensuelles s'arrêtaient au **28** (`endDate: …-28`) : une pièce
   datée du 29 au 31 tombait hors de sa propre période — la seule pièce du
   31 janvier, `SN-0001`, était dans ce cas, et n'était tolérée que par la
   bienveillance du contrôle (« la période se termine parfois au 28 dans les
   jeux de données »).

Un dossier de démonstration qui affiche 102 écritures en janvier et 0 ailleurs
apprend au nouvel utilisateur que la clôture mensuelle ne sert à rien.

## Décisions
1. **Une seule fonction décide de la période** (`periodeDeLaDate`) : la période
   dont les bornes contiennent la date, à défaut la première (jamais silencieux
   pour autant : la garde vérifie qu'aucune pièce n'est hors période).
2. **Une période mensuelle va du 1er au dernier jour du mois**, calculé
   (`new Date(annee, mois, 0)`), pas au 28.
3. **On ne touche pas au contrôle** : `auditFiscalYearPlacement` garde sa
   tolérance pour les dossiers importés d'ailleurs ; c'est la démonstration qui
   doit être juste.
4. **Garde permanente** : placement propre (0 anomalie), période de chaque pièce
   contient sa date, répartition sur au moins 10 mois sans qu'un mois absorbe la
   moitié du dossier — et deux cas fabriqués qui prouvent que la garde échoue
   (tout en janvier → plus de 50 anomalies ; une pièce déplacée → exactement une
   anomalie, nommée).

## Périmètre
- `src/lib/seed.ts` (`periodeDeLaDate`, dernier jour du mois).
- `src/lib/__tests__/periodesDemo.test.ts` (nouveau).

Hors périmètre : la tolérance du contrôle d'héritage (utile aux dossiers
importés) · les périodes de `company2` (aucune écriture) · les dates de
clôture/réouverture réelles.

## Critères d'acceptation
1. `auditFiscalYearPlacement` sur la démonstration : `ok`, `anomalies = []`,
   `wrongPeriod = 0`, `wrongFiscalYear = 0`, `unassigned = 0`.
2. Chaque pièce a une période qui contient sa date ; les écritures se répartissent
   sur les douze mois.
3. Chaque période mensuelle se termine le dernier jour du mois.
4. La garde échoue sur les deux cas fabriqués (tout janvier, une pièce déplacée).
5. Cycle complet vert, `audit:aria` 0 anomalie.
