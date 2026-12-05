# P185 — Un chevauchement nommé se résout là où il est nommé

> Reste nommé par le journal de la P184 : « les doublons ne se **résolvent** pas
> sur place (aucun bouton pour retirer une des deux versions) ».

## Le défaut, mesuré

La P184 détecte deux versions datées du même jour et l'écrit :

> « Deux versions portent la même date d'effet (2026-01-01) : une seule peut
> s'appliquer, la plus récente l'emporte en silence. »

…et s'arrête là. Aucun geste n'existe pour retirer la version fautive : il faut
aller « ailleurs » — nulle part, en fait. C'est exactement l'écart que la P170
interdit : *un écart nommé doit pouvoir se résoudre là où il est nommé*.

## La règle

> **Le registre accepte qu'on retire une version — à condition de dire pourquoi,
> de laisser une trace, et de ne jamais vider un code de sa dernière version.**

- `verdictRetraitVersion(groupes, code, id, motif)` : code inconnu → refus ·
  version inconnue → refus · **dernière version du code** → refus (« la retirer
  effacerait la règle au lieu de la corriger ») · motif de moins de 3 caractères
  → refus ;
- `retirerVersionRegle(id, motif)` : retire la version, trace `TAX_RULE_DELETE`
  nommant **la date, le taux et le motif** ; rien d'autre n'est recalculé ;
- l'écran d'administration offre « Retirer » sur chaque version dès que le code
  en porte **plus d'une**, ouvre une modale qui exige le motif, et rappelle que
  les déclarations déjà générées ne sont pas recalculées.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/registreParCode.ts` | `verdictRetraitVersion` |
| `src/lib/actions.ts` | `retirerVersionRegle` |
| `src/lib/auditLibelles.ts` | `TAX_RULE_DELETE` |
| `src/pages/AdminPages.tsx` | bouton « Retirer », modale de motif, trace |
| `src/lib/__tests__/retraitVersion.test.ts` | 7 tests |

## Mesures attendues

| Cas | Attendu |
|---|---|
| règle à une seule version | refus « n'a qu'une version » |
| code ou version inconnus | refus nommés |
| motif `"ab"` ou `"   "` | refus, **0** trace, version intacte |
| retrait de la 2ᵉ version | la 1ʳᵉ reste et redevient **en vigueur** |
| trace | « TVA — version du 2027-01-01 (20 %) retirée — motif : doublon de date d'effet » |
