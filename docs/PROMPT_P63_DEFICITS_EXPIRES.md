# P63 — Un déficit fiscal ne se reporte pas éternellement

> Prompt archivé avant exécution, 28/11/2026. Lot P63.

## Le constat

`deficitsReportablesAt` additionne **tous** les déficits des exercices
antérieurs et les consomme par les bénéfices suivants, sans limite de temps. Un
déficit né en 2015 est donc encore imputé sur l'exercice 2026 : l'impôt sort
**trop bas**, et rien dans le produit ne le signale. Le registre
(`RESTE_A_FAIRE.md`, point 11) le notait : « la limite d'ancienneté du report
n'est pas paramétrée ».

Deux conséquences, dans cet ordre :

1. **L'imputation est fausse** — un déficit expiré réduit une base imposable
   qu'il n'a plus le droit de réduire.
2. **La perte est muette** — quand bien même on la corrigerait, l'utilisateur ne
   saurait pas qu'un déficit de N FCFA est devenu inutilisable : il verrait
   seulement un impôt plus élevé.

La durée de report est une **règle de source (CGI / OTR)**. Le produit n'en
invente pas la valeur : il la rend **paramétrable**, la documente comme **non
vérifiée**, et l'écrit dans ses propres messages — comme le seuil de
trimestrialité de la P61.

## La décision

Une fonction d'analyse, une seule, dont le total alimente tout le reste :

`analyserDeficitsReportables(déclarations, exercice, { limiteAnnees })` →
`{ exercice, limiteAnnees, total, expire, detail[] }`, où chaque détail porte
l'année de naissance, le montant né, ce qu'il en reste, sa **dernière année
d'imputation** (`année + limite`) et s'il est **expiré**.

Trois règles de calcul :

1. **Un déficit naît l'année de son résultat négatif**, bénéfice et déficit
   d'une même année se compensent d'abord (on somme par exercice, pas par
   déclaration).
2. **Un bénéfice ne consomme que ce qui est encore imputable** : le plus ancien
   d'abord (FIFO), mais jamais un déficit dont la fenêtre est close à l'exercice
   du bénéfice. Un déficit expiré en 2024 ne s'impute pas sur le bénéfice 2025.
3. **La borne est inclusive** : un déficit né en `Y` avec une limite de `N` est
   imputable jusqu'à `Y + N`, expiré à partir de `Y + N + 1`.

`deficitsReportablesAt` **garde sa signature** (elle est appelée par la
déclaration IS, la liasse et les contrôles) et rend le total non expiré : la même
grandeur, partout, mais bornée. Un troisième paramètre optionnel permet de
changer la limite sans toucher aux appelants.

Le contrôle `deficit-expire` est ajouté à la chaîne fiscale : **`info`** quand un
déficit a expiré (il ne bloque rien, il instruit), en nommant les années et les
montants ; **rien** quand il n'y en a pas.

## Le livré

- `src/lib/fiscalite.ts` : `REPORT_DEFICIT_ANNEES_DEFAUT = 5` (valeur de
  travail, **non vérifiée**), `DeficitReportable`, `AnalyseDeficits`,
  `analyserDeficitsReportables`, `deficitsReportablesAt` réécrit dessus.
- `src/lib/fiscalCoherence.ts` : contrôle `deficit-expire` (`info`, chiffré).
- `src/lib/__tests__/deficitsExpires.test.ts` (~8 tests).
- Doc, journal, `RESTE_A_FAIRE.md` (point 11 et tableau).

## Les mesures

- déficit 2019 de 1 000 000, exercice 2025 → `total` **0**, `expire`
  **1 000 000**, détail `{annee 2019, derniereAnnee 2024, expire true}`.
- même déficit, exercice **2024** → `total` **1 000 000**, `expire` 0 (borne
  incluse).
- `limiteAnnees: null` sur un déficit 2015, exercice 2026 → `total` **700 000**,
  `expire` 0 (comportement historique, désormais choisi et non subi).
- déficit 2019 + bénéfice 2021 de 400 000, exercice 2025 → restant consommé
  **0**, `expire` **600 000** : l'imputation de 2021 était légitime, le reste
  meurt en 2024.
- déficit 2019 + bénéfice **2025** de 900 000 → **aucune** imputation,
  `expire` **1 000 000**.
- 2019 (500 000) + 2023 (300 000), exercice 2025 → `total` **300 000**,
  `expire` **500 000**.
- limite **3** sur un déficit 2021, exercice 2025 → expiré ; limite **5** → 
  reportable ; limite **0** sur 2024 → **aucun** report.
- deux déclarations 2023 (−1 000 000 puis +600 000) → **un** lot de 400 000.
- contrôle `deficit-expire` : présent, `status` **info**, `expected`
  1 000 000, détail « né en 2019 … imputable jusqu'en 2024 … à confirmer » ;
  **absent** quand aucun déficit n'a expiré.

## Les vérifications

- `npx tsc --noEmit` : **0 erreur**.
- `npx vitest run` : **676/676** (65 fichiers, 12 nouveaux ; les 664
  antérieurs passent sans retouche).
- `npx vite build` : **12,90 s**.
- `npm run check:conflicts` : propre.
- Dossier de démonstration : **aucune déclaration IS** dans le seed, donc aucun
  déficit → `total` 0, aucun contrôle `deficit-expire` ; TVA 2 473 332, IS dû
  201 900, crédit 318 100, actif = passif 27 960 921 inchangés.

## Critères d'acceptation

- déficit 2019 de 1 000 000, exercice 2025, limite 5 → **expiré** : `total` 0,
  `expire` 1 000 000, message nommant 2019 et 2024.
- même déficit, exercice 2024 → **reportable** : `total` 1 000 000, `expire` 0.
- `limiteAnnees: null` → aucun déficit n'expire (comportement d'avant, rendu
  explicite et paramétrable).
- bénéfice de 2021 de 400 000 sur un déficit 2019 de 1 000 000, exercice 2025 →
  restant 600 000 **expiré** (l'imputation de 2021 était légitime).
- bénéfice de 2025 sur un déficit expiré en 2024 → **aucune imputation**.
- chaînage 2019 (500 000) + 2023 (300 000), exercice 2025 → `total` 300 000,
  `expire` 500 000.
- dossier de démonstration : aucun déficit → `total` 0, aucun contrôle parasite,
  chiffres inchangés (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921).

## Ce qui reste ouvert

- La **durée de 5 ans n'est pas vérifiée** : c'est une valeur de travail, à
  confirmer sur le CGI togolais / auprès de l'OTR, puis à porter dans le
  Regulatory Engine au lieu d'une constante. Le produit l'annonce dans le
  message du contrôle (« à confirmer »).
- Les **déficits d'un exercice décalé** (P58) se lisent sur l'année de début
  (`Exercice 2025-2026` → 2025) : la fenêtre est comptée en exercices, pas en
  mois.
- Le contrôle est **informatif** : il ne bloque pas la liasse, il instruit. Une
  décision humaine (P52) reste possible dessus, comme sur les autres constats.
