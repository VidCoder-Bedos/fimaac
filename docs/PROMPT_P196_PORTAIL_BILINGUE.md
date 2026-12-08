# P196 — Un écran entier parle deux langues : le portail client

> P194 a posé la mécanique, P195 l'a appliquée au journal d'audit. P196 sort du
> menu : **le portail client**, c'est-à-dire les cinq écrans que voit le client
> d'un cabinet — ceux où une langue non comprise coûte le plus cher, puisqu'ils
> ne s'adressent pas à des comptables.

## Le défaut, mesuré

| Mesure | Avant | Après |
|---|---|---|
| caractères accentués hors commentaires dans `Portal.tsx` | **41** | **0** |
| phrases françaises écrites en dur dans le portail | **57** | **0** |
| clés de catalogue `portail.*` | **0** | **52** |
| vides (`videPortail.ts`) monolingues | **5** | **0** |
| `aria-label` écrit **dans** le texte d'un bouton | **1** | **0** |

Le défaut d'accessibilité mérite d'être nommé, parce qu'il n'était pas visible
comme une traduction manquante :

```tsx
<Button size="sm" onClick={send}> aria-label="Envoyer le message"<Send size={14} /></Button>
```

L'étiquette n'était pas un attribut : c'était **du texte dans le bouton**, donc
affiché à côté de l'icône, et le bouton n'avait **aucun nom accessible**. La
garde P196 refuse désormais `> aria-label="` dans l'écran.

## La règle

> **Un écran se traduit en entier, ou il ne se traduit pas.**

Traduire la moitié d'un écran produit le pire des deux mondes : un titre en
anglais au-dessus d'un bouton en français. Le lot ne s'arrête donc pas aux
libellés du haut de page :

- les **52 clés** `portail.*` du catalogue (FR et EN), typées par `Cle` : une clé
  qui n'existe pas ne compile pas, une clé sans anglais non plus ;
- les **cinq vides** de `videPortail.ts` prennent une langue (`langue: Langue =
  "fr"`, défaut inchangé) ;
- les **étiquettes de statut de facture** deviennent des clés
  (`portail.payee`, `portail.enRetard`, `portail.brouillon`) ;
- chaque écran lit `db.preferences.langue` — **aucune langue en dur** ;
- `texteur(langue)` est un raccourci local (`tr`), pas un second mécanisme : la
  clé reste typée, la parité est tenue par `i18n.ts`.

## Lisibilité

`Portal.tsx` était écrit en lignes de 1 400 à 3 300 caractères. Le lot le
reformate en JSX multi-lignes — même comportement, même logique, mais une
traduction se relit.

## Livré

| Fichier | Rôle |
|---|---|
| `src/lib/i18n.ts` | 52 clés `portail.*` en FR et EN |
| `src/pages/Portal.tsx` | cinq écrans localisés, reformatés, `aria-label` réparé |
| `src/lib/videPortail.ts` | vides en deux langues, français par défaut |
| `src/lib/__tests__/portailBilingue.test.ts` | 12 tests (gardes de source, parité, vides) |
| `src/lib/__tests__/videPortail.test.ts` | gardes P121 adaptées à la langue |

## Gardes (exécutées en échec avant d'être vertes)

| Geste | Résultat |
|---|---|
| remettre `Mes documents` en dur dans l'écran | **2 rouges** (phrase revenue + clé morte) |
| laisser `portail.mesDocuments` = « Mes documents » en anglais | **1 rouge** |
| remettre `aria-label` dans le texte du bouton | **2 rouges** |
| retirer `portail.synthese` du catalogue | **ne compile pas** (`TS2345`) |
| restauré | **12/12** |

## Thermomètre pour la suite

Compter les **caractères accentués hors commentaires** est un thermomètre
grossier : il attrape 41 des 57 phrases du portail. C'est pour cela que la garde
P196 liste aussi les phrases **sans accent** (« Mes documents », « Fournir »,
« En retard ») : un thermomètre se double d'une liste, sinon il rassure à tort.

État après ce lot, par fichier (accents hors commentaires) :

| Fichier | Reste |
|---|---|
| `Accounting.tsx` | 443 |
| `Liasse.tsx` | 375 |
| `Tax.tsx` | 349 |
| `Financials.tsx` | 206 |
| `Operations.tsx` | 128 |
| `Documents.tsx` | 119 |
| `Landing.tsx` | 115 |
| `Requests.tsx` | 112 |
| … 11 autres fichiers | 564 |
| **`Portal.tsx`** | **0** |

Total restant : **2 411**.

## Reste

- **19 fichiers d'écrans** encore français (2 411 accents mesurés) : un écran par
  lot, avec la même garde ;
- les **libellés de données** affichés tels quels dans le portail —
  `STATUS_LABELS` (catalogue d'actes, P121), `r.category`, `r.docType`,
  `d.status`, `f.plan` — viennent de `clientCatalog`/`seed` : les traduire est un
  lot de données, pas d'écran ;
- les textes `after` du journal et les messages d'erreur d'`actions.ts` restent
  français (reste P195) ;
- les formats de date et de montant restent monolingues ;
- seules fr et en existent.
