# P61 — Une périodicité TVA qui ne colle plus au chiffre d'affaires

> Lot exécuté le 28/11/2026. PR #76. Prompt archivé avant exécution, comme pour
> les lots précédents.

## Le constat

La périodicité TVA est une **donnée du dossier** (P48) et le calendrier fiscal la
suit (P49) : douze échéances mensuelles ou quatre trimestrielles. C'est cohérent
— mais rien ne vérifiait que la périodicité choisie restait **la bonne**. Un
dossier passé en trimestriel à sa création et dont l'activité a décollé continue
de déposer quatre fois par an, sans qu'aucun écran ne le signale. Inversement,
un petit dossier mensuel pourrait relever du trimestriel.

Le seuil de la trimestrialité est une **donnée réglementaire (OTR/CGI)** : le
produit n'en invente pas la valeur, il la rend **paramétrable** et l'annonce
comme **non vérifiée**, exactement comme les taux de `taxRules`
(`verified: false`).

## La décision

`recommanderPeriodiciteTva({ periodicite, caAnnuel, seuil? })` compare le CA de
l'exercice au seuil et rend un objet **explicable** :

| Situation | `conforme` | `action` | Sens |
|---|---|---|---|
| trimestrielle **au-dessus** du seuil | `false` | `passer_mensuelle` | le dépôt trimestriel n'est plus tenable : action ferme proposée |
| mensuelle **sous** le seuil | `true` | `verifier_trimestrielle` | la trimestrialité est peut-être ouverte — **décision de cabinet**, pas une erreur |
| tout le reste | `true` | `null` | rien à dire, aucun bandeau |

Trois règles tenues :

1. **Aucune bascule automatique.** La fonction est pure : elle n'écrit rien. La
   bascule reste l'action auditée `setCompanyTvaPeriodicite`, déclenchée par un
   bouton explicite. Le test le prouve : une recommandation défavorable ne
   change pas le dossier d'un iota.
2. **Le message est toujours chiffré** : CA, seuil, et le mot « à confirmer »
   quand le seuil fonde la conclusion. Pas de « seuil dépassé » sans nombre.
3. **La borne est incluse** : CA exactement égal au seuil → conforme, écart 0.
   On n'invente pas une alerte sur une égalité.

## Le livré

- `src/lib/tvaPeriodicite.ts` : `PeriodiciteTva`, `SEUIL_TRIMESTRIEL_DEFAUT`
  (50 000 000 FCFA, **valeur de travail**, non vérifiée), `RecommandationPeriodicite`,
  `recommanderPeriodiciteTva`.
- `src/pages/Tax.tsx` : bandeau en tête de la Fiscalité. Rouge + bouton
  « Passer en mensuelle » quand `passer_mensuelle` ; bleu, sans bouton, quand
  `verifier_trimestrielle` ; rien dans les autres cas. Le CA vient des
  **produits de l'exercice borné** (`entriesDeExercice` → `fiscalBaseFromMoves`),
  la même chaîne que la liasse et le contrôle TVA.
- `src/lib/__tests__/tvaPeriodiciteRecommandation.test.ts` : 8 tests.

## Les mesures

- trimestrielle, CA 60 000 000 → `passer_mensuelle`, écart **+10 000 000**,
  message nommant 60000000 et 50000000 et le mot « à confirmer ».
- trimestrielle, CA 20 190 000 → conforme, `action: null`, « cohérente ».
- mensuelle, CA 60 000 000 → conforme, `null` (on ne rabaisse jamais d'office).
- mensuelle, CA 20 190 000 → conforme mais `verifier_trimestrielle`, « peut-être
  ouverte ».
- CA **= seuil** (50 000 000) → conforme, écart **0**.
- seuil paramétré à 10 000 000 : CA 20 190 000 → `passer_mensuelle`, écart
  **+10 190 000** ; seuil à 100 000 000 → conforme.
- dossier de démonstration : CA **20 190 000**, périodicité mensuelle (défaut) →
  bandeau bleu « la trimestrialité est peut-être ouverte », jamais bloquant.
- `setCompanyTvaPeriodicite` reste la seule écriture, avec son journal d'audit
  « mensuelle → trimestrielle ».

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **653/653** (63 fichiers, 8 nouveaux ; les 645 antérieurs
  passent sans retouche).
- `npx vite build` : **9,71 s**.
- `npm run check:conflicts` : propre.
- Dossier de démonstration inchangé : TVA 2 473 332, IS dû 201 900, crédit
  318 100, actif = passif 27 960 921, FEC 80 951 571,00.

## Ce qui reste ouvert

- **Le seuil n'est pas vérifié.** 50 000 000 FCFA est une valeur de travail. Il
  doit être confirmé sur le CGI togolais / auprès de l'OTR, puis branché sur le
  Regulatory Engine plutôt que sur une constante. Tant que ce n'est pas fait, le
  produit l'écrit dans son propre message (« à confirmer ») et dans la doc.
- Le CA retenu est celui de l'**exercice comptable**, pas d'une année civile
  glissante ; un exercice décalé (P58) compare donc des bornes différentes du
  seuil réglementaire — à trancher avec le professionnel.
- Pas de gestion des **franchises** ni des régimes d'exonération, qui changent la
  question avant le seuil.
