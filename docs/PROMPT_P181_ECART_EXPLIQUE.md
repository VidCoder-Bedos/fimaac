# P181 — Un écart de déficit s'explique, et le cabinet lit la règle

> Deux restes nommés par le journal de la P180 : « `deficit-chaine` compare
> toujours le champ stocké à un recalcul sous la nouvelle fenêtre : après
> changement de règle, l'écart est **attendu** et n'est pas expliqué à l'écran »
> et « la vue cabinet (`runCabinetFiscalChecks`) ne reçoit pas encore les règles ».

## Le défaut, mesuré

| Angle mort | Ce qu'on voyait |
|---|---|
| `deficit-chaine` | « Chaînage : 0 ; montant porté : 1 000 000. » — **aucune** phrase ne dit que l'écart vient d'un changement de fenêtre, ni qu'il suffit de régénérer la déclaration |
| vue cabinet (`Financials.tsx` → `runCabinetFiscalChecks`) | le dossier ne recevait pas `taxRules` : le cabinet expirait les déficits sur 5 ans quand le dossier les expirait sur 1 |

Une même perte était donc visible dans un écran et invisible dans l'autre, et
l'écart le plus fréquent (une règle réglée après coup) ressemblait à une erreur
de saisie.

## La règle

> **Un écart qui a une cause la nomme, et il se résout là où il se lit.**

- `expliquerEcartDeficit(stocke, recalcul, fenetre, exercise)` : si la
  déclaration porte **plus** que la fenêtre ne permet → écart **attendu**
  (« écrite quand le report était plus long »), la phrase dit combien et donne la
  résolution (« Régénérer la déclaration IS de 2026 la réécrira avec report
  limité à 1 an (règle IS du 2026-01-01) ») ; si elle porte **moins** → un déficit
  n'a pas été transporté ;
- `deficit-chaine` : écart attendu → **warning** ; déficit manquant → **critical** ;
  aucun écart → pas de phrase d'explication (on n'ajoute pas du bruit à un
  contrôle vert) ;
- la **vue cabinet** reçoit `db.taxRules` : le dossier et le cabinet expirent les
  déficits sur la même fenêtre.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/fenetreDeficit.ts` | `expliquerEcartDeficit` |
| `src/lib/fiscalCoherence.ts` | `deficit-chaine` explique et gradue (`warning` / `critical`) |
| `src/pages/Financials.tsx` | `taxRules: db.taxRules` dans les dossiers du cabinet |
| `src/lib/__tests__/ecartDeficit.test.ts` | 9 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| stocké 1 000 000, fenêtre 1 an | « 1000000 FCFA de plus que ce que la fenêtre actuelle permet », résolution nommée, `warning` |
| stocké 0, recalcul 400 000 | « 400000 FCFA de moins », `critical` |
| sans règle | la phrase dit « valeur par défaut, à confirmer » |
| sans écart | aucune phrase « Régénérer » |
| cabinet avec règle | `deficit-expire` présent · sans règle | absent |
| les trois écrans | passent tous `db.taxRules` |
