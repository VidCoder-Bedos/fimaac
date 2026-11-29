# P59 — La TVA peut être juste et la base fausse

> Prompt exécuté tel quel. Angle mort repéré en relisant les contrôles P50 : ils
> comparent des **montants**, jamais la **ventilation par taux**.

## 1. Le problème

`tva-somme` compare le total déclaré au total recalculé. Deux déclarations
peuvent donc passer :

| Cas | Base 18 % | Base 9 % | TVA | `tva-somme` |
|---|---|---|---|---|
| Écritures | 1 000 000 | 300 000 | 207 000 | — |
| Déclaration correcte | 1 000 000 | 300 000 | 207 000 | ✅ |
| Déclaration **fausse** | **1 200 000** | **100 000** | 207 000 | ✅ (aucun écart de montant) |

Or c'est la **base** que l'administration rapproche. Une déclaration dont la
ventilation ne correspond pas aux écritures est indéfendable, même payée au bon
montant. Aucun contrôle ne la regardait : ni l'écart de base, ni la tranche
entièrement absente (une facture à 9 % simplement oubliée).

## 2. La décision

Un contrôle de plus, `tva-ventilation`, ajouté à la série existante :

1. il relit les lignes `Base HT …` des déclarations TVA **de l'exercice** ;
2. il recalcule les bases attendues par `ventilateVat` — la **même** fonction que
   l'écran TVA et la déclaration — sur les écritures des **seules périodes
   déclarées** (comparer une déclaration mensuelle à douze mois serait un faux
   écart) ;
3. il nomme chaque tranche fausse avec ses deux montants et l'écart ;
4. le **statut dépend des tranches**, pas du total : une répartition fausse à
   total juste est **critique** ;
5. sans déclaration, ou sans aucune ligne de ventilation, c'est une
   **information** — l'absence n'est pas un écart (règle P51).

## 3. Ce qui est livré

| Fichier | Contenu |
|---|---|
| `src/lib/fiscalCoherence.ts` | contrôle `tva-ventilation` (lecture des lignes `Base HT …`, `ventilateVat` sur les périodes déclarées, statut par tranche) |
| `src/lib/__tests__/tvaVentilationControle.test.ts` | **6 tests** |

Le contrôle apparaît sans autre branchement dans l'onglet « Contrôles fiscaux »
de l'écran Fiscalité **et** dans la vue cabinet — même fonction (P51).

## 4. Mesures attendues (vérifiées par les tests)

| Mesure | Valeur |
|---|---|
| Écritures du scénario | 1 000 000 à 18 % + 300 000 à 9 % → TVA **207 000** |
| Déclaration correcte | `tva-ventilation` **ok**, attendu **1 300 000** = déclaré **1 300 000** |
| Base déplacée de 200 000 (9 % → 18 %), montants intacts | **critique**, écart total **0**, « Taux 18 % déclaré 1200000 / ventilé 1000000 (+200000) », « Taux 9 % déclaré 100000 / ventilé 300000 (-200000) », `tva-somme` reste **ok** |
| Tranche 9 % supprimée | **critique**, déclaré **1 000 000** vs attendu **1 300 000**, écart **−300 000** |
| Déclaration sans ligne `Base HT …` | **info** « ne détaille pas sa ventilation » |
| Aucune déclaration | **info** « Aucune déclaration TVA sur l'exercice » |
| Vente d'avril non déclarée | **non comptée** : attendu 1 300 000, pas 6 300 000 |

## 5. Vérifications exigées avant PR

`npx tsc --noEmit` 0 · `npx vitest run` **638/638 (61 fichiers)** ·
`npm run build` · `npm run check:conflicts` propre · dossier de démonstration
inchangé (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) — les 632
tests antérieurs passent sans retouche (le nouveau contrôle sort en
**information** sur la déclaration de démonstration, qui ne ventile pas).

## 6. Hors périmètre (assumé)

- Pas de contrôle de la **TVA par taux** (montant), seulement des **bases** : un
  montant faux est déjà vu par `tva-somme`.
- Pas de rapprochement avec les annexes de la déclaration officielle (cadres A/B)
  qui n'existent pas encore dans le produit.
- Les taux comparés sont ceux de la règle TVA et le 9 % : un taux nouveau doit
  être ajouté aux deux endroits (ventilation et paramètres).
