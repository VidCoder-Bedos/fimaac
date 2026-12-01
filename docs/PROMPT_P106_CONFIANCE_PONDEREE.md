# P106 — Ce qui manque n'est pas ce qui est incertain

## Constat
Le registre laissait ce reste après la P100, mot pour mot : « la **pondération**
par importance comptable (la date et le montant ne pèsent pas plus que la
devise) : décision métier distincte ».

En le mesurant, la pondération n'était pas le seul défaut — le plus grave était
en amont. `bilanConfiance` ne distinguait que « lu » et « non lu » : une pièce
dont **seul le numéro** avait été lu sortait `sur`, avec la phrase « tous les
champs lus le sont sans réserve » — alors que le **montant** et la **date**
n'existaient pas. Or un champ absent n'a pas de pourcentage : aucun chiffre ne
le comble. C'est un autre problème que la confiance, et l'écran le taisait.

Second défaut, celui du registre : à confiance **égale**, c'était l'ordre du
dictionnaire de lisibilité qui désignait le champ nommé. Une devise à 60 % lue
en premier masquait un montant à 60 %. Une erreur de devise se corrige d'un
clic ; une erreur de montant entre en comptabilité.

## Décisions
1. **Un champ pèse ce que coûte son erreur** : `decisif` (3) pour le montant
   (HT **ou** TTC) et la date, `important` (2) pour la TVA, le taux, les tiers
   et le numéro, `accessoire` (1) pour la désignation et la devise.
2. **La moyenne pondérée est affichée à côté de la moyenne simple** — jamais à
   la place : la P100 a établi que la moyenne ne rachète pas le champ faible,
   la P106 précise seulement que tous les champs ne pèsent pas pareil.
3. **À confiance égale, le champ le plus lourd décide**, et la phrase dit sa
   portée (« champ décisif — une erreur ici entre en comptabilité »).
4. **Une famille décisive absente rend la pièce `incomplet`** : le montant
   (HT ou TTC, une facture ne porte pas toujours les deux) et la date. Ce
   verdict **prime** sur « à confirmer » et sur « sûr » ; il ne dit pas un
   pourcentage, il demande une saisie. Une famille dont un champ est seulement
   `uncertain` n'est **pas** manquante : la valeur existe.
5. **La démonstration montre l'état** (règle de la P93) : une pièce dont la
   ligne du total est coupée par le scan — date et fournisseur lus, montant
   absent. Sans elle, `incomplet` serait un verdict que personne n'aurait vu.

## Périmètre
- `src/lib/confiancePiece.ts` : poids et portées, `pondere`, `plusFaiblePoids`,
  `plusFaiblePortee`, `manque`, verdict `incomplet`, phrases.
- `src/pages/Documents.tsx` : la carte nomme ce qui manque **avant** tout
  pourcentage ; le diagnostic affiche la moyenne pondérée quand elle diffère et
  colore `incomplet`.
- `src/lib/seed.ts` : `ocrIncomplet` + `doc9` (FF-5061 Brico Dépôt, montant
  coupé).
- `src/lib/__tests__/confiancePonderee.test.ts` (14 tests) et mise à jour des
  cas de la P100 (leurs pièces portent désormais un montant, sinon elles sont
  incomplètes à juste titre).

Hors périmètre : la valeur des poids elle-même (décision métier, écrite ici en
un seul endroit) · le seuil de 70 % de la P93 · la saisie manuelle du montant
absente de l'écran (elle existe déjà, champ par champ, dans l'éditeur).

## Critères d'acceptation
1. Une pièce dont seul le numéro est lu → `incomplet`, « Il manque le montant et
   la date », sans pourcentage.
2. HT **ou** TTC suffit à couvrir le montant ; une date `unreadable` manque
   comme une date absente ; un montant `uncertain` ne manque pas.
3. À confiance égale, le champ décisif est nommé avant un champ accessoire.
4. `pondere` < `moyenne` quand le champ faible est décisif ; égal quand tous les
   champs lus se valent.
5. La démo contient une pièce `incomplet` et **aucune** pièce dite `sur` sans
   montant ni date.
6. Cycle complet vert, `audit:aria` 0 anomalie.
