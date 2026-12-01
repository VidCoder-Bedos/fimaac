# P121 — Le portail client dit la vérité, y compris quand il n'a rien à montrer

Dernier gros écran de l'item 14 du registre. Ce lot contient un défaut plus grave
que les phrases muettes : **un écran qui n'a jamais lu ses données**.

## Les défauts, mesurés

```
PortalHome / Documents / Requests / Statements : title="Aucune entreprise associée"   (×4, rien d'autre)
Documents  : title="Aucun document"                          (rien d'autre)
Requests   : title="Aucune demande en attente"               (rien d'autre)
Requests   : title="Aucune demande" + "Créez votre première demande."
Factures   : <EmptyState title="Aucune facture" …/>          ← rendu INCONDITIONNEL
```

`PortalInvoices` ne lisait **jamais** `db.invoices` : quelle que soit la donnée,
le client lisait « Aucune facture ». Le magasin contient pourtant une facture
(`FAC-2026-0001`, 75 000, plan « Pro mensuel »), portée par l'**organisation** du
cabinet, en statut `draft`.

Mesures sur la démonstration :

```
client@distgolfe.demo · co-demo-2 : 0 document · 1 demande du cabinet (en retard)
                                    · 2 demandes propres
facture FAC-2026-0001 : org-cabinet-demo, statut draft → 0 facture émise
```

## Les décisions

1. **L'écran Factures lit les factures** : `db.invoices` filtrées par
   `organizationId` du dossier, triées par date d'émission, avec numéro, plan,
   montant, dates et statut (« Payée » / « En retard »).
2. **Un brouillon n'est pas une facture émise.** Seules les factures
   `paid`/`overdue` sont montrées au client ; les brouillons sont **comptés et
   nommés** dans le vide (« 1 facture(s) en brouillon existent côté cabinet : un
   brouillon n'est pas une facture émise, il n'apparaît ici qu'une fois émis »).
   Exclure sans le dire aurait été un mensonge par omission — même règle que P116
   pour les modèles d'écriture.
3. **Six vides, six phrases** (`videPortail.ts`), et des gestes seulement quand le
   client en est l'auteur :
   - compte non rattaché → la phrase dit que **le cabinet** rattache, pas de
     bouton ;
   - aucun document → le vide renvoie à la zone de dépôt juste au-dessus et
     propose « Téléverser » ;
   - aucune demande du cabinet → pas de bouton (la demande naît chez le cabinet) ;
   - aucune demande propre → bouton « Nouvelle demande » qui ouvre l'onglet de
     création ;
   - aucune facture émise → ni bouton ni promesse, mais le brouillon compté.
4. **Les deux vides de demandes portent des titres différents** (« Votre cabinet
   ne vous a rien demandé » vs « Aucune demande ») : ce n'est pas le même vide, et
   l'utilisateur n'a pas le même pouvoir sur chacun.

## Le périmètre

| Fichier | Geste |
|---|---|
| `src/lib/videPortail.ts` | **nouveau**, pur : cinq raisons (`raisonSansEntreprisePortail`, `raisonVideDocumentsPortail`, `raisonVideDemandesCabinet`, `raisonVideMesDemandes`, `raisonVideFactures`) |
| `src/pages/Portal.tsx` | quatre gardes d'entreprise, documents, deux demandes, **écran Factures réécrit** (lecture + liste + vide nommé) |
| `src/lib/__tests__/videPortail.test.ts` | **nouveau**, 15 tests |

## Les critères d'acceptation

- [x] Compte non rattaché : cause nommée (le cabinet relie), `geste: null`.
- [x] Aucun document : renvoi à la zone de dépôt, formats cités, geste
      « Téléverser ».
- [x] Demande du cabinet : pas de geste, la phrase annonce le bouton « Fournir » ;
      demande propre : geste « Nouvelle demande », phrase expliquant formalité et
      messages ; les deux titres diffèrent.
- [x] `raisonVideFactures(0, 1)` nomme le brouillon et l'exclusion ;
      `raisonVideFactures(0, 0)` reste sobre ; `(2, 3)` → `null`.
- [x] Démo : la facture existante est un brouillon → 0 émise, et le vide le dit.
- [x] L'écran garde : lecture `db.invoices.filter((i) => i.organizationId === …)`,
      filtre `status !== "draft"`, `brouillons = factures.length - emises.length`,
      numéro/plan/montant/statut affichés, 4 × `raisonSansEntreprisePortail()`,
      les raisons de documents/demandes/factures ; plus aucun titre fixe.
- [x] Garde vérifiée **en échec** : ancien écran Factures rétabli → **4 tests**
      tombent ; restauré → 15/15.
- [x] Cycle complet vert : `tsc` 0, `vitest` **1235/1235** (118 fichiers), build
      12,87 s / 2 570,52 kB, `check:conflicts` propre, `audit:dead` **0 mort,
      0 interne** (895 exports, 105 de test seul), `audit:aria` **0**
      (236 contrôles, 290 boutons).

## Ce que ce lot ne fait pas

- Aucune action de paiement côté portail (payer une facture demanderait un
  fournisseur de paiement et une trace comptable) : la facture se lit, elle ne se
  règle pas ici.
- Item 14 restant : `AdminPages` (2), `AIAssistant` (1), `StatementsWorkshop` (1,
  déjà pourvu description + action).
