# JOURNAL DE CORRECTIONS — Phase 1 (re-verification + priorites 1 a 7)

> Rapport source : docs/AUDIT_PHASE0.md (session anterieure) — re-verifie item par
> item contre le code actuel avant toute correction, conformement au protocole.

## Re-verification des 31 items
| Item | Statut | Preuve |
|---|---|---|
| B1 | toujours d'actualite → CORRIGE | store.ts:5 sans version ; grep `DB_VERSION` desormais present |
| B2 | toujours d'actualite → CORRIGE | store.ts:50 clone hors file ; file serialisee ajoutee |
| B3 | tranche (Q4) : non applicable | build singlefile : tout est inline, le dynamic import n'apporterait aucun gain — documente |
| B4 | toujours d'actualite → CORRIGE | actions.ts:508 ecrivait linkedEntryId sans entry.attachmentDocIds |
| M1 | reporte (Q5 — passe toasts/modales) | non traite dans cette passe |
| M2 | toujours d'actualite → CORRIGE (partiel) | 5 gardes `<Can>` : Valider/Rejeter/Contrepasser/Nouvelle ecriture/Reinitialiser |
| M3 | toujours d'actualite → CORRIGE | ErrorBoundary cree + installe dans AppLayout.tsx:253 |
| M4 | toujours d'actualite → CORRIGE | computeCA strict (70x) + champ `ca` + harmonisation Dashboard/SIG/health |
| M5 | reporte (Q1 a trancher) | les 3 sources de taux IS coexistent toujours |
| M6 | reporte (Q1 a trancher) | 2 formules de minimum de perception coexistent |
| M7 | toujours d'actualite → CORRIGE | parseFcfa : separateurs + suffixes M/k + parentheses |
| M8 | reporte | recherche etendue non traitee dans cette passe |
| M9 | toujours d'actualite → CORRIGE | fy2 + 12 periodes pour company2 |
| M10 | toujours d'actualite → CORRIGE | 8 documents de demo (7 CSV lus + 1 image illisible), 3 rattaches aux ecritures |
| M11 | reporte (Q1) | vatRate=18 par defaut |
| M12 | DEJA CORRIGE (LOT 10) | Documents.tsx:180 `d.docStatus ?? "non_classe"` |
| M13 | toujours d'actualite → CORRIGE | companies + companyIds memoises dans Dashboard.tsx |
| m1 | reporte (phase 8) | — |
| m2 | reporte (phase 8) | — |
| m3 | reporte (phase 8) | — |
| m4 | reporte (Q5) | — |
| m5 | toujours d'actualite → CORRIGE | runOcrSim capture la promesse |
| m6 | reporte (phase 8) | — |
| m7 | toujours d'actualite → CORRIGE | daysUntil sur bornes Africa/Lome (UTC) |
| m8 | reporte (phase 8) | — |
| m9 | reporte (Q7 — vitest a trancher) | 0 test unitaire |
| m10 | reporte (phase 8) | — |
| m11 | reporte (phase 8) | — |
| m12 | reporte (phase 8) | — |
| m13 | toujours d'actualite → CORRIGE | ecoute de l'evenement `storage` dans store.ts |
| m14 | reporte (Q6) | mappingCoverage 69/75 |

## Corrections appliquees
| Fichier | Items | Contenu |
|---|---|---|
| src/lib/store.ts | B1, B2, m13 | DB_VERSION=2 + migrate() normalisant (34 collections + attachmentDocIds), file de mutations serialisee, ecoute `storage` |
| src/components/ErrorBoundary.tsx (nouveau) | M3 | getDerivedStateFromError + componentDidCatch + Reessayer + Reinitialiser |
| src/components/Can.tsx (nouveau) | M2 | garde d'action RBAC |
| src/components/AppLayout.tsx | M3 | Outlet enveloppe par ErrorBoundary |
| src/lib/format.ts | M7, m7 | parseFcfa robuste (M/k/parentheses/decimales), daysUntil sur Africa/Lome |
| src/lib/accounting.ts | M4 | champ `ca` strict (70x) dans FinancialSummary + computeRatios sur le CA |
| src/lib/analytics.ts | M4 | monthlySeries.ca = 70x, waterfall demarre du CA, marge sante sur le CA |
| src/pages/Dashboard.tsx | M13, M4 | companies/companyIds memoises, tuile CA sur summary.ca |
| src/lib/seed.ts | M9, M10 | fy2 + 12 periodes pour company2 ; 8 documents de demo rattaches |
| src/lib/actions.ts | B4, m5 | postFromDocument synchronise les 2 sens ; runOcrSim capture la promesse |
| src/pages/Accounting.tsx | M2 | 4 gardes `<Can>` (validate ×3, create ×1) |
| src/pages/Settings.tsx | M2 | garde `<Can settings.manage>` sur Reinitialiser |

## Verifications apres correction
| Controle | Resultat |
|---|---|
| tsc --noEmit | 0 erreur |
| npm run build | succes 13,40 s |
| Bundle avant | 2 131,65 kB (601,60 kB gzip) |
| Bundle apres | 2 141,22 kB (604,24 kB gzip) — +9,6 kB (ErrorBoundary, Can, migrate, 8 documents, fy2+periodes) |
| Σ Debit = Σ Credit | non regresse — aucune modification des moteurs de calcul |
| Actif = Passif | non regresse — M4 n'ajoute qu'un champ derive, ne change aucun solde |

## Reportes — decision attendue
- **Q1** (M5, M6, M11) : minimum de perception / taux IS / vatRate — trancher contre le CGI togolais
- **Q5** (M1, m4) : passe toasts + modales accessibles (34 alert, 20 modales)
- **Q6** (m14) : remapper AG/AH/TG/TK/TM/RN
- **Q7** (m9) : vitest ou harnais node
- **Phase 8** : m1 (keys), m2 (contraste), m3 (aria), m6 (revoke), m8 (fcfa/Money), m10 (impression), m11 (upload), m12 (exports CSV/FEC), M8 (recherche)

## Correctif UI additionnel — Landing (rapporté par le porteur)
| Élément | Détail |
|---|---|
| Symptôme | « Le**s**ystème » et « d'exploitation**du** » collés dans le titre du hero |
| Cause | Chaque mot était rendu dans un `<span className="inline-block">` : un élément inline-block **colle son espace final** (whitespace collapsing), donc l'espace entre `{w} ` et le span suivant disparaissait |
| Correctif | `inline-block whitespace-pre` + espace explicite après chaque mot sauf le dernier (`{i < 3 ? " " : ""}`) — le span dégradé « cabinet comptable » étant `block`, il repart sur sa propre ligne |
| Scan | Tous les autres titres et blocs de texte des 23 pages et 8 composants passés au crible (motifs `inline-block` portant du texte, `<h1-h3>` multi-expressions, `{a}{b}` adjacents, majuscules collées) : **aucun autre cas** — les motifs `{s.icon} {s.label}` préservent l'espace littéral |
| Verifications | tsc 0 erreur · build 11,27 s · bundle 2 141,28 kB (604,26 kB gzip) |

## P0-1 — Table de mapping unique et équilibre des états (PR #5, `1aae7a3`)
| Point | Détail |
|---|---|
| Symptôme | Bilan non équilibré (écart 108 000) ; quatre modules calculaient les postes différemment ; des comptes disparaissaient sans trace |
| Cause | Quatre tables de préfixes concurrentes : `liasse.ts` (boucles `startsWith` locales), `engine/agregateurs.ts`, `engine/etats.ts`, `liasseFiller.ts` |
| Correctif | `src/lib/etatsMapping.ts` = source de vérité unique (22 postes, préfixe le plus long gagnant, exclusions, filtre de signe). Chaque compte alimente **un seul** poste ; l'équilibre devient une conséquence de Σ soldes = 0. Contrôle `unmapped` bloquant. |
| Reclassements | Dépréciations de créances (49) déduites de l'actif (et non ajoutées aux dettes) · compte 42 Personnel dans « dettes fiscales et sociales » · totaux = somme exacte des composantes · classes 8/9 hors bilan |
| Vérifications | `tsc` 0 erreur · `vitest` 11/11 · seed 102 écritures : actif = passif = **27 440 921**, écart 0, aucun compte non mappé · accord exact `engine` ↔ `liasse` |

## P0-2 — Source de vérité fiscale unique (PR #6, `27b054d`)
| Point | Détail |
|---|---|
| Symptôme | Trois IS différents pour un même dossier (0 / 201 900) ; base TVA affichée = TVA collectée ; libellés 433/435 au lieu de 443/445 ; TVA déductible comptée deux fois dans les déclarations |
| Cause | Calculs dupliqués dans `tax.ts`, `engine/fiscalite.ts`, `actions.tvaGrid` ; recouvrement de préfixes dans `declarationEngine` |
| Correctif | `src/lib/fiscalite.ts` : `fiscalBaseFromMoves`, `computeTvaFiscal` (crédit reporté), `computeIsFiscal` (maximum entre taux et minimum de perception), `IS_PARAMS_DEFAUT` exporté. Les quatre appelants deviennent des adaptateurs. `excludeAccounts` dans `declarationEngine`. |
| Valeurs mesurées sur le seed | IS **201 900** (minimum de perception) · TVA collectée 3 634 200 · déductible 1 160 868 · à payer **2 473 332** · base **20 190 000** |
| Vérifications | `tsc` 0 erreur · `vitest` 24/24 · accord des trois implémentations sur le dossier réel |

## P0-3 — Paie conforme : barème IRPP + AMU (PR #7)
| Point | Détail |
|---|---|
| Symptôme | Retenue IRPP forfaitaire de 5 % au lieu du barème progressif ; AMU jamais retenue alors qu'elle est déclarée dans `payrollConfig` **et** `socialRules` |
| Cause | `runPayroll` (actions.ts) recalculait la paie lui-même et n'appelait jamais `calculatePaycheck` / `calculateIRPP` |
| Correctif | `src/lib/paie.ts` : `calculerBulletin`, `paieParamsFromConfig`, `totaliserBulletins`, `ecrituresPaie`. `runPayroll` délègue. Écriture enrichie : AMU sur le compte **4331** (mutuelle), IRPP sur 4472, CNSS sur 4311. |
| Valeurs mesurées (2 salariés du seed) | CNSS 24 000 · AMU **12 000** · IRPP **85 420** (51 210 + 34 210, barème 8 tranches) · retenues totales **121 420** contre 64 000 auparavant → **57 420 FCFA/mois non collectés** avant correction |
| Non-régression | Si aucun barème n'est chargé, repli forfaitaire explicite **et signalé** (`alertes`), jamais silencieux. Champs de bulletin ajoutés en optionnel. |
| Vérifications | `tsc` 0 erreur · `vitest` 36/36 · écriture de paie équilibrée par construction |

## P0-4 — Import de balance robuste (PR #8)
| Point | Détail |
|---|---|
| Symptôme | Une balance réelle (en-têtes « N° de compte / Intitulé / Mouvement débit », montants « 1 234 567 ») était importée **0 ligne sans un mot** ; le bilan vide était indistinguable d'un dossier sans activité |
| Cause | `parseBalance` : CSV découpé sur `[;,]` + `parseFloat` ; repli positionnel silencieux sur XLSX ; aucun chemin d'erreur |
| Correctif | `src/lib/balanceImport.ts` : délimiteur et guillemets détectés, en-têtes normalisés (sans accents), montants français (`1 234 567,89`, `(1 000)`, `12 000 FCFA`), détection par contenu de la colonne des comptes **retirée** des candidates aux montants, rapport complet (`signals` / `warnings` / `errors` / `rejected` / totaux). Refus explicite si aucun compte. |
| Interface | `Liasse.tsx` affiche un **rapport d'import** : comptes lus, Σ débit, Σ crédit, écart, hypothèses, avertissements, lignes écartées consultables |
| Vérifications | `tsc` 0 erreur · `vitest` 50/50 · aller-retour CSV 14 comptes → actif = passif = 13 200 000 |

## P0-5 — Garde-fou de stockage et signal de démonstration (PR #9)
| Point | Détail |
|---|---|
| Symptôme | Aucune indication que les données vivent dans le navigateur ; `persist()` avalait l'erreur de quota → écritures affichées mais non sauvegardées, perdues au rechargement sans un mot |
| Cause | `try { localStorage.setItem } catch {}` vide dans `store.ts` ; pas de mesure d'occupation ; pas de signal de démonstration dans le shell |
| Correctif | `persistError` capturé et exposé · `storageSnapshot()` (octets réels + dernière écriture réussie) · `src/lib/storage.ts` (`measureUsage`, `humanBytes`, `backupFileName`, `storageMessage`, budget 5 Mio, seuils 80 %/95 %) · `StorageNotice.tsx` : bandeau avec jauge et export JSON en un clic, non refermable en cas d'incident |
| Vérifications | `tsc` 0 erreur · `npm run build` 12,55 s · `vitest` 63/63 · seed : occupation < budget, niveau `ok`, export relu à l'identique |

## P0-3b — Arbitrage AMU : déduction de l'assiette IRPP (art. 26 CGI)
| Point | Détail |
|---|---|
| Décision | Le porteur tranche : la cotisation salariale AMU est déductible de l'assiette IRPP sur traitements et salaires — **article 26 du CGI togolais** (retenues pour pensions d'un régime obligatoire ; cotisations salariales aux assurances sociales et assurances maladies obligatoires). Seule la part salariale ; la part patronale reste une charge de l'employeur. |
| Correctif | `paie.ts` : `assiette IRPP = brut − CNSS salariale − AMU salariale`. Commentaire de code portant la base juridique et la portée (part salariale uniquement). |
| Valeurs mesurées (seed) | 450 000 → assiette 432 000, IRPP **50 190** (au lieu de 51 210) · 350 000 → assiette 332 000, IRPP **33 190** (au lieu de 34 210) · total IRPP **83 380**, retenues totales **119 380** |
| Test dédié | La part patronale ne modifie jamais l'assiette ; une AMU salariale plus élevée réduit l'assiette ET l'IRPP |
| Point restant | Barème 2 %/4 % du dossier contre 5 %/5 % dans la référence communiquée : non modifié en silence, arbitrage demandé |

## P1 — Bilan unifié à l'écran + document imprimable (PR #11)
| Point | Détail |
|---|---|
| Symptôme | L'onglet « Bilan synthétique » utilisait `financialSummary` (créances = 411 seuls, dettes = 401 seuls, capitaux = toute la classe 1) : un second bilan, non équilibré, à côté du bilan unifié. Aucun PDF remettable au client. |
| Correctif | `Financials.tsx` affiche `buildStatements(trialBalance(...))` — source unique P0-1 — avec toutes les composantes, l'écart et les comptes non rattachés. `PrintSheet` (portail + `window.print`) et `StatementsPrint` (document A4 : en-tête société, actif, passif, compte de résultat, contrôles, mention de validation). CSS `@page A4`. |
| Non-régression | `financialSummary` et `computeRatios` inchangés ; aucune dépendance PDF ajoutée ; le document déclare lui-même un déséquilibre au lieu de le masquer. |
| Vérifications | `tsc` 0 erreur · `npm run build` 13,03 s · `vitest` 65/65 |

## P0-3c — Taux AMU arbitrés : 5 % salarié / 5 % employeur
| Point | Détail |
|---|---|
| Décision | Le porteur confirme les taux de l'Assurance Maladie Universelle : **5 % salarié et 5 % employeur** (le dossier portait 2 %/4 %, marqué « à vérifier »). |
| Correctif | `seed.ts` (`payrollConfig.amuEmployeeRate`/`amuEmployerRate` et règle `AMU_STANDARD`), `regulatory-engine.ts` (règle sociale de référence), libellés de `types.ts` et commentaire de `paie.ts`. |
| Valeurs mesurées (seed) | 450 000 → AMU 15 000, assiette IRPP 423 000, IRPP **48 660**, net 374 340 · 350 000 → AMU 15 000, assiette 323 000, IRPP **31 660**, net 291 340 · total retenues **134 320** |
| Contrôle | Un test vérifie que le paramétrage effectif du dossier vaut bien 5/5 après chargement du seed. |

## P2 — Contrôles croisés branchés + compteur `info` (PR #13)
| Point | Détail |
|---|---|
| Symptôme | `crossCheck` produisait des constats justes et chiffrés, affichés nulle part. En le branchant : le résumé ne comptait pas les constats `info` (4 comptés pour 5 contrôles). |
| Correctif | Carte « Contrôles croisés entre modules » dans le Centre de conformité (module, source A, source B, écart, niveau, constat) alimentée par les données réelles du dossier. Ajout de `infoCount` au rapport et au sous-titre. |
| Vérifications | `tsc` 0 erreur · `npm run build` 11,56 s · `vitest` 71/71 (6 nouveaux) · écriture déséquilibrée détectée (écart 100 000, statut critique) |

## P2 — Journal d'audit chaîné (PR #14)
| Point | Détail |
|---|---|
| Symptôme | Le produit annonçait un « journal inviolable » sans aucun mécanisme : traces éditables dans le localStorage, altération indétectable. |
| Correctif | `src/lib/auditChain.ts` : SHA-256 pur (vecteurs officiels vérifiés), scellement `hash = SHA-256(prevHash | contenu canonique)`, `verifyAuditChain` détectant modification / insertion / suppression / déplacement avec position. `audit()` scelle chaque trace ; page Journal d'audit dotée d'un bouton « Vérifier l'intégrité ». |
| Portée assumée | Détecte l'altération, ne l'empêche pas : l'inviolabilité réelle exige un ancrage serveur (lot P1 infrastructure). Écrit tel quel dans l'écran. |
| Vérifications | `tsc` 0 erreur · `npm run build` 11,66 s · `vitest` 83/83 (12 nouveaux, dont scellement réel par `runPayroll`) |

## P1b — Liasse fiscale imprimable GUDEF (PR #16)
| Point | Détail |
|---|---|
| Manque | Le XLSX de liasse existait ; aucun document remettable au client (page de garde, bilan, CR, contrôles). |
| Livré | `components/LiassePrint.tsx` : page de garde d'identification fiscale (NIF, RCCM, régime, devise), bilan actif/passif, compte de résultat AO/HAO, tableau des contrôles avec statut et détail, mentions de validation humaine. Bouton « Imprimer la liasse / PDF » sur la page Liasse. |
| Règle | Montants de `buildStatements`, contrôles de `runChecks` — aucun recalcul. Une liasse déséquilibrée s'écrit « NON déposable en l'état ». |
| Vérifications | `tsc` 0 erreur · `npm run build` 11,39 s · `vitest` 84/84 (test de contrat sur les colonnes des contrôles) |

## P3 — Export FEC conforme (PR #17)
| Point | Détail |
|---|---|
| Symptôme | `exportFEC` sortait 15 colonnes, montants à **virgule** décimale, `CompAuxNum` vide, pas de devise, `ValidDate` = date d'écriture, `EcritureNum` = numéro de pièce donc troué. Fichier inutilisable en contrôle. |
| Livré | `src/lib/fec.ts` : 18 colonnes de référence, `fecAmount` (point, 2 décimales, sans séparateur), `fecDate` (AAAAMMJJ ou vide), `CompAuxNum/Lib` résolus par ligne, `EcritureNum` = `JOURNAL-0001…` continue et chronologique (numéro de pièce déplacé dans `PieceRef`), neutralisation des `|`/tabulations, tri stable. |
| Écran | Onglet FEC : en-tête réel, compteurs (écritures, lignes, Σ débit/Σ crédit), 10 contrôles statués, aperçu tronqué, bandeau rouge si un contrôle est bloquant. |
| Mesures (seed) | 102 écritures, 281 lignes, **80 951 571,00 = 80 951 571,00**, écart 0, **0 bloquant**, 3 avertissements (exercice non filtré, lettrage non daté, `ValidDate` approximée, auxiliaires 5/67). |
| Limites assumées | Date de validation et date de lettrage non historisées : affichées, jamais inventées. Export mono-devise XOF. |
| Vérifications | `tsc` 0 erreur · `npm run build` vert · `vitest` 98/98 (14 nouveaux, dont déséquilibre → 2 bloquants et doublons de pièce) |

## P4 — Échéances légales et calendrier réglementaire (PR #18)
| Point | Détail |
|---|---|
| Symptôme | Moteur d'obligations (14 obligations, Togo 2026) **jamais appelé** ; trimestre T4 échu au 15 décembre au lieu du 15 janvier ; aucun jour férié, aucun report ; génération rétroactive de 12 mois produisant des dizaines de « en retard » fictifs. |
| Livré | `obligations.ts` : `easterSunday` (grégorien), `togoHolidays` (8 fériés fixes + lundi de Pâques, Ascension, Pentecôte), `nextBusinessDay` avec motif, `computeMonthly/Quarterly/AnnualDueDate` corrigées, génération **fenêtrée** (`from`/`until`/`today`, défaut 12 mois glissants, ancien appel par année conservé), `prorogatedFrom` exposé, `summarizeObligations`, `companyProfileFrom`. |
| Écran | Centre des Obligations → onglet **Calendrier légal** : 4 compteurs (échéances, retard, ≤ 30 j, reports), sélecteur 12/24 mois, tableau groupé par mois avec colonne report, carte des limites. |
| Mesures | Année 2026 pleine, dossier type : **92 échéances**, 29 reportées, 0 échéance générée un week-end ou un férié. |
| Limites affichées | Aïd el-Fitr / Aïd el-Adha (lunaire) non paramétrés ; dates légales indicatives à valider par un fiscaliste ; le statut « en retard » ignore les dépôts hors plateforme. |
| Vérifications | `tsc` 0 erreur · `npm run build` 12,13 s · `vitest` **115/115** (17 nouveaux) |

## P5 — Ventilation de la TVA par taux (PR #19)
| Point | Détail |
|---|---|
| Symptôme | Un seul taux (18 %) dans tout le moteur : une entreprise mixte (18 %, 9 %, export exonéré) déclarait un net faux et perdait son crédit. Le modèle portait pourtant `TaxRuleV2` et `taxCode` par ligne. |
| Livré | `src/lib/tvaVentilation.ts` : base = 70x, TVA = 443x, déductible = 445x (dont 4451) ; taux résolu par code taxe, sinon par taux effectif rattaché à 0,5 point, sinon exonération constatée ; 8 contrôles ; écran « Grille TVA » enrichi (tranches, totaux, contrôles, note déductible). |
| Mesures (seed) | Base **20 190 000** · collectée **3 634 200** · déductible **1 160 868** dont **576 000** d'immobilisations · net **2 473 332** — identiques au moteur fiscal existant, ce qui vaut contrôle croisé. |
| Limites affichées | Pas d'éclatement ligne à ligne d'une facture à deux taux (signalée) ; autoliquidation non traitée ; 13 écritures du seed sans code taxe (taux déduit, mentionné). |
| Vérifications | `tsc` 0 erreur · `npm run build` 11,27 s · `vitest` **127/127** (12 nouveaux) |

## P6 — Numérotation des pièces (PR #20)
| Point | Détail |
|---|---|
| Symptôme | `addEntry` numérotait avec `nombre d'écritures du journal + 1` : une écriture supprimée libérait son numéro (réutilisation → doublon), et un historique importé (seed : 0104→195) rendait la suite inatteignable. Aucun contrôle n'existait. |
| Livré | `src/lib/entryNumbering.ts` : `parseEntryNumber`, `maxSequence`, `nextEntryNumber` (max + 1, saut des numéros pris), `auditNumbering` (doublons, trous par journal/année, numéros illisibles, séries). `addEntry` branché dessus. Carte « Numérotation des pièces » dans l'onglet Écritures. |
| Mesures (seed) | 102 écritures contrôlées, **0 doublon**, 0 numéro illisible, 7 séries, 348 trous d'import (conséquence de la numérotation manuelle du seed, désormais mesurée au lieu d'être invisible). |
| Règle | Un trou est une information (reprise d'historique) ; un doublon est une erreur. Les deux sont distingués à l'écran. |
| Vérifications | `tsc` 0 erreur · `npm run build` 12,03 s · `vitest` **139/139** (12 nouveaux) |

## P7 — TAFIRE (PR #21)
| Point | Détail |
|---|---|
| Manque | Le TAFIRE obligatoire du modèle GUDEF était absent de la liasse, alors que la balance N-1 est importée depuis la PR #16 et n'alimentait que le remplissage Excel. |
| Livré | `src/lib/tafire.ts` : CAFG (résultat + dotations nettes), BFR classé **par le sens du solde** (un préfixe « clients »/« fournisseurs » compte deux fois 419, 421, 443/445), investissement = variation des immobilisations brutes, financement = capitaux hors résultat + dettes 16/17, bouclage obligatoire. Diffusion : onglet TAFIRE, section du document imprimé, feuille XLSX — mêmes montants. |
| Mesures (jeu de test reconstitué pièce par pièce) | CAFG 600 000 · ΔBFR −450 000 · investissement −500 000 · financement −100 000 · trésorerie 500 000 → 950 000 · **écart 0**. |
| Refus explicite | Sans balance N-1 : `available: false` + motif, trésorerie de clôture affichée, **aucun zéro inventé**. Un flux manquant de 100 000 → écart −100 000 et contrôle bloquant. |
| Limite affichée | Cessions non isolées (aucun prix de cession dans une balance) : investissements présentés nets des cessions. |
| Vérifications | `tsc` 0 erreur · `npm run build` 12,48 s · `vitest` **150/150** (11 nouveaux) |

## P8 — Notes annexes (PR #22)
| Point | Détail |
|---|---|
| Manque | 38 modules de notes SYSCOHADA (règle « null, jamais 0 ») écrits mais **appelés par aucun écran** : la liasse remise au client n'avait aucune note annexe. |
| Livré | `src/lib/notesAnnex.ts` : `createProdContext` + `computeAllNotes`, tri du référentiel (A/B/C), séparation calculées / à saisir, variation N/N-1 seulement si les deux existent, comptage des valeurs indéterminées, 5 contrôles. Diffusion : onglet, document imprimé, feuille XLSX. |
| Mesures (seed) | **13 notes calculées** · **15 à compléter** · 38 au référentiel · 78 valeurs indéterminées · 0 bloquant. |
| Règle affichée | Une note manquante est une information, pas une erreur ; un total de note est la somme de ses lignes, pas un poste du bilan ; un vide s'imprime « — ». |
| Vérifications | `tsc` 0 erreur · `npm run build` 13,19 s · `vitest` **157/157** (7 nouveaux) |

## HOTFIX — marqueurs de conflit fusionnés dans `main` (PR #23)
| Point | Détail |
|---|---|
| Faute | En fusionnant `origin/main` pour la PR #22, trois fichiers (`Liasse.tsx`, `LiassePrint.tsx`, `liasse.ts`) ont été résolus puis commités **avec leurs marqueurs** ; le contrôle `check:conflicts` n'avait été lancé qu'**avant** la fusion. La PR a été fusionnée : `main` ne compilait plus. |
| Correctif | Fichiers restaurés depuis le commit de travail propre (contenu complet : TAFIRE + notes annexes). `tsc` 0, `vitest` 157/157, build vert. |
| Garde-fou | `npm run build` et `npm test` lancent désormais `check:conflicts` **en premier** : un marqueur fait échouer la CI Vercel au lieu de déployer. Hook `pre-commit` installé par `scripts/install-hooks.sh` (déclenché par `npm install`). |
| Règle | Le contrôle se lance **après chaque fusion**, jamais seulement avant. |

## P9 — Écriture hors exercice (PR #24)
| Point | Détail |
|---|---|
| Symptôme | `addEntry` prenait le **premier exercice** du dossier et, à défaut de période, la **première période** : une écriture antidatée était déplacée en silence, son `fiscalYearId` désignait le mauvais exercice, et le contrôle de clôture portait sur la mauvaise période (donc on pouvait saisir dans un exercice clos). `updateEntry` ne contrôlait que la période. |
| Livré | `src/lib/periods.ts` : `resolveAccountingDate` (date → exercice contenant → période), `fiscalYearFor`, `describeFiscalYears`, `auditFiscalYearPlacement`. `addEntry`/`updateEntry` branchés ; période mensuelle absente **créée et auditée** dans un exercice ouvert ; éditeur affichant la plage autorisée et **conservant la saisie** en cas de refus ; carte « Rattachement à l'exercice ». |
| Règle | Une date est acceptée pour ce qu'elle est, ou refusée en le disant. Déplacer une écriture est un acte comptable : le contrôle **liste**, il ne corrige pas. |
| Vérifications | `tsc` 0 erreur · `vitest` **170/170** (13 nouveaux) · build 11,44 s |

## P10 — Réintégrations et déductions fiscales (PR #25)
| Point | Détail |
|---|---|
| Symptôme | `computeIS` prenait le **résultat comptable pour le résultat fiscal** : aucune réintégration (amendes, dons, charges non justifiées) ni déduction n'entrait dans l'IS. Le moteur de liasse savait déjà le faire ; l'écran ne l'exposait pas. |
| Livré | `FiscalAdjustments` + `applyFiscalAdjustments` + `totalAdjustments` dans `fiscalite.ts` (montants négatifs ramenés à zéro, arrondi au franc) ; `computeIsFiscal(…, adjustments)` et détail enrichi (réintégrations, déductions, résultat fiscal avant arrondi) ; `computeIS`/`computeTax` propagent ; collection `taxAdjustments` (DB_VERSION 4, migrée à vide) ; `addTaxAdjustment`/`deleteTaxAdjustment` **scellés dans l'audit** ; carte de saisie dans Fiscalité. |
| Mesures | Seed : −479 805 + 1 000 000 → résultat fiscal 520 195 → arrondi 520 000 → IS 140 400 **et** minimum de perception 201 900 qui reste dû (le plus élevé des deux). |
| Limites affichées | Aucune réintégration n'est supposée sans saisie ; la déclaration IS générée ne reprend pas encore ces montants (inscrit au registre). |
| Vérifications | `tsc` 0 erreur · `vitest` **179/179** (9 nouveaux) · build 11,62 s |

## P11 — Classe 8, déclarations TVA ventilée et IS (PR #26)
| Point | Détail |
|---|---|
| Symptôme 1 (mesuré en écrivant les tests) | `fiscalBaseFromMoves` ne lisait que les classes 6 et 7 : la **classe 8** (opérations hors activités ordinaires) était absente de la base fiscale comme du Dashboard. Le même dossier affichait **−587 805** en Fiscalité et **−479 805** en liasse — **108 000 FCFA** d'écart, qui changeaient l'assiette de l'IS. |
| Symptôme 2 | `generateTvaDeclaration` produisait un décompte à **un seul taux**, sans la ventilation 18 / 9 / exonéré livrée en #19, et une échéance écrite en dur (15 du mois M+1) sans report au jour ouvré. |
| Symptôme 3 | **Aucune déclaration IS** : les réintégrations saisies n'avaient aucune traduction déclarative. |
| Livré | Base fiscale et `financialSummary` intègrent la classe 8 (solde créditeur = produit, débiteur = charge ; CA toujours strict sur 70x, sans double compte). Déclaration TVA : ventilation par taux + collectée/déductible/crédit/net, échéance **reportée** au jour ouvré. Nouvelle `generateIsDeclaration(companyId, exercise)` : résultat comptable → réintégrations → déductions → résultat fiscal → IS au taux → minimum de perception → impôt dû → échéance **31/03 N+1 reportée**, auditée. Bouton dans Fiscalité ; refus explicite si la règle fiscale manque. |
| Mesures | Seed : ventilation TVA 18 % (base 20 190 000, TVA 3 634 200), net **2 473 332** ; IS : résultat fiscal **−480 000**, impôt dû **201 900** (minimum), échéance `2027-03-31` ; avec réintégration 1 000 000 → résultat fiscal **520 195**, IS 140 400, impôt dû 201 900. |
| Vérifications | `tsc` 0 erreur · `vitest` **187/187** (8 nouveaux) |

## P12 — Dialogues accessibles et notifications non bloquantes (PR #27)
| Point | Détail |
|---|---|
| Symptôme | 41 `alert()` bloquants, non relisibles, invisibles pour un lecteur d'écran et pour un test ; une modale sans `role`, sans Échap, sans piège de focus, qui laissait le clavier repartir dans la page ; un `confirm()` natif pour une action destructrice ; des indications de champ jamais rattachées au contrôle. |
| Livré | `src/lib/toast.ts` (magasin pur : fusion des doublons avec compteur, pile plafonnée à 4, expiration vérifiée au rendu, ton déduit du message, repli « Action impossible ») ; `Toaster` global avec région `aria-live` et `role="alert"` pour les refus ; `focusTrap.ts` + `Modal` (rôle, nom, Échap, focus initial, cycle Tab/Maj+Tab, restitution du focus, défilement figé) ; `Field` (description liée, `aria-required`) ; réinitialisation passée en dialogue explicite. |
| Mesures | 205 tests (18 nouveaux) · `aria-*` : 1 → **15** · `role=` : 0 → **2** · `alert()`/`confirm()` : **0** |
| Vérifications | `tsc` 0 erreur · `vitest` **205/205** · build 11,53 s |

## P13 — FEC par exercice (PR #28)
| Point | Détail |
|---|---|
| Symptôme | `buildFec` exportait **toutes** les écritures validées, sans exercice, et le nom du fichier ne portait que la date du jour. Un dossier à deux exercices produisait un fichier mêlant N et N-1 : inrattachable à une liasse, refusé au contrôle, et l'écran ne disait rien du périmètre. |
| Livré | `FecScope` + `entriesInScope` (bornes incluses) + `fecScopeFromFiscalYear` ; `buildFec` expose `scope` et **`excludedCount`** ; nom de dépôt `FEC_AAAAMMJJ_raisonSociale_exercice.txt` (sans espace ni « & ») ; sélecteur d'exercice et 4ᵉ indicateur « hors exercice » dans l'onglet FEC. |
| Mesures | 2026 : 102 écritures, 281 lignes, Σ 80 951 571 / 80 951 571, 0 exclue · 2025 : 0 ligne, **102 exclues** · sans périmètre : comportement inchangé |
| Vérifications | `tsc` 0 erreur · `vitest` **211/211** (6 nouveaux) |

## P14 — Tiers manquants : rendre le contrôle actionnable (PR #29)
| Point | Détail |
|---|---|
| Symptôme | Le FEC annonçait « 5/67 lignes de tiers avec auxiliaire, 62 sans » ; **aucune action** ne permettait d'en rattacher un. Le contrôle était donc vrai et sans issue : ni balance âgée explicable, ni FEC complet possible. |
| Livré | `thirdParties.ts` : détection (comptes 40x/41x, lignes non nulles, sans tiers), regroupement par compte avec enjeu FCFA et nature attendue, propositions classant le tiers du bon collectif. Actions `assignThirdPartyToLine` et `assignThirdPartyToAccount` : **jamais d'écrasement** d'une ligne déjà rattachée, refus explicites (compte non-tiers, tiers d'une autre société), décompte établi avant la mutation, **audit scellé** (`AFFECT_TIER`, `AFFECT_TIER_MASSE`). Écran : carte « Tiers manquants » en tête de l'onglet Tiers (montant en jeu, sélecteur, détail des lignes, affectation ligne à ligne). |
| Mesures | Seed : **62** lignes à compléter sur **67** · `4011` 38 lignes / 11 157 286 FCFA · `4111` 24 lignes / 37 704 751 FCFA · affectation en masse `4011` : 38 lignes, clients intacts · seconde affectation : 0 |
| Vérifications | `tsc` 0 erreur · `vitest` **223/223** (12 nouveaux) |

## P15 — Le sens du solde décide du côté du bilan (PR #30)
| Point | Détail |
|---|---|
| Symptôme | Le compte **441 « État, impôt sur les bénéfices »** du dossier de démonstration est **débiteur de 520 000**. Présenté en diminution des dettes fiscales, il n'était **ni à l'actif** (créance sur l'État) **ni au passif** : 520 000 FCFA d'actif avaient disparu. Le bilan restait équilibré, ce qui rendait le défaut indétectable par un contrôle d'équilibre. |
| Livré | Poste d'actif `creancesFiscalesSociales` (42/43/44 hors 445/4492, solde débiteur) ; `dettesFiscalesSociales` restreint aux soldes créditeurs ; `actifTotal` intègre le poste ; côté moteur factorisé, `aggregateSigned` + `RULE_CREANCES_FISCALES_SOCIALES` et mise à jour de `RULE_TOTAL_ACTIF` ; ligne « Créances sociales et fiscales » à l'écran, à l'impression d'états et dans la liasse. |
| Mesures | Seed : dettes fiscales et sociales **16 889 734**, créances sociales et fiscales **520 000**, **actif = passif = 27 960 921** (27 440 921 auparavant) · `engine` ↔ `liasse` d'accord sur l'actif, le passif et les dettes · cas synthétique : 300 000 / 170 000 / total 300 000 des deux côtés |
| Vérifications | `tsc` 0 erreur · `vitest` **228/228** (5 nouveaux) |

## P16 — Notes 04 et 16A éclatées par compte (PR #31)
| Point | Détail |
|---|---|
| Symptôme | NOTE_04 affichait « Clients 15 167 298 » et NOTE_16A « Dettes fiscales et sociales 18 570 602 » sans indiquer **quels comptes** les composaient : le réviseur devait refaire la balance à la main pour vérifier une ligne, sans garantie qu'elle corresponde encore à la balance. |
| Livré | `NoteDetail` + `NoteRow.details` ; `detailOf` calcule le détail avec **les mêmes préfixes et le même sens** que la ligne (la somme des détails vaut la ligne) ; étiquetage par le plan comptable, repli « Compte {code} » ; sous-lignes indentées dans la liasse ; N-1 repris quand il existe. |
| Mesures | NOTE_04 **15 167 298**, NOTE_16A **18 570 602** (inchangés) · somme des détails = ligne · aucun détail à zéro · aucune duplication de compte · seules 04 et 16A éclatées · référentiel stable (13 / 15 / 38) |
| Vérifications | `tsc` 0 erreur · `vitest` **235/235** (7 nouveaux) |

## P17 — Notes manuelles : saisie, persistance et traçabilité (PR #32)
| Point | Détail |
|---|---|
| Symptôme | 15 notes du référentiel (dirigeants, engagements hors bilan, rémunérations, échéances, ventilation du CA, effectifs) ne se déduisent d'aucune balance et **aucun écran ne permettait de les renseigner** : la liasse ne pouvait jamais être déposée complète, alors que le cabinet détient l'information (statuts, bail, registre du personnel). |
| Livré | Collection `manualNotes` (DB_VERSION 5, migrée à vide), une entrée par société × exercice × note ; `manualNotes.ts` (normalisation « 1 250 000,4 » → 1 250 000, fusion avec les lignes attendues, complétude, totaux rendant `null` plutôt que 0) ; `buildNotesAnnex({ manualValues })` avec `entered` / `complete` / `enteredAt` ; actions `saveManualNote` / `clearManualNote` scellées (`SAISIE_NOTE`, `SUPPR_NOTE`) ; modale de saisie dans la liasse, avec effacement. |
| Mesures | NOTE_18 saisie (5 000 000 + 1 000 000) → total **6 000 000**, N-1 4 000 000, 2 lignes attendues laissées vides (pas à zéro) · deux saisies successives = **une** entrée · notes calculées inchangées (NOTE_04 15 167 298, 13 calculées) · exercices et sociétés étanches |
| Vérifications | `tsc` 0 erreur · `vitest` **249/249** (14 nouveaux) |

## P18 — Jours fériés exceptionnels et prorogations (PR #33)
| Point | Détail |
|---|---|
| Symptôme | Le moteur d'échéances ignorait les **fêtes musulmanes** et les **prorogations** administratives : une échéance tombant un de ces jours n'était pas reportée. Le registre portait « à paramétrer chaque année » sans aucun moyen de le faire. |
| Décision | Une date religieuse ne se calcule pas (observation du calendrier hégirien) et une prorogation est un acte administratif : le logiciel ne les devine pas, il les **déclare**. |
| Livré | Collection `holidays` (DB_VERSION 6, migrée à vide, seed vide) ; `holidaysWithExtras` + paramètre `extras` sur `isNonWorkingDay`, `nextBusinessDay`, `computeMonthly/Quarterly/AnnualDueDate`, `prorogationReason`, et `GenerationOptions.holidays` ; actions `addHoliday` / `removeHoliday` / `holidayMonthMap` (`ADD_HOLIDAY`, `REMOVE_HOLIDAY`) ; carte de déclaration dans le Calendrier légal ; déclarations TVA et IS générées sur le même calendrier. |
| Mesures | Aïd el-Fitr déclaré au 15/04/2026 → échéance **16/04** ; trois jours déclarés 15-17/04 → **20/04** (week-end) ; 31/03/2027 férié → IS au **01/04/2027** ; déclaration un samedi : aucun décalage supplémentaire ; doublon, date non ISO et libellé vide refusés |
| Vérifications | `tsc` 0 erreur · `vitest` **259/259** (10 nouveaux) |

## P19 — Palette de commandes ⌘K (PR #34)
| Point | Détail |
|---|---|
| Symptôme | `GlobalSearch` n'était accessible que par « / », sans bouton pour l'annoncer, **sans navigation clavier**, sans rôle ARIA, et ne cherchait que des pièces — jamais une page ni une action. Sur une vingtaine d'écrans, personne ne la trouvait. |
| Livré | `commands.ts` (normalisation sans accents, score exact/préfixe/début de mot/inclusion/sous-séquence, ET multi-mots, plafond par section, 14 navigations + 4 actions) ; `GlobalSearch` réécrit en palette : ⌘K / Ctrl+K, « / » conservé, ↑ ↓ + Entrée avec ligne active visible, `dialog` + `combobox` + `aria-activedescendant` + `listbox`/`option`, données cherchées à partir de 2 caractères dans le périmètre de l'utilisateur. |
| Mesures | « lia » → **Liasse fiscale** en tête · « liasse paie » → 0 · « liasse notes » → Liasse · « cnss » → Paie · 20 lignes « Écriture » → 3 avec plafond 3 · requête vide → commandes, « qqqqzzz » → vide |
| Vérifications | `tsc` 0 erreur · `vitest` **270/270** (11 nouveaux) |

## P20 — Réintégrations proposées depuis la balance (PR #35)
| Point | Détail |
|---|---|
| Symptôme | Les réintégrations étaient saisissables mais **à saisir de mémoire** : savoir que 647 et 6582/6583 ne sont pas déductibles, retrouver les montants dans la balance, recopier le total — trois occasions de se tromper, et aucune trace de l'origine. |
| Décision | Le logiciel **signale**, il ne décide pas : chaque proposition affiche son montant, ses comptes et sa raison ; la déductibilité dépend des pièces et du texte applicable. |
| Livré | `taxSuggestions.ts` (catalogue 647 / 6582-6583-835 / 6581, somme des soldes débiteurs, silence sur les montants nuls) ; `TaxAdjustment.suggestionId` ; bloc « Réintégrations proposées » dans Fiscalité avec reprise en un clic ; audit « proposition … reprise ». |
| Mesures | 6471 150 000 + 6473 50 000 + 6582 200 000 → **2** propositions (200 000 chacune) · compte soldé → **0** proposition · après reprise, `alreadyRecorded` vrai pour 2026, faux pour 2025 · saisie libre sans `suggestionId` |
| Vérifications | `tsc` 0 erreur · `vitest` **279/279** (9 nouveaux) |

## P21 — Le régime déclaré décide (PR #36)
| Point | Détail |
|---|---|
| Symptôme | `company.taxRegime` était saisi, affiché, utilisé par les obligations… et **lu par aucun calcul** : un dossier déclaré exonéré affichait un IS et une TVA à payer et générait ses déclarations ; un dossier RSMI/RNC voyait le calcul du régime réel présenté comme le sien ; aucune règle ne portait de catégorie, donc aucun taux différencié n'était applicable. |
| Décision | Les cinq régimes existants sont conservés (aucun régime inventé) ; la **règle porte sa portée** et le moteur refuse de combler un manque par le régime du voisin. |
| Livré | `taxRegime.ts` (`resolveTaxRule`, `ruleMatchesProfile`, `describeProfile`, `validateCategory`) ; `TaxRuleRef.regimes/categories` et `Company.taxCategory` ; gardes dans `generateTvaDeclaration` et `generateIsDeclaration` ; carte « Profil fiscal déclaré » et bandeaux dans Fiscalité ; audit `COMPANY_TAX_PROFILE_UPDATE`. |
| Mesures | RSMI + règle RSMI → règle RSMI (`ok`) · règle RI seule + RSMI → `regime_missing`, message citant RI et RSMI · `exempt` → `shouldCompute = false`, montants « — », déclarations **refusées** · `exempt` avec règle propre → calculable · PME → règle PME, « Grande entreprise » → générique · redite de profil → aucune écriture d'audit |
| Vérifications | `tsc` 0 erreur · `vitest` **292/292** (13 nouveaux) |

## P22 — Balance 6 colonnes : un seul lecteur, un diagnostic (PR #37)
| Point | Détail |
|---|---|
| Symptôme | `parseBalance6` gardait son propre lecteur et supposait la disposition « SD N · SC N · SD N-1 · SC N-1 ». Une balance « Débit · Crédit · Solde débiteur · Solde créditeur » voyait ses **mouvements** pris pour des soldes (bilan faux, sans un mot) ; les lignes au code non numérique étaient jetées en silence ; un fichier incompris renvoyait une balance **vide**. |
| Décision | Un seul lecteur, dont l'entrée est une **grille de texte** : testable sans fichier, branchable ailleurs. Les **soldes** primen sur les mouvements, et tout ce qui est supposé ou écarté se dit. |
| Livré | `balance6.ts` (`parseBalance6Grid`, `parseAmount`, `normalizeHeader`) ; `liasseEngine.parseBalance6` délègue et expose le diagnostic ; `Liasse.tsx` refuse explicitement et affiche les réserves ; 11 tests. |
| Mesures | 4111 → **15 167 298 au débit** ; 601 soldé 9 000 000/9 000 000 → **0/0** (mouvements non confondus) · N-1 lu séparément · solde signé 520 000 → débit, −774 000 → crédit · totaux 15 167 298 / 15 000 000 → écart **167 298** annoncé · grille vide ou illisible → `ok: false` |
| Vérifications | `tsc` 0 erreur · `vitest` **303/303** (11 nouveaux) |

## P23 — Parcours d'amorçage (PR #38)
| Point | Détail |
|---|---|
| Symptôme | Rien ne disait par où commencer : le premier écran d'un cabinet neuf ne distinguait pas « dossier vide » de « dossier prêt », et l'ordre réel (organisation → NIF → exercice → écritures → contrôles → liasse) se devinait. |
| Décision | Le parcours est **déduit de l'état réel** — aucune case à cocher, donc aucun moyen de le déclarer fini sans l'avoir fait. |
| Livré | `onboarding.ts` (6 étapes, indice chiffré, première manquante = courante) ; `OnboardingCard` (repliable, `aria-expanded`, barre de progression, disparaît à 6/6) ; montage dans le tableau de bord ; 7 tests. |
| Mesures | dossier vide → **0/6**, étape cabinet · écriture déséquilibrée de 100 → étape contrôles courante, indice « Écart de 100 » · dossier de démonstration → **6/6**, « Parcours complet » · dossier inconnu → jamais complet |
| Vérifications | `tsc` 0 erreur · `vitest` **310/310** (7 nouveaux) |

## P24 — Les écrans vides nomment ce qui manque (PR #39)
| Point | Détail |
|---|---|
| Symptôme | Les écrans vides disaient « Aucune écriture », « Aucune déclaration », « Importez une balance » — ce que l'utilisateur voit déjà. Aucun ne disait pourquoi il n'y a rien ni ce qu'il faut faire avant ; la liasse d'un dossier sans exercice réclamait une balance. |
| Décision | Les prérequis d'un écran sont **les six étapes du parcours**, pas une liste parallèle : une seule vérité, donc aucun risque de divergence. On nomme **une** chose à faire. |
| Livré | `emptyStates.ts` (`SCREEN_PREREQUISITES`, `explainMissing`, `missingFor`) ; `EmptyState.next` (encart ambre + bouton) ; branchement dans Écritures, Fiscalité et Liasse ; 7 tests. |
| Mesures | dossier vide → « il manque d'abord : l'entreprise », lien `/app/entreprises` · dossier avec NIF sans exercice → l'**exercice** est nommé · écriture déséquilibrée de 250 → la liasse nomme les **contrôles** et cite 250 · dossier complet → **aucun** conseil |
| Vérifications | `tsc` 0 erreur · `vitest` **317/317** (7 nouveaux) |

## P25 — Moteurs dormants : archivage décidé, garde-fou de test (PR #40)
| Point | Détail |
|---|---|
| Symptôme | L'audit annonçait quatre « moteurs dormants ». Vérification faite sur l'import réel : `generateObligationInstances`, `notes` et `liasseEngine` sont **branchés** (l'audit était périmé) ; en revanche `declarationEngine` (440 l.), `financialStatements` (369 l.), `liasseFiller` (267 l.) et `formulaRegistry` (244 l.) ne sont importés par personne — **1 320 lignes** qui compilaient sans jamais s'exécuter. |
| Décision | Ni suppression en bloc, ni branchement de complaisance : chaque module est **archivé** avec son remplaçant nommé. Brancher deux moteurs qui calculent la même chose produit deux vérités, et l'écran finit par afficher celle qui n'est pas testée. |
| Livré | `src/lib/archive/` (4 modules déplacés, imports réécrits, en-tête `ARCHIVÉ`) ; `README.md` (module → lignes → remplaçant) ; `archive.test.ts` (5 tests : balayage réel de `src/`, liste blanche, en-têtes, résolution des imports, cohérence du registre) ; point 20 du registre clos. |
| Mesures | imports de modules archivés depuis `src/` : **0** · archive : exactement **4** modules · imports relatifs des archivés : tous résolus **hors** archive · `tsc` : les archivés restent compilés |
| Vérifications | `tsc` 0 erreur · `vitest` **322/322** (5 nouveaux) |

## P26 — Exports sans usage, et le rôle réel du moteur factorisé (PR #41)
| Point | Détail |
|---|---|
| Symptôme | Le registre annonçait « 4 945 lignes jamais exécutées » sans outil ni décision. Mesure : **386 exports sur 932** sans usage applicatif. Surtout, `src/lib/engine` (970 l.) se présentait comme **co-source de vérité** avec `lib/fiscalite.ts` — deux en-têtes l'affirmaient — alors qu'il n'est importé que par les tests. |
| Décision | Ni suppression en bloc, ni branchement de complaisance : trois verdicts nommés (archivé, oracle, conservé-documenté) et une liste « à trancher un par un ». Le moteur factorisé devient explicitement un **oracle de contre-vérification** : il reste, il protège contre les régressions, il n'entre pas en production sans décision écrite. |
| Livré | `scripts/dead-exports.mjs` + `npm run audit:dead` ; `docs/AUDIT_EXPORTS_MORTS.md` ; en-têtes corrigés (`engine/index.ts`, `tax.ts`) ; `engineOracle.test.ts` (6 tests : import hors tests interdit, en-tête, accord des deux moteurs, fraîcheur documentaire). |
| Mesures | 386 / 932 exports · imports de `lib/engine` hors `__tests__` : **0** · `runEngine.totalActif` = `buildStatements.actifTotal` = **1 000 000** · document : 3 verdicts + rôle d'oracle |
| Vérifications | `tsc` 0 erreur · `vitest` **328/328** (6 nouveaux) |

## P27 — `actions.ts` : doublons supprimés, exports refermés, clé unifiée (PR #42)
| Point | Détail |
|---|---|
| Symptôme | `actions.ts` exposait 21 exports sans appelant. Quatre étaient des doublons assumés (`addCompany` « conservée pour compatibilité », trois alias de `createClientRequest` / `setClientRequestStatus`), quatre étaient des helpers **internes** exportés par erreur, et deux (`getCurrentCompany`, `clearCurrentCompany`) étaient contournés : le shell et la déconnexion recopiaient la clé `fimaac_company` en dur — **trois copies** d'une même clé. |
| Décision | Trancher un par un : supprimer ce qui double, refermer ce qui est privé, et brancher ce que le code recopiait. Une clé dupliquée finit toujours par diverger ; ici, c'était le dossier actif qui pouvait survivre à une déconnexion. |
| Livré | `src/lib/companyScope.ts` (clé unique + lecture/écriture/oubli, tolérant à un stockage indisponible) ; `addCompany`, `addClientRequest`, `createServiceRequest`, `setServiceRequestStatus` supprimés ; `export` retiré de `currentUserId`, `currentOrgId`, `fiscalAdjustmentsFor`, `updateFSSession` ; clic sur une notification = **lue** (`markNotificationRead`, jusqu'ici jamais appelé) ; `companyScope.test.ts` (7 tests). |
| Mesures | exports sans usage : **386 → 376** · `actions.ts` : 21 → **10** · clé littérale `fimaac_company` : 3 fichiers → **1** · après déconnexion, `getStoredCompanyId()` = **null** · stockage en erreur ou absent : aucune exception |
| Vérifications | `tsc` 0 erreur · `vitest` **335/335** (7 nouveaux) |

## P28 — Ouvrir un exercice : une seule fois, et pour de vrai (PR #43)
| Point | Détail |
|---|---|
| Symptôme | `ensureFiscalYear` n'était appelée par personne ; `addCompanyWithAccess` **recopiait** son code en terminant chaque période le **28** du mois ; et aucun écran n'ouvrait l'exercice **suivant**. Un dossier clôturé au 31 décembre devenait donc impossible à saisir l'année suivante, avec pour seule issue de le recréer. |
| Décision | Une seule implémentation (`openFiscalYearIn`), utilisée par l'action publique **et** par la création de dossier ; idempotence réelle ; et une porte de sortie visible : le bandeau « l'exercice N n'est pas ouvert ». |
| Livré | `openFiscalYearIn` + `ensureFiscalYear` (audit `FISCAL_YEAR_OPEN`, bornes, refus explicites) ; `addCompanyWithAccess` passe par le même code (fin du 28 corrigée) ; onglet Clôture : bandeau + bouton « Ouvrir l'exercice N » ; 7 tests. |
| Mesures | 2031 → **2031-01-01 → 2031-12-31**, 12 périodes, janvier **2031-01-31**, février **2031-02-28** · second appel → `created: false`, **0** doublon, **0** audit · dossier créé en 2035 → janvier finissant le **31** (et non le 28) · date du 15/01/2034 → période trouvée dès l'ouverture · hors exercices → refus nommant l'année |
| Vérifications | `tsc` 0 erreur · `vitest` **342/342** (7 nouveaux) |

## P29 — Les cinq dernières actions sans appelant (PR #44)
| Point | Détail |
|---|---|
| Symptôme | `setDocStatus` et `setDocCategory` mutaient **sans audit** ; rien dans l'écran ne permettait d'archiver une pièce ni de corriger sa nature. `setDocumentRequestStatus` laissait les demandes de pièces en lecture seule, donc impossible de savoir ce qui restait dû. `runAllSubscriptions` **ne concernait pas les abonnements** — elle exécute les modèles d'écriture — et son nom trompeur la rendait introuvable. `togglePlanActive` n'écrivait qu'un audit, sans effet sur l'état. |
| Décision | Trois mutations branchées **et** tracées (avant → après, silence si rien ne change, tolérance aux identifiants inconnus) ; un renommage qui dit la vérité ; et une suppression : un audit qui annonce un changement inexistant est pire que pas d'audit. |
| Livré | Audits `DOC_STATUS`, `DOC_CATEGORY`, `DOC_REQUEST_STATUS` ; bouton « Archiver » (jamais sur une pièce non classée) ; sélecteur de nature dans la modale de classement (8 natures) ; sélecteur de statut côté cabinet (5 états réels) ; `runAllEntryTemplates` + bouton « Tout exécuter » ; 9 tests. |
| Mesures | `a_traiter → archive` auditée · statut identique → **0** ligne · `invoice → bank` auditée, redite → **0** · pièce inconnue → **0** audit, aucune exception · demande `sent → received` auditée · exécution en lot = nombre exact de modèles avec journal, autant d'écritures créées · anciens noms **absents** de l'API |
| Vérifications | `tsc` 0 erreur · `vitest` **351/351** (9 nouveaux) · exports sans usage **376 → 370** |

## P30 — Tri des tableaux au clavier (PR #45)
| Point | Détail |
|---|---|
| Symptôme | Aucune table ne se triait au clavier, la plupart ne se triaient pas du tout, et les en-têtes n'exposaient aucun état (`aria-sort`). Sur un journal de plusieurs centaines de lignes, on triait « à l'œil » ou on exportait dans un tableur. |
| Décision | Une logique de tri **pure et testable**, une bascule à trois états (dont le retour à l'ordre d'origine), et des en-têtes qui sont de vrais boutons annonçant leur état. |
| Livré | `tableSort.ts` (`toggleSort`, `ariaSort`, `compareValues`, `sortRows`) ; `SortableTh` et tri du journal (N°, date, libellé, montant, statut) dans Écritures ; en-têtes de `slate-400` → `slate-500` ; 12 tests. |
| Mesures | croissant montants → **445, 601, 4011, 4111**, vide en fin · décroissant → **4111, 4011, 601, 445**, vide **toujours** en fin · libellés → `Achats, Clients, État, TVA, fournisseurs, Sans compte` (accents et casse ignorés) · ex æquo → `1, 3, 2, 4` · entrée jamais modifiée |
| Vérifications | `tsc` 0 erreur · `vitest` **363/363** (12 nouveaux) · build 12,17 s |

## P31 — Contraste mesuré et corrigé (PR #46)
| Point | Détail |
|---|---|
| Symptôme | Le contraste n'avait jamais été audité. Mesure faite : `text-slate-400` — **327 occurrences** — donne **2,56:1** sur blanc, très sous le seuil AA de 4,5:1 ; `text-slate-300` 1,48:1 ; `indigo-500` 4,47:1 ; `amber-600` 3,19:1 ; `rose-500` 3,67:1 ; `emerald-600` 3,77:1. Le texte secondaire des tableaux comptables était moins lisible qu'un texte gris de site vitrine. |
| Décision | Mesurer avec la formule WCAG 2.1 plutôt que d'affirmer, corriger les teintes de texte jusqu'à 4,5:1 sur blanc **et** sur le fond des cartes, puis empêcher le retour par un balayage automatisé. |
| Livré | `contrast.ts` (`hexToRgb`, `relativeLuminance`, `contrastRatio`, `wcagLevel`, `PALETTE`, `describeContrast`) ; 32 fichiers corrigés (slate-300/400 → 500, indigo-500 → 600, amber-500/600 → 700, rose-500/600 → 700, emerald-500/600 → 700, sky-600 → 700, violet-500 → 600) ; `contrast.test.ts` (12 tests dont 2 balayages). |
| Mesures | blanc/blanc **1:1**, noir/blanc **21:1** · `slate-400` **2,56** → `slate-500` **4,76** · `indigo-500` **4,47** → `indigo-600` **6,29** · `amber-600` **3,19** → `amber-700` **5,02** · `rose-500` **3,67** → `rose-700` **5,72** (sur rose-50) · `emerald-600` **3,77** → `emerald-700` **5,48** · classes abandonnées restantes dans `src/` : **0** |
| Vérifications | `tsc` 0 erreur · `vitest` **375/375** (12 nouveaux) · build 12,03 s |
| Limite déclarée | Le **texte blanc sur fond coloré** (`bg-emerald-500` 3,77:1, `bg-rose-500` 3,67:1) reste sous AA : cela demande de revoir les badges, pas seulement les classes de texte. Inscrit au registre. |

## P32 — Textes sur fonds pleins et dans les graphiques (PR #47)
| Point | Détail |
|---|---|
| Symptôme | P31 avait corrigé les classes de texte sur fond clair ; restaient trois angles morts, tous mesurables : le **texte blanc sur fond plein** (blanc sur `amber-500` = **2,15:1**, sur `sky-500` 2,77:1, sur `slate-400` 2,56:1) — dont les puces du calendrier des obligations et le compteur de pièces à classer ; les **couleurs venues des données** (`avatarColor`/`logoColor` : initiales blanches à **2,15:1** sur `#f59e0b`) ; et les **libellés SVG** des graphiques, peints en `fill="#94a3b8"` (2,56:1) voire de la couleur de la série, donc **1,52:1** sur les teintes claires de la composition des produits. |
| Décision | Sur un fond coloré, l'encre ne se décide pas par convention mais par la mesure (`bestTextOn`) ; les aplats porteurs de texte montent à `-700` ; les pastilles muettes à `-600` ; et aucun texte de graphique ne prend une couleur variable. Deux dérogations seulement, mesurées et motivées. |
| Livré | `contrast.ts` : `bestTextOn`, `bestTextRatio`, `INK_LIGHT`/`INK_DARK`, palette étendue aux `-400` employées ; puces du calendrier et légende en `rose-700`/`amber-700`/`sky-700`/`slate-600` ; compteurs (`AppLayout`, `Documents`) et pastille d'étape (`OnboardingCard`) en `-700` ; `Avatar` et `OrgLogo` prennent l'encre mesurée ; `BarChart`, `Gauge`, `Donut` et tracés en `-600` ; axes SVG en `#64748b`, libellés de valeurs en `#334155`/`#0f172a` ; pourcentage de la barre de composition sur **pastille blanche** ; `surfaces.test.ts` (14 tests dont 4 balayages). |
| Mesures | blanc sur `amber-500` **2,15** → `amber-700` **5,02** · `sky-500` **2,77** → `sky-700` **5,93** · `slate-400` **2,56** → `slate-600` **7,58** · `rose-500` **3,67** → `rose-700` **6,29** · `emerald-500` **2,54** → `emerald-700` **5,48** · `#f59e0b` en blanc **2,15**, en ardoise **8,31** · `#10b981` en blanc 2,54, en ardoise **7,04** · meilleure encre sur `#6366f1` = **4,47** (d'où la pastille) · aplats sous 3:1 restants : **2**, déclarés (pastille décorative sur dégradé, `1,92:1`) · textes SVG à couleur variable : **0** |
| Vérifications | `tsc` 0 erreur · `vitest` **389/389** (14 nouveaux) · build 12,62 s |
| Limite déclarée | Les **teintes claires des barres de composition** (`#34d399`, `#6ee7b7`, `#a3e635`, `#a78bfa`, `#ec4899`) restent sous 3:1 : ce sont des aplats **côte à côte**, nommés en légende, et non du texte. Les assombrir uniformément effacerait la distinction entre séries ; le sujet mérite une palette séquentielle dédiée, inscrite au registre. |

## P33 — Le tri partout, et les codes comparés comme des codes (PR #48)
| Point | Détail |
|---|---|
| Symptôme | La PR #45 avait rendu triable le **journal des écritures** et laissé le reste : la **balance générale** (6 colonnes) et la **matrice des obligations** ne se triaient pas du tout — sur une balance de plusieurs centaines de lignes, il fallait trier à l'œil ou exporter. |
| Décision | Un seul composant d'en-tête, extrait de `Accounting.tsx` pour être réutilisé ; et, l'extension révélant le cas, un **comparateur par colonne** : un code de compte ne se compare pas comme un montant. |
| Livré | `SortableTh` extrait vers `src/components/SortableTh.tsx` ; `compareCodes` + 4ᵉ paramètre `comparators` de `sortRows` ; balance triable sur Compte, Libellé, Débit, Crédit, Solde D, Solde C ; matrice des obligations triable sur Client, Obligation, Échéance, J restants, Montant, Statut ; 6 tests. |
| Mesures | `compareValues("601","4011") < 0` mais `compareCodes("601","4011") > 0` — la comparaison générique offrait **un tri faux** · balance triée sur les codes → `401, 4011, 4111, 4472, 601` · sur les débits décroissants → `4111, 601, 401, 4011, 4472` · libellés à la française → `Achats, Clients, État, Fournisseurs, Fournisseurs divers` · échéances → `-12j, -2j, 0j, 3j` · un **zéro n'est pas un vide** (0 se trie, le vide reste en fin) |
| Vérifications | `tsc` 0 erreur · `vitest` **395/395** (6 nouveaux) · build 9,29 s |
| Limite déclarée | **Documents** n'est pas un tableau (grille de cartes déjà filtrée) et le **calendrier légal** est chronologique par construction : ni l'un ni l'autre ne reçoit de tri, et la raison est écrite plutôt que laissée vide. |

## P34 — La TVA se ventile à la ligne (PR #49)
| Point | Détail |
|---|---|
| Symptôme | La ventilation par taux existait (P5/#19), mais une facture mêlant deux taux était seulement **signalée** puis rangée entière dans la tranche du premier code rencontré (`rate = distinct[0]`). Une facture de 150 000 HT dont 100 000 à 18 % et 50 000 à 9 % était déclarée **150 000 à 18 %** : TVA théorique 27 000 pour ≤22 500 comptabilisés, écart **−4 500**, et **0** de base à 9 %. |
| Décision | Éclater **par ligne d'écriture** (c'est la ligne qui porte le code taxe), répartir les restes au prorata de la TVA théorique, et ne jamais rendre une part déduite silencieuse. Le chemin mono-taux reste identique. |
| Livré | `tvaVentilation.ts` : lecture ligne à ligne (`perRate`), `splitUncoded` (répartition exacte au centime, arrondi à la dernière tranche), tranche à 0 % traitée comme les autres, contrôle « Factures à plusieurs taux » distinguant éclatement **lu** et éclatement **déduit** ; `Tax.tsx` : la phrase de la grille dit désormais l'éclatement ; 5 tests, 1 réécrit. |
| Mesures | facture mixte 100 000 @18 + 50 000 @9, TVA codée → tranches **100 000/18 000** et **50 000/4 500**, écart **0**, contrôle `ok` · TVA non codée (22 500) → **18 000 / 4 500** (le prorata des bases aurait donné 15 000 / 7 500) et contrôle `warning` « part déduite » · sommes de tranches sur une facture à centimes : base **100 000,00**, TVA **11 999,99**, au centime près · exonération mêlée → tranche **0 % : 40 000** · mono-taux : **1** tranche, `inferred` **0** · **dossier de démonstration inchangé** : base 20 190 000, collectée 3 634 200, net **2 473 332** |
| Vérifications | `tsc` 0 erreur · `vitest` **399/399** (5 nouveaux) · build 12,39 s |
| Reste | **autoliquidation** des achats intracommunautaires (TVA due = TVA déductible) : elle exige de créer deux lignes de TVA, donc de toucher la saisie — lot suivant. |

## P35 — L'autoliquidation : deux comptes, jamais un seul (PR #50)
| Point | Détail |
|---|---|
| Symptôme | Un achat intracommunautaire n'avait **aucun** traitement : saisi HT, sa TVA n'existait nulle part ; saisi avec une TVA, elle passait pour une TVA récupérable ordinaire et la dette correspondante n'apparaissait jamais. Dans les deux cas la déclaration était muette sur une opération qui a eu lieu. |
| Décision | L'autoliquidation se **déclare** par un code taxe (`AUTOLIQ`) sur la ligne d'achat — comme partout dans ce produit, on ne devine pas — et se comptabilise par **deux lignes du plan** : dette en **4456** « TVA transférée par d'autres entreprises », déduction en **4452** « TVA récupérable sur achats ». |
| Livré | `autoliquidation.ts` (codes et taux, comptes, `autoliquidationStatus`, `autoliquidationLines`, `autoliquidationSummary`) ; contrôle dans la ventilation TVA + `totals.autoliquidee` ; action `bookAutoliquidation` (ajoute le **manque**, refuse un second 4456, audit `AUTOLIQ`) ; bloc « Autoliquidation » dans l'onglet TVA avec un bouton par écriture incomplète ; 14 tests + 3 de branchement. |
| Mesures | achat 100 000 à 18 % → **18 000** en 4452 (débit) et **18 000** en 4456 (crédit), écriture équilibrée à **118 000 = 118 000** · dette posée à 15 000 au lieu de 18 000 → manque **3 000**, neutralité **fausse** · deux taux dans une écriture (100 000 @18 + 50 000 @9) → **22 500** · synthèse sur trois achats → montant **63 000**, comptabilisé **36 000**, manque **27 000**, incomplètes classées `AC-10` avant `AC-12` · refus « déjà comptabilisée » au 2ᵉ appel, **1** seul 4456 · code `TVA18` → aucune autoliquidation supposée · **dossier de démonstration inchangé** : net **2 473 332**, contrôle `autoliquidation=ok` |
| Vérifications | `tsc` 0 erreur · `vitest` **416/416** (17 nouveaux) · build 12,33 s |
| Reste | Le **pays du tiers** n'existe pas dans la base : un achat intracommunautaire ne peut pas être détecté automatiquement, seulement déclaré par code. C'est une donnée à ajouter (référentiel tiers) avant d'espérer un contrôle automatique. |

## P36 — Le crédit d'impôt et les acomptes : on ne paie plus deux fois (PR #51)
| Point | Détail |
|---|---|
| Symptôme | La déclaration IS portait l'**impôt dû** (`amount: is.impotDu`), jamais le **solde à payer**. Sur le dossier de démonstration, 520 000 d'acomptes étaient déjà débités au compte 441 et l'impôt liquidé valait 201 900 : la déclaration réclamait donc **201 900 déjà payés**, et les **318 100** d'excédent disparaissaient. Le classeur, lui, prévoyait H28/H29/H30 — présentes dans `liasse.ts`, branchées nulle part. |
| Décision | Les acomptes sont une donnée **comptable** : `FiscalBase.acomptesImpot` les lit au 441 (débit − crédit) et toute base en hérite — écran, moteur, déclaration. La liquidation produit `resteAPayer` et `creditReporte`, jamais négatifs ; l'impôt dû ne bouge pas ; le crédit d'une déclaration s'impute sur la suivante. |
| Livré | `fiscalite.ts` (`acomptesImpot`, `IsOptions.creditAnterieur`, `IsComputation` étendu) · `tax.ts` (`computeIS(..., options)`, 4 lignes de breakdown, libellés exportés) · `actions.ts` (`generateIsDeclaration` porte le reste à payer, relit le crédit N−1, audit détaillé `dû / acomptes / reste / crédit`) · `engine` (`computeLiquidationIS` honore ses acomptes et expose H29/H30) · `Tax.tsx` (bandeaux « reste à payer » et « crédit reportable ») · `creditImpot.test.ts` (9 tests) + chaîne N → N+1 dans `declarations.test.ts`. |
| Mesures | dossier de démonstration : IS dû **201 900**, acomptes **520 000**, reste **0**, crédit **318 100** · acomptes 100 000 → reste **101 900** · crédit antérieur 150 000 + acomptes 100 000 → reste **0**, crédit **48 100** · chaîne sur bases identiques : 318 100 → reste 0 / crédit **116 200** → reste **85 700** · 441 créditeur de 150 000 → `acomptes` **0**, reste = impôt dû · acomptes négatifs → **0** · **TVA nette inchangée 2 473 332**, bilan 27 960 921 |
| Vérifications | `tsc` 0 erreur · `vitest` **426/426** (10 nouveaux / 2 réécrits) · build 11,91 s · `check:conflicts` propre |
| Reste | Le **crédit de TVA** n'a pas d'équivalent persisté entre périodes (même mécanique, autre impôt) ; les **charges non justifiées** n'ont toujours pas de compte dédié. |

## P37 — Une palette séquentielle mesurée, à la place des dérogations (PR #52)
| Point | Détail |
|---|---|
| Symptôme | Les barres de composition du tableau de bord coloraient leurs parts avec des teintes choisies à l'œil (`#34d399`, `#6ee7b7`, `#a78bfa`…) : **1,9:1 à 2,6:1** sur le fond des cartes, pour un minimum de **3:1** exigé d'un élément graphique porteur d'information. La PR #47 les avait **tolérées** par neuf dérogations motivées. Pire, les couleurs vivaient en double : 16 hexadécimaux dans `analytics.ts` dont le champ `color` n'était **lu par personne**, et une liste différente dans `Dashboard.tsx`. |
| Décision | La couleur devient une donnée mesurée : deux **rampes ordonnées par luminance** (charges indigo→fuchsia, produits vert profond→vert d'eau), toutes ≥ 3:1, écart ≥ 0,25 point entre deux pas voisins ; au-delà de la rampe on **recommence** plutôt que d'inventer une teinte pâle. Les écrans lisent `palette.ts` ; les dérogations disparaissent. |
| Livré | `src/lib/palette.ts` (rampes, `rampColor`/`rampColors`, `SERIE_INK`, `SEUIL_INK`, `seuilInk`) ; `Dashboard.tsx` passé de **13 hexadécimaux à 0** ; `analytics.ts` purgé de 16 hexadécimaux et d'un champ mort ; `charts.tsx` (défauts `SERIE_INK.ca`, seuils) ; `Financials.tsx` et `ConformityWorkshop.tsx` sur `seuilInk` ; `palette.test.ts` (14 tests) ; garde « zéro hex » dans `surfaces.test.ts`. |
| Mesures | 10 pas de charges de **11,42:1 à 3,96:1**, 6 pas de produits de **9,72:1 à 3,30:1** ; anciennes teintes bien **sous** le seuil (mesure, pas intuition) ; compositions du dossier de démonstration : personnel `#312e81`, services extérieurs `#3730a3`, achats `#4338ca`, **contraste minimal affiché 5,70:1** ; rampe de 20 parts → **10 teintes** seulement (aucune invention) ; dossier inchangé : CA **20 190 000**, résultat **−479 805**, TVA nette **2 473 332** |
| Vérifications | `tsc` 0 erreur · `vitest` **441/441** (14 nouveaux, 1 durci) · build 11,10 s · `check:conflicts` propre |
| Reste | Les **halos décoratifs** de `ui.tsx` (`#10b981`, `#f59e0b`, `#0ea5e9`) restent des dérogations assumées : ce sont des fonds floutés derrière une tuile, sans information portée. |

## P38 — Le pays du tiers : un achat étranger devient visible (PR #53)
| Point | Détail |
|---|---|
| Symptôme | La fiche tiers ne portait **aucun pays**. Un achat chez un fournisseur sénégalais était indistinguable d'un achat à Lomé : la TVA autoliquidable n'était jamais réclamée, et rien ne rappelait qu'un achat hors zone relève de l'importation. La P35 avait livré l'autoliquidation mais ne pouvait que la voir **déclarée**. |
| Décision | Le pays devient une donnée de la fiche (ISO 3166-1), un catalogue lui associe une **zone** (UEMOA / CEMAC / autre) et un **régime de TVA** (national / intracommunautaire / import). Un tiers sans pays reste réputé national ; un code hors catalogue est traité comme étranger. Le contrôle TVA **signale** les achats étrangers sans `AUTOLIQ` — il ne comptabilise jamais. |
| Livré | `src/lib/pays.ts` (catalogue 34 pays, `paysDe`, `regimeTvaTiers`, `regimeTvaLabel`) ; `ThirdParty.country` ; `achatsEtrangersSansAutoliquidation` dans `autoliquidation.ts` ; paramètre `tiers` et contrôle `achatsEtrangers` dans `tvaVentilation.ts` ; `addThirdParty`/`updateThirdParty` avec pays et audit **`TIER_PAYS`** (avant → après, régime inclus) ; sélecteur de pays et phrase de régime dans la fiche tiers, badge sur la liste ; `pays.test.ts` (15 tests). |
| Mesures | achat 1 000 000 chez un fournisseur **SN** sans `AUTOLIQ` → signalé, base **1 000 000**, régime `intracommunautaire` · fournisseur **FR** → régime `import` · fournisseur **TG** → rien · achat **déjà** codé `AUTOLIQ` → rien · tiers inconnu du référentiel → rien (on ne suppose pas un pays) · code **ZZ** → `import` (jamais national) · deux achats 120 000 (FR) et 900 000 (SN) → classés **900 000 puis 120 000** · changement TG → CI → audit `TIER_PAYS` « Sénégal → Côte d'Ivoire … intracommunautaire » · même pays → **aucune** trace · sans référentiel de tiers, le contrôle dit « non exécuté » · dossier de démonstration inchangé : TVA nette **2 473 332**, contrôle **ok** |
| Vérifications | `tsc` 0 erreur · `vitest` **456/456** (15 nouveaux) · build 13,24 s · `check:conflicts` propre |
| Reste | Le **pays du dossier** (taux, devise, plan) n'existe toujours pas : la grille reste togolaise par construction. Les achats **importés** n'ont pas de pièce douanière rattachée. |

## P39 — Le crédit de TVA passe d'un mois à l'autre (PR #54)
| Point | Détail |
|---|---|
| Symptôme | `computeTvaFiscal` calculait un crédit de TVA depuis la P0-2, mais `generateTvaDeclaration` appelait `computeTax` **sans** crédit antérieur et aucune déclaration ne relisait la précédente : un crédit de **2 526 668** constaté en juin disparaissait en juillet, et le contribuable payait un mois ce qu'il n'avait pas à payer. Défaut symétrique de la P36 sur l'IS. |
| Décision | Le crédit devient une **donnée** de la déclaration (deux champs structurés, optionnels), la période précédente se calcule en (année, mois) — pas en `Date` —, et `generateTvaDeclaration` impute le crédit relu, puis stocke celui qu'elle constate. Les déclarations déjà émises restent lisibles via leur ligne de breakdown. |
| Livré | `TaxDeclaration.creditAnterieur/creditReporte` ; `tvaPeriodLabel`, `previousMonth`, `tvaCreditReporte`, `generateTvaDeclaration(companyId, period?)` ; audit `GEN_TVA` avec les deux montants ; l'IS lit désormais le champ structuré (repli breakdown) ; bandeau « crédit de la période précédente imputé » sur la page Fiscalité ; `creditTva.test.ts` (9 tests). |
| Mesures | chaîne réelle : **juin** créditeur (collectée 3 634 200, déductible 6 160 868) → 0 à payer, report **2 526 668** · **juillet** → crédit antérieur 2 526 668, 0 à payer, report **53 336** · **août** → crédit 53 336, **2 419 996** à payer · quatre périodes : 300 000 → 200 000 → 100 000 → **0** imputé exactement · `previousMonth(2026, 0)` → **décembre 2025** · déclaration historique sans champ structuré → crédit relu **120 000** · dossier de démonstration inchangé : TVA nette **2 473 332** |
| Vérifications | `tsc` 0 erreur · `vitest` **465/465** (9 nouveaux) · build 12,88 s · `check:conflicts` propre |
| Reste | Le **crédit de TVA n'est pas repris dans la liasse** (état de liquidation) ; la périodicité reste mensuelle, sans option trimestrielle. |

## P40 — Le pays du dossier, et un espace fiscal qui n'invente rien (PR #55)
| Point | Détail |
|---|---|
| Symptôme | La P38 comparait le pays du tiers à `PAYS_DEFAUT = "TG"` : un dossier **sénégalais** classait ses fournisseurs sénégalais « étrangers » et ses fournisseurs togolais « nationaux » — l'inverse de la réalité. Et la zone `AUTRE` confondait l'Union européenne et le reste du monde : pour un dossier français, un achat chinois serait devenu « intracommunautaire ». |
| Décision | La société déclare son **pays** (`Company.country`), le « national » se calcule (`regimeTvaTiers(tiers, paysDossier)`), et un **espace fiscal** — UEMOA, CEMAC, UE en blocs, tout autre pays isolé — décide entre autoliquidation et importation. `espaceTva` sépare la zone d'affichage de la décision fiscale. |
| Livré | `paysDossierDe`, `espaceTva`, `Zone` étendue à `UE`, régime et étrangèreté paramétrés ; `Company.country` ; `setCompanyCountry` avec audit **`COMPANY_PAYS`** (avant → après + nombre de tiers devenus étrangers, refus d'un code hors catalogue) ; `achatsEtrangersSansAutoliquidation(..., paysDossier)` et `ventilateVat({ paysDossier })` ; sélecteur « Pays du dossier » sur l'écran Fiscalité ; fiche tiers (badge et phrase de régime) lue avec le pays du dossier ; 5 tests de plus. |
| Mesures | dossier **SN** : fournisseur TG → `intracommunautaire`, SN → `national`, FR → `import` · `espaceTva("FR")` = `espaceTva("DE")` = **UE**, `espaceTva("CN")` ≠ `espaceTva("FR")` · dossier **FR** : fournisseur DE → `intracommunautaire`, CN → `import`, FR → `national` · dossier SN : achat 800 000 chez un fournisseur TG → signalé (régime `intracommunautaire`) · `setCompanyCountry("SN")` → audit « Togo → Sénégal · … tiers désormais étrangers », `"ZZ"` → refus, pays inchangé · dossier de démonstration inchangé : pays **TG**, contrôle `achatsEtrangers=ok`, TVA nette **2 473 332** |
| Vérifications | `tsc` 0 erreur · `vitest` **470/470** (5 nouveaux) · build 13,31 s · `check:conflicts` propre |
| Reste | Les **country packs** (taux, plan comptable, devise) n'existent pas : la grille reste togolaise, seul le **classement** des tiers suit le pays du dossier. |

## P41 — L'import d'écritures, qui passe par le contrôle d'exercice (PR #56)
| Point | Détail |
|---|---|
| Symptôme | Le registre reprochait à la « saisie en lot » de contourner le contrôle d'exercice. Vérification faite, il n'y avait **aucun** import d'écritures : un cabinet reprenant un dossier devait ressaisir chaque pièce, ou passer par un script — c'est-à-dire contourner **tout** le contrôle. |
| Décision | Un lecteur dédié regroupe les lignes par **pièce**, vérifie l'équilibre, confronte les comptes au plan et **refuse** en expliquant ; l'action d'import fait passer chaque pièce par `resolveAccountingDate` (P9/P24), résout le journal et **dit** lequel, numérote à la suite, et dépose des **brouillons**. |
| Livré | `src/lib/entryImport.ts` (séparateur deviné, guillemets, en-têtes dans n'importe quel ordre, montants français/anglais/négatifs, dates à trois formats avec refus du 31 février) ; `importEntries` avec audit `IMPORT_ENTRIES` ; bouton « Importer (CSV) » et rapport ligne à ligne dans l'onglet Écritures ; `entryImport.test.ts` (13 tests). |
| Mesures | fichier de 3 lignes → **1 pièce** équilibrée (1 180 000 / 1 180 000) · pièce déséquilibrée de 100 → refus « déséquilibrée de 100.00 » · pièce d'une seule ligne → refus · ligne à zéro → refus · `31/02/2026` → refus (jamais devinée) · compte `9999` → refus « absent du plan comptable » · journal `ZZ` → **un** avertissement par pièce, rattachement au journal des opérations diverses · date 2019 → refus nommant l'exercice et ses bornes, **les pièces valides du même fichier sont importées** · pièces importées en **brouillon**, numéro `VTE-…` à la suite · fichier entièrement refusé → « Aucune pièce n'a pu être placée dans un exercice ouvert » · dossier de démonstration inchangé : TVA nette **2 473 332** |
| Vérifications | `tsc` 0 erreur · `vitest` **483/483** (13 nouveaux) · build 12,02 s · `check:conflicts` propre |
| Reste | L'import ne lit que du texte délimité (un `.xlsx` doit être converti) ; l'écran ne propose pas encore de **prévisualisation** avant de valider le fichier. |

## P42 — L'import lit les classeurs, et se prévisualise (PR #57)
| Point | Détail |
|---|---|
| Symptôme | L'import de la P41 ne lisait que du texte délimité : un cabinet recevant `journal.xlsx` devait convertir à la main. Et l'écran écrivait **sans prévisualisation** : on découvrait les refus après coup. |
| Décision | Un seul lecteur (`parseEntriesGrid`) porte toutes les règles, le texte n'étant plus que « texte → grille » ; une seule extraction de feuille (`xlsxGrid.sheetToGrid`, l'ancienne copie de `liasse.ts` supprimée) ; et l'écran **analyse d'abord** avec ce lecteur, sans écrire, avant d'importer. |
| Livré | `xlsxGrid.ts` (`sheetToGrid`, `gridIsEmpty`, `readWorkbookGrid` avec `exceljs` en import dynamique) ; dates `Date` des cellules et montants numériques acceptés ; `importEntries(companyId, texte | grille)` ; modale d'import avec sélecteur de fichier `.csv/.txt/.tsv/.xlsx`, badge du fichier, **tableau de prévisualisation par pièce** (date, journal, lignes, débit, crédit, écart) et bouton « Importer N pièce(s) » ; 6 tests de plus. |
| Mesures | feuille 3 lignes (dates `Date`, montants numériques) → **1 pièce** équilibrée 1 180 000 / 1 180 000 · grille déséquilibrée de 100 → refus « déséquilibrée de 100.00 » · grille vide → refus « Fichier vide » · feuille vide → `gridIsEmpty` vrai, refus nommant la feuille · import par la **même action** que le texte (pièce `XL-001`, statut **brouillon**) · dossier de démonstration inchangé : TVA nette **2 473 332** |
| Vérifications | `tsc` 0 erreur · `vitest` **489/489** (6 nouveaux) · build 11,83 s · `check:conflicts` propre |
| Reste | La prévisualisation ne permet pas d'**éditer** une pièce refusée dans l'écran (il faut corriger le fichier ou le collage) ; l'import ne remplit pas les codes taxe ni les tiers. |

## P43 — Une seule liquidation d'IS dans tout le produit (PR #58)
| Point | Détail |
|---|---|
| Symptôme | `liasse.ts` refaisait la liquidation d'IS de son côté (27 %, minimum de perception, troncature) alors que `fiscalite.ts` portait la vraie : base arrondie au millier, réintégrations/déductions, **acomptes du 441** et **crédit de l'exercice précédent**. La liasse ignorait le crédit antérieur et le moindre écart d'arrondi pouvait faire lire deux « impôts dus » différents pour le même exercice — le défaut corrigé côté déclaration par les P36/P51, resté intact dans le moteur de liasse. |
| Décision | **Une seule liquidation** : `computeLiquidationIS` conserve son nom et la forme du classeur (H12/H14/H15/H29/H30) mais **délègue** à `computeIsFiscal`. `roundDown` local supprimé au profit de celui de `fiscalite.ts` ; `EMPTY_FISCAL_BASE` exporté ; 4ᵉ paramètre optionnel `creditAnterieur`. |
| Livré | `computeLiquidationIS` délégante (+ `creditAnterieur`), `EMPTY_FISCAL_BASE`, import unique de `roundDown`, `liasseLiquidation.test.ts` (9 tests). |
| Mesures | démonstration : minimum 201 900, IS calculé 0, acomptes 520 000, reste 0, crédit **318 100** · CA 1 800 000 → forfait 20 000, CA 2 000 000 → forfait, CA 2 000 001 → 1 % · résultat 879 805 → base 879 000 → IS **237 330** · crédit antérieur 318 100 + acomptes 100 000 → reste 0, crédit **216 200** conservé · reste jamais négatif · exercice à zéro → minimum 20 000 dû · `computeResultatFiscal` −479 805 + 120 000 − 40 000 → net −399 805 → arrondi **−399 000** · déficits 500 000 − 300 000 → **200 000** · DP inchangé |
| Vérifications | `tsc` 0 erreur · `vitest` **498/498** (45 fichiers, 9 nouveaux) · build 12,55 s · `check:conflicts` propre · dossier de démonstration inchangé (IS dû 201 900, TVA nette 2 473 332) |
| Reste | Pas de **feuille « Liquidation »** dans le classeur exporté ; les acomptes ne sont pas relus du 441 par la liasse (transmis par l'appelant). |

## P44 — La liquidation entre dans la liasse (PR #59)
| Point | Détail |
|---|---|
| Symptôme | Après la P43, la liasse et la page Fiscalité calculaient le même impôt — mais la liasse exportée n'en montrait **rien** : ni impôt dû, ni reste à payer, ni crédit reportable, et les **acomptes du 441** n'étaient jamais relus (aucun appelant ne les transmettait). |
| Décision | Un module `liasseLiquidation.ts` transforme une balance en **lignes de classeur référencées** (CA, RC, D49/D50/D51, H12/H14/H15, H18, H20, H29/H30), sans refaire aucun calcul : tout vient de `computeIsFiscal`. Une feuille « Liquidation » est ajoutée au classeur avec **deux contrôles à zéro** ; `exportLiasseXlsx` est scindée en `buildLiasseWorkbook` (testable) + export ; l'écran Liasse affiche la carte correspondante et lit le crédit N-1 dans la déclaration IS. |
| Livré | `src/lib/liasseLiquidation.ts` (`balanceToMoves`, `buildLiasseLiquidation`, `LiquidationLine`) ; `buildLiasseWorkbook` + feuille « Liquidation » ; carte « Liquidation de l'IS » sur la page Liasse (crédit antérieur imputé affiché) ; `liasseLiquidationSheet.test.ts` (10 tests). |
| Mesures | démonstration : résumé −479 805, minimum **201 900**, IS calculé 0, dû **201 900**, reste **0**, crédit **318 100** · crédit N-1 318 100 imputé → crédit reportable **636 200** · réintégration 700 000 → base **220 000**, IS **59 400**, dû **201 900** (minimum supérieur) · balance vide → feuille qui **écrit le refus** · 441 répété → agrégé 300 000 + 220 000 = **520 000** · classeur produit : `H15` 201 900, `H29` 0, `H30` 318 100, **deux contrôles à 0** · autres feuilles intactes |
| Vérifications | `tsc` 0 erreur · `vitest` **508/508** (46 fichiers, 10 nouveaux) · build 11,77 s · `check:conflicts` propre · dossier de démonstration inchangé (IS dû 201 900, TVA nette 2 473 332) |
| Reste | Les réintégrations/déductions ne sont pas relues automatiquement par l'export (API prête, écran non branché) ; ni déficits reportables ni acomptes antérieurs hors solde 441 dans la feuille. |

## P45 — Les retraitements fiscaux entrent dans la liasse (PR #60)
| Point | Détail |
|---|---|
| Symptôme | La déclaration IS lisait `taxAdjustments` (via `fiscalAdjustmentsFor`, privée dans `actions.ts`), la feuille « Liquidation » de la liasse n'en lisait rien : une réintégration de 700 000 modifiait la base de la déclaration **sans** modifier celle du classeur. Même défaut que la P43, mais sur les données d'entrée et non sur la formule. |
| Décision | Une seule lecture, `fiscalite.adjustmentsForExercise(list, exercise)` (filtre exercice + borne à zéro partagés) ; `fiscalAdjustmentsFor` y **délègue** ; l'écran Liasse la calcule une fois et la transmet à la carte **et** à `exportLiasseXlsx` ; la carte affiche résultat comptable, réintégrations et déductions quand ils existent. |
| Livré | `adjustmentsForExercise` (exportée) ; `fiscalAdjustmentsFor` délégante ; branchement `db.taxAdjustments` → liquidation de la liasse ; carte enrichie ; `liasseRetraitements.test.ts` (6 tests). |
| Mesures | liste 2026 → réintégrations **700 000**, déductions **50 000** (2025 ignoré) · 2025 → 149 000 / 0 · montant négatif −80 000 → **0** · exercice vierge → `EMPTY_ADJUSTMENTS` · feuille : base **170 000** (au lieu de −479 000), IS **45 900**, dû **201 900** (minimum supérieur) · réintégration 3 000 000 → base **2 520 000**, IS et dû **680 400**, reste **160 400** · égalité exacte avec `computeIsFiscal` et `computeLiquidationIS` |
| Vérifications | `tsc` 0 erreur · `vitest` **514/514** (47 fichiers, 6 nouveaux) · build 11,72 s · `check:conflicts` propre · dossier de démonstration inchangé (IS dû 201 900, TVA nette 2 473 332) |
| Reste | Ni déficits reportables ni acomptes antérieurs hors solde 441 dans la feuille ; les charges non justifiées n'ont aucun compte dédié. |

## P46 — Le déficit fiscal n'est plus perdu (PR #61)
| Point | Détail |
|---|---|
| Symptôme | `generateIsDeclaration` stockait `base: Math.max(0, resultatFiscalArrondi)` et **rien d'autre** : sur le dossier de démonstration (résultat −479 000), le déficit disparaissait. L'exercice suivant repartait d'une base pleine et un bénéfice de 2 520 000 était imposé en entier au lieu de 2 041 000. `computeResultatFiscal` savait consommer des déficits, aucun appelant ne les transportait. |
| Décision | Le résultat fiscal devient **signé** dans la déclaration (`resultatFiscal`, + `deficitImpute`, `deficitsReportables`), `base` restant la base imposable bornée à zéro. Le chaînage vit dans `computeIsFiscal` : `deficitsReportablesAt` **recalcule** les reports d'année en année (un déficit s'ajoute, se consomme au plus par les bénéfices, le surplus reste reportable) ; l'imputation se fait **après** les retraitements. Déclaration et liasse lisent la même chaîne ; la liasse porte les lignes `D52`/`D53`, la déclaration deux lignes de breakdown stables. |
| Livré | `deficitsReportablesAt`, `IsOptions.deficitsReportables`, champs `deficitImpute`/`deficitRestant`/`deficitsReportables` dans `IsComputation` ; `TaxDeclaration.resultatFiscal/deficitImpute/deficitsReportables` ; `IS_LABEL_DEFICIT_IMPUTE/RESTANT` ; lignes `D52`/`D53` de la feuille Liquidation ; écran Liasse et carte « Liquidation » enrichis ; `deficitsFiscaux.test.ts` (14 tests). |
| Mesures | chaîne 2023 −1 000 000 / 2024 +400 000 / 2025 −200 000 → report 2026 **800 000** (2025 : 600 000, 2024 : 1 000 000) · −500 000 puis +900 000 → **0** · libellé illisible → ignoré · base 2 520 195, déficit 2 000 000 → base **520 000**, IS **140 400**, restant 0 · exercice déficitaire → imputé **0**, déficit intact, minimum **201 900** dû · déficit 1 000 000 > bénéfice 300 000 → imputé 300 000, restant **700 000**, IS 0 · retraitements avant imputation (520 195) · seed : 2026 `resultatFiscal` **−479 000**, `base` 0 → 2027 report **479 000** relu, imputé 0 |
| Vérifications | `tsc` 0 erreur · `vitest` **528/528** (48 fichiers, 14 nouveaux) · build 12,22 s · `check:conflicts` propre · dossier de démonstration inchangé (IS dû 201 900, crédit 318 100, TVA nette 2 473 332) |
| Reste | Pas de limite d'ancienneté du report déficitaire (à confirmer) ; déficits cumulés, non détaillés par exercice d'origine à l'écran. |

## P47 — La déclaration TVA porte enfin sur sa période (PR #62)
| Point | Détail |
|---|---|
| Symptôme | `generateTvaDeclaration(companyId, period)` ne se servait de la période que pour le **libellé** et l'échéance : `computeTax` et `ventilateVat` recevaient **toutes** les écritures du dossier. Une déclaration « novembre 2026 » déclarait donc les douze mois (**2 473 332**), décembre re-déclarait la même TVA, et l'écran « TVA du mois » affichait un chiffre annuel. |
| Décision | Une période = des écritures : `entriesForMonth(entries, year, month)` dans `periods.ts`, utilisé par la déclaration **et** par l'écran. Un mois vide produit une déclaration « néant » explicitement décrite ; l'audit dit le nombre d'écritures de la période ; l'écran Fiscalité reçoit un sélecteur de mois qui pilote carte, grille, ventilation et boutons. |
| Livré | `entriesForMonth` ; `generateTvaDeclaration` filtrée (+ ligne « Aucune écriture comptabilisée sur … ») ; sélecteur de mois et libellés datés sur la page Fiscalité (carte TVA, grille, génération) ; `tvaPeriode.test.ts` (9 tests) ; deux tests antérieurs réécrits parce qu'ils verrouillaient le défaut (`declarations.test.ts`, chaîne de `creditTva.test.ts`). |
| Mesures | douze déclarations → somme **2 473 332** exactement · janvier **274 686** (base 2 290 000) · mars créditeur 0 à payer / crédit **339 847** · avril impute 339 847, crédit **107 635** · mai 2031 → déclaration nulle avec la ligne d'absence d'écriture · bornes du filtre : 31/01 et 01/01 dans janvier, 31/12/2025 exclu · écran = déclaration (montant et base) · audit « écriture(s) de la période » |
| Vérifications | `tsc` 0 erreur · `vitest` **537/537** (49 fichiers, 9 nouveaux) · build 8,89 s · `check:conflicts` propre · TVA annuelle du dossier inchangée (2 473 332), désormais décomposable en douze déclarations |
| Reste | Pas de **périodicité trimestrielle** ; le filtre lit la date comptable sans revérifier l'appartenance à une période ouverte. |

## P48 — La TVA trimestrielle, décidée par le dossier (PR #63)
| Point | Détail |
|---|---|
| Symptôme | La périodicité TVA restait une convention implicite : `generateTvaDeclaration` ne connaissait que des mois, `Company` ne portait aucun champ, `resolveTvaPeriode` n'existait pas. Un contribuable trimestriel devait déposer douze déclarations ou fabriquer la sienne hors du produit. |
| Décision | La périodicité devient une **donnée du dossier** (`Company.tvaPeriodicity`, défaut mensuelle) posée par `setCompanyTvaPeriodicite` (valeur inconnue refusée, changement audité `COMPANY_TVA_PERIODICITE`). Une seule résolution `resolveTvaPeriode` donne libellé, période précédente, échéance légale et mois couverts ; `entriesForQuarter` borne le trimestre ; le crédit se relit **par libellé** (`tvaCreditDePeriode`), qu'il soit mensuel ou trimestriel ; l'écran Fiscalité choisit périodicité **et** période. |
| Livré | `tvaPeriodicity` sur `Company` ; `TvaPeriodicite`, `TvaPeriode`, `resolveTvaPeriode`, `tvaQuarterLabel`, `tvaCreditDePeriode`, `setCompanyTvaPeriodicite` ; `quarterOf` et `entriesForQuarter` dans `periods.ts` ; `generateTvaDeclaration` paramétrée par la périodicité ; sélecteurs mensuel/trimestriel sur la page Fiscalité ; `tvaTrimestre.test.ts` (12 tests). |
| Mesures | quatre trimestres : **T1 152 225 · T2 707 857 · T3 597 733 · T4 1 015 517** → somme **2 473 332** · T1 base **5 230 000** (trois mois), échéance **15/04** · T1 créditeur → T2 impute exactement le crédit et reporte le reste · T2 2031 vide → déclaration nulle avec la ligne d'absence d'écriture · T1 2026 précédée de **T4 2025** (changement d'année) · trimestre déduit du mois (juillet → T3) · dossier mensuel inchangé (janvier 2026, échéance reportée au 16/02 car le 15 est un dimanche) · setter : audit « mensuelle → trimestrielle », `annuelle` refusé |
| Vérifications | `tsc` 0 erreur · `vitest` **549/549** (50 fichiers, 12 nouveaux) · build 8,86 s · `check:conflicts` propre · TVA annuelle du dossier inchangée (2 473 332), décomposable en 12 mois **ou** 4 trimestres |
| Reste | Les **obligations** ne suivent pas la périodicité du dossier ; aucune bascule automatique selon le CA ; le breakdown trimestriel ne détaille pas les trois mois. |

## P49 — Le calendrier suit la périodicité TVA du dossier (PR #64)
| Point | Détail |
|---|---|
| Symptôme | Après la P48, la déclaration TVA suivait la périodicité du dossier mais le **calendrier** servait toujours le catalogue : `TVA_MENSUELLE` produisait douze échéances pour tout le monde. Un dossier trimestriel voyait onze échéances inexistantes, et son échéance réelle (15 du mois suivant chaque trimestre) n'apparaissait nulle part. |
| Décision | Le catalogue reste la règle, le dossier décide de l'application : `GenerationOptions.tvaPeriodicite` (défaut mensuelle) et `adaptObligationTva(def, periodicite)` transforment les codes **TVA_*** en obligations trimestrielles (libellé « Déclaration TVA trimestrielle », description expliquant l'origine) **sans jamais modifier la définition du catalogue**. L'écran Obligations passe `company.tvaPeriodicity`. |
| Livré | `TvaPeriodiciteDossier`, `adaptObligationTva`, option `tvaPeriodicite` dans `generateObligationInstances` ; branchement sur la page Obligations ; `obligationsTvaPeriodicite.test.ts` (9 tests). |
| Mesures | mensuel → **≥ 20** échéances TVA/an · trimestriel → **8** (deux obligations TVA × 4 trimestres), toutes en `T1 2026` · échéances `2026-01-15` (T4 2025), `2026-04-15`, `2026-07-15`, `2026-10-15` = `computeQuarterlyDueDate` · aucun libellé « mensuelle » restant · CNSS identique dans les deux modes · aucun doublon d'identifiant · T1/T2/T3 : même libellé **et** même échéance que `resolveTvaPeriode` · catalogue intact (`tva.periodicity` reste `monthly`) · dossier non assujetti : aucune TVA |
| Vérifications | `tsc` 0 erreur · `vitest` **558/558** (51 fichiers, 9 nouveaux) · build 9,24 s · `check:conflicts` propre · dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900) |
| Reste | Les échéances déjà générées ne sont pas recalculées rétroactivement ; pas de bascule automatique selon le CA (seuil à confirmer) ; `TVA_TIERS` garde son libellé d'origine. |

## P50 — Les déclarations contre les moteurs : contrôles fiscaux (PR #65)
| Point | Détail |
|---|---|
| Symptôme | Les contrôles croisés comparaient la comptabilité à la paie, à la TVA calculée et aux états financiers, mais **aucun** ne relisait les déclarations déposées : une TVA déclarée **deux fois** sur la même période (bascule de périodicité, double clic), un mois porteur d'écritures **sans** déclaration, une déclaration IS qui ne dit pas le même impôt que la liasse ou qui n'impute pas le crédit/déficit antérieur restaient invisibles. |
| Décision | Un module `fiscalCoherence.ts` qui **ne calcule aucun impôt** : il relit les déclarations, les recompose avec les mêmes fonctions que la production (`computeTvaFiscal`, `deficitsReportablesAt`, liquidation de la liasse) et nomme chaque écart. Six contrôles : somme TVA, doublon de mois (libellés mensuels **et** trimestriels lus), mois manquant, chaîne du crédit IS, déficit stocké vs recalculé, déclaration IS vs liasse (impôt, crédit, base). Onglet « Contrôles fiscaux » sur l'écran Fiscalité. |
| Livré | `runFiscalChecks`, `summarizeFiscalChecks`, `monthsOfTvaLabel`, `yearOfTvaLabel`, types `FiscalCheck`/`FiscalCoherenceInput` ; onglet de contrôles avec attendu / constaté / écart signé / statut / phrase d'origine ; `fiscalCoherence.test.ts` (13 tests). |
| Mesures | « janvier 2026 » + « T1 2026 » → **critique**, janvier déclaré deux fois · janvier déclaré, février oublié → **avertissement**, « février » nommé · déclaré 120 000 vs recalcul 90 000 → **critique**, écart **+30 000** · TVA de décembre N-1 non comptée · crédit 318 100 non imputé → **critique** (attendu 318 100, constaté 0) · déficit stocké 900 000 vs chaînage 479 000 → **avertissement**, écart 421 000 · IS = liasse → trois contrôles **conformes** · liasse 250 000 vs déclaré 201 900 → **critique**, écart **−48 100** · aucune déclaration → « Aucune déclaration IS/TVA », rien n'est inventé · `ok + warnings + criticals = total` |
| Vérifications | `tsc` 0 erreur · `vitest` **571/571** (52 fichiers, 13 nouveaux) · build 9,07 s · `check:conflicts` propre · contraste : `text-slate-400` remplacé par `text-slate-500` (AA) · dossier de démonstration inchangé |
| Reste | Contrôles par exercice et par dossier (pas de vue cabinet) ; DAS/CNSS déclarées restent dans `crossCheck.ts` ; tolérance fixée à un franc, non paramétrable. |

## P51 — Vue cabinet et une seule fonction de contrôle fiscal (PR #66)
| Point | Détail |
|---|---|
| Symptôme | Les contrôles de la P50 vivaient **dans l'écran du dossier** : une vue cabinet aurait été une seconde implémentation du même contrôle. Et un dossier qui n'avait encore rien déposé ressortait « critique », ce qui est faux — l'absence de dépôt n'est pas une incohérence. |
| Décision | `fiscalChecksPourDossier` devient **l'unique entrée** : elle compose la liquidation de la liasse depuis la balance, lit crédit et déficit dans les déclarations, puis appelle `runFiscalChecks` ; l'écran Fiscalité et la vue cabinet passent toutes deux par elle (le code dupliqué a disparu de `Tax.tsx`). L'absence devient une **information** : `tva-somme`, `tva-manquant` sans déclaration, et un seul constat `is-liasse` au lieu de trois écarts quand l'IS n'est pas déclaré. `runCabinetFiscalChecks` classe les dossiers du plus grave au plus sain, affiché dans le Centre de conformité. |
| Livré | `DossierFiscalInput`, `fiscalChecksPourDossier`, `runCabinetFiscalChecks`, `DossierControle`, compteur `infos` dans la synthèse ; carte « Contrôles fiscaux — vue cabinet » (statuts, points à traiter, phrase sur l'absence ≠ écart) ; `cabinetFiscal.test.ts` (7 tests). |
| Mesures | dossier sans déclaration → `tva-somme`/`tva-manquant` en **information**, **0 critique** · déclaration d'exemple du seed (90 000) → **critique** : attendu 2 473 332, constaté 90 000 · exercice entièrement déclaré → `tva-somme` **conforme** et rapprochement liasse **conforme**, 0 critique · doublon janvier + T1 → **critique** nommé · IS non déclaré → `is-liasse-base` **absent**, constat informatif citant 201 900 · vue cabinet 2 dossiers → statuts **ordonnés**, doublon listé · dossier sans écriture → 0 critique, aucun rapprochement inventé |
| Vérifications | `tsc` 0 erreur · `vitest` **578/578** (53 fichiers, 7 nouveaux) · build 9,83 s · `check:conflicts` propre · chiffres du dossier de démonstration inchangés, son écart de déclaration désormais **visible** |
| Reste | La vue cabinet ne permet pas d'ouvrir un dossier depuis la ligne ; contrôles limités à TVA/IS et à l'exercice courant ; aucun suivi des écarts corrigés. |

## P52 — Le suivi des écarts fiscaux : constat → justifié / corrigé (PR #67)
| Point | Détail |
|---|---|
| Symptôme | Les contrôles P50/P51 rendaient les écarts **visibles** sans les rendre **traitables** : le cabinet n'avait que le support externe ou le silence. Un écart pourtant fondé (déclaration de démonstration du seed, tolérance documentée) restait « critique » à chaque ouverture, et la vue cabinet comptait à vie un dossier que le client avait corrigé. |
| Décision | Une décision se pose **à côté** du constat, jamais à sa place. `justifie` sort l'écart des critiques à traiter sans retoucher `expected`/`actual`/`diff` ; `corrige` ne vaut que si l'écart a **réellement disparu** — sinon il redevient critique avec `stale: true` (« Corrigé — écart persistant »). Note obligatoire (5 caractères), auteur, horodatage, une seule décision par (dossier, contrôle, exercice), trace d'audit scellée. |
| Livré | `FiscalCheckDecision` + `DBState.fiscalCheckDecisions` ; `DB_VERSION` 6 → 7 et clé dans `COLLECTION_KEYS` ; `applyDecisions`, `isCheckResolved`, `FiscalCheckDecisionView.stale`, compteur `traites` ; `decideFiscalCheck`, `resetFiscalCheckDecision`, `fiscalCheckDecisionsFor` ; colonne « Décision » (Justifier / Corriger / Revoir / Retirer) dans l'onglet Contrôles fiscaux ; colonne « Traités » dans la vue cabinet ; `fiscalCheckDecisions.test.ts` (12 tests). |
| Mesures | note de 3 espaces → **refusée**, 0 décision · note valide → 1 décision horodatée + audit `FISCAL_CHECK_DECISION` · `justifie` sur la déclaration de démonstration → montants **intacts** (attendu 2 473 332, constaté 90 000, écart −2 383 332), `traites` = **1**, critiques −1, statut encore `critical` · `corrige` sans correction → `stale: true`, `traites` = **0**, critiques **inchangés**, constaté toujours 90 000 · `corrige` après régénération des 12 déclarations → `tva-somme` **conforme**, `stale: false` · deux décisions → **une** ligne, la dernière gagne · retrait → `traites` 1 → **0** + audit `FISCAL_CHECK_DECISION_RESET` · décision de l'exercice N invisible sur N-1 · vue cabinet : point retiré des « points à traiter », « corrigé » non constaté → ligne et critiques **identiques** |
| Vérifications | `tsc` 0 erreur · `vitest` **590/590** (54 fichiers, 12 nouveaux) · build 9,42 s · `check:conflicts` propre · dossier de démonstration inchangé (actif = passif = 27 960 921, TVA 2 473 332, IS dû 201 900) |
| Reste | Pas de circuit de validation à deux niveaux ; pas d'expiration automatique d'une justification ; contrôles toujours limités à TVA/IS et à l'exercice choisi. |

## P53 — Une seule composition de la liquidation, pour les trois écrans (PR #68)
| Point | Détail |
|---|---|
| Symptôme | Trois écrans exportent la liasse ; **deux** composaient les options de liquidation chacun de leur côté et le troisième pas du tout. La page Liasse et les contrôles fiscaux recopiaient crédit N-1 / retraitements / déficits ; l'atelier d'états appelait `exportLiasseXlsx` **sans** options. Même balance, deux feuilles « Liquidation » : IS dû identique, crédit reportable qui variait de 318 100. |
| Décision | La composition devient une fonction unique dans le module qui possède déjà la liquidation : `liquidationOptionsDossier` (crédit de la déclaration IS « Exercice N-1 » seulement, réintégrations/déductions de l'exercice, chaînage `deficitsReportablesAt`) et `liquidationDossier` (`buildLiasseLiquidation` + ces options). Page Liasse, contrôles fiscaux et atelier d'états passent tous par là ; les 3 `useMemo` et les 6 lignes recopiées ont disparu. |
| Livré | `DossierLiquidationContext`, `liquidationOptionsDossier`, `liquidationDossier` ; `Liasse.tsx` (une source d'options pour l'affichage **et** l'export) ; `fiscalCoherence.ts` (composition locale supprimée) ; `StatementsWorkshop.tsx` (liquidation passée à `exportLiasseXlsx`) ; `liquidationDossier.test.ts` (9 tests). |
| Mesures | crédit lu dans `Exercice N-1` → **318 100** ; crédit d'un exercice N-2 → **ignoré** (0) ; réintégration 700 000 de l'exercice retenue, celle de N-1 ignorée → résultat fiscal **220 000**, IS calculé **59 400**, IS dû **201 900** ; déficit de −900 000 → reportable 900 000, imputé **0**, restant 900 000, minimum de perception 201 900 ; dossier vierge → `liquidationDossier` **≡** `buildLiasseLiquidation` ; feuille avec composition → H15 **201 900**, H20 **318 100**, H30 **636 200** ; sans composition → H20 **0**, H30 **318 100** (écart mesuré **318 100**) ; page Liasse vs atelier, même balance → cellules **identiques** |
| Vérifications | `tsc` 0 erreur · `vitest` **599/599** (55 fichiers, 9 nouveaux) · build 9,85 s · `check:conflicts` propre · dossier de démonstration inchangé (27 960 921 = 27 960 921, IS dû 201 900, TVA 2 473 332) |
| Reste | La feuille « Résultat fiscal » du classeur ne détaille pas encore les retraitements (seule la ligne D49 les porte) ; pas de saisie manuelle du crédit N-1 dans l'atelier. |

## P54 — Une déclaration TVA trimestrielle dit ses trois mois (PR #69)
| Point | Détail |
|---|---|
| Symptôme | Depuis la P48, un dossier trimestriel dépose `T1 2026` sous forme d'un agrégat muet : base 5 230 000, TVA 605 700, sans les trois mois. Devant l'administration la déclaration ne s'explique pas, le client ne peut pas la rapprocher de ses mois, et une erreur sur un seul mois disparaît dans la somme (le contrôle `tva-somme` compare aussi des totaux trimestriels). |
| Décision | Pour une période trimestrielle, le `breakdown` porte `Base HT — janvier 2026` et `TVA nette — janvier 2026` pour chacun des trois mois, **avant** la ventilation par taux, puis une ligne `Contrôle trimestre : Σ TVA nette des mois − TVA nette du trimestre` qui doit valoir 0. Chaque mois passe par le **même moteur** (`computeTax` → `computeTvaFiscal`) sur ses propres écritures, sans crédit antérieur (le crédit s'impute une fois, au trimestre). L'écran Fiscalité déplie enfin le détail d'une déclaration. |
| Livré | `generateTvaDeclaration` : `detailMois`, `lignesMois`, `ligneControle` ; `Tax.tsx` : bouton « Détail » / « Masquer » par déclaration, contrôle à zéro en vert ; `tvaTrimestreDetail.test.ts` (6 tests). |
| Mesures | janvier / février / mars → base **2 290 000 / 1 430 000 / 1 510 000**, TVA nette janvier **274 686** (collectée 412 200 − déductible réelle 137 514) ; Σ nets mensuels **=** net du trimestre ; ligne de contrôle **0** ; Σ bases = `base` de la déclaration (**5 230 000**) ; quatre trimestres → **2 473 332** (inchangé, détail compris) ; achat de 10 000 000 en mars → TVA nette de mars **< −1 500 000**, contrôle **0**, trimestre **créditeur** (à reverser 0) ; déclaration mensuelle → **aucune** ligne de mois |
| Vérifications | `tsc` 0 erreur · `vitest` **605/605** (56 fichiers, 6 nouveaux) · build 9,66 s · `check:conflicts` propre · dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900) |
| Reste | Les déclarations déjà générées gardent leur breakdown figé (voulu) ; pas de détail par journal ni par jour ; l'IS n'a pas d'équivalent (période = exercice). |

## P55 — La déclaration IS porte sur son exercice (PR #70)
| Point | Détail |
|---|---|
| Symptôme | `generateIsDeclaration` filtrait les retraitements par exercice mais **pas les écritures** : `db.entries` = tout l'historique. Le dossier de démonstration (102 écritures en 2026) produisait une déclaration **Exercice 2025** avec le résultat de 2026 (−479 000), les acomptes de 2026 (520 000) et son CA (20 190 000). L'écran Fiscalité faisait de même : exercice choisi pour les retraitements, IS calculé sur tout l'historique. Deux tests s'appuyaient sur ce cumul. |
| Décision | Une seule définition de l'exercice — `entriesForExercise` (année **exacte**, 4 chiffres) dans `periods.ts` — qui remplace le filtre recopié des contrôles fiscaux, borne la déclaration IS et l'écran. Une déclaration sur un exercice **vide** est **refusée** avec son motif (« Aucun montant n'est inventé ») au lieu de reprendre un autre exercice ou d'appliquer le forfait du minimum de perception sur un CA inexistant ; l'écran affiche un bandeau ; l'audit dit « sur N écriture(s) de l'exercice ». |
| Livré | `entriesForExercise` ; `generateIsDeclaration` bornée + refus explicite ; `Tax.tsx` (IS sur l'exercice, bandeau) ; `fiscalCoherence.ts` sur la définition unique ; `isExercice.test.ts` (6 tests) ; `declarations.test.ts` et `deficitsFiscaux.test.ts` réécrits sur des exercices réellement séparés. |
| Mesures | déclaration 2025 sur dossier tenu en 2026 → **refusée** (« Aucune écriture sur l'exercice 2025 »), aucune déclaration créée · filtre : `« 2026 »` → 1 écriture sur 2, `« 202 »` → **0** · 2026 inchangé (résultat fiscal −479 000, reste 0, crédit **318 100**) · 2025 avec une vente de 10 000 000 → produits **10 000 000** (au lieu de 30 190 000), IS dû **2 700 000**, acomptes **0**, reste **2 700 000** · N+1 réel : déficit imputé **479 000**, résultat fiscal **2 521 000**, IS dû **680 670**, crédit N imputé → reste **362 570** · audit « sur 1 écriture(s) de l'exercice » · exercice vide à l'écran : forfait **20 000** affiché, déclaration refusée |
| Vérifications | `tsc` 0 erreur · `vitest` **611/611** (57 fichiers, 6 nouveaux) · build 9,25 s · `check:conflicts` propre · dossier de démonstration inchangé (IS dû 201 900, crédit 318 100, TVA 2 473 332) |
| Reste | Exercice toujours identifié par son année de rattachement (exercice décalé juillet → juin non modélisé) ; pas de déclaration « néant » explicite. |

## P56 — L'exercice du dossier, et une ligne cabinet qui ouvre le dossier (PR #71)
| Point | Détail |
|---|---|
| Symptôme | La vue cabinet contrôlait **tous** les dossiers sur `new Date().getFullYear()` : un dossier dont l'exercice ouvert est 2025 était contrôlé sur un exercice vide, sans que rien ne le dise. L'écran Fiscalité démarrait sur la même année civile et ne proposait que `année − 1 / année / année + 1`. Enfin la ligne cabinet était du texte : pour traiter un écart il fallait retrouver le dossier puis son onglet à la main. |
| Décision | `exerciceOuvert(fiscalYears, companyId, today)` : l'exercice **ouvert** qui contient le jour, sinon le plus récent des ouverts, sinon l'année du jour (un exercice clos n'est jamais choisi, celui d'un autre dossier jamais emprunté). La vue cabinet calcule un exercice **par dossier** et l'affiche ; l'écran Fiscalité démarre dessus et liste les exercices réels du dossier ; le nom du dossier devient un lien qui pose le scope et ouvre `/app/fiscalite?onglet=controles` (onglet lu dans l'URL). |
| Livré | `exerciceOuvert` ; `Financials.tsx` (colonne « Exercice », nom cliquable, sous-titre corrigé) ; `Tax.tsx` (exercice par défaut + sélecteur réel + onglet initial) ; `exerciceOuvert.test.ts` (8 tests). |
| Mesures | exercices 2025/2026/2027 ouverts → **2026** · aucun ne contient le jour → **2025** · 2026 clos + 2025 ouvert → **2025** · exercices d'un autre dossier → **ignorés** · dossier sans exercice → année du jour · contrôle sur l'exercice courant → `tva-somme` **critique** (constaté 90 000) · sur l'exercice précédent → **info**, 0 critique · vue cabinet 2 dossiers → chacun jugé sur ses données (0 critique pour le dossier sans écriture) |
| Vérifications | `tsc` 0 erreur · `vitest` **619/619** (58 fichiers, 8 nouveaux) · build 9,10 s · `check:conflicts` propre · dossier de démonstration inchangé |
| Reste | Exercice toujours identifié par son année de rattachement (décalage juillet → juin non modélisé) ; l'exercice choisi dans le dossier n'est pas mémorisé dans l'URL. |

## P57 — L'écran Fiscalité calcule l'IS avec la chaîne complète (PR #72)
| Point | Détail |
|---|---|
| Symptôme | `computeTax("IS", entriesExercice, rules, { adjustments })` : l'écran passait les retraitements mais **ni le crédit de l'exercice précédent, ni les déficits reportables**, que la déclaration IS et la liasse appliquent toutes les deux. Sur un dossier bénéficiaire (vente de 5 000 000) ayant une perte antérieure de 900 000, l'écran affichait **1 220 400** d'impôt dû là où la déclaration et la liasse disent **977 400** : **243 000** d'écart (27 % × 900 000) pour le même impôt, le même exercice. |
| Décision | L'écran ne compose plus ses entrées : il appelle `liquidationOptionsDossier` (P53) — crédit N-1, retraitements de l'exercice, chaînage des déficits — et passe **les trois** au moteur. Les déclarations du dossier sont lues une seule fois (`useMemo`) et servent à l'IS, aux contrôles fiscaux et à l'onglet des déclarations. |
| Livré | `Tax.tsx` : `optionsIs`, `declarationsSociete` unique, IS avec crédit + déficits ; `isEcranCoherent.test.ts` (5 tests : écran = déclaration = liasse). |
| Mesures | écran **sans** chaîne : impôt dû **1 220 400** · avec : **977 400**, déficit imputé **900 000** · écart **243 000** · déclaration : impôt dû **977 400**, résultat fiscal **3 620 000** · liasse : impôt dû **977 400**, déficit imputé **900 000** · crédit antérieur **318 100** imputé · reste à payer **139 300** (977 400 − 520 000 − 318 100) identique aux trois endroits · crédit reportable identique · réintégration de 200 000 → **1 031 400** (+**54 000**), liasse alignée, jamais comptée deux fois |
| Vérifications | `tsc` 0 erreur · `vitest` **624/624** (59 fichiers, 5 nouveaux) · build 10,33 s · `check:conflicts` propre · dossier de démonstration inchangé |
| Reste | L'écran n'affiche pas la feuille « Liquidation » complète (réf. GUDEF) : les montants sont communs, la présentation diffère ; pas de comparatif N / N-1. |

## P58 — Un exercice qui n'est pas l'année civile (PR #73)
| Point | Détail |
|---|---|
| Symptôme | L'exercice est une donnée (`startDate` → `endDate`) mais tout le calcul le réduisait à un préfixe `AAAA` : `entriesForExercise`, la couverture TVA (`yearOfTvaLabel`) et la déclaration IS. Sur un exercice 2025-07-01 → 2026-06-30, le contrôle TVA voyait 6 déclarations sur 12 et recalculait sur les mauvaises écritures : **écart de −1 620 000 inventé** (360 000 déclarés contre 1 980 000 recalculés) là où les bornes donnent **900 000 = 900 000, conforme**. La déclaration IS affichait 11 000 000 de produits au lieu de **5 000 000**. |
| Décision | La clef d'exercice reste l'année de **début** (`anneeExercice`, convention de `exerciceOuvert` et des libellés `Exercice 2025`) ; les **écritures** sont bornées par les dates (`entriesDeExercice`, bornes incluses) ; les **mois de TVA** se lisent sur les bornes (`exerciseMonths`, couverture en clefs `AAAA-MM`) ; le **libellé** suit (« Exercice 2025-2026 »), et un mois manquant est nommé avec son année dès que l'exercice enjambe deux années civiles. L'audit de la déclaration IS nomme les bornes. |
| Livré | `periods.ts` : `anneeExercice`, `libelleExercice`, `exerciceDe`, `exerciceDeDate`, `entriesDeExercice` · `fiscalCoherence.ts` : `exerciseMonths`, `bornes` dans les deux entrées, couverture TVA par clefs, libellés datés · `actions.ts` : IS bornée + audit des bornes · `Tax.tsx` (écritures, contrôles, sélecteur) · `Financials.tsx` (bornes par dossier) · `exerciceDecale.test.ts` (8 tests). |
| Mesures | exercice 2025-07-01 → 2026-06-30 : écritures retenues **2025-08-10** et **2026-03-15** seulement · `exerciseMonths` **12** mois 2025-07 → 2026-06 · IS : produits **5 000 000**, IS dû **1 350 000**, audit « (2025-07-01 → 2026-06-30) » · TVA avec bornes : déclaré **900 000** = recalculé **900 000**, couverture ok · sans bornes : **360 000** vs **1 980 000**, écart **−1 620 000**, critique · mois manquant nommé **« mars 2026 »** · doublon `T2 2026` + `mai 2026` → critique « mai 2026 » |
| Vérifications | `tsc` 0 erreur · `vitest` **632/632** (60 fichiers, 8 nouveaux — les 624 tests antérieurs passent sans retouche) · build 9,82 s · `check:conflicts` propre · dossier de démonstration calendaire inchangé (IS dû 201 900, TVA 2 473 332) |
| Reste | Échéances et liasse imprimée restent sur le mois civil et les deux balances importées ; un exercice clos reste contrôlable en lecture. |

## P59 — La TVA peut être juste et la base fausse (PR #74)
| Point | Détail |
|---|---|
| Symptôme | Les contrôles P50 comparaient des **montants** (`tva-somme`), jamais la **ventilation par taux**. Une déclaration dont la base 9 % devient 18 % (200 000 déplacés) laisse le total de 207 000 intact : aucun contrôle ne voyait la fausse répartition, ni la tranche entièrement absente. Or c'est la base que l'administration rapproche. |
| Décision | Nouveau contrôle `tva-ventilation` : relecture des lignes `Base HT …` des déclarations TVA de l'exercice, bases attendues recalculées par `ventilateVat` (la même fonction que l'écran et la déclaration) sur les écritures des **seules périodes déclarées**, écart nommé par tranche, **statut piloté par les tranches et non par le total** (une répartition fausse à total juste est critique), **information** quand la déclaration ne ventile pas ou qu'il n'y a aucune déclaration. |
| Livré | `fiscalCoherence.ts` : bloc `tva-ventilation` (branchement gratuit dans l'onglet Fiscalité **et** la vue cabinet, même fonction) ; `tvaVentilationControle.test.ts` (6 tests). |
| Mesures | scénario 1 000 000 @18 % + 300 000 @9 % → TVA **207 000** · déclaration correcte : **ok**, 1 300 000 = 1 300 000 · base déplacée de **200 000** (9 → 18 %), montants intacts : **critique**, écart total **0**, « Taux 18 % déclaré 1200000 / ventilé 1000000 (+200000) », « Taux 9 % déclaré 100000 / ventilé 300000 (-200000) », `tva-somme` toujours **ok** · tranche 9 % supprimée : **critique**, écart **−300 000** · déclaration sans ligne de ventilation : **info** · aucune déclaration : **info** · vente d'avril non déclarée : **non comptée** (1 300 000, pas 6 300 000) |
| Vérifications | `tsc` 0 erreur · `vitest` **638/638** (61 fichiers, 6 nouveaux ; les 632 antérieurs passent sans retouche) · build 9,52 s · `check:conflicts` propre · dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900) |
| Reste | Pas de contrôle du **montant** de TVA par taux (couvert par `tva-somme`) ; pas de rapprochement avec les cadres officiels A/B ; un taux nouveau doit être déclaré côté ventilation et paramètres. |

## P60 — Aucun écran n'est muet devant un dossier vide (PR #75)
| Point | Détail |
|---|---|
| Symptôme | `emptyStates.ts` déclare sept écrans et leurs prérequis, mais **trois** s'en servaient (`ecritures`, `liasse`, `fiscalite`). Les quatre autres affichaient un vide muet : états financiers (« 0 produit · 0 charge »), paie (« Aucun employé »), banque (« Aucune transaction »), notes annexes (« Importez une balance N »). |
| Décision | Brancher les quatre sur `missingFor`, sans dupliquer la logique : bandeau ambre en tête des **comptes annuels** quand le dossier n'a aucune écriture ; **paie** et **banque** : l'état vide porte une description (pourquoi il n'y a rien) et la suite (`next` : message, lien, bouton) ; **notes annexes** : même branchement sur « Importez une balance N ». Dossier complet → `missingFor` rend `null`, aucun conseil parasite. |
| Livré | `Operations.tsx` (Banque, Paie) ; `Financials.tsx` (bandeau états) ; `Liasse.tsx` (notes) ; `ecransMuets.test.ts` (7 tests, dont un garde-fou qui lit les 23 fichiers de `src/pages`). |
| Mesures | écrans du catalogue sans `missingFor` → **0** · dossier de démonstration : **0** étape en attente, `missingFor` **null** sur les 7 écrans · états sans écriture → nomme « les comptes annuels », étape **`ecritures`**, lien et libellé non vides · paie/banque sans NIF → étape **`entreprise`**, lien en `/app…` · notes : prérequis **entreprise + exercice** seulement · `ecritures`/`liasse`/`fiscalite` restent branchés |
| Vérifications | `tsc` 0 erreur · `vitest` **645/645** (62 fichiers, 7 nouveaux) · build 10,56 s · `check:conflicts` propre · dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900) |
| Reste | Le parcours reste à six étapes (aucune étape créée) ; les écrans documents / demandes / missions restent hors catalogue (pas de prérequis de production comptable) ; le bandeau n'est pas mémorisé comme « fermé ». |

## P61 — Une périodicité TVA qui ne colle plus au chiffre d'affaires (PR #76)
| Point | Détail |
|---|---|
| Symptôme | La périodicité TVA est une donnée du dossier (P48) suivie par le calendrier (P49), mais jamais confrontée à l'activité : un dossier trimestriel dont le CA a dépassé le seuil continue de déposer quatre fois par an, et rien ne le signale. |
| Décision | `recommanderPeriodiciteTva` compare le CA de l'exercice borné au seuil : trimestrielle au-dessus → `passer_mensuelle` (ferme) ; mensuelle en dessous → `verifier_trimestrielle` (question de cabinet, non bloquante) ; sinon silence. Fonction **pure** : aucune bascule automatique, la seule écriture reste l'action auditée `setCompanyTvaPeriodicite`. Le seuil (50 000 000 FCFA) est **paramétrable et non vérifié**, et le message le dit. Borne incluse : CA = seuil → conforme. |
| Livré | `tvaPeriodicite.ts` ; `Tax.tsx` (bandeau rouge + bouton « Passer en mensuelle » / bandeau bleu informatif, CA = `fiscalBaseFromMoves` des écritures de l'exercice) ; `tvaPeriodiciteRecommandation.test.ts` (8 tests, dont « ne modifie jamais le dossier »). |
| Mesures | CA 60 000 000 en trimestriel → `passer_mensuelle`, écart **+10 000 000** · CA 20 190 000 en trimestriel → conforme, `null` · mensuel à 60 000 000 → conforme, `null` · mensuel à 20 190 000 → `verifier_trimestrielle` · CA **= seuil** → conforme, écart **0** · seuil à 10 000 000 → écart **+10 190 000** · démonstration : CA **20 190 000**, bandeau bleu « peut-être ouverte » · audit « mensuelle → trimestrielle » intact |
| Vérifications | `tsc` 0 erreur · `vitest` **653/653** (63 fichiers, 8 nouveaux ; les 645 antérieurs passent sans retouche) · build 9,71 s · `check:conflicts` propre · dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Le seuil **n'est pas vérifié** (valeur de travail, à confirmer CGI/OTR puis à brancher sur le Regulatory Engine) ; le CA comparé est celui de l'exercice comptable, pas d'une année civile glissante ; franchises et exonérations non traitées. |

## P62 — Le FEC ne date que ce qui est daté (PR #77)
| Point | Détail |
|---|---|
| Symptôme | La colonne **ValidDate** du FEC portait `entry.updatedAt` — la dernière modification — donc une écriture validée en mars et corrigée en septembre partait datée de septembre. **DateLet** restait toujours vide sans distinguer « rien à dater » de « je ne sais pas dater ». Les deux informations existaient pourtant : `setEntryStatus` posait `validatorId`, et l'audit chaîné horodatait `ENTRY_STATUS … → validated` et `LETTER … : A`. |
| Décision | Trois règles. (1) `JournalEntry.validatedAt` est écrit au geste de validation (`setEntryStatus`, `updateEntry`, `counterEntry`) et **effacé** si l'écriture quitte l'état validé. (2) À défaut, la **trace d'audit** fait foi (validation la plus récente) ; sans trace, la colonne reste **vide** et le contrôle dit combien — `updatedAt` n'est plus jamais un substitut. (3) Une `DateLet` n'est exportée que si le code de lettrage a une trace **unique** ; un code réutilisé ne date rien, le code part et la date reste vide. `fecDates.ts` est pur, il n'écrit rien. |
| Livré | `types.ts` (`validatedAt`) · `actions.ts` (trois chemins de validation) · `fecDates.ts` (`resolveValidationDates`, `resolveLetteringDates`, `jourDe`, `estTraceDeValidation`) · `fec.ts` (`buildFec(..., auditLogs)`, deux contrôles **mesurés** au lieu de deux aveux) · `ledger.ts` + `Financials.tsx` (audit du dossier passé au FEC) · `seed.ts` (fixture datée) · `fecDates.test.ts` (11 tests) + un test de `fec.test.ts` corrigé. |
| Mesures | `validatedAt` 2026-03-06 / `updatedAt` 2026-09-30 → **20260306** · sans `validatedAt`, trace `→ validated` du 2026-03-06 → **20260306**, `ok` · deux validations → la plus récente **20260420** · aucune trace → **vide** + `warning` « 1 sans trace … plutôt que d'exporter la date de dernière modification » · `→ draft` ou `UPDATE_ENTRY` → **aucune** date · lettrage `A` une fois → **20260504**, `ok` ; deux fois → **vide**, `warning` « 1 sans date », code ambigu listé · aucune ligne lettrée → **ok** · `setEntryStatus(rejected)` → `validatedAt` **null**, re-validation → date du jour · démonstration : **102 écritures / 281 lignes**, débit **80 951 571,00**, `validDate` **102/102 ok**, lettrage **ok** — le FEC passe de **2 avertissements à 0** |
| Vérifications | `tsc` 0 erreur · `vitest` **664/664** (64 fichiers, 11 nouveaux ; les 653 antérieurs passent, un seul test réécrit car il constatait l'ancien mensonge) · build 14,87 s · `check:conflicts` propre · dossier de démonstration inchangé (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | L'audit de lettrage ne porte que le **code**, pas les lignes : un code réutilisé reste indatable tant que la trace n'écrit pas les identifiants de ligne (changement de format d'audit) ; les contrepassations importées restent sans `ValidDate`, comptées par le contrôle ; la date de lettrage est celle du geste, pas une date comptable de rapprochement. |

## P63 — Un déficit fiscal ne se reporte pas éternellement (PR #78)
| Point | Détail |
|---|---|
| Symptôme | `deficitsReportablesAt` additionnait **tous** les déficits antérieurs, sans limite d'ancienneté : un déficit de 2015 s'imputait encore en 2026, donc un impôt trop bas. Et la perte, quand elle aurait dû être constatée, restait muette. Le registre (point 11) le notait : « la limite d'ancienneté du report n'est pas paramétrée ». |
| Décision | Une seule analyse, `analyserDeficitsReportables(list, exercice, {limiteAnnees})` → `{exercice, limiteAnnees, total, expire, detail[]}`. Trois règles : un déficit naît l'année de son résultat négatif (les déclarations d'une même année se compensent **d'abord**) ; un bénéfice consomme le plus ancien **mais jamais un déficit dont la fenêtre est close à cette année-là** ; borne **incluse** (`dernièreAnnee = annee + limite`). `deficitsReportablesAt` garde sa signature et rend le total non expiré ; `limiteAnnees: null` rend le comportement historique, désormais explicite. Durée par défaut **5 ans, valeur de travail non vérifiée** (CGI/OTR), annoncée dans le message. |
| Livré | `fiscalite.ts` (`REPORT_DEFICIT_ANNEES_DEFAUT`, `DeficitReportable`, `AnalyseDeficits`, `analyserDeficitsReportables`, `deficitsReportablesAt` réécrit dessus) · `fiscalCoherence.ts` (contrôle `deficit-expire`, **info**, chiffré et daté) · `deficitsExpires.test.ts` (12 tests) |
| Mesures | déficit 2019/1 000 000, exercice 2025 → `total` **0**, `expire` **1 000 000** (dernière année 2024) · même déficit, exercice 2024 → `total` **1 000 000** · `limiteAnnees: null` → **700 000** reportés, 0 expiré · 2019 + bénéfice 2021 (400 000), exercice 2025 → **600 000** expirés, 0 reporté · 2019 + bénéfice **2025** (900 000) → **aucune** imputation, 1 000 000 expiré · 2019 (500 000) + 2023 (300 000) → `total` **300 000**, `expire` **500 000** · limites 3 / 5 / 0 → expiré / reportable / aucun report · deux déclarations 2023 (−1 000 000, +600 000) → un seul lot de 400 000 · contrôle `deficit-expire` **info**, « né en 2019 … imputable jusqu'en 2024 … à confirmer », absent si rien n'expire |
| Vérifications | `tsc` 0 erreur · `vitest` **676/676** (65 fichiers, 12 nouveaux ; les 664 antérieurs passent sans retouche) · build 12,90 s · `check:conflicts` propre · dossier de démonstration inchangé (aucune déclaration IS dans le seed ; TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | La durée de 5 ans **n'est pas vérifiée** (à confirmer CGI/OTR puis à porter dans le Regulatory Engine) ; la fenêtre se compte en exercices, pas en mois (exercice décalé P58) ; le contrôle est informatif et n'empêche pas la liasse. |

## P64 — Une clôture qui ne clôt rien (PR #79)
| Point | Détail |
|---|---|
| Symptôme | La saisie respectait la clôture (P9), mais **tout le reste passait par la bande** : `setEntryStatus` validait/rejetait dans un mois clos, `counterEntry` recopiait la date de la source sans repasser par `resolveAccountingDate` (contrepassation **née validée** dans une période close), le lettrage et le délettrage changeaient le FEC déposé, et `closePeriod` **clôturait sur des brouillons**. Une clôture qui accepte tout cela ne protège rien. |
| Décision | Une seule règle, un seul verrou : `verrouEcriture` s'appuie sur `resolveAccountingDate` et ne bloque que `closed-period` / `closed-fiscal-year`. Chaque geste rend `{ok, error}` et nomme **la période**, **la pièce** et **la sortie** (réouverture) ; `closePeriod` refuse en listant les pièces non validées ; `autoLetter` n'écrit que dans l'ouvert et **compte** les lignes écartées au lieu de bloquer l'appariement. Côté écran, plus aucun refus muet : `toastError` / `toastSuccess`. |
| Livré | `periods.ts` (`verrouEcriture`) · `actions.ts` (`ActionIssue`, `verrouDeLEntree`, `verrouLettrage`, cinq signatures rendues) · `Accounting.tsx` (notifications, y compris la correction du ton passé en **corps** de message sur six appels) · `cloture.test.ts` (9 tests) |
| Mesures | clôture avec **1 brouillon** → refus « 1 écriture(s) non validée(s) — <pièce> (draft)… », période **ouverte** · clôture propre → `ok`, audit « clôturée — 14 écriture(s) validée(s) » · re-clôture → « déjà clôturée » · `setEntryStatus` en mois clos → refus, statut **inchangé** · `counterEntry` → refus, **0** écriture créée · `letterLines`/`unletterLines` → refus, `letter` **null** · `autoLetter` → `lettered 0`, `ignores > 0` · après `reopenPeriod` : validation + contrepassation **ok** (`VT-0001-C`) · période ouverte : valider/contrepasser/lettrer **ok** · `verrouEcriture` : date hors exercice **non bloquée** (ce n'est pas une clôture) |
| Vérifications | `tsc` 0 erreur · `vitest` **685/685** (66 fichiers, 9 nouveaux ; les 676 antérieurs passent sans retouche) · build 12,81 s · `check:conflicts` propre · dossier de démonstration inchangé (12 périodes ouvertes, 0 brouillon ; TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | La clôture d'un **exercice** n'est pas un geste (clore douze périodes ne clôt pas `FiscalYear.status`) · une écriture close reste modifiable si on la **déplace** vers une date ouverte · rien n'empêche encore d'importer des brouillons dans un exercice qu'on clôture ensuite période par période. |

## P65 — Clore un exercice, ce n'est pas clore douze périodes (PR #80)
| Point | Détail |
|---|---|
| Symptôme | `FiscalYear.status` existait, `resolveAccountingDate` savait refuser une date d'exercice clos (P9) — mais **aucune action ne mettait cet état** : un exercice ne se clôturait pas, il s'éteignait à la fin de son calendrier. Et douze périodes closes ne valent pas un exercice clos : une clôture d'exercice se prononce sur un dossier. |
| Décision | Un contrôle **pur** (`controlerClotureExercice`) et un geste **tracé**. Blocages : périodes encore ouvertes (nommées), écritures non validées dans les bornes (numérotées), aucune période définie. Avertissements non bloquants : aucune déclaration IS pour l'exercice (la liasse ne sera rapprochée de rien), exercice sans écriture (liasse vide). `closeFiscalYear` / `reopenFiscalYear` rendent `{ok, error, avertissements}`, auditent **une** trace avec compteurs, et **ne touchent pas aux périodes** : rouvrir un exercice ne déverrouille pas douze mois. L'écran Clôture affiche les blocages en clair et désactive le bouton. |
| Livré | `clotureExercice.ts` (contrôle pur) · `actions.ts` (`closeFiscalYear`, `reopenFiscalYear`) · `Accounting.tsx` (section « Clôture de l'exercice ») · `clotureExercice.test.ts` (10 tests) |
| Mesures | démo → refus « 12 période(s) encore ouverte(s) : janvier 2026, février 2026, … et 8 autre(s) » · 12 périodes closes + `OD-9999` brouillon → refus nominatif · aucune période → « on ne clôt pas ce qu'on ne peut pas prouver » · périodes closes et dossier vide → `ok` + **2** avertissements · clôture réelle → `closed`, audit « Exercice 2026 clos — 102 écriture(s) validée(s), 0 période(s) ouverte(s), 0 déclaration(s) IS » · exercice clos → `resolveAccountingDate` refuse, `addEntry` rend `""`, **0** écriture créée, notification « clos » · re-clôture → « déjà clos » · réouverture → audit, les **12** périodes restent closes, la saisie de juillet revient après réouverture du seul juillet · réouverture d'un exercice ouvert → refus |
| Vérifications | `tsc` 0 erreur · `vitest` **695/695** (67 fichiers, 10 nouveaux ; les 685 antérieurs passent sans retouche) · build 12,57 s · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Pas d'écran dédié à la clôture d'exercice (rapprochement, liasse déposée, verrou d'archivage) ; la clôture ne gèle pas la production d'états ; aucun scellement (empreinte, date de dépôt) de la liasse n'est posé à la clôture. |

## P66 — Une liasse déposée doit pouvoir dire qu'elle n'a pas bougé (PR #81)
| Point | Détail |
|---|---|
| Symptôme | La liasse se recalcule à chaque affichage (balances importées + écritures + liquidation) et **rien** ne permettait de dire si celle d'aujourd'hui est celle d'hier. Le journal d'audit est chaîné depuis la P2 ; le livrable le plus opposable du produit ne l'était pas. La P65 avait laissé la limite écrite : « aucun scellement de la liasse ». |
| Décision | Une **empreinte canonique** des figures (`empreinteFigures` : tri par code, montants au centime, SHA-256 de la même implémentation que la chaîne d'audit), une **comparaison nommée** (`verifierScellement` → `absent` / `intact` / `modifie` **avec la liste des postes qui ont bougé**), et un **re-scellement motivé** : idempotent à l'identique, refusé sans motif si la liasse a changé, tracé avec l'ancienne **et** la nouvelle empreinte. Le scellement est un **contrôle local**, pas une preuve : l'écran et la doc le disent. |
| Livré | `scellementLiasse.ts` (`FigureLiasse`, `empreinteFigures`, `figuresDeLiasse`, `verifierScellement`, `empreinteCourte`, `libelleEcart`) · `types.ts` (`LiasseSeal`) · `store.ts` (**DB_VERSION 8**, collection) · `seed.ts` · `actions.ts` (`sealLiasse`) · `Liasse.tsx` (carte « Scellement », écarts, re-scellement motivé) · `scellementLiasse.test.ts` (16 tests) |
| Mesures | ordre inversé → **même** empreinte ; montant changé → empreinte **différente** ; 10,004 ≡ 10 · `figuresDeLiasse` **9** figures avec liquidation, **5** sans · verdict `modifie` → « Total actif 27 960 921 → 28 100 000 », « Impôt sur les sociétés dû 201 900 → — » · scellement démo → audit « scellée — empreinte 1b43f5011066 sur 4 figure(s) » · re-scellement identique → `intact`, **1** scellement, **0** trace de plus · modifié sans motif (ou motif < 5) → refus, empreinte **inchangée** · avec motif → `RESEAL_LIASSE` portant ancienne + nouvelle empreinte et l'écart · deux exercices → **2** scellements |
| Vérifications | `tsc` 0 erreur · `vitest` **711/711** (68 fichiers, 16 nouveaux ; un test ajusté : `DB_VERSION` figé à 7 → `>= 7`) · build 13,99 s · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Sans ancrage serveur ni signature, l'empreinte est recalculable : on détecte, on n'empêche pas · le scellement porte sur les **figures**, pas sur le fichier produit · aucun horodatage externe, et le scellement n'est pas rattaché à la clôture d'exercice (P65). |

## P67 — Le tableau de bord ne comptait pas les bonnes échéances (PR #82)
| Point | Détail |
|---|---|
| Symptôme | Deux calendriers coexistaient : celui du Centre des obligations (`generateObligationInstances` : catalogue Togo, reports ouvrés, périodicité TVA) et `taxDeadlines`, **trois lignes de seed** jamais régénérées. L'accueil affichait « En retard : 0 » quand le Centre en montrait douze, et sa liste « Échéances » parlait de trois obligations de démonstration. C'est le compteur qu'un cabinet regarde en premier. |
| Décision | Un point unique : `calendrierReglementaire({sociétés, salariés, fériés, aujourd'hui, horizon})` génère les instances du périmètre (mêmes règles de profil que le Centre), les résume avec `summarizeObligations` — **pas une seconde règle** — et rend `enRetard`, `urgents` (≤ 7 j hors retard) et `prochaines` (non soldées, triées). L'accueil et la fiche société lisent ce module ; `taxDeadlines` reste un **suivi manuel** qu'on cesse de prendre pour la vérité, sans rien supprimer. Fenêtre : du 1er du mois courant sur 3 mois, pour garder les retards du mois visibles. |
| Livré | `calendrierReglementaire.ts` (`fenetreDuCalendrier`, `calendrierReglementaire`, `SOLDEE`, `JOURS_URGENT`, `joursAvant`) · `Dashboard.tsx` (deux compteurs + liste) · `Companies.tsx` (échéances de la fiche) · `calendrierReglementaire.test.ts` (10 tests) |
| Mesures | fenêtre 2026-06-15 + 3 → **2026-06-01 → 2026-08-31** · TVA de mai due **2026-06-15** · `enRetard` = `summary.overdue` = instances `en_retard` (**> 0** en novembre 2026) là où `taxDeadlines` donne **0** · 2026-07-10 : `urgents` > 0, égal au nombre d'échéances du 10 au 17 · `prochaines` triées, soldées exclues · **12** `TVA_MENSUELLE` en mensuel, **4** en trimestriel · TVA de juillet **2026-08-17** (samedi), **2026-08-18** si le 17 est férié · sans société : calendrier vide |
| Vérifications | `tsc` 0 erreur · `vitest` **721/721** (69 fichiers, 10 nouveaux ; les 711 antérieurs passent sans retouche) · build 12,69 s · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | `taxDeadlines` subsiste comme suivi manuel (statuts non repris dans les instances) · recalcul à chaque affichage, sans persistance · les statuts de dépôt/paiement ne se saisissent pas depuis l'accueil. |

## P68 — Dix onglets ne sont pas une navigation (PR #83)
| Point | Détail |
|---|---|
| Symptôme | La Liasse alignait **10** onglets sur une ligne, la Comptabilité **8** : le regard balaie toute la largeur et le dernier onglet (« Plan & écritures ») n'était jamais lu. L'audit (§D, point 13) demandait « ≤ 5 onglets + sous-navigation ». |
| Décision | Deux niveaux, **un seul état** : `GroupedTabs` affiche une rangée de groupes (3 maximum) puis les onglets du groupe actif — donc **jamais plus de cinq onglets visibles**. L'identifiant actif ne change pas (`tab === "entries"` continue de fonctionner) : aucun contenu réécrit, seule la navigation bouge. Cliquer un groupe ouvre son premier onglet. Groupes dans l'**ordre du travail**, pas l'ordre alphabétique. |
| Livré | `ui.tsx` (`TabGroupe`, `GroupedTabs`) · `Accounting.tsx` (8 → 3 groupes 3/3/2 : *Référentiel*, *Saisie & contrôle*, *États*) · `Liasse.tsx` (10 → 3 groupes 4/3/3 : *Import & retraitement*, *Liasse*, *Annexes*) · `densiteEcrans.test.ts` (5 tests) |
| Mesures | listes d'onglets comptées sur **10** écrans : maximum **5** (Fiscalité, Demandes), Liasse 4/3/3, Comptabilité 3/3/2, Éditions 4, Financier 4/5, Paramètres 4, Atelier/Obligations/Portail 3 · donc **aucun écran n'affiche plus de cinq onglets à la fois** · un onglet d'un autre groupe coûte **deux clics** au lieu d'un · le garde-fou de première version (motif `tabs\s*[:=]\s*\[`) **ignorait `tabs={[…]}`** et ne couvrait que 2 écrans sur 10 : motif corrigé, un test prouve désormais qu'il lit les listes en ligne |
| Vérifications | `tsc` 0 erreur · `vitest` **726/726** (70 fichiers, 5 nouveaux ; les 721 antérieurs passent sans retouche) · build 12,61 s · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Le sous-niveau coûte un clic (pas de mémoire du dernier onglet par groupe) · onglet actif absent de l'URL, donc pas de lien profond et retour au premier onglet au rechargement · ARIA incomplet (pas de `role="tabpanel"`, pas de navigation aux flèches entre groupes) · Fiscalité et Demandes restent à 5 onglets, sans marge. |

## P69 — Une balance, deux lecteurs : un seul jugement sur un montant (PR #84)
| Point | Détail |
|---|---|
| Symptôme | Deux lecteurs de balance coexistaient, chacun avec son `normalizeHeader` (identiques au caractère près) et son `parseAmount` — et les deux ne jugeaient pas pareil : `500 000 D` valait 500 000 pour `balance6` et **rien** pour `balanceImport` (fichier refusé, 0 ligne, « aucun compte exploitable ») ; `12,345` valait 12 345 d'un côté et **12** de l'autre (12 333 FCFA perdus par ligne, en silence). |
| Décision | **Un seul jugement sur un montant** : l'unique `parseAmount` vit dans `balanceImport` (monnaie retirée **avant** le suffixe de sens, sinon le D de `USD` serait un débit), l'unique `normalizeHeader` aussi ; `balance6` les **importe** et n'en garde qu'un adaptateur (`{value, ok}`, arrondi au franc, cellule vide ≠ erreur). Les deux lecteurs restent deux **entrées** (N seule / N et N-1), plus deux règles. |
| Livré | `balanceImport.ts` (suffixe D/C/Dr/Cr, virgule-milliers) · `balance6.ts` (primitives importées, adaptateur) · `balanceLectureUnique.test.ts` (7 tests : accord, non-régression, garde anti-duplication sur le source) |
| Mesures | accord sur **12** montants pièges ; grille « Débit/Crédit » avec suffixes : **avant** `ok:false`/0 ligne, **après** `ok:true`/2 comptes/Σ 500 000 = 500 000/écart 0, totaux identiques à `balance6` sur deux dispositions ; `12,345` = **12 345** des deux côtés ; `1,234.56`, `12.500`, `(12 000)`, `2 500-` inchangés ; `normalizeHeader` vérifié **par référence** (`toBe`) |
| Vérifications | `tsc` 0 erreur · `vitest` **733/733** (71 fichiers, 7 nouveaux ; les 726 antérieurs passent sans retouche) · build 12,93 s · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | La **détection** de colonnes reste double (`readHeader`/`classifyAmountHeader` vs `detectHeaderRow`/`detectColumnsByContent`) · le même montant se juge encore dans **5** fichiers (`lastIndexOf(",")`) · un mélange `500 D` / `-500` dans une même colonne reste ambigu (règle écrite, non devinée). |

## P70 — Un montant, cinq lecteurs, un seul jugement (PR #85)
| Point | Détail |
|---|---|
| Symptôme | Après la P69, quatre autres lecteurs jugeaient encore un montant à leur façon (`importers`, `format`, `entryImport`, `ocr`) : « 1,250,000 » valait **1** FCFA dans l'import universel et dans la saisie de formulaire, **1 250** dans l'import d'écritures et 1 250 000 dans la balance ; « 12,345 » valait 12, 12, 12,345 ou 12 345 ; « 2 500- » perdait son signe (charge lue en produit) ; « 500 000 D » faisait refuser la ligne d'écriture. |
| Décision | **Une règle, cinq politiques d'appel.** `src/lib/montant.ts` porte `parseMontant` (signe typographique, monnaie **avant** suffixe, étiquettes `TTC`/`HT`/`TVA`, suffixe de sens, séparateurs) ; les quatre autres lecteurs y délèguent et ne gardent que leur contrat : `0` si illisible (`importers`, `format`), `null` si illisible et `0` si vide (`entryImport`), bruit OCR retiré puis même règle (`ocr`), multiplicateurs `k`/`M` de la saisie compacte (`format` seul). |
| Livré | `montant.ts` (noyau) · `balanceImport.ts` (ré-export, plus de copie) · `importers.ts`, `format.ts`, `entryImport.ts`, `ocr.ts` (délégation) · `montantUnique.test.ts` (5 tests) |
| Mesures | avant : `1,250,000` → 1 / 1 / 1 250 / 1 250 000 · `12,345` → 12 / 12 / 12,345 / 12 345 · `2 500-` → +2 500 / +2 500 / `null` / −2 500 · `500 000 D` → 500 000 / 500 000 / `null` · `1 250 000 TTC` → `null` / 0 / 0 / 1 250 000 · après : **même franc partout** sur 11 montants pièges, `1 234,56` exact au noyau et arrondi 1 235 sur les écrans (assumé) · `1,5 M` = 1 500 000 seulement en saisie · un seul fichier de `src/lib` contient `lastIndexOf(",")` |
| Vérifications | `tsc` 0 erreur · `vitest` **738/738** (72 fichiers, 5 nouveaux ; les 733 antérieurs passent sans retouche) · build 12,70 s · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Détection de colonnes encore double (héritée P69) · **les dates** ont trois lecteurs et méritent le même lot · un mot accolé autre que `TTC`/`HT`/`TVA` (`12 000 net`) reste refusé, volontairement · `1,234` reste ambigu et tranché par la règle FCFA. |

## P71 — Une date, un seul lecteur (PR #86)
| Point | Détail |
|---|---|
| Symptôme | `entryImport` refusait un **numéro de série Excel** (`46188`) et une **année à deux chiffres** (`15/06/26`) : mesuré sur un journal de 4 lignes (2 pièces), **3 lignes refusées** « Date illisible », **0 pièce importable** — l'utilisateur était envoyé corriger un fichier juste. `fec.fecDate` n'acceptait que l'ISO remplie : `2026-6-5` et `05/03/2026` sortaient **vides** du FEC. Trouvé en écrivant le test : l'en-tête « N° pièce » (normalisé `npiece`) n'était pas reconnu, donc chaque ligne devenait une pièce d'une seule ligne, refusée. |
| Décision | **Une lecture, une forme canonique** : `date.ts` (`parseDate`) reconnaît objet `Date`, série Excel, `AAAA-MM-JJ` rempli ou non, `AAAAMMJJ`, ISO horodatée, `JJ/MM/AAAA` avec `/ . -`, année à 2 chiffres (pivot 69/70 écrit) ; tout le reste rend `null`. `parseImportDate`, `fecDate` et l'OCR y délèguent ; `npiece` ajouté aux en-têtes de pièce. |
| Livré | `date.ts` · `entryImport.ts` (délégation + `npiece`) · `fec.ts` (`fecDate` par `parseDate`) · `ocr.ts` (date de pièce normalisée) · `dateUnique.test.ts` (5 tests) · `fec.test.ts` (un cas ajusté, justifié) |
| Mesures | `46188` = **2026-06-15**, `45658` = 2025-01-01 · `15/06/26` = 2026-06-15, `15/06/99` = 1999-06-15 · `2026-6-5` → **20260605** au FEC (vide avant) · 13 formes reconnues, 11 refus vérifiés (`31/02/2026`, `2026-13-01`, série 60, texte) · journal en séries Excel : **2 écritures** importées, **0** date refusée (avant : 0 écriture, 3 refus) |
| Vérifications | `tsc` 0 erreur · `vitest` **743/743** (73 fichiers, 5 nouveaux ; un test ajusté, justifié) · build 10,74 s · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Dates en lettres (`15 juin 2026`) non lues · pivot 69/70 conventionnel · l'OCR garde le texte brut sans dire pourquoi · détection de colonnes de balance encore double. |

## P72 — Les en-têtes d'une balance : une seule détection (PR #87)
| Point | Détail |
|---|---|
| Symptôme | Trois lots de suite avaient laissé la même limite écrite. Mesuré : `balance6` ne reconnaissait pas `Compte · Libellé · Montant`, `Balance`, ni `Account · Name · Debit · Credit` — il retombait sur une **position supposée** (SD 2, SC 3, SD N-1 4, SC N-1 5) et lisait **0 ligne** d'une balance pourtant lisible ; et `balanceImport` lisait `Débit N-1` **comme l'exercice courant**. |
| Décision | **Une lecture d'en-tête, deux projections** : `balanceEntetes.ts` réunit le vocabulaire (français, anglais, `SD`/`SC`, soldes par côté, mouvements, colonnes signées) et attache une **période** à chaque colonne ; `balanceImport` projette sur cinq colonnes, `balance6` sur huit (soldes par côté → mouvements → colonne signée), sans jamais revenir à une position supposée quand un en-tête est reconnu. `normalizeHeader` devient unique et ré-exporté par les deux. |
| Livré | `balanceEntetes.ts` · `balanceImport.ts` (projection + ré-export) · `balance6.ts` (projection, `mappingDepuisEntetes`) · `balanceEntetes.test.ts` (6 tests) |
| Mesures | `Montant` : **0 ligne** lue avant → `layout = "solde"`, **2 lignes**, signe respecté · en-têtes anglais : position supposée → `code 0, label 1, débit 2, crédit 3` · `Débit N-1` seul : lecture muette → **refus explicite** (`ok: false`, 0 ligne) · `Montant N-1` : non lu → **2 lignes N-1** · totaux N identiques entre les deux lecteurs sur la même grille |
| Vérifications | `tsc` 0 erreur · `vitest` **749/749** (74 fichiers, 6 nouveaux ; les 743 antérieurs passent sans retouche) · build 11,49 s · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Repli positionnel conservé (annoncé) pour les balances sans en-tête · une seule période N/N-1 · le vocabulaire reste une liste extensible, désormais dans un seul fichier. |

## P73 — L'erreur se dit à l'endroit où elle se corrige (PR #88)
| Point | Détail |
|---|---|
| Symptôme | Audit §E point 12. La saisie d'écriture validait quatre choses et rendait **la première** en échec, dans **un** bandeau placé sous le tableau et après le bouton : rien ne disait quel champ corriger, et une correction effaçait tout. Elle concentrait **6** des **12** messages `setError` du produit. |
| Décision | **Le champ porte son erreur ; le bandeau ne garde que ce qui n'a pas de champ.** `erreursChamps.ts` (pur) rend toutes les erreurs dans l'ordre de lecture ; `Field` accepte `error` et clone le contrôle en `aria-invalid` + `aria-describedby`, message en `role="alert"` sous le champ ; `EntryEditor` ancre chaque champ (`data-champ`), donne le focus au premier invalide et efface l'erreur d'un champ dès qu'on le corrige. Le bandeau reste pour les refus du moteur et d'`addEntry`. |
| Livré | `erreursChamps.ts` · `ui.tsx` (`Field error`, `aria-invalid`) · `EntryEditor.tsx` (champs ancrés, focus, deux validations) · `erreursChamps.test.ts` (6 tests) |
| Mesures | saisie vide : **1** message → **3** messages sous leurs champs · ordre de lecture respecté · focus sur le premier invalide · « … (1 pour l'instant) » au lieu d'un message muet · correction d'un champ : seule son erreur disparaît · `aria-invalid` + `role="alert"` vérifiés sur le source |
| Vérifications | `tsc` 0 erreur · `vitest` **755/755** (75 fichiers, 6 nouveaux ; les 749 antérieurs passent sans retouche) · build 9,64 s · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | `Auth` et `WorkbookExtractor` gardent un message global (assumé) · la ligne fautive n'a pas encore d'erreur propre · pas de DOM de test : le focus n'est vérifié que par le source. |

## P74 — La ligne fautive se nomme elle-même (PR #89)
| Point | Détail |
|---|---|
| Symptôme | La P73 s'arrêtait au tableau : une saisie de six lignes dont deux fautives recevait « au moins deux lignes… (4 pour l'instant) », un compteur qui ne désigne personne. Mesuré sur quatre lignes (une bonne, une sans compte, une sans montant, une illisible `abc`) : **1** message, **0** ligne désignée, et `abc` lu comme **0** sans un mot. |
| Décision | **Le tableau ne compte plus, il nomme.** `erreursLignes(lignes)` (pur) rend une erreur par ligne renseignée — montant sans compte, compte sans montant, montant négatif, montant illisible, débit et crédit ensemble — triée par numéro de ligne affiché. `EntryEditor` ancre chaque contrôle (`data-ligne="2-compte"`), affiche le message sous la cellule (`role="alert"`, `aria-invalid`), et donne le focus **d'abord** à la première ligne fautive. Les erreurs n'apparaissent qu'après une tentative d'enregistrement. |
| Livré | `erreursChamps.ts` (`ChampLigne`, `ErreurLigne`, `ligneRenseignee`, `erreursLignes`) · `EntryEditor.tsx` (ancrages, messages sous cellule, focus) · `erreursChamps.test.ts` (4 tests de plus, 10 au total) |
| Mesures | 4 lignes dont 3 fautives → **3** messages nommés (lignes 2, 3, 4) au lieu d'un compteur · ligne vierge muette · `abc` signalé « n'est pas un montant lisible » au lieu d'être lu 0 · ordre : numéro de ligne puis compte/montant · focus sur la ligne avant les champs d'en-tête (vérifié sur le source) |
| Vérifications | `tsc` 0 erreur · `vitest` **759/759** (75 fichiers, 4 nouveaux ; les 755 antérieurs passent sans retouche) · build 12,79 s · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Pas d'erreur au niveau du **tiers** (401/411 sans tiers) · pas de DOM de test, focus vérifié par le source · `Auth` et `WorkbookExtractor` en message global (assumé P73). |

## P75 — Le tiers ne se choisissait pas (PR #90)
| Point | Détail |
|---|---|
| Symptôme | La saisie testait `accountId === "411" \|\| "401"` alors que le plan porte **4011**/**4111** : le sélecteur de tiers ne s'affichait **jamais**. Mesuré : **62** lignes de tiers sans auxiliaire dans la démonstration (38 en 4011, 24 en 4111), aucun moyen de les rattacher depuis la saisie ; et la correction naïve (`tiersForAccount`) proposait **3** tiers sur un compte fournisseur, dont le client CLI001. |
| Décision | Reconnaître un compte de tiers par sa **règle** (`isThirdPartyAccount`, 40x/41x) ; proposer les **tiers compatibles** (`tierCompatibleAvecCompte` : même collectif, sinon même nature ; `tiersEligibles`), tout en gardant `tiersForAccount` complet et classé pour l'affectation en masse. Une ligne de tiers sans tiers est **signalée** (`avertissementsLignes`, ambre, `role="status"`) et non refusée : refuser bloquerait la correction des écritures anciennes. |
| Livré | `thirdParties.ts` (`tierCompatibleAvecCompte`, `tiersEligibles`) · `erreursChamps.ts` (`avertissementsLignes`, champ `tiers`, ordre compte → tiers → montant) · `EntryEditor.tsx` (sélecteur rendu, options filtrées, avertissement) · tests (2 + 1) |
| Mesures | 4011 → **2** fournisseurs (FOU001, FOU002) au lieu de 3 ; 4111 → **1** client (CLI001) ; ligne 4011 sans tiers → 1 avertissement, **0** erreur bloquante ; compte sans tiers au collectif → mention explicite au lieu d'un menu vide |
| Vérifications | `tsc` 0 erreur · `vitest` **762/762** (75 fichiers, 3 nouveaux ; les 759 antérieurs passent sans retouche) · build 12,41 s · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Les 62 lignes existantes restent à traiter par l'écran Comptabilité · `addEntry` n'oppose aucun contrôle type/compte · sélecteur vérifié par le source, pas par un rendu. |

## P76 — Une règle d'écran n'est pas une règle de dossier (PR #91)
| Point | Détail |
|---|---|
| Symptôme | La P75 avait retiré le client de la liste **à l'écran** ; l'action n'a jamais rien vérifié. Mesuré : une écriture `4011` portant le tiers `CLI001` (client) était enregistrée sans un mot. La cohérence tiers/compte était donc contournable par l'import, une action directe ou une reprise de données — et un client sur un compte fournisseur fausse la balance auxiliaire et le FEC sans se voir. |
| Décision | **La règle est vérifiée là où l'écriture naît** : `incoherencesTiers(lignes, tiers)` (pur) rend un motif par ligne fautive — tiers inconnu, tiers sur un compte non-tiers, tiers d'une autre nature — et `addEntry` / `updateEntry` l'appellent tous les deux. Restent permis : une ligne de tiers **sans** tiers (écritures anciennes, P75) et l'affectation en masse d'un auxiliaire historique depuis l'écran Comptabilité. |
| Livré | `thirdParties.ts` (`LigneTiers`, `incoherencesTiers`) · `actions.ts` (refus motivés dans `addEntry` et `updateEntry`) · `coherenceTiers.test.ts` (6 tests) |
| Mesures | `4011` + tiers client → **refusée**, **0** écriture créée (compteur inchangé) · `4011` + fournisseur → acceptée · ligne sans tiers → acceptée · `6051` + tiers → « n'est pas un compte de tiers » · tiers inconnu → « tiers inconnu » · plusieurs fautes → lignes 2 et 3 nommées · la règle n'est **pas** recopiée dans `actions.ts` |
| Vérifications | `tsc` 0 erreur · `vitest` **768/768** (76 fichiers, 6 nouveaux ; les 762 antérieurs passent sans retouche) · build 12,21 s · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | L'import ne porte pas de tiers (la règle ne s'y applique pas) · l'affectation en masse reste permissive (assumé) · les écritures **déjà** fausses ne sont pas balayées. |

## P77 — Un onglet se partage, donc il se met dans l'URL (PR #92)
| Point | Détail |
|---|---|
| Symptôme | La P68 avait écrit sa limite : « l'onglet actif n'est pas dans l'URL, ARIA partiel ». Mesuré : `#/liasse` et `#/accounting` ne portaient **aucun** paramètre — un lien vers « Contrôles de base » ou « Balance » était impossible, et un rechargement (ou un retour arrière) ramenait à l'onglet par défaut. Les onglets n'avaient ni `role="tab"` ni flèches : invisibles comme onglets pour un lecteur d'écran, inertes au clavier. |
| Décision | **Un onglet se partage, donc il se met dans l'URL.** `ongletUrl.ts` : `lireOnglet` **valide** l'onglet demandé (inconnu → défaut), `ecrireOnglet` conserve les autres paramètres et **n'écrit pas** le défaut (retour au défaut = paramètre retiré), `urlAvecOnglet` rend le lien complet. Les deux écrans passent par `useSearchParams` + `choisirOnglet(id)` en `replace` ; les groupes sortent au niveau module, si bien que la liste qui affiche est celle qui valide. `Tabs` devient un vrai jeu d'onglets : `tablist`/`tab`/`tabpanel`, `aria-selected`, `tabIndex` roving, flèches, Début/Fin, focus suiveur. |
| Livré | `src/lib/ongletUrl.ts` (nouveau) · `pages/Accounting.tsx` et `pages/Liasse.tsx` (URL + `choisirOnglet`, y compris le saut automatique vers « Cohérence » après import) · `components/ui.tsx` (rôles ARIA, clavier, panneau) · `ongletUrl.test.ts` (6 tests) |
| Mesures | `#/liasse?onglet=checks` et `#/accounting?onglet=balance` atteignent l'onglet visé · onglet inconnu (`?onglet=balance` sur la Liasse) → **défaut**, jamais d'écran vide · onglet par défaut → **URL sans paramètre** · `dossier=c1` conservé à côté de `onglet=checks` · retour au défaut → paramètre **retiré**, `dossier=c1` intact · aller-retour stable sur les 4 identifiants · **1** seul `setTab` par écran (dans le hook) |
| Vérifications | `tsc` 0 erreur · `vitest` **774/774** (77 fichiers, 6 nouveaux ; les 768 antérieurs passent sans retouche) · build 11,69 s / 2 492,55 kB · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | `Tabs` non groupé (hors Liasse/Comptabilité) hors URL et `layoutId` global · clavier et rôles vérifiés sur le source, pas par un rendu · l'onglet n'est pas mémorisé entre deux visites (c'est le lien profond qui le porte). |

## P78 — Une règle qui ne vaut que pour demain laisse le dossier faux (PR #93)
| Point | Détail |
|---|---|
| Symptôme | La P76 refusait les **nouvelles** incohérences et l'avait écrit : « les écritures déjà fausses ne sont pas balayées ». Un dossier importé, repris ou saisi avant la règle portait donc des rattachements faux que rien ne montrait : la balance auxiliaire les comptait, le FEC les exportait, l'onglet Tiers ne cherchait que les lignes **sans** tiers. Mesuré : **0** ligne incohérente et **62** lignes sans auxiliaire sur la démonstration — la démonstration est propre, donc aucun contrôle ne prouvait son existence. |
| Décision | **On regarde tout le journal, et c'est la pièce qui parle.** `motifIncoherenceLigne` extrait la règle P76 (qui l'utilise : mêmes messages, préfixés « Ligne *n* : »), `lignesIncoherentes` liste les lignes **déjà** fautives (pièce, date, ligne, compte, montant, tiers, nature attendue/réelle, motif) ; `corrigerTiersLigne` n'accepte qu'un tiers **conforme** (la réparation ne peut pas créer une faute) et `detacherTiersLigne` retire un tiers qu'aucun autre ne peut remplacer — la ligne retombe alors dans « Tiers manquants ». Bloc « Rattachements incohérents » avant « Tiers manquants » dans l'onglet Tiers, avec son état vide explicite. |
| Livré | `thirdParties.ts` (`motifIncoherenceLigne`, `LigneIncoherente`, `lignesIncoherentes`, `incoherencesTiers` réécrite par-dessus) · `actions.ts` (`corrigerTiersLigne`, `detacherTiersLigne`, audit `CORRIGE_TIER` / `DETACHE_TIER`) · `pages/Accounting.tsx` (`IncoherencesTiersView`) · `balayageTiers.test.ts` (10 tests) |
| Mesures | Démonstration : **0** incohérence, **62** lignes sans tiers (inchangé P75) · client posé sur un 40x → **1** ligne nommée (pièce, ligne, compte, `CLI001`, « client », sans « Ligne 1 ») · tiers sur un compte `6` → « n'est pas un compte de tiers » · correction par un tiers incompatible → **refusée**, ligne **inchangée** · par un tiers compatible → balayage **vide** ensuite · détachement d'une ligne 40x → « Tiers manquants » **+1** · détachement d'une ligne sans tiers → refusé |
| Vérifications | `tsc` 0 erreur · `vitest` **784/784** (78 fichiers, 10 nouveaux ; les 774 antérieurs passent sans retouche) · build 12,10 s / 2 498,10 kB · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Correction **en masse** du balayage (aujourd'hui une ligne à la fois) · tiers d'un autre collectif accepté sur un compte de la bonne nature (permis depuis P75/P76) · écran vérifié sur le source, pas par un rendu. |

## P79 — Une politique de tiers qui ne vaut que pour demain (PR #94)
| Point | Détail |
|---|---|
| Symptôme | La P75 signalait sans bloquer (juste pour les écritures anciennes), et aucun dossier ne pouvait dire « pas de validation sans tiers ». Mesuré sur la démonstration : **102** pièces validées dont **62** portent une ligne de tiers muette — la moitié du journal validé ne peut pas expliquer sa balance auxiliaire, et rien ne l'empêchait. |
| Décision | **Le réglage est par dossier, explicite, et refusé s'il se retourne contre le dossier.** `Company.exigerTiersALaValidation` (absent = permissif, P75 intacte) ; `setExigerTiers` trace le choix et **refuse** l'activation si des pièces déjà validées deviendraient fautives (nombre + trois numéros) ; `setEntryStatus(…, "validated")` refuse et **nomme les comptes** fautifs via `missingThirdPartyLines` — la règle reste dans le module des tiers. Carte « Politique de tiers du dossier » dans l'onglet Tiers. |
| Livré | `types.ts` (`exigerTiersALaValidation`) · `actions.ts` (`setExigerTiers`, garde dans `setEntryStatus`, audit `POLITIQUE_TIERS`) · `pages/Accounting.tsx` (`PolitiqueTiersCard`) · `politiqueTiers.test.ts` (6 tests) |
| Mesures | Démonstration : activation **refusée** — « 62 pièce(s) déjà validée(s) … (VTE-0101, BAQ-0102, ACH-0104) », réglage inchangé · désactivation acceptée · sans réglage → pièce muette validée (P75) · avec réglage → validation **refusée**, `4011` nommé, statut `draft` conservé · même pièce avec un fournisseur compatible → validée |
| Vérifications | `tsc` 0 erreur · `vitest` **790/790** (79 fichiers, 6 nouveaux ; les 784 antérieurs passent sans retouche) · build 12,61 s / 2 500,44 kB · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Pas de politique au niveau cabinet · pas d'outrepassement par pièce (rien de tracé dans ce sens) · les 62 pièces validées restent à compléter par « Tiers manquants » · écran vérifié sur le source. |

## P80 — Réparer un compte, pas une ligne (PR #95)
| Point | Détail |
|---|---|
| Symptôme | La P78 réparait ligne par ligne et l'avait assumé. Sur un dossier repris, un compte fautif en porte des dizaines (la démonstration : **62** lignes, toutes sur des pièces validées) : la correction à la main n'est pas faite, donc la faute reste. Une réparation trop coûteuse n'est pas une réparation. |
| Décision | **Le compte devient l'unité de travail.** `reparerTiersDuCompte(companyId, accountId, tierId \| null)` vérifie la compatibilité **une fois** (règle P76 via `incoherencesTiers`), puis rattache toutes les lignes incohérentes du compte à ce tiers — ou les détache toutes. Aucune ligne **saine** n'est touchée ; un compte sans incohérence est un **refus** (« rien à réparer »), pas un succès vide ; une seule trace d'audit `REPARE_TIERS_MASSE` compte le geste. L'écran groupe par compte : *Tout corriger (n)* / *Tout détacher (n)*, détail unitaire conservé. |
| Livré | `actions.ts` (`reparerTiersDuCompte`, audit `REPARE_TIERS_MASSE`) · `pages/Accounting.tsx` (regroupement par compte, deux gestes de masse) · `thirdParties.ts` (import `LigneIncoherente` côté écran) · `reparationMasse.test.ts` (7 tests) |
| Mesures | 2 pièces fautives + 1 saine sur `4011` → détachement : **2** réparées, la saine garde son fournisseur, balayage **vide** · rattachement : **2** lignes, balayage vide · tiers incompatible → **refus**, **0** ligne touchée · compte sans faute → « rien à réparer » · autre société → refus, dossier fautif intact · **1** trace, « 2 ligne(s) incohérente(s) » |
| Vérifications | `tsc` 0 erreur · `vitest` **797/797** (80 fichiers, 7 nouveaux ; les 790 antérieurs passent sans retouche) · build 11,85 s / 2 503,12 kB · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Pas de sélection à la carte (l'unité reste le compte) · un compte à **plusieurs** auxiliaires légitimes ne se répare pas d'un tiers commun — le détail ligne à ligne reste le chemin sûr · écran vérifié sur le source. |

## P81 — Un compte fautif ne se répare pas toujours d'un seul tiers (PR #96)
| Point | Détail |
|---|---|
| Symptôme | La P80 réparait un compte entier et l'avait assumé : « un compte à plusieurs auxiliaires ne se répare pas d'un tiers commun ». C'est le cas **normal** du plan SYSCOHADA (`4011` porte plusieurs fournisseurs, `4111` plusieurs clients) ; or la faute est groupée (un mauvais tiers posé partout par un import). Réparer « le compte » donnait un seul auxiliaire à des pièces qui devraient en porter plusieurs — une information fausse, silencieuse. |
| Décision | **L'unité de réparation est le couple (compte, tiers fautif).** `reparerGroupeTiers(companyId, accountId, depuisTierId, versTierId \| null)` ne vise que les lignes du compte portant **ce** tiers *et* incohérentes ; substitut vérifié une fois (règle P76), `null` = détachement du groupe, groupe vide = refus (« rien à réparer »), trace `REPARE_TIERS_GROUPE` avec ancien et nouveau code. L'écran affiche « Tiers posé à tort : CLI001 — … (n ligne(s)) » avec sa propre réparation ; quand le compte n'a qu'un coupable, le geste de compte de la P80 reste offert. |
| Livré | `actions.ts` (`reparerGroupeTiers`, audit `REPARE_TIERS_GROUPE`) · `pages/Accounting.tsx` (sous-groupes par tiers fautif, deux niveaux de geste) · `reparationParTiers.test.ts` (6 tests) |
| Mesures | Deux mauvais clients sur `4011` (2 pièces chacun) : réparer `CLI001` → **2** lignes corrigées, les 2 pièces de `CLI002` intactes, balayage encore à 2 · puis `CLI002` → `FOU002` → balayage **vide** (deux fournisseurs sur le même compte) · détachement d'un groupe → l'autre tiers conservé · substitut incompatible → **refus**, 4 fautes toujours présentes · couple sans ligne fautive → « rien à réparer » · **1** trace, `CLI001` → `FOU001`, « 2 ligne(s) » |
| Vérifications | `tsc` 0 erreur · `vitest` **803/803** (81 fichiers, 6 nouveaux ; les 797 antérieurs passent sans retouche) · build 13,73 s / 2 505,25 kB · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Pas de sélection à la carte entre comptes · le groupement suit le tiers **courant** (pour un seul auxiliaire final, P80 ou le détail ligne à ligne) · écran vérifié sur le source. |

## P82 — L'onglet se partage partout (PR #97)
| Point | Détail |
|---|---|
| Symptôme | La P77 avait mis l'onglet dans l'URL de deux écrans et laissé sa limite écrite. Mesuré avant d'écrire : **huit** écrans gardaient leur onglet dans un `useState` — Conformité (3), États financiers (4), Rapports (5), Obligations (3), Portail (3), Demandes (5), Paramètres (4), Atelier des états (4), Fiscalité (5, avec un `?onglet=controles` codé en dur pour un seul onglet). Aucun lien profond, retour au premier onglet après rechargement ; et la pilule animée de `Tabs` portait un `layoutId` **global**, qui la faisait glisser d'une barre d'onglets à l'autre. |
| Décision | **La mécanique est écrite une fois** : `useOngletUrl(valides, defaut)` lit `?onglet=` (validé), le réécrit en `replace` sans détruire les autres paramètres. Les écrans ne déclarent plus que `ONGLETS` et son défaut au niveau module ; les changements programmés (`setTab("x")` après un import ou une action) passent par `choisirOnglet`, donc l'URL suit le code et pas seulement le clic. La Liasse et la Comptabilité migrent sur le même hook (la copie de la P77 disparaît), et `Tabs` prend un `layoutId` **par instance** (`useId`). |
| Livré | `src/lib/useOngletUrl.ts` (nouveau) · `ongletUrl.ts` (`readonly string[]`) · **dix** pages (`Accounting`, `Liasse`, `ConformityWorkshop`, `Financials` ×2, `Obligations`, `Portal`, `Requests`, `Settings`, `StatementsWorkshop`, `Tax`) · `components/ui.tsx` (`useId`, pilule par instance) · `ongletPartout.test.ts` (5 tests) · `ongletUrl.test.ts` mis à jour (exige le hook) |
| Mesures | **10** écrans sur 10 utilisent le hook ; **0** `setTab` restant dans `src/pages` ; **0** `setParams(` hors du hook ; 3 changements programmés d'onglet dans l'Atelier des états, 2 au Portail, 2 aux Rapports suivent désormais l'URL ; Fiscalité garde `?onglet=controles` et gagne les quatre autres ; identifiants rendus ⊆ identifiants validés sur les 8 écrans simples ; défaut présent dans sa liste partout |
| Vérifications | `tsc` 0 erreur · `vitest` **808/808** (82 fichiers, 5 nouveaux ; les 803 antérieurs passent, le garde-fou P77 étant mis à jour et non affaibli) · build 13,43 s / 2 505,66 kB · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Les sous-vues qui ne sont pas des `Tabs` (filtres, vues conditionnelles) restent hors URL · pas de DOM de test (le hook n'est vérifié qu'indirectement) · l'URL passe par le routeur, donc le lien profond garde son `#/`. |

## P83 — Un export mort est une promesse : l'audit le dit, et on les retire (PR #98)
| Point | Détail |
|---|---|
| Symptôme | `npm run audit:dead` annonçait **478 exports sans usage sur 1 153**, et le registre le disait déjà trompeur. Cause : le script comptait « mort » tout export qu'aucun **autre** fichier ne nomme — donc une constante regroupée dans un tableau du même fichier, une fonction utilisée seulement par un test et un export que personne ne nomme tombaient dans le même sac. Second défaut mesuré : **12,9 s** par exécution (le dépôt était relu pour chaque export), donc un audit qu'on ne lance pas. |
| Décision | **L'audit classe, et le dépôt doit rester sans export mort.** `dead-exports.mjs` lit chaque fichier une fois et range chaque export en `vivant` / `tests` / `interne` / `archive` / `mort` ; `retirer-exports-morts.mjs` retire les morts **avec l'API TypeScript** (jamais un balayage d'accolades) ; `exportsMorts.test.ts` interdit tout retour. Les modules `archive/` sont comptés à part : leur en-tête dit qu'ils sont conservés pour mémoire. |
| Livré | `scripts/dead-exports.mjs` (réécrit, cache + catégories, `--morts`) · `scripts/retirer-exports-morts.mjs` (nouveau, `--appliquer`) · `src/lib/__tests__/exportsMorts.test.ts` (4 tests) · `src/scripts.d.ts` (déclaration minimale) · **79 exports morts** et **4 modules vides** supprimés (`production/{index,zones,dependencyGraph,scoring}`) |
| Mesures | 478 « sans usage » (3 cas mélangés) → **0 mort**, 223 « export inutile » (code vivant), 111 « tests seuls », 39 archives · audit **12,9 s → 1,3 s** · 1 153 → 1 038 exports analysés · **+213 / −1 826** lignes sur 31 fichiers |
| Vérifications | `tsc` 0 erreur · `vitest` **812/812** (83 fichiers, 4 nouveaux ; les 808 antérieurs passent) · build 13,50 s / 2 505,35 kB (−0,31 kB) · `check:conflicts` propre · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | 223 exports « internes » (seul le mot `export` est inutile) · 111 exports « tests seuls » à trancher un par un · pas de vérification des types exportés jamais instanciés hors `tsc`. |

## P84 — Une règle de cabinet ne se répète pas dans chaque dossier (PR #99)
| Point | Détail |
|---|---|
| Symptôme | La P79 réglait la politique de tiers **dossier par dossier** et l'avait assumé. Or un cabinet applique la même règle de tenue à tous ses dossiers : la régler cinquante fois, c'est ne pas la régler, et un dossier oublié passe. Rien, dans l'application, ne reliait une règle de tenue à un cabinet — alors que les dossiers de la démonstration appartiennent bien à une organisation. |
| Décision | **La politique se résout : dossier d'abord, cabinet ensuite, silence sinon.** `politiqueTiers.ts` (pur) rend `{ exige, origine }` et un libellé prêt à afficher ; `Organization.exigerTiersALaValidation` porte la règle du cabinet ; `setExigerTiersCabinet` l'active **en refusant** si un dossier **héritier** a déjà des pièces validées sans auxiliaire (noms + comptes) ; `setExigerTiers(companyId, null)` efface la surcharge d'un dossier ; `setEntryStatus` lit la résolution. Un réglage explicite de dossier (`true` comme `false`) prime — un dossier qui a dit « non » n'est pas forcé par un changement de cabinet. |
| Livré | `src/lib/politiqueTiers.ts` (nouveau) · `types.ts` (`Organization.exigerTiersALaValidation`) · `actions.ts` (`setExigerTiersCabinet`, `setExigerTiers(…, boolean \| null)`, résolution dans `setEntryStatus`, audit `POLITIQUE_TIERS_CABINET`) · `pages/Settings.tsx` (`PolitiqueCabinetCard`) · `pages/Accounting.tsx` (badge d'origine + retour à l'héritage) · `politiqueCabinet.test.ts` (8 tests) |
| Mesures | Résolution : dossier vrai/cabinet faux → `dossier` · dossier faux/cabinet vrai → `dossier` (le « non » tient) · muet → `cabinet` · rien → `aucune` · démonstration : activation au cabinet **refusée**, « 1 dossier héritier (SARL Technologie Lomé) », réglage inchangé · cabinet actif + pièce sans auxiliaire → **refusée**, statut `draft` · cabinet actif + dossier `false` → **validée** · `setExigerTiers(cid, null)` → champ `undefined`, retour à l'héritage · **1** trace `POLITIQUE_TIERS_CABINET` |
| Vérifications | `tsc` 0 erreur · `vitest` **820/820** (84 fichiers, 8 nouveaux ; le garde-fou P79 est mis à jour, pas affaibli) · build 13,12 s / 2 509,01 kB · `check:conflicts` propre · `audit:dead` toujours **0 export mort** · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Pas de politique par type de dossier ni par exercice · la surcharge est un booléen, pas un jeu de règles · pas d'outrepassement tracé par pièce · les 62 pièces validées de la démonstration empêchent d'activer la règle au cabinet (le refus le dit). |

## P85 — Une date qu'on ne sait pas lire n'est pas une date lue (PR #100)
| Point | Détail |
|---|---|
| Symptôme | L'extracteur de pièces conservait le texte brut quand `parseDate` échouait (voulu depuis P71), mais **rangeait le champ en `read`** avec la confiance du motif (85 %) : mesuré sur `Date : 32/13/2026`, l'écran affichait « Date de la pièce · Lu · 32/13/2026 », `readCount` comptait un champ de plus et aucun avertissement ne demandait de correction. Même chose pour `05/13/2026` (mois 13). Une pièce impossible passait pour complète. |
| Décision | **Le statut suit la lecture, pas le motif.** Si `parseDate(raw)` échoue : statut `unreadable`, confiance **0**, valeur = texte brut (on ne cache pas ce qu'on a vu), note « Date non reconnue — à saisir manuellement » ; un helper interne `avertissementsDeChamps` produit l'avertissement pour les trois lecteurs de texte (PDF texte, CSV/TXT, classeur). La date lisible reste inchangée (forme canonique, confiance du motif). Rien n'invente de date du jour. |
| Livré | `src/lib/ocr.ts` (statut de la date, `avertissementsDeChamps` branchée sur 3 lecteurs) · `ocrDate.test.ts` (6 tests) · écran Documents inchangé (le badge `unreadable` s'appelait déjà « Illisible ») |
| Mesures | `32/13/2026` → `unreadable`, valeur brute, confiance **0**, hors décompte des lus · numéro et TTC toujours lus (la pièce n'est pas jetée) · `15/03/2026` → `read`, `2026-03-15`, **0** avertissement de date · `05/13/2026` → `unreadable` · avertissement = libellé + valeur + action |
| Vérifications | `tsc` 0 erreur · `vitest` **826/826** (85 fichiers, 6 nouveaux ; les 820 antérieurs passent) · build 15,48 s / 2 509,50 kB · `check:conflicts` propre · `audit:dead` toujours **0 export mort** · démonstration inchangée (TVA 2 473 332, IS dû 201 900, actif = passif 27 960 921) |
| Reste | Pas de mois en lettres (« 15 mars 2026 » refusé, donc signalé) · pas de confiance intermédiaire · affichage du badge vérifié par le type et le source, pas par un rendu. |

## P86 — Un mois écrit en lettres n'est pas une date illisible (PR #101)
| Point | Détail |
|---|---|
| Symptôme | Le lecteur unique de dates (P71) ne connaissait que les chiffres. Une facture datée « le 15 mars 2026 » n'était **pas repérée du tout** : l'OCR sortait le champ date en `missing` (pièce à 2 champs lus, **0** avertissement) et l'import d'écritures refusait la ligne « Date illisible ». La P85 ne pouvait rien signaler, faute de motif. Mesuré avant : `parseDate("15 mars 2026")` → `null`, `"1er février 2026"` → `null`, `"15 sept. 26"` → `null`, `"le 31 décembre 2025"` → `null` ; `15/03/2026` → `2026-03-15`. |
| Décision | **Un mois écrit en lettres est une date lisible ; une date qu'on ne sait pas composer reste refusée, jamais devinée.** La lecture des mois français (plein, abrégé, accentué, casse libre, article `le` facultatif) entre dans `date.ts`, donc dans **tous** les lecteurs ; l'OCR reçoit deux motifs de repérage (étiqueté « Date : », et nu « le 15 mars 2026 » à confiance plus basse) et garde la validation P85 (`32 mars 2026` → `unreadable`, confiance 0). Refus assumés : mois sans jour (`mars 2026`), mois ambigus (`mar`, `jui`, `ju`), mois anglais. |
| Livré | `src/lib/date.ts` (table `MOIS_EN_LETTRES` **non exportée**, `sansAccents`, `numeroDeMois`, branche de `parseDate`, doc du lecteur) · `src/lib/ocr.ts` (2 motifs de date en lettres, commentaire P85 mis à jour) · `src/lib/__tests__/dateLettres.test.ts` (10 tests) · effets hérités sans code en plus : import d'écritures (`parseImportDate`), FEC (`fecDate`), OCR. |
| Mesures | `15 mars 2026` → `2026-03-15` · `1er février 2026` → `2026-02-01` · `15 FÉVR. 26` → `2026-02-15` · `le 31 décembre 2025` → `2025-12-31` · `15-sept-2026`, `15/mars/2026`, `3 août 2024` lus · `mars 2026`, `15 mar 2026`, `15 jui 2026`, `15 March 2026` → `null` · `32 mars 2026`, `29 février 2025`, `31 avril 2026` → `null`, `29 février 2024` → `2024-02-29` · `fecDate("le 1er janvier 2026")` → `20260101` · OCR « Date : 15 mars 2026 » : `read`, `2026-03-15`, 0 avertissement, date comptée dans les lus · OCR « Date : 32 mars 2026 » : `unreadable`, confiance 0, texte brut conservé, avertissement « à saisir manuellement » · import CSV daté « 15 mars 2026 » : **3 lignes importées** (avant : 3 refus), total débit = crédit 1 180 000. |
| Vérifications | `tsc` 0 erreur · `vitest` **836/836** (86 fichiers, 10 nouveaux ; les 826 antérieurs passent) · build 12,89 s / 2 510,37 kB · `check:conflicts` propre · `audit:dead` **0 mort** (669 vivants · 225 internes · 111 tests · 39 archives, inchangé) · démonstration inchangée (tests fiscaux et bilanciels de la démo verts). |
| Reste | Mois anglais non lus (vocabulaire tenu au français) · dates sans jour refusées · pas de confiance OCR intermédiaire · pivot 69/70 toujours assumé et non paramétrable. |

## P87 — Un export que personne n'importe n'est pas une API (PR #102)
| Point | Détail |
|---|---|
| Symptôme | L'audit des exports (P83) comptait encore **225** exports « internes » sur 69 fichiers : le code est vivant (son propre fichier l'appelle), mais le mot `export` ne sert à rien — aucun module ne l'importe. Un `export` est pourtant une **promesse de contrat** : lire `export function X()` laisse croire que c'est la porte d'entrée du module. Concentrations : `engine/agregateurs.ts` 29, `types.ts` 17, `analytics.ts` 9, `obligations.ts` 9, `actions.ts` 7. |
| Décision | **Ce qu'un fichier exporte, c'est ce que les autres fichiers utilisent.** `retirer-exports-morts.mjs` apprend `--internes` : il retire le **mot** `export` (la déclaration reste), sur l'AST, avec trois garde-fous — jamais un `export default`, jamais une déclaration à plusieurs noms dont un seul est interne, listes `export { … }` et `export type { … }` traitées séparément. Le garde-fou de test `exportsMorts.test.ts` exige désormais **0 export interne**, en plus de 0 mort. |
| Livré | `scripts/retirer-exports-morts.mjs` (`retirerMotExport`, mode `--internes`, listes `export type`) · **225** mots `export` retirés dans **69 fichiers** (`engine/agregateurs.ts` 29, `types.ts` 17, `analytics.ts` 9, `obligations.ts` 9, `actions.ts` 7, `accounting.ts` 6, `fiscalCoherence.ts` 6, `tax.ts` 6, `entryImport.ts` 5, `reports.ts` 5…) · `src/lib/actions.ts` : interface `PlatformAnnouncement` **supprimée** (déclarée morte par le compilateur, voir mesures) · `src/lib/__tests__/exportsMorts.test.ts` (2 nouveaux tests, seuil de total corrigé de > 900 à > 800) · `docs/AUDIT_EXPORTS_MORTS.md` (section P87, verdict `PlatformAnnouncement` de la P27 corrigé). |
| Mesures | Audit : 1 044 exports → **819** ; internes **225 → 0** ; morts 0 ; tests seuls 111 ; archives 39 ; vivants 669 (inchangé) · `--internes` retire **225 sur 225**, aucun « non retirable » · le compilateur a trouvé **1** fausse catégorie : `PlatformAnnouncement`, « interne » seulement parce que son **nom** figure dans une chaîne de la trace d'audit — `tsc` TS6196 a tranché, la déclaration est partie (le libellé de la trace reste, c'est une donnée) · aucun comportement modifié : les 225 noms restent appelés au même endroit. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **838/838** (86 fichiers ; 2 nouveaux, 836 antérieurs verts) · build 13,51 s / 2 510,32 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** · démonstration inchangée (tests fiscaux, bilanciels et de paie verts). |
| Reste | **111 exports de test seul** à trancher un par un (oracle ou code mort) · les noms comptés par chaîne de caractères restent un angle mort de l'audit, couvert par `tsc` · rien à changer pour les archives (39). |

## P88 — Un contrôle sans nom ne dit rien à personne (PR #103)
| Point | Détail |
|---|---|
| Symptôme | Le registre portait « ~199 champs sans `aria-label` » sans jamais l'avoir mesuré. Mesure faite : **faux dans les deux sens**. Trop haut — 134 champs sur 227 sont nommés **implicitement** par le `<label>` que rend `<Field>` (association valide) ; trop bas — un balayage de **texte** rate les vrais oublis, parce que `onClick={() => …}` contient un `>` qui coupe la balise et qu'une paire `<button>…</button>` mal appariée blanchit les boutons-icônes (1 bouton vu au balayage, **19** à l'arbre syntaxique). Réellement muets : **55** contrôles et boutons — recherche de comptes, quatre champs d'une ligne d'écriture, corbeille « supprimer la ligne », flèches du calendrier, sélecteur de dossier actif, cases de sélection, formulaire de demande du portail. |
| Décision | **Ce qu'un contrôle est se dit dans son nom, pas dans son voisinage.** Nouvel audit `scripts/audit-aria.mjs` (`npm run audit:aria`) lu sur l'**arbre syntaxique** : un contrôle est nommé par `aria-label`/`aria-labelledby`/`title`, par une enveloppe `<label>`/`<Field>`, ou par un `htmlFor` du même fichier ; un bouton l'est par ces attributs ou par un **mot visible** (icône = non, valeur interpolée = oui). Deux exceptions nommées : les primitives de `ui.tsx` et `type="hidden"`. Les 55 oublis reçoivent un libellé qui dit la ligne (« Compte de la ligne 2 »), l'objet (« Supprimer le tiers … ») ou la fonction (« Mois précédent ») — jamais un « bouton » générique. |
| Livré | `scripts/audit-aria.mjs` (nouveau, ~170 l.) · `package.json` (`audit:aria`) · `src/scripts.d.ts` (déclaration) · **18 fichiers nommés** : `AppLayout` (menu, menu utilisateur, fermeture, dossier actif), `GlobalSearch`, `DocumentViewer` (exercice/mois, détacher), `EntryEditor` (compte/libellé/débit/crédit/suppression **par ligne**), `AccountInquiry` (filtre par tiers), `AIAssistant` (question, envoi), `Accounting` (recherches compte/tiers, écritures à importer, code de lettrage, sélection de ligne, grand livre, tiers modifier/supprimer), `AdminPages` (recherches, filtre d'organisation, prix du plan, actions), `Companies` (recherche, nom/nature/date du document, suppression), `Documents` (recherche, complétion de champ par `def.label`), `Liasse` (B2–B7, rôle de colonne), `Obligations` (filtres, mois précédent/suivant, horizon), `Operations` (règles, stock ±, article), `Portal` (champs d'acte par `f.label`, message), `Requests` (statut de demande, champs de ligne, suppressions, filtres), `StatementsWorkshop` (session), `Tax` (exercice, motif, statut d'échéance, taille d'entreprise), `WorkbookExtractor` (feuille, contenu extrait) · `src/lib/__tests__/nomsAccessibles.test.ts` (3 tests, dont un **cas fabriqué** : nommé → 0 anomalie, fautif → 2). |
| Mesures | Audit avant : **55** anomalies (53 contrôles, 2 boutons) sur 227 contrôles, 260 boutons, 4 images · après : **0** · le balayage de texte initial, pour comparaison, annonçait 35 champs muets dont la moitié étaient nommés, et **1** bouton muet au lieu de 19 · libellés les plus fréquents : recherche (9), ligne d'écriture (8), suppression (7). |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **841/841** (87 fichiers, 3 nouveaux ; les 838 antérieurs verts) · build 13,78 s / 2 513,13 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (819 exports, inchangé après correction d'un `export` parasite dans une fixture de test qui gonflait le compte) · aucun changement de disposition ni de comportement. |
| Reste | Pas de test de rendu (pas de DOM de test dans ce dépôt) : la vérification est statique, plus le cas fabriqué · les libellés sont en français en dur (pas d'i18n) · les `aria-describedby` d'aide restent portés par `Field` seul · navigation clavier des tableaux toujours partielle (point 12 du registre). |

## P89 — Un exercice N-2 n'est pas l'exercice courant (PR #104)
| Point | Détail |
|---|---|
| Symptôme | La lecture des en-têtes de balance (P72) connaissait deux périodes, N et N-1. Mesuré sur la base `de7ea8c`, une balance à **trois** exercices (`SD N · SC N · SD N-1 · SC N-1 · SD N-2 · SC N-2`, ligne `4111 Clients 1 000 … 500 … 300`) : `detecterEntetesBalance` affectait les colonnes **N-2** aux **mouvements de N** (`mouvementDebitN = 6`, `mouvementCreditN = 7`) et l'import lisait `{ débit: 0, crédit: 300 }` au lieu de `{ débit: 1 000, crédit: 0 }` ; `balance6` lisait juste mais ne disait rien des colonnes écartées. Deux causes : (1) toute période non reconnue valait N ; (2) une colonne reconnue dont le créneau était déjà pris **retombait dans la catégorie suivante** (solde → mouvement), faute de `continue`. |
| Décision | **Une colonne d'un exercice qu'on ne modélise pas est écartée, pas reclassée — et l'écart se dit.** `PeriodeColonne` gagne `n2` et `autre` (N-3 et au-delà), lues **avant** la catégorie ; ces colonnes vont dans `EntetesBalance.ignorees`, comptent comme colonnes de montants (l'en-tête reste un en-tête) et n'occupent aucun créneau. Chaque branche se termine par un `continue` dès qu'elle a reconnu la colonne, prise ou non. Les deux lecteurs publient l'avertissement nommant les colonnes, et **refusent** le fichier quand seules des colonnes antérieures existent (sans rattrapage par le contenu, qui relirait N-2 comme N). |
| Livré | `src/lib/balanceEntetes.ts` (`PeriodeColonne`, `periodeDe`, `ignorees`, type `CreneauMontant`, `continue` systématiques, tableau neuf à chaque lecture) · `src/lib/balanceImport.ts` (`detectHeaderRow` rend les en-têtes, `avertirColonnesAnterieures`, refus `aucuneColonneCourante`, `refusExerciceCourant` qui coupe la détection par contenu) · `src/lib/balance6.ts` (avertissement nommé + erreur si l'exercice courant manque) · `src/lib/__tests__/balanceExercices.test.ts` (10 tests). |
| Mesures | Trois exercices : import `4111` **1 000 au débit** (avant : 300 au crédit), avertissement « « Solde débiteur N-2 », « Solde créditeur N-2 » — un exercice N-2 n'est pas l'exercice courant » ; `balance6` N = 1 000 débit / N-1 = 500 crédit · N-2 seul : **refusé** (`ok: false`) par les deux lecteurs avec « Aucune colonne de l'exercice courant » · `N-3` : `ignorees [4, 5]`, mouvements N intacts · créneau déjà pris : `mouvementDebitN = -1` (plus de glissement) · balance saine (N seul, N + N-1) : **aucun** nouvel avertissement. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **851/851** (88 fichiers, 10 nouveaux ; les 841 antérieurs verts) · build 12,19 s / 2 514,33 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (819 exports) · `audit:aria` **0** anomalie (227 contrôles · 260 boutons). |
| Reste | N-2 n'est **pas importée** (le dossier ne modélise que N et N-1 : reconnaître N-2 sert à l'écarter) · le repli positionnel des balances sans en-tête est inchangé · pas de contrôle d'écran sur les colonnes écartées (l'avertissement est dans le rapport d'import). |

## P90 — Le repli positionnel ne devine pas le côté (PR #105)
| Point | Détail |
|---|---|
| Symptôme | Sans en-tête, `balance6` supposait **toujours** six colonnes et prenait les montants en valeur absolue. Mesuré sur `c74ae8f` : une balance « Compte · Libellé · Solde signé » sortait `4011 Fournisseurs -774 000` à **774 000 au débit** (signe jeté) alors que l'import le lisait à 774 000 au **crédit** ; une balance « Compte · Libellé · Débit · Crédit » (quatre colonnes, la forme la plus banale) ne rendait **aucune ligne** à l'import, parce que ses montants entiers (`5 000`) sont classés « codes de compte » et n'étaient donc ni nombres ni texte ; un fichier de deux colonnes était lu par l'import et refusé par `balance6`. Deux lecteurs, deux erreurs opposées sur des fichiers voisins. |
| Décision | **Le repli lit la forme du fichier ; ce qu'il ne peut pas trancher, il le refuse.** `balance6` : 2 ou 3 colonnes dont la dernière est numérique → solde signé (annoncé) ; 4 à 6 → disposition supposée historique (annoncée) ; au-delà de 6 → excédent nommé et non lu ; moins de 4 colonnes sans montant → refus explicite. `balanceImport` : deux colonnes numériques restantes (montants entiers compris) → débit puis crédit supposés et dits ; une seule, même entière → solde signé ; plus de deux → rien n'est deviné. Un test d'**accord** vérifie que les deux lecteurs donnent les mêmes totaux, ou refusent tous les deux. |
| Livré | `src/lib/balance6.ts` (`indexMontant` selon la largeur, branche solde signé pour 2 et 3 colonnes, `repliTropEtroit` + erreur nommant la forme attendue, avertissement « au-delà de la 6e colonne ») · `src/lib/balanceImport.ts` (`restantes` : hypothèse deux colonnes numériques, `nums.length === 1 || restantes.length === 1` → solde signé) · `src/lib/__tests__/balanceRepli.test.ts` (10 tests, dont l'accord des deux lecteurs). |
| Mesures | `4011 -774 000` : **774 000 au crédit** des deux côtés (avant : 774 000 au débit côté 6 colonnes) · 4 colonnes D/C sans en-tête : import **2 lignes** (avant 0), totaux égaux à `balance6` · 3 colonnes positives : import lit 2 lignes (avant refus), même total (7 000) · 2 colonnes de montants : solde signé lu des deux côtés · 2 colonnes sans montant / 1 colonne de texte : **refus** explicite des deux · 7 colonnes : « 1 colonne(s) au-delà de la 6e ignorée(s) » · 6 colonnes : « disposition supposée » toujours annoncée. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **861/861** (89 fichiers, 10 nouveaux ; les 851 antérieurs verts) · build 12,70 s / 2 515,83 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (819 exports) · `audit:aria` **0** anomalie (227 contrôles · 260 boutons). |
| Reste | Un fichier de six colonnes sans en-tête reste ambigu et refusé (choix assumé) · pas de prévisualisation du mapping supposé à l'écran (l'avertissement vit dans le rapport d'import) · la détection par en-tête (P72) et les périodes (P89) sont inchangées. |

## P91 — Un export que seul un test importe n'est pas une API (PR #106)
| Point | Détail |
|---|---|
| Symptôme | L'audit comptait **111 exports** « vivants mais utilisés seulement par des tests », traînés depuis la P87 comme « à trancher ». Treize n'étaient cités **nulle part** dans l'application, pas même dans leur propre fichier : le test était leur unique client. Le test ne tient pas une promesse à lui seul — et deux de ces promesses manquaient à l'écran : `describeCompletion` savait dire **quelles** notes manuelles restent (l'écran Liasse n'affichait qu'un compteur muet), et `fiscalCheckDecisionsFor` était la troisième copie d'un filtre que `Financials` et `Tax` refaisaient chacun à la main. À côté, `palette.ts` redéfinissait `NON_TEXT_MIN = 3` et `TEXT_MIN = 4.5`, déjà définis dans `contrast.ts`. |
| Décision | **Un export que seul son test appelle doit tenir une promesse : soit l'application s'en sert, soit il nomme une règle qu'on veut mesurer, soit il disparaît.** Sur les treize : **8 supprimés** (doublons d'un chemin vivant — `tvaCreditReporte`, `unmappedCodes`, `urlAvecOnglet`, `zoneDe`, `describeContrast`, `rampColors`, `rampIsReadable` — et `palette.TEXT_MIN`, ramené à sa définition unique), **2 branchés** (`describeCompletion` → écran Liasse ; `fiscalCheckDecisionsFor` → sélecteur pur partagé par `Financials` et `Tax`), **3 gardés** comme règles nommées (`bestTextRatio`, `runEngine`, `resetToasts`), plus **4 révélés** par les suppressions et gardés (`PALETTE`, `NON_TEXT_MIN`, `wcagLevel`, `paysInfo`). Les **105** restants vivent dans leur module : c'est le mot `export` qui n'a d'usage que dans les tests, pas le code. |
| Livré | `src/lib/contrast.ts` (seuils WCAG uniques : `TEXT_MIN`, `TEXT_LARGE_MIN`, `TEXT_AAA_MIN`, `NON_TEXT_MIN`, employés par `wcagLevel` ; `describeContrast` supprimé) · `src/lib/palette.ts` (seuils dupliqués retirés, `rampColors`/`rampIsReadable` supprimés, import de `contrast.ts`) · `src/lib/actions.ts` (`tvaCreditReporte` supprimé, `fiscalCheckDecisionsFor` devenu sélecteur pur `(decisions, companyId, exercise)`) · `src/lib/pays.ts` (`zoneDe` supprimé) · `src/lib/etatsMapping.ts` (`unmappedCodes` supprimé) · `src/lib/ongletUrl.ts` (`urlAvecOnglet` supprimé) · `src/pages/Liasse.tsx` (`describeCompletion` affiché : « 3/15 saisies · restent DIRIGEANTS, EFFECTIFS ») · `src/pages/Financials.tsx`, `src/pages/Tax.tsx` (lecture unique des décisions) · tests `contrast`, `palette`, `surfaces`, `pays`, `etats`, `ongletUrl`, `creditTva`, `fiscalCheckDecisions`, `manualNotes`, `exportsMorts`. |
| Mesures | Audit : **111 → 105** exports de test seul (811 exports au total, 667 vivants, **0 mort, 0 interne**, 39 archivés) ; **7** exports « aucun usage applicatif ni interne », tous justifiés dans la garde. Garde vérifiée **en échec** : un module exportant une fonction appelée par un seul test fait tomber `exportsMorts.test.ts` (liste exacte) et son plafond. Un seuil WCAG : une seule définition (`contrast.ts`). |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **865/865** (89 fichiers ; 10 nouveaux tests) · build 13,35 s / 2 516,14 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (811 exports) · `audit:aria` **0** anomalie (227 contrôles · 260 boutons). |
| Reste | Les **105** coutures de test restantes (le code vit dans son module) : les refermer est un chantier de tests, pas de produit ; le compte est plafonné. `paysInfo` n'est plus lu par l'application que par la donnée de référence — à rebrancher si un écran affiche un jour la fiche pays. |

## P92 — Un mois sans quantième n'est pas une date illisible (PR #107)
| Point | Détail |
|---|---|
| Symptôme | La P86 lisait un mois **français** avec un jour ; deux formes réelles restaient dehors. **Mois anglais** : `parseDate("15 March 2026")` et `parseDate("March 15, 2026")` → `null`, la ligne d'écriture était refusée. **Mois sans quantième** : `parseDate("mars 2026")` → `null` — c'est la bonne réponse, on n'invente pas le 1er — mais le message disait « Date illisible « mars 2026 » », et l'OCR déclarait le champ date **`missing`** (« champ absent ») sur un document qui portait visiblement une date. Un refus juste avec un motif faux n'aide personne. |
| Décision | **Ce qui est lisible se dit, ce qui manque se nomme, ce qui n'existe pas se refuse.** Les mois **anglais** entrent dans `date.ts` (une seule table, deux ordres, abréviations non ambiguës) ; `mar` cesse d'être refusé — un jour de semaine ne se tient pas entre le quantième et l'année, donc `mar` y est mars ; `jui`/`ju` restent refusés (juin/juillet). Un mois **sans jour** reste refusé comme date, mais `parsePeriode` le lit comme **période** (`{ year, month }`) et les appelants nomment le quantième manquant. Aucune période n'est convertie en 1er du mois. |
| Livré | `src/lib/date.ts` (table anglaise + forme « mois jour année » + `parsePeriode`, qui refuse une date fausse comme `32 mars 2026`) · `src/lib/entryImport.ts` (motif « le mois est lisible (03/2026), mais il n'y a pas de quantième ») · `src/lib/ocr.ts` (motif de période ; champ `unreadable` avec le motif au lieu de `missing`) · `src/lib/__tests__/datePeriode.test.ts` (13 tests) · `dateLettres.test.ts` (deux attentes changent volontairement : `15 mar 2026` et `15 March 2026` se lisent). |
| Mesures | `parseDate("15 March 2026")` = `parseDate("March 15, 2026")` = `parseDate("Mar 15 2026")` = `parseDate("15 mar 2026")` = **`2026-03-15`** (avant : `null`) · `parseDate("mars 2026")` toujours `null`, `parsePeriode("mars 2026")` = `{2026, 3}` · import daté « mars 2026 » : « Date « mars 2026 » : le mois est lisible (03/2026), mais il n'y a pas de quantième… » (avant : « Date illisible ») · OCR « Date : mars 2026 » : `unreadable` + motif (avant : `missing`) · `parsePeriode("32 mars 2026")` = `null` (date fausse, pas période). |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **878/878** (90 fichiers, 13 nouveaux) · build 14,10 s / 2 517,76 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (812 exports) · `audit:aria` **0** anomalie (227 contrôles · 260 boutons). |
| Reste | Les trimestres (`T1 2026`) restent hors de `parsePeriode` (une période TVA se résout par `resolveTvaPeriode`) · aucune autre langue (les dossiers du produit n'en produisent pas) · une date sans **année** (« 15 mars ») reste refusée. |

## P93 — Un champ lu à 50 % ne se présente pas comme lu (PR #108)
| Point | Détail |
|---|---|
| Symptôme | L'extracteur déclarait `read` dès qu'un motif avait repéré quelque chose, quelle que soit la confiance du motif. Or les motifs ne se valent pas : date étiquetée 85, TVA 85, n° 80, désignation 60, date en chiffres nue 55, date en lettres nue **50**. Tous sortaient avec le même badge vert « Lu » et la même autorité ; la seule réserve affichée était une **moyenne** par pièce (« confiance moyenne 79 % »), qui noyait le champ faible — et ne comptait que les champs `read`. Une pièce dont la seule date est une date en lettres nue annonçait « 3 donnée(s) lue(s) », sans un mot. |
| Décision | **Ce qu'on lit à moitié se dit à moitié.** Un champ repéré par un motif sous le seuil (`SEUIL_CONFIANCE = 70`, constante interne) garde sa valeur — elle est réelle, on ne la jette pas — mais prend le statut **`uncertain`** (« À confirmer ») et produit un avertissement nommé avec sa confiance. Une seule règle (`statutDepuisConfiance`), employée par le lecteur de pièces **et** par les données de démonstration. Les compteurs cessent d'être recopiés par cinq moteurs : un champ à confirmer n'est plus compté comme illisible, et une pièce dont tout est à confirmer reste `readable`. |
| Livré | `src/lib/ocr.ts` (statut `uncertain`, `statutDepuisConfiance`, `compterChamps` unique, avertissements nommés, `uncertainCount` dans le résultat) · `src/lib/types.ts` (statut du champ, `uncertainCount`) · `src/lib/actions.ts` (`runOcr` : valeur conservée, moyenne sur lu+à confirmer, audit « x lue(s) · y à confirmer · z non lisible(s) ») · `src/lib/seed.ts` (règle partagée ; `doc3` lu à 62 % pour que l'état soit visible en démo) · `src/pages/Documents.tsx` (badge « À confirmer », compteur, phrase d'explication) · `src/lib/__tests__/ocrConfiance.test.ts` (11 tests) · `dateLettres.test.ts` (une attente change volontairement). |
| Mesures | « Lomé, le 15 mars 2026 » : avant `read` confiance 50 sans un mot · après `uncertain`, valeur `2026-03-15` conservée, avertissement « Date de la pièce : lu avec une confiance faible (50 %) — à confirmer » · compteurs : `readCount` 0 / `uncertainCount` 1 pour ce document, `unreadableCount` inchangé (un champ à confirmer n'est pas illisible) · démonstration : `Releve_Ecobank_01.csv` porte 4 champs « À confirmer » (62 %) · la garde de la P91 tient (105 exports de test seul, aucune croissance). |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **889/889** (91 fichiers, 11 nouveaux) · build 11,88 s / 2 519,13 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (813 exports) · `audit:aria` **0** anomalie (227 contrôles · 260 boutons). |
| Reste | Aucun motif n'a changé de confiance : 70 % est écrit dans `ocr.ts`, pas réglable par dossier · pas de service OCR externe (les images restent `unreadable`) · l'écran n'affiche pas encore la confiance chiffrée à côté de chaque badge. |

## P94 — Ce qui se clique à la souris se clique au clavier (PR #109)
| Point | Détail |
|---|---|
| Symptôme | Le registre promet depuis le point 12 la « navigation clavier des tableaux (tri, sélection de ligne) ». Le tri a été livré (PR #45) ; l'activation n'avait jamais été mesurée. Mesure faite sur l'arbre syntaxique : **15** éléments rendus en DOM portaient un `onClick` sans `role`, `tabIndex` ni `onKeyDown`. Dedans, les trois gestes les plus courants du produit : ouvrir un dossier depuis la liste des entreprises, ouvrir une formalité depuis le portail, ouvrir le détail d'une écriture depuis le journal. Un utilisateur au clavier ne pouvait faire aucun des trois. S'y ajoutaient cinq fonds superposés (menus, palette, tiroir, modale) annoncés comme cliquables sans l'être, et 3 `<td onClick>` muets dans le journal. |
| Décision | **Ce qui se clique à la souris se clique au clavier — ou ne se clique pas.** Une seule règle (`src/lib/clavier.ts`, `touchesClavier(action)` : `role="button"`, `tabIndex={0}`, `onKeyDown` sur Entrée et Espace avec `preventDefault`), étalée par les écrans. Les **fonds** sont décoratifs (`aria-hidden`) et se ferment avec **Échap** — ajouté aux menus de la barre supérieure, qui n'en avaient pas. Le journal ouvre son détail par un **vrai bouton** portant `aria-expanded` : un point d'entrée au clavier par ligne, pas trois zones muettes. L'audit `npm run audit:aria` gagne la règle et refuse une activation souris seule. |
| Livré | `src/lib/clavier.ts` (nouveau) · `scripts/audit-aria.mjs` (règle `clavier`, compteur `cliquables`, exemptions nommées : `aria-hidden`, `stopPropagation`/`preventDefault` seuls, composants maison) · `src/components/AppLayout.tsx` (fonds décoratifs, Échap pour notifications, compte et tiroir) · `src/components/GlobalSearch.tsx` et `src/components/ui.tsx` (fond séparé du dialogue — un parent `aria-hidden` aurait masqué la modale) · `src/pages/Accounting.tsx` (bouton de détail) · `Companies`, `AdminPages`, `ConformityWorkshop`, `Financials`, `Portal` (×2), `StatementsWorkshop` (cartes activables) · `src/scripts.d.ts` · `src/lib/__tests__/clavier.test.ts` (10 tests, dont le cas fabriqué qui fait échouer la règle). |
| Mesures | `audit:aria` : **15 → 0** anomalie de clavier (227 contrôles · 261 boutons · 14 éléments cliquables rendus en DOM) · les six écrans à cartes activables étalent `touchesClavier` · le journal n'a plus de `<td onClick>` · Échap ferme notifications, compte et tiroir · cas fabriqué : la garde signale exactement les deux activations souris-seule (et laisse passer `touchesClavier`, `aria-hidden` et `stopPropagation`). |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **899/899** (92 fichiers, 10 nouveaux) · build 14,34 s / 2 520,44 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (814 exports ; la garde de la P91 a de nouveau refusé un export de trop : `estToucheDActivation` est resté interne) · `audit:aria` **0** anomalie. |
| Reste | Pas de navigation par flèches dans les tableaux (motif `grid`) : la P94 rend atteignables les gestes existants, elle n'en ajoute pas · `AttachmentCount` rend son propre `<button>` (hors règle, et nommé par son contenu) · les fonds restent des surfaces de fermeture, pas des contrôles. |

## P95 — La palette part de l'écran où je suis (PR #110)
| Point | Détail |
|---|---|
| Symptôme | Le registre (point 15) promet depuis la P19 des « commandes contextuelles » et un « historique des dernières commandes ». Mesure : `STATIC_COMMANDS` = **18** commandes, **toutes** indépendantes de l'écran. Depuis Comptabilité, ⌘K + « balance » mène à la page Comptabilité — pas à l'onglet Balance, qu'il faut ensuite viser à la souris, alors que les onglets vivent dans l'URL depuis la P92. Et la palette est toujours neuve : l'utilisateur qui lance les contrôles de cohérence trois fois dans l'heure les re-cherche trois fois. |
| Décision | **La palette part de là où je suis.** Une section « Depuis cet écran » en tête (onglets et gestes de l'écran courant), une section « Récents » (5 dernières commandes, la plus récente en tête, sans doublon), et un lien profond qui **ne s'invente pas** : chaque commande déclare l'écran qui honore son `?onglet=`, et la suite lit cette source. « Saisir une écriture » n'est pas un raccourci vers une page : `?onglet=entries&nouvelle=1` ouvre l'éditeur, puis le paramètre se consomme — écrit **une** fois (`useIntention`), pas dans chaque écran. |
| Livré | `src/lib/commandesEcran.ts` (nouveau : 9 écrans, 33 liens profonds) · `src/lib/paletteHistorique.ts` (nouveau : ajout en tête, plafond 5, relecture tolérante, résolution contre le catalogue) · `src/lib/commands.ts` (groupes « Depuis cet écran » et « Récents » ; « Nouvelle écriture » agit) · `src/components/GlobalSearch.tsx` (route courante, sections, mémoire, en-tête « Ici (…) ») · `src/lib/useOngletUrl.ts` (`useIntention`) · `src/pages/Accounting.tsx` (`?nouvelle=1`, sous garde `accounting.create`) · `src/lib/__tests__/paletteContexte.test.ts` (15 tests). |
| Mesures | 33 liens profonds, **tous** honorés par l'écran qu'ils déclarent · 9 écrans couverts, 0 commande pour les écrans sans onglet (`/app`, `/app/documents`, `/portail`) · historique : 6 ajouts → 5 gardés, relance remonte sans dupliquer, `null`/JSON cassé/tableau mixte/identifiant disparu tolérés · garde vérifiée **en échec** : `?onglet=balanceGenerale`, lien sans onglet et écran mal rattaché sont refusés · `?nouvelle=1` consommé (recharger ne rouvre pas l'éditeur). |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **914/914** (93 fichiers, 15 nouveaux) · build 13,72 s / 2 527,54 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (824 exports, 105 de test seul — la garde de la P91 a de nouveau refusé deux constantes et le type `CommandeEcran`) · `audit:aria` **0** anomalie. |
| Reste | Agir sur une **sélection** depuis la palette (valider l'écriture sélectionnée) : aucune sélection de ligne persistante n'existe encore · récents non synchronisés entre appareils · les commandes contextuelles ne couvrent pas les écrans sans onglets. |

## P96 — Le journal se sélectionne, puis se traite (PR #111)
| Point | Détail |
|---|---|
| Symptôme | Le registre promet depuis le point 12 une « navigation clavier des tableaux (tri, **sélection de ligne**) ». Le tri (PR #45) et l'activation au clavier (PR #109) ont été livrés ; la sélection, jamais. Mesure : chaque ligne du journal porte quatre boutons unitaires (détails, pièces, modifier, valider/rejeter) et **aucune case**. Traiter les 20 pièces d'un import = 20 clics sur 20 boutons, avec un message par pièce. La seule sélection du produit est celle du lettrage, et elle ne sert qu'au lettrage. |
| Décision | **Une case par ligne, une case pour la page, une barre qui dit ce qu'elle traite.** L'en-tête est *indéterminée* quand la sélection est partielle. La barre annonce nombre, débit et répartition par statut (`aria-live`). Les actions en lot passent par le **même moteur** que le bouton de ligne (`setEntryStatus`) : mêmes refus (période close, politique tiers, permissions), comptés et **nommés** (« 17 validées · 3 refusées : pièce X — … »). Seule l'intersection sélection ∩ lignes **affichées** est traitée : une écriture filtrée hors de la vue ne bouge pas par surprise. Échap efface la sélection, dans la continuité de la P94. |
| Livré | `src/lib/selection.ts` (nouveau, pur : `basculer`, `basculerPage`, `etatPage`, `selectionnables`, `retirerDeLaSelection`, `resumeSelection`, `traiterEnLot`, `phraseResultat`) · `src/pages/Accounting.tsx` (colonne de cases, en-tête indéterminée, barre de sélection, actions sous `accounting.validate`) · `src/lib/__tests__/selection.test.ts` (17 tests). |
| Mesures | En-tête : aucune / partielle / toutes, et page vide → aucune · 4 lignes dont 1 filtrée → la barre compte 2 pour 2 000 et n'inclut pas l'invisible · lot avec un refus → `traiterEnLot` rend 2 traitées et nomme la 3ᵉ avec son motif · phrase : « 3 validée(s) », « 1 validée(s) · 1 refusée(s) : pièce A — période close », « +2 autre(s) » au-delà de trois · trois appels à `setEntryStatus` seulement (le lot + les deux boutons de ligne) · `audit:aria` : 229 contrôles, 264 boutons, 0 anomalie. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **931/931** (94 fichiers, 17 nouveaux) · build 12,96 s / 2 530,89 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (832 exports, 105 de test seul — trois interfaces rendues internes plutôt qu'exportées pour un test) · `audit:aria` **0** anomalie. |
| Reste | Sélection dans les autres tableaux (balance, tiers, grand livre) · ⌘K ne sait pas encore agir sur la sélection (il faudrait un état de sélection partagé, donc une P dédiée) · pas de suppression en lot (aucune promesse, et c'est irréversible). |

## P97 — La palette agit sur ce que j'ai sélectionné (PR #112)
| Point | Détail |
|---|---|
| Symptôme | Le registre (point 15) donne l'exemple exact : « valider l'**écriture sélectionnée** ». La P95 a livré les commandes d'écran, la P96 la sélection — mais elles ne se parlaient pas : la palette ignorait qu'une sélection existait, et le reste écrit après la P96 le disait sans détour (« il faudrait un état de sélection partagé »). Cocher deux écritures puis les valider demandait de viser la barre à la souris. |
| Décision | **Un fil minuscule entre l'écran et la palette, avec une règle.** L'état partagé (`selectionPartagee.ts`) est notifié par `useSyncExternalStore` — le mécanisme de la base locale, pas un second système. La sélection **appartient à un écran** : la palette ne propose d'agir que sur la route qui l'a publiée, et un écran qui se démonte n'efface pas celle d'un autre. Les commandes passent par `traiterEnLot`/`setEntryStatus`, comme la barre de la P96, et annoncent le résultat de la même façon (traitées comptées, refus nommés). Elles sont absentes sans sélection et pour un rôle sans `accounting.validate`. |
| Livré | `src/lib/selectionPartagee.ts` (nouveau : publier, effacer par écran, `selectionDeLEcran`, abonnement, hook) · `src/lib/commands.ts` (groupe « Ma sélection ») · `src/components/GlobalSearch.tsx` (trois commandes conditionnelles, même moteur, mêmes annonces) · `src/pages/Accounting.tsx` (publie ce qui est affiché, efface en sortant) · `src/lib/__tests__/selectionPartagee.test.ts` (10 tests). |
| Mesures | Publication → la palette voit les identifiants · autre écran → **rien** · liste vide → plus personne ne revendique la sélection · `effacerSelection("/app/parametres")` ne touche pas celle du journal · republication identique → aucun redessin inutile, ordre différent → changement · une copie est rendue (muter le retour ne mute pas l'état). |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **942/942** (95 fichiers, 10 nouveaux) · build 13,61 s / 2 532,58 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (836 exports, 105 de test seul — `lireSelection` et `sAbonnerSelection` sont restés internes plutôt qu'exportés pour un test) · `audit:aria` **0** anomalie. |
| Reste | Sélection dans les autres tableaux · ces commandes ne survivent pas à un changement d'écran (voulu) · aucune action de lot autre que valider/rejeter/effacer. |

## P98 — Le dossier de démonstration ne s'ouvre pas sur des trous (PR #113)
| Point | Détail |
|---|---|
| Symptôme | Le registre (point 18) laissait « les trous d'import du seed (ex. ACH 0106-0114) à expliquer pièce par pièce ». Mesuré : **377** trous au total (ACH 65, BAQ 64, PAI 71, VTE 68, ODV 56, IMM 53) sur 102 pièces. Cause : `let seq = 100` puis `seq += 1` à **chaque** écriture, tous journaux confondus — numéros uniques globalement, troués dans chaque journal. Le contrôle de numérotation (PR #20), livré pour ce travail précis, les signalait donc dans l'onglet Écritures. Le produit se contredisait : `nextEntryNumber` reprend « après le plus grand numéro **du journal** ». |
| Décision | **Le seed applique la règle du produit** : une séquence par journal, repartant de 1, formatée avec le code du journal (`ACH-0001`). Une **pièce importée garde son numéro d'origine** (`AC-0001`, `VT-0001`, `OD-0001`, `BQ-0001`, `BQ-0002`, `SN-0001`) — c'est ce qui arrive à un dossier repris d'un autre logiciel, et chaque préfixe forme sa série continue, sans trou. Aucune exemption n'est ajoutée à `auditNumbering` : c'est la donnée qui a été corrigée. |
| Livré | `src/lib/seed.ts` (`sequences` par code de journal, plus de compteur global) · `src/lib/__tests__/numerotationDemo.test.ts` (9 tests, dont deux qui prouvent que la garde échoue : ancien compteur global → **> 300** trous, pièce retirée → trou signalé). |
| Mesures | Démonstration : `ok`, `gaps = []`, `duplicates = []`, `malformed = []` · séries générées de 1 à N sans interruption · 7 pièces importées intactes · chaque pièce générée porte le code de son journal · l'ancienne règle rejouée produit 377 trous · supprimer `ACH-0002` produit exactement `missing: [2]`. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **951/951** (96 fichiers, 9 nouveaux) · build 13,01 s / 2 532,61 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (836 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | L'`periodId` du seed pointe toujours la première période alors que les dates s'étalent sur l'année : défaut distinct, à mesurer avant d'y toucher · les pièces importées gardent leur préfixe d'origine (décision, pas oubli). |

## P99 — La démonstration rattache chaque pièce au mois qu'elle porte (PR #114)
| Point | Détail |
|---|---|
| Symptôme | Le registre promet un contrôle d'héritage (`auditFiscalYearPlacement`, P76). Mesuré sur la démonstration : **102 pièces sur 102** rattachées à janvier alors que leurs dates couvrent **12** mois — l'onglet Clôture affichait 102 écritures en janvier et 0 de février à décembre, et le contrôle signalait **90** pièces mal rattachées. Deux causes : `periodId: periods[0].id` dans les deux constructeurs de pièces, et des périodes mensuelles s'arrêtant au **28** (la seule pièce du 31 janvier tombait hors de sa propre période, tolérée par le contrôle). |
| Décision | **Une seule fonction décide de la période** : celle dont les bornes contiennent la date (`periodeDeLaDate`), sinon la première — et la garde vérifie qu'aucune pièce n'est hors période. **Une période mensuelle va du 1er au dernier jour du mois**, calculé. Le contrôle d'héritage, lui, ne change pas : sa tolérance sert aux dossiers importés d'ailleurs, c'est la démonstration qui devait être juste. |
| Livré | `src/lib/seed.ts` (`periodeDeLaDate`, `dernierJour`) · `src/lib/__tests__/periodesDemo.test.ts` (8 tests, dont deux cas fabriqués). |
| Mesures | Placement : `ok`, `anomalies = []`, `wrongPeriod = 0`, `wrongFiscalYear = 0`, `unassigned = 0` · répartition réelle : 14 en janvier, 8 en février, 8 en mars, 9 en avril, 7 en mai, 8 en juin, 7 en juillet, 7 en août, 10 en septembre, 7 en octobre, 9 en novembre, 8 en décembre · périodes du 1er au dernier jour · cas fabriqués : tout en janvier → **90** anomalies ; une pièce de juillet déplacée → exactement **1** anomalie, nommée. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **959/959** (97 fichiers, 8 nouveaux) · build 12,75 s / 2 532,77 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (836 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | La tolérance du contrôle d'héritage reste (dossiers importés) · `company2` n'a aucune écriture, ses périodes ne sont donc pas exercées · aucune date de clôture réelle dans la démonstration. |

## P100 — La confiance d'une pièce, c'est son champ le plus faible (PR #115)
| Point | Détail |
|---|---|
| Symptôme | La P93 laissait « afficher la confiance chiffrée ». En le mesurant, le défaut n'était pas l'absence de chiffre mais le chiffre choisi : l'écran affichait la **moyenne** (`ex.confidence`). Neuf champs à 100 % et une **date** à 50 % donnaient « 94 % » — la moyenne excuse exactement le champ qui fait prendre un risque. Second défaut, même écran : `read` ne comptait que `read`/`manual`, si bien qu'une pièce dont **tous** les champs étaient « à confirmer » affichait « Aucune donnée lisible — N zone(s) non déduite(s) » **au-dessus de ses valeurs**. |
| Décision | **Le verdict d'une pièce est celui de son pire champ.** Un seul `uncertain` suffit à dire « à confirmer », quelle que soit la moyenne ; la moyenne reste affichée mais **jamais seule**, toujours accompagnée du champ le plus faible nommé avec son pourcentage ; « lu » inclut `uncertain` (la valeur existe), tandis qu'`unreadable` et `missing` sont comptés à part et **ne tirent pas la moyenne** à zéro ; `bilanConfiance` rend une **phrase**, pas un chiffre. |
| Livré | `src/lib/confiancePiece.ts` (nouveau, pur : `bilanConfiance` → lus / surs / manuels / à confirmer / illisibles / absents, moyenne, plus faible, verdict, phrase) · `src/pages/Documents.tsx` (carte de pièce : compteurs + champ le plus faible, branche « aucune donnée lisible » corrigée ; diagnostic d'extraction : moyenne **et** plus faible **et** phrase) · `src/lib/__tests__/confiancePiece.test.ts` (9 tests). |
| Mesures | 9 × 100 % + date à 50 % → moyenne **95**, verdict `a_confirmer`, plus faible « Date de la pièce (50 %) », phrase contenant « ne rachète pas » · tous sûrs → `sur`, plus faible nommé · 1 lu + 1 illisible + 1 absent → moyenne **80** (pas 27), illisibles/absents comptés à part · tout illisible → `illisible`, moyenne `null` · saisie manuelle comptée comme lecture et jamais désignée plus faible devant une vraie lecture faible. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **968/968** (98 fichiers, 9 nouveaux) · build 13,37 s / 2 534,57 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (837 exports, 105 de test seul — deux interfaces rendues internes) · `audit:aria` **0** anomalie. |
| Reste | La pondération par importance comptable (la date et le montant ne pèsent pas plus que la devise) : décision métier distincte · le seuil de 70 % et les motifs de la P93 sont inchangés. |

## P101 — Réparer plusieurs groupes de tiers d'un coup, à la carte (PR #116)
| Point | Détail |
|---|---|
| Symptôme | Le registre (point 16) laissait « sélection à la carte entre plusieurs comptes ». La réparation existait à trois échelles — ligne (P93), couple compte+tiers fautif (P96), compte entier (P95) — mais **groupe par groupe** : choisir un tiers, cliquer, recommencer. Dans le dossier de démonstration, 62 lignes fautives réparties sur plusieurs comptes et plusieurs tiers posés à tort : en pratique, rien n'est réparé. |
| Décision | **L'unité de sélection est le couple (compte, tiers fautif)** — la seule que le moteur sait réparer sans toucher une ligne saine. Le tiers de remplacement est limité à l'**intersection** des tiers éligibles de tous les comptes sélectionnés : impossible de poser un fournisseur sur un compte client. Quand l'intersection est vide, la barre le dit et n'offre que le détachement. Chaque refus est **nommé** et la sélection ne se vide que des groupes réussis (un refus reste coché pour être revu). Aucune règle métier n'est réécrite : la sélection enchaîne les gestes unitaires existants. |
| Livré | `src/lib/reparationGroupee.ts` (nouveau, pur : clé de groupe, bascule, résumé, intersection des tiers, enchaînement et bilan) · `src/pages/Accounting.tsx` (cases par groupe, barre de sélection, réparer/détacher en lot) · `src/lib/__tests__/reparationGroupee.test.ts` (14 tests). |
| Mesures | 2 groupes sur 2 comptes → l'intersection donne **un seul** tiers (`fo-b`) · compte client + compte fournisseur → intersection **vide**, la barre le dit · 2 groupes réparés → 6 lignes (4 + 2), phrase « 2 groupe(s) réparé(s) · 6 ligne(s) » · un refus → « 1 refusé(s) : 4111/t-four — période close », total de lignes limité aux réussites · détachement sans tiers, phrase au participe « détaché(s) ». |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **982/982** (99 fichiers, 14 nouveaux) · build 14,28 s / 2 538,07 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (845 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | Les 62 lignes de la démonstration restent à affecter : décision de dossier, pas une donnée à inventer · pas de sélection persistante entre écrans · l'écran « Tiers manquants » garde son propre parcours. |

## P102 — La palette part aussi des écrans sans onglets (PR #117)
| Point | Détail |
|---|---|
| Symptôme | La P95 avait donné à la palette les gestes de l'écran courant, mais **seulement des écrans à onglets** : neuf routes, toutes adossées à un `?onglet=` déclaré. Ailleurs — Documents, Banque, Immobilisations, Stocks, Paie, Entreprises — ⌘K ne proposait que d'aller à la page. Or ce sont précisément les écrans où le geste utile est un bouton en haut à droite : téléverser, saisir, créer. |
| Décision | **Une intention plutôt qu'un onglet.** Là où l'écran n'a pas d'onglet, la commande porte un paramètre que l'écran consomme une fois (`?televerser=1` → `useIntention("televerser", …)`), exactement le mécanisme de la P95 : l'action se joue à l'arrivée, le paramètre disparaît, et recharger la page ne rejoue rien. La garde du test accepte désormais un lien profond **soit** par onglet déclaré, **soit** par intention réellement consommée par l'écran visé — une intention inventée fait échouer la suite. |
| Livré | `src/lib/commandesEcran.ts` (6 écrans, 9 commandes de plus : 42 au total) · `src/pages/Documents.tsx` (`televerser`, `a_classer`) · `src/pages/Operations.tsx` (`saisir`, `regles`, `nouvelle`, `nouveau`, `taux`) · `src/pages/Companies.tsx` (`nouvelle`) · `src/lib/__tests__/paletteContexte.test.ts` (garde étendue + cas fabriqué). |
| Mesures | 42 liens profonds, **tous** honorés par l'écran qu'ils déclarent · une intention non consommée (`?imprimer=1`) est refusée · une fiche entreprise hérite des gestes de son écran et ramène à la liste · écrans sans geste (`/app`, `/portail`) → aucune commande · `audit:aria` : 0 anomalie. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **983/983** (99 fichiers) · build 12,13 s / 2 539,95 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (845 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | L'assistant IA et les paramètres n'ont pas de geste à proposer depuis la palette · les commandes d'écran restent sans paramètre métier (pas de « valider la pièce 2026-0007 »). |

## P103 — Un dossier de pièces a son adresse (PR #118)
| Point | Détail |
|---|---|
| Symptôme | Le registre (point 13) laissait écrit : « les sous-vues qui ne sont pas des `Tabs` (filtres) restent hors URL ». C'était exactement l'écran Documents : le dossier ouvert était un `useState` (`{ exercise?, month?, folder?, toclass? }`). Recharger ramenait à la bibliothèque entière, un lien vers « les factures d'achat de mars 2026 » était impossible, et le bouton Retour ne revenait pas au dossier précédent — alors que les onglets, eux, sont dans l'URL depuis la P77. |
| Décision | **Trois paramètres, trois validations** : `?exercice=2026` (quatre chiffres), `?mois=3` (1 à 12), `?dossier=achat` (identifiant réel de l'écran). Une valeur inconnue est **ignorée**, jamais une erreur ; le défaut ne s'écrit pas (la racine reste propre) ; les autres paramètres de l'URL survivent. Ouvrir un dossier **pousse** une entrée d'historique (l'onglet, lui, la remplace — un dossier est une navigation). « À classer » reste une **vue locale** : c'est une boîte de réception, pas un dossier, et un paramètre d'intention qui se réécrirait bouclerait dans l'URL. La mécanique d'URL reste écrite une fois (`filtresUrl.ts` pur + `useDossierUrl` à côté de `useOngletUrl`, garde P82). |
| Livré | `src/lib/filtresUrl.ts` (nouveau, pur : `lireDossier`, `ecrireDossier`) · `src/lib/useOngletUrl.ts` (`useDossierUrl`) · `src/pages/Documents.tsx` (dossier piloté par l'URL, « À classer » séparé) · `src/lib/__tests__/dossierUrl.test.ts` (12 tests). |
| Mesures | `?exercice=2026&mois=3&dossier=achat` → `{2026, 3, achat}` · `?mois=42&dossier=inexistant&exercice=26` → `{}` · `?dossier=douane` (hors liste de l'écran) ignoré · écriture de la racine → `""` · aller-retour identique · `?onglet=entries&q=fac` conservés · un `?mois=3` périmé disparaît quand on ouvre un dossier · plus aucun `useState<{ exercise… }>` dans l'écran. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **995/995** (100 fichiers, 12 nouveaux) · build 12,43 s / 2 540,79 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (850 exports, 105 de test seul — trois clés de paramètres rendues internes) · `audit:aria` **0** anomalie. |
| Reste | Les filtres des autres écrans (journal, obligations, demandes) restent hors URL : même mécanique, lots séparés · l'état de l'arbre déplié et la recherche `q` ne sont pas des adresses (frappe, pas navigation). |

## P104 — Les filtres aussi ont une adresse (PR #120)
| Point | Détail |
|---|---|
| Symptôme | Le registre (point 13) disait, après la P103 : « les filtres des autres écrans (journal, obligations) restent hors URL ». Mesuré sur deux écrans : `const [filter, setFilter] = useState("all")` dans l'onglet Écritures (`src/pages/Accounting.tsx`), `filterCat` et `filterStatus` en `useState` dans `src/pages/Obligations.tsx`. Le statut choisi était perdu au rechargement, le lien vers « les brouillons » menait à la liste complète, le Retour l'ignorait — alors que le dossier de pièces est une adresse depuis la P103 et l'onglet depuis la P77. |
| Décision | **Un filtre est une adresse courte** : une valeur validée contre la liste réelle (`?statut=`, `?categorie=`, `?etat=`), le **défaut jamais écrit** (revenir à « Toutes » retire le paramètre — une URL propre reste propre), une valeur inconnue **retombe sur le défaut** au lieu de montrer une liste vide muette, et les autres paramètres survivent. La mécanique reste écrite une fois : `lireValeur`/`ecrireValeur` purs dans `filtresUrl.ts`, `useFiltreUrl` à côté de `useOngletUrl` (garde P82 : pas de `setParams` dans une page). Différence assumée avec la P103 : un filtre **remplace** l'entrée d'historique (changer de statut n'est pas une navigation, pas de Retour par valeur), un dossier en **pousse** une. |
| Livré | `src/lib/filtresUrl.ts` (`lireValeur`, `ecrireValeur`) · `src/lib/useOngletUrl.ts` (`useFiltreUrl`, `{ replace: true }`) · `src/pages/Accounting.tsx` (`FILTRES_JOURNAL` nommée une fois, source des valeurs valides **et** des boutons ; plus aucun `useState("all")`) · `src/pages/Obligations.tsx` (`?categorie=`/`?etat=`, valeurs valides dérivées des données réelles, bloc filtres remonté avant les statistiques qui en dépendent) · `src/lib/__tests__/filtresUrl.test.ts` (11 tests). |
| Mesures | `?statut=draft` → `draft`, `?statut=brouillon` → `all`, `?statut=` → `all` · `ecrireValeur("all")` → `""` (défaut non écrit), `ecrireValeur("rejected")` → `?statut=rejected` · aller-retour exact sur les cinq statuts · `?onglet=entries&dossier=achat` conservés en écrivant `?statut=draft` · `?statut=draft` **retiré** au retour au défaut · `useFiltreUrl` porte `{ replace: true }`, `useDossierUrl` non (lu dans le code, pas par confiance) · aucun `setParams(` dans les deux écrans. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1006/1006** (101 fichiers, 11 nouveaux) · build 11,93 s / 2 541,28 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (855 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | Les filtres de l'écran **Demandes** et des autres écrans restent hors URL (même mécanique) · la recherche `q` n'est pas une adresse (frappe, pas navigation) · le sous-niveau d'onglets coûte toujours un clic. |

## P105 — Un filtre qui ne filtre rien (PR #121)
| Point | Détail |
|---|---|
| Symptôme | En relisant la P104, un `<Select aria-label="Filtrer par catégorie">` de l'onglet **Bibliothèque** (écran Demandes) n'avait aucun effet : `const [cat, setCat] = useState("all")` était écrit par le select, jamais lu par le filtrage — `const list = catalog.filter((t) => { if (q …) …; return true; })`. Choisir « Paie & social » laissait les 49 modèles en place et le badge « N disponible(s) » inchangé. Troisième mensonge : l'écran vide annonçait « Tous les modèles sont activés » alors que la cause était le filtre. |
| Décision | **La catégorie se résout par l'identifiant, pas par une colonne** : le seed écrit `id: t.id` (identifiant du catalogue), donc `TEMPLATE_BY_ID.get(id)?.category` donne la catégorie sans migration. **Le filtrage devient une fonction pure** (`filtrerCatalogue`), donc mesurable sans écran, et une catégorie inconnue ne filtre pas (défaut de la P104). **Le filtre est une adresse** : `?categorie=` par `useFiltreUrl`, validé contre les dix catégories du catalogue, défaut non écrit. **Un écran vide dit pourquoi** (`raisonListeVide`) : catalogue épuisé ≠ filtre qui cache — le second nomme le nombre de modèles restants ailleurs et propose de retirer les filtres. |
| Livré | `src/lib/bibliotheque.ts` (nouveau, pur : `filtrerCatalogue`, `raisonListeVide`, interfaces rendues internes) · `src/pages/Requests.tsx` (`LibraryTab` : `?categorie=`, liste filtrée par la fonction pure, état vide honnête avec bouton « Retirer les filtres ») · `src/lib/__tests__/bibliotheque.test.ts` (16 tests). |
| Mesures | 49 modèles, 10 catégories, **somme des catégories = 49** (aucun modèle sans catégorie, aucun compté deux fois) · « paie » → **5/49**, l'ancienne règle rejouée en rendait 49 (l'écart est le défaut) · catégorie inconnue (`xyz`) → 49 · recherche « TVA » insensible à la casse et aux espaces · catégorie + recherche se combinent · modèle maison visible seulement sous « Toutes catégories » · vide par filtre → titre distinct de « tous les modèles sont activés », avec le total restant · gardes vérifiées **en échec** : en réintroduisant `catalog.filter(...)` et le titre fixe, 2 tests tombent. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1022/1022** (102 fichiers, 16 nouveaux) · build 12,58 s / 2 542,42 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (857 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | Aucun autre filtre inerte trouvé (`AdminPages` applique `typeFilter`, `Obligations` et le journal sont en URL depuis la P104) · la recherche `q` reste une frappe, pas une adresse · les catégories du filtre sont le vocabulaire du catalogue, pas les seules catégories non encore activées. |

## P106 — Ce qui manque n'est pas ce qui est incertain (PR #122)
| Point | Détail |
|---|---|
| Symptôme | Le registre laissait le reste de la P100 : « la pondération par importance comptable (la date et le montant ne pèsent pas plus que la devise) ». En le mesurant, le défaut grave était en amont : `bilanConfiance` ne distinguait que « lu » et « non lu », donc une pièce dont **seul le numéro** avait été lu sortait `sur` — « tous les champs lus le sont sans réserve » — alors que le montant et la date n'existaient pas. Second défaut, celui du registre : à confiance **égale**, c'était l'ordre du dictionnaire qui nommait le champ, si bien qu'une devise à 60 % lue en premier masquait un montant à 60 %. |
| Décision | **Un champ pèse ce que coûte son erreur** : décisif (3) pour le montant (HT **ou** TTC) et la date, important (2) pour la TVA, le taux, les tiers et le numéro, accessoire (1) pour la désignation et la devise. **La moyenne pondérée s'affiche à côté de la moyenne simple**, jamais à sa place. **À confiance égale, le champ le plus lourd décide**, et la phrase dit sa portée. **Une famille décisive absente rend la pièce `incomplet`** : ce n'est plus une question de pourcentage, c'est une saisie — et ce verdict prime sur « à confirmer » comme sur « sûr ». Enfin la **démo montre l'état** (règle P93) : une pièce dont la ligne du total est coupée par le scan. |
| Livré | `src/lib/confiancePiece.ts` (poids/portées, `pondere`, `plusFaiblePoids`, `plusFaiblePortee`, `manque`, verdict `incomplet`, phrases) · `src/pages/Documents.tsx` (carte : « Il manque … — à saisir à la main » avant tout pourcentage ; diagnostic : moyenne pondérée et couleur `incomplet`) · `src/lib/seed.ts` (`ocrIncomplet` + `doc9` FF-5061 Brico Dépôt) · `src/lib/__tests__/confiancePonderee.test.ts` (14 tests) · `confiancePiece.test.ts` (cas P100 ajustés : leurs pièces portent un montant). |
| Mesures | Seul le numéro lu → `incomplet`, manque « le montant et la date », phrase « aucun pourcentage ne comble un champ absent » · HT seul couvre le montant ; date `unreadable` manque comme une date absente ; montant `uncertain` **ne manque pas** · devise 60 % lue avant un montant 60 % → c'est **le montant** qui est nommé (`decisif`, poids 3) · moyenne 91 % contre pondérée **88 %** quand le champ faible est décisif ; égales quand tous les champs se valent · 8 pièces de démo : 5 `sur`, 1 `a_confirmer`, 1 `illisible`, **1 `incomplet`**, et aucune pièce dite `sur` sans montant ni date · gardes vérifiées **en échec** : règle `incomplet` retirée → 4 tests tombent ; départage par poids retiré (devise placée en premier dans l'ordre de lecture) → le test du champ nommé tombe. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1036/1036** (103 fichiers, 14 nouveaux) · build 12,29 s / 2 544,51 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (857 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | La valeur des poids (3/2/1) est une décision métier écrite en un seul endroit, pas un calcul prouvé · le seuil de 70 % de la P93 est inchangé · `incomplet` n'a pas d'action en lot (« demander les montants manquants aux clients »). |

## P107 — Une ligne de tiers porte un tiers, même en démonstration (PR #123)
| Point | Détail |
|---|---|
| Symptôme | Mesuré sur `seedDatabase()` : **67 lignes** de comptes collectifs (40x/41x), dont **5 seulement** portaient un tiers — **62 lignes sans auxiliaire**, sur 2 comptes et 3 tiers pour 102 écritures. L'écran « Tiers manquants » s'ouvrait donc sur un chantier de 62 lignes, la balance âgée et le FEC ne pouvaient expliquer aucun de ces mouvements, et le réglage « exiger un tiers à la validation » était refusé par le dossier lui-même. Même défaut que la P98 (numérotation) et la P99 (périodes) : la démonstration enseignait le contraire de la règle qu'elle sert à montrer. |
| Décision | **La règle appliquée aux données, pas une reprise à la main** : `attribuerTiersDemo` rattache chaque ligne collective au tiers **que son libellé nomme**, sur son compte collectif (jamais l'écrasement d'une ligne déjà rattachée, jamais une ligne nulle, jamais un compte non collectif, idempotent). Les libellés agrégés de l'historique nomment désormais le tiers (`Clients — Société Alpha SARL`, `Fournisseurs — SDE — Électricité`), et les dettes agrégées sont **réparties par fournisseur** à somme constante (TVA au prorata) : 3 tiers deviennent 9, dont 3 clients en rotation mensuelle. **Ce qui n'est nommé par personne reste sans tiers** : les règlements de décembre portent `Fournisseurs (à ventiler)` et la démonstration montre ainsi l'état « Tiers manquants » — une ligne, pas soixante-deux. |
| Livré | `src/lib/tiersDemo.ts` (nouveau, pur) · `src/lib/seed.ts` (6 tiers de plus, libellés nominatifs, répartition des dettes, `Fournisseurs (à ventiler)` en décembre, application du module avant le retour) · `src/lib/__tests__/tiersDemo.test.ts` (13 tests) · tests existants réalignés sur la nouvelle démo (`thirdParties`, `politiqueTiers`, `fecPeriode`) avec la raison en commentaire. |
| Mesures | 62 → **1** ligne sans tiers (4011, décembre, « à ventiler », 369 709) · lignes de tiers 67 → **90**, dont 89 rattachées · tiers 3 → **9** utilisés (3 clients distincts, 6 fournisseurs) · chaque ligne rattachée porte un tiers du **bon collectif** et du **bon type** · **0 écriture déséquilibrée**, FEC : 102 écritures, **304 lignes** (9 de plus), totaux **inchangés** (80 951 571) · le réglage « exiger un tiers » reste **refusé**, mais pour **1 pièce nommée** au lieu de 62 · gardes vérifiées **en échec** : module retiré du seed → 5 tests tombent. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1049/1049** (104 fichiers, 13 nouveaux) · build 12,45 s / 2 546,84 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (858 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | La ligne « à ventiler » de décembre reste à traiter par l'écran Tiers manquants (c'est son rôle) · la balance âgée n'a toujours pas d'échéances par facture (les tiers n'ont pas de facture datée) · la société 2 de démonstration n'a pas de tiers. |

## P108 — Un groupe d'onglets se souvient, et se parcourt (PR #124)
| Point | Détail |
|---|---|
| Symptôme | Le registre (point 13) laissait « le sous-niveau coûte toujours un clic ». Mesuré dans `GroupedTabs` (`src/components/ui.tsx`, P68 — deux niveaux pour Comptabilité et Liasse) : cliquer l'en-tête d'un groupe appelait `onChange(g.tabs[0].id)`, donc **toujours** le premier onglet. Depuis « Génération », atteindre « Notes annexes » coûtait deux clics, et chaque retour dans le groupe repartait de zéro. Second défaut, muet pour `audit:aria` : la rangée de groupes est un `role="tablist"` sans `onKeyDown`, sans `aria-controls` complet ni `tabIndex` suiveur — ce sont des `button`, donc « cliquables au clavier » — alors que la rangée du dessous a ces règles depuis la P77. |
| Décision | **Un groupe se souvient de son dernier onglet** : mémoire de session (pas une adresse, elle ne s'écrit pas dans l'URL), validée à chaque usage (un onglet disparu retombe sur le premier), et sans effet quand l'onglet actif appartient déjà au groupe. **La règle est pure** (`ongletCible`, `memoriser`) donc mesurable sans écran. **Le sous-niveau se parcourt comme le niveau du dessus** : flèches, Début/Fin, un seul arrêt de tabulation, focus suiveur (règles P77). **Le lien profond gagne toujours** : `?onglet=notes` ouvre Notes, la mémoire ne l'écrase pas. |
| Livré | `src/lib/ongletsGroupes.ts` (nouveau, pur : `ongletCible`, `memoriser`) · `src/components/ui.tsx` (`GroupedTabs` : mémoire, clavier, `id`/`tabIndex`, la rangée intérieure retient aussi le choix) · `src/lib/__tests__/ongletsGroupes.test.ts` (12 tests). |
| Mesures | Groupe « Annexes » avec mémoire `{annexes: "notes"}` → **notes** (l'ancienne règle rejouée rendait `tafire` : un clic de trop) · mémoire d'un onglet supprimé → `tafire` · `?onglet=notes` actif + mémoire `plan` → **notes** (le lien profond n'est pas écrasé) · aller-retour import ↔ annexes retrouve `bal6` puis `notes` · onglet fantôme → mémoire inchangée par identité · groupe inconnu → `null` · 2 tests de composant tombent si `tabs[0]` ou l'absence de `onKeyDown` revient. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1061/1061** (105 fichiers, 12 nouveaux) · build 12,79 s / 2 547,61 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (861 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | La mémoire ne survit pas au rechargement (choix assumé : ce n'est pas une adresse) · l'en-tête du groupe où l'on est ne bascule pas sur son premier onglet (il ne déplace rien) · la palette propose déjà chaque sous-onglet (P95), elle n'a pas été modifiée. |

## P109 — Une pièce incomplète se demande (PR #125)
| Point | Détail |
|---|---|
| Symptôme | Le registre gardait, après la P106 : « `incomplet` n'a pas d'action en lot (« demander les montants manquants aux clients ») ». Mesuré : la démonstration contient une pièce `incomplet` (FF-5061 Brico Dépôt, montant coupé) et **aucun chemin** ne permet de la réclamer. Le cabinet avait l'outil de demande de pièces (P29) et le verdict ; il fallait ressaisir à la main la catégorie, la période, l'échéance et le message. Un contrôle qui ne débouche sur aucun geste ne sert qu'à constater. |
| Décision | **Le verdict produit la demande** : `piecesIncompletes` retient les pièces dont le verdict est `incomplet` — et **seulement** celles-là : une pièce entièrement illisible n'est pas réclamée au client, le service OCR externe est en cause. `projetDeDemande` construit objet, période, échéance (sept jours) et corps à partir des champs réellement absents ; la période suit les pièces (le mois le plus représenté), pas la date du jour. **La demande se voit avant de partir** : modale de confirmation avec objet, période, échéance et corps exacts. **Ce qui est complet ne se demande pas** : sans pièce incomplète, ni bandeau ni bouton. **Un seul chemin d'écriture** : `createDocumentRequest` (statut `sent`, audit `DOC_REQUEST`). |
| Livré | `src/lib/piecesIncompletes.ts` (nouveau, pur : `piecesIncompletes`, `resumeManques`, `projetDeDemande`) · `src/pages/Documents.tsx` (bandeau « Pièces incomplètes dans cette vue » avec résumé par famille, bouton « Demander les compléments », modale de confirmation, création de la demande) · `src/lib/__tests__/piecesIncompletes.test.ts` (12 tests). |
| Mesures | Démo : **1** pièce incomplète (Brico), le scan entièrement illisible est **exclu** · manque `["le montant","la date"]` pour une pièce au seul numéro lu ; un montant `uncertain` ne se demande pas · résumé « 2 pièce(s) — le montant × 2, la date × 2 » · période **février 2026** depuis les pièces, échéance **2026-03-11** à sept jours de la date de référence · le corps cite chaque nom, « il manque le montant et la date », et **aucun montant inventé** (aucune suite de chiffres de valeur) · deux mois mêlés → le mois le plus représenté · gardes vérifiées **en échec** : filtre `manque.length > 0` rétabli (donc scans illisibles inclus) → 2 tests tombent. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1073/1073** (106 fichiers, 12 nouveaux) · build 15,01 s / 2 551,59 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (864 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | L'envoi reste simulé (portail P29) · pas de relance automatique des demandes en retard · la demande est unique et prend la catégorie « achats » par défaut, quel que soit le dossier des pièces. |

## P110 — La palette sait demander à l'assistant, et ouvrir les paramètres (PR #126)
| Point | Détail |
|---|---|
| Symptôme | Le registre (point 15) laissait « l'assistant IA et les paramètres n'ont pas de geste à proposer » depuis ⌘K : la table `commandesEcran.ts` couvrait seize écrans, **aucune** commande pour `/app/ia` ni `/app/parametres`. Second défaut, plus gênant : l'agent actif de l'assistant était un `useState("assistant")` — impossible d'envoyer « l'agent fiscal » à un collègue ni d'y revenir par un lien, alors que tous les autres sous-niveaux sont des adresses depuis la P77. |
| Décision | **L'agent est un onglet comme un autre** : `?onglet=tax`, validé contre la liste réelle (`useOngletUrl`), défaut non écrit (P77). **Le geste utile de l'assistant est d'écrire** : `?demander=1` place le curseur dans le champ et se consomme (P102). **Quatre adresses pour les paramètres**, proposées par leur nom (« Sauvegarde des données ») et non par leur écran. **La garde de la palette s'étend sans se relâcher** : elle résout désormais les identifiants réellement passés au hook d'URL (`useOngletUrl([…])` et `useOngletUrl(CONSTANTE, …)` → `const CONSTANTE = […]`) en plus des `id: "…"` des `Tabs`. |
| Livré | `src/pages/AIAssistant.tsx` (agent lu dans `?onglet=`, intention `demander`, `ref` sur le champ) · `src/lib/commandesEcran.ts` (2 écrans, 11 commandes de plus : 53 au total) · `src/lib/__tests__/paletteContexte.test.ts` (destinations `/app/ia`, `/app/parametres`, résolution des listes, cas fabriqué) · `src/lib/__tests__/assistantAdresse.test.ts` (8 tests, dont la garde de dérive) · docs. |
| Mesures | Six identifiants d'URL **égaux** à `AGENTS.map(a => a.id)` · défaut `assistant` en première position, donc non écrit · `?onglet=reporting` honoré, `?onglet=comptable` (inventé) **refusé** par la garde · `?onglet=data` honoré, `?onglet=facturation` refusé · 6 commandes d'agents + « Poser une question » + 4 onglets de paramètres · gardes vérifiées **en échec** : un agent retiré de la liste d'URL → 3 tests tombent (dérive, mémoire, lien profond). |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1081/1081** (107 fichiers, 8 nouveaux) · build 12,86 s / 2 553,39 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (864 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | Les paramètres du **portail client** (`/portail/parametres`) restent hors palette (la palette n'y est pas montée) · les écrans d'administration plateforme n'ont pas de commandes · l'assistant ne répond qu'en local (`aiRespond`), le geste ouvre la question, pas la réponse. |

## P111 — Un filtre ne félicite pas (PR #127)
| Point | Détail |
|---|---|
| Symptôme | Depuis la P104, l'écran Obligations porte ses filtres dans l'adresse (`?categorie=`, `?etat=`), mais son état vide n'avait pas suivi : `filtered.length === 0` affichait **toujours** « Aucune obligation — Toutes les obligations sont à jour 🎉 ». Trois situations y tombaient : dossier sans obligation (entreprise ou exercice non choisi), filtre actif qui cache tout, et tout réellement terminé. Seule la troisième rend la phrase vraie — c'est exactement le défaut corrigé en P105 pour la bibliothèque de modèles, resté ici. |
| Décision | **Trois vides, trois phrases** (`raisonVideObligations`, pure) : « Aucune obligation pour ce dossier » (avec la piste : entreprise puis exercice), « Aucune obligation ne correspond à ces filtres » (le filtre est **nommé dans les mots de l'écran**, le total hors filtre est **donné**, un bouton retire les filtres), et « Tout est à jour » — réservé au cas où c'est vrai. Le bouton remet `all`/`all`, donc l'URL redevient propre (P104). |
| Livré | `src/lib/videObligations.ts` (nouveau, pur) · `src/pages/Obligations.tsx` (état vide de la matrice piloté par la raison, bouton « Retirer les filtres », statut nommé par `STATUS_META`) · `src/lib/__tests__/videObligations.test.ts` (10 tests). |
| Mesures | Filtre actif sur 12 obligations → titre sans « à jour », sans 🎉, description nommant « catégorie « TVA » » et « statut « En retard » » et le total hors filtre · dossier vide → piste exercice, **pas** de bouton (il ne ferait rien réapparaître) · tout terminé → « 7 obligation(s) … 🎉 » · liste non vide → aucune raison · cas réel de la démo : catégorie « Tâche » + statut « En retard » (aucune tâche n'est en retard dans ce vocabulaire) → le filtre est nommé · garde vérifiée **en échec** : titre fixe rétabli dans l'écran → 1 test tombe. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1091/1091** (108 fichiers, 10 nouveaux) · build 12,83 s / 2 554,45 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (865 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | Les autres écrans vides (demandes, missions, ateliers) ne passent pas encore par le parcours d'amorçage (`emptyStates.ts`, P24) · le calendrier légal garde son message « Sélectionnez une ou plusieurs entreprises », déjà juste · l'agrégation des obligations reste dans la page (pas de fonction pure réutilisable). |


## P112 — L'adresse fait foi (PR #128)
| Point | Détail |
|---|---|
| Symptôme | Les trois hooks d'adresse (`useOngletUrl` P82, `useDossierUrl` P103, `useFiltreUrl` P104) lisaient la recherche **au montage seulement** puis vivaient sur leur `useState`. Une adresse qui change sans remonter le composant — lien de la palette vers l'écran courant (même route), bouton Retour, lien collé — ne changeait donc rien à l'écran. Constaté dès la P110 : la palette sait viser un onglet, mais si l'écran était déjà ouvert, le lien ne faisait rien. |
| Décision | **L'adresse fait foi.** L'état local n'est plus qu'une avance immédiate au moment du clic ; la valeur rendue par chaque hook est **relue dans la recherche à chaque rendu** (`src/lib/adresseVivante.ts`, pure). Pas d'effet de synchronisation : la valeur est dérivée, donc aucun rendu en plus ni ping-pong état↔URL. Quand l'adresse et l'état concordent, l'objet de dossier rendu garde son **identité** (les `useMemo` des écrans ne se réveillent pas). Une valeur inconnue retombe sur le défaut, jamais sur l'état local. |
| Livré | `src/lib/adresseVivante.ts` (nouveau : `ongletAffiche`, `valeurAffichee`, `dossierAffiche`) · `src/lib/useOngletUrl.ts` (états renommés `ongletChoisi`/`valeurChoisie`/`dossierChoisi`, rendus relus) · `src/lib/__tests__/adresseVivante.test.ts` (14 tests). |
| Mesures | `ongletAffiche("entries", "?onglet=balance")` → `balance` (l'ancienne règle rendait `entries`, donc rien ne bougeait) · retour navigateur `chart` ← `?onglet=grand-livre`, URL vide → défaut · `?statut=draft` sur un écran déjà affiché → `draft` · `?dossier=vente` pendant `achat` → `vente` · `?onglet=invente` → défaut · dossier inchangé → **même référence** · les trois hooks écrivent encore l'adresse · garde vérifiée **en échec** : `const onglet = ongletChoisi` rétabli → 1 test tombe, restauré → 14/14. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1105/1105** (109 fichiers, 14 nouveaux) · build 12,61 s / 2 554,77 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (868 exports, 103 de test seul) · `audit:aria` **0** anomalie. |
| Reste | Les états d'écran qui ne passent pas par ces hooks (la balance de `Accounting.tsx`, la recherche `q`) ne suivent pas encore l'adresse · aucun test de rendu React (pas de jsdom) : la règle est une fonction pure, les hooks sont gardés par lecture du source. |

## P113 — La balance a une adresse, et ses totaux disent sur quoi ils portent (PR #129)
| Point | Détail |
|---|---|
| Symptôme | La balance générale montre tous les comptes (32 lignes sur la démo) sans aucun moyen de la réduire : les cartes « Classe 1 … Classe 9 » étaient décoratives, et rien dans l'URL ne désignait autre chose que l'onglet lui-même (P77). Impossible d'envoyer « la balance de la classe 4 ». Second défaut, latent : les totaux et le contrôle d'équilibre étaient calculés sur la balance **entière** — filtrer sans y toucher aurait fait porter les totaux de tout le dossier sur une classe. |
| Décision | **La classe est une adresse courte** (`?classe=4` via `useFiltreUrl`, P104), et **les cartes existantes deviennent les filtres** (pas une seconde rangée de pastilles) : un clic filtre, un clic sur la classe active retire le filtre, `aria-pressed` le dit. **Les totaux suivent les lignes affichées** (`totauxBalance(affichees)`) : ligne TOTAUX annotée « — CLASSE 4 », phrase de contrôle et barre de progression comprises. **Une classe seule ne s'équilibre pas, et l'écran le dit** : gris neutre avec la mention explicite, le rouge restant réservé au déséquilibre réel. **Le vide est nommé** (`videBalance`) : classe vide → « Aucun compte mouvementé en classe X » + total hors filtre + bouton de retrait ; balance sans donnée → phrase générique. |
| Livré | `src/lib/balanceAdressee.ts` (nouveau, pur : `classeDuCompte`, `filtrerBalance`, `totauxBalance`, `videBalance`) · `src/pages/Accounting.tsx` (`BalanceView` réécrite : filtre adressé, cartes cliquables, totaux filtrés, vide nommé) · `src/lib/__tests__/balanceAdressee.test.ts` (17 tests). |
| Mesures | Démo : 32 lignes, classes `1:2 2:4 3:0 4:10 5:1 6:12 7:1 8:2 9:0`, totaux 80 951 571 = 80 951 571 · filtre « 4 » → `401`, `4011`, `411` et 10 des 32 comptes, débit 2 800 000 ≠ crédit 1 200 000 sur fixture, totaux affichés = somme des lignes affichées · classes 3 et 9 vides → nommées avec leurs 32 comptes hors filtre · `videBalance(0, 0, …)` → `null` (générique) · garde vérifiée **en échec** : `totauxBalance(rows)` et `affichees = rows` rétablis → 1 test tombe, restauré → 17/17. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1122/1122** (110 fichiers, 17 nouveaux) · build 12,14 s / 2 557,17 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (873 exports, 105 de test seul) · `audit:aria` **0** anomalie (235 contrôles, 275 boutons). |
| Reste | Le tri reste local (assumé : un historique par clic de colonne serait pire) · le grand livre garde son compte dans un `useState`, pas adressable · les écrans vides de l'item 14 (demandes, missions, ateliers) restent muets. |

## P114 — Un compte a une adresse (PR #130)
| Point | Détail |
|---|---|
| Symptôme | Le grand livre (`LedgerView`) tenait son compte dans un `useState` initialisé à `accounts[0]?.code`. Sur la démo, le premier compte imputable est `1011`, **sans mouvement** : l'écran s'ouvrait sur « Aucun mouvement », phrase qui ne distingue pas « ce compte est calme » de « vous n'avez rien choisi ». Et le compte n'était pas une adresse : impossible d'envoyer « le grand livre du 401 », alors que la balance (P113) et les filtres (P104) savent déjà le faire. |
| Décision | **Le compte vit dans l'adresse** (`?compte=401` via `useFiltreUrl`, P104), et l'écran dit son adresse en sous-titre. **On ouvre sur un compte mouvementé** (`compteParDefaut`) : premier compte *du plan* qui a un mouvement, sinon premier du plan, sinon aucun — l'ordre du plan est respecté, pas celui des mouvementés. **Trois vides, trois phrases** (`videGrandLivre`) : « Aucun compte choisi » (le geste, avec la forme `?compte=401`), « Le plan de comptes de ce dossier est vide » (la cause), « Le compte 1011 n'a aucun mouvement » (le constat, brouillons explicitement écartés). Le total annonce combien de mouvements il additionne. |
| Livré | `src/lib/grandLivreAdresse.ts` (nouveau, pur : `compteParDefaut`, `videGrandLivre`) · `src/pages/Accounting.tsx` (`LedgerView` réécrite) · `src/lib/__tests__/grandLivreAdresse.test.ts` (13 tests). |
| Mesures | Démo : 990 comptes imputables, premier code `1011` → 0 mouvement, défaut après lot `1013` → 1 mouvement, 32 comptes mouvementés · `compteParDefaut(["1011","401","601"], {601,401})` → `401` (ordre du plan) · plan vide → `""` · `videGrandLivre("", 0, 990)` nomme `?compte=401`, `videGrandLivre("", 0, 0)` nomme le plan, `videGrandLivre("1011", 0, 990)` nomme le compte · garde vérifiée **en échec** : `useState(accounts[0]?.code)` et `vide = null` rétablis → 2 tests tombent, restauré → 13/13. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1135/1135** (111 fichiers, 13 nouveaux) · build 13,90 s / 2 558,09 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (875 exports, 105 de test seul) · `audit:aria` **0** anomalie. |
| Reste | Pas de lien « voir le grand livre de ce compte » depuis la balance (le double-clic ouvre la fiche de compte) — désormais possible, l'adresse existe · pas de tri dans le grand livre (assumé) · les écrans vides de l'item 14 restent muets. |

## P115 — Un lien s'écrit une fois, et se relit (PR #131)
| Point | Détail |
|---|---|
| Symptôme | La balance connaissait sa classe (P113), le grand livre son compte (P114) : il manquait le geste qui va de l'un à l'autre. Écrit naïvement, ce geste demande **deux** écritures d'URL (l'onglet puis le compte), et chacune repart de la même chaîne périmée : la seconde écrase la première, on arrive sur le grand livre **sans compte**. Défaut invisible en test de rendu (pas de jsdom) — il se mesure sur la composition de l'URL. |
| Décision | **Une seule fonction pure compose le lien** (`lienEcran` : `ecrireOnglet` puis `ecrireValeur` appliqué à la chaîne produite, jamais à l'originale). **Le lien doit se relire** : chaque test repasse la chaîne aux lecteurs réels (`lireOnglet`, `lireValeur`) — sur la démo, les **32** comptes mouvementés sont vérifiés, pas un exemple. **Une seule écriture d'URL par geste** (`useLienEcran`, un seul `setParams`, en `push` : c'est une navigation, le Retour revient à la balance). Le compte inconnu et l'onglet par défaut ne sont jamais écrits. **Le geste est nommé** : bouton « Grand livre du compte 401 » par ligne, avec `stopPropagation` pour laisser le double-clic ouvrir la fiche de compte. |
| Livré | `src/lib/lienEcran.ts` (nouveau, pur) · `src/lib/useOngletUrl.ts` (`useLienEcran`) · `src/pages/Accounting.tsx` (bouton par ligne, `ouvrirGrandLivre`) · `src/lib/__tests__/lienEcran.test.ts` (9 tests). |
| Mesures | `lienEcran("ledger", …)` → `?onglet=ledger&compte=401`, relu par les deux lecteurs · `classe=4&exercice=2026` conservés · compte inconnu → `?onglet=ledger` · onglet défaut → `?compte=401` · 32/32 comptes mouvementés relus · garde vérifiée **en échec** : deux `setParams` rétablis + bouton débranché → 2 tests tombent, restauré → 9/9. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1144/1144** (112 fichiers, 9 nouveaux) · build 12,90 s / 2 558,84 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (878 exports, 105 de test seul) · `audit:aria` **0** anomalie · **contraste** : `text-slate-400` du bouton (2.56:1) refusé par `contrast.test.ts` → `text-slate-500`/`hover:text-indigo-700`. |
| Reste | Pas de lien inverse (grand livre → balance de la classe) : la classe se déduit du code et n'apporte rien · pas de lien depuis la fiche de compte (modale) · les écrans vides de l'item 14 restent muets. |

## P116 — Un écran vide dit d'où vient ce qu'il attend (PR #132)
| Point | Détail |
|---|---|
| Symptôme | Premier lot de l'item 14 du registre. L'écran Demandes affichait quatre listes vides avec un titre et rien d'autre (« Aucun modèle », « Aucun paiement demandé »), et l'écran sans dossier avec une injonction sèche (« Sélectionnez une entreprise »). Le pire cas : « Aucune demande client » — cette liste vient du **portail**, donc celui qui la voit vide n'a rien à faire, et rien ne le disait. |
| Décision | **Trois questions, une phrase chacune** (`raisonVideDemandes`) : ce qu'est la liste, d'où elle vient, quel geste la remplit. **Le geste est un bouton** qui ouvre la même modale que l'en-tête (aucun second chemin) : « Demander une pièce », « Créer un modèle », « Demander un paiement ». **Là où il n'y a pas de geste, on le dit** : les demandes clients naissent dans le portail, le cabinet ne les crée pas — pas de bouton qui ne remplirait rien. **Ce qui ne comptabilise rien est dit** : marquer un paiement « payé » constate sans écrire, exécuter un modèle produit un brouillon. **L'écran sans dossier dit où choisir** (`raisonSansDossier`). |
| Livré | `src/lib/videDemandes.ts` (nouveau, pur) · `src/pages/Requests.tsx` (cinq vides pilotés, trois boutons de geste) · `src/lib/__tests__/videDemandes.test.ts` (16 tests). |
| Mesures | Démo : société 1 `docs 3 · modèles 49 · fiscaux 2 · clients 0`, société 2 `docs 1 · modèles 19 · fiscaux 0 · clients 2` — les deux vides nommés sont réels · 4 titres distincts, descriptions > 80 caractères, aucune félicitation · `geste` null pour les clients, nommé pour les trois autres · garde vérifiée **en échec** : titre fixe rétabli + `description` retirée → 1 test tombe, restauré → 16/16. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1160/1160** (113 fichiers, 16 nouveaux) · build 15,98 s / 2 560,70 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (880 exports, 105 de test seul — types internes, plafond non relevé) · `audit:aria` **0** anomalie (279 boutons). |
| Reste | Item 14 encore ouvert : `Documents` (2), `Portal` (8), `Companies` (3), `Missions` (2), `AdminPages` (2), `AIAssistant` (1), `StatementsWorkshop` (1), `ConformityWorkshop` (2) · pas de test de rendu React (pas de jsdom) : règle pure + gardes de source. |

## P117 — Missions : deux vides qui nomment, des lignes qui portent leur dossier (PR #133)
| Point | Détail |
|---|---|
| Symptôme | `Missions & tâches` affichait deux vides à deux mots (« Aucune mission », « Aucune tâche »). Deux défauts de plus, mesurés : l'organisation `org-platform` n'a **aucun dossier client**, donc « Mission » y ouvre une modale sans client possible et « Créer » ne crée rien ; et la modale « Tâche » appelait `addTask(null, …)`, si bien que **toute** tâche créée ici naissait sans dossier — sa ligne commençait par un séparateur orphelin (« · 12/03/2026 »), même famille que la P107. |
| Décision | **Deux causes, deux phrases** (`raisonVideMissions`) : sans dossier, « Aucun dossier client » avec `geste: null` et renvoi à `Entreprises` ; avec dossiers, « Aucune mission » + geste nommé + ce qu'est une mission (et qu'elle n'écrit rien en comptabilité). **Le vide des tâches dit ce qu'est une tâche** (`raisonVideTaches`), avec une description qui change s'il existe déjà des missions. **Une ligne porte son dossier, toujours** (`libelleDossier`) : « Sans dossier client » / « Dossier introuvable » / le nom — jamais `""`, jamais `undefined`. **La tâche créée ici porte son dossier** : champ « Client (optionnel) » dans la modale, `addTask(taskForm.companyId || null)`. |
| Livré | `src/lib/videMissions.ts` (nouveau, pur) · `src/pages/Missions.tsx` (deux vides pilotés, deux lignes nommées, champ Client) · `src/lib/__tests__/videMissions.test.ts` (15 tests). |
| Mesures | Démo : `org-platform` 0 dossier / 0 mission / 0 tâche → vide nommé ; `org-cabinet-demo` 2 dossiers / 3 missions / 3 tâches, toutes avec un dossier connu · `libelleDossier("co-x", "   ")` → « Dossier introuvable » · garde vérifiée **en échec** : `{c?.name}` et `addTask(null,` rétablis → 2 tests tombent, restauré → 15/15. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1175/1175** (114 fichiers, 15 nouveaux) · build 12,39 s / 2 562,48 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (883 exports, 105 de test seul) · `audit:aria` **0** anomalie (236 contrôles, 281 boutons). |
| Reste | Une tâche ne se rattache pas encore à une mission depuis la modale (`missionId` reste `null`) · item 14 : `Documents` (2), `Portal` (8), `Companies` (3), `AdminPages` (2), `AIAssistant` (1), `StatementsWorkshop` (1), `ConformityWorkshop` (2). |

## P118 — Trois vides d'Entreprises qui ne disent pas la même chose (PR #134)
| Point | Détail |
|---|---|
| Symptôme | Sur `Entreprises clientes`, une seule phrase servait deux situations : taper `zzz` dans la recherche affichait « Aucune entreprise — Ajoutez votre première entreprise cliente. » alors que le portefeuille en contenait **deux** (le sous-titre disait même « 0 client(s) »). Le défaut de la P105/P111, resté ici. Les deux fiches muettes — « Entreprise introuvable » et « Accès non autorisé » — n'offraient aucun retour. |
| Décision | **Trois vides, trois phrases** (`raisonListeEntreprises`, `raisonFicheEntreprise`), chacune nommant la cause et le geste. **La recherche est citée telle quelle** (« Aucune entreprise ne correspond à « zzz » »), le total hors recherche est donné, et le bouton est « Effacer la recherche » — pas « Nouvelle entreprise », qui ne réparerait rien. **Le geste suit la cause** : portefeuille vide → créer ; recherche sans résultat → effacer ; fiche introuvable ou hors périmètre → « Retour au portefeuille ». **Le compteur dit « N sur M »** quand une recherche est active. **La fiche hors périmètre ne nie pas le dossier** : il existe, c'est l'accès qui manque. |
| Livré | `src/lib/videEntreprises.ts` (nouveau, pur) · `src/pages/Companies.tsx` (liste pilotée, deux fiches avec retour, compteur) · `src/lib/__tests__/videEntreprises.test.ts` (13 tests). |
| Mesures | `raisonListeEntreprises(2, 0, "zzz")` → titre citant « zzz », « 2 entreprise(s) existent », `reinitialiser: true`, pas de « première entreprise » · recherche d'espaces → « Aucune entreprise affichée » (jamais « « » ») · démo : `org-cabinet-demo` = 2 dossiers, `co-fantome` absent · garde vérifiée **en échec** : ancienne phrase fixe rétablie → 1 test tombe, restauré → 13/13. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1188/1188** (115 fichiers, 13 nouveaux) · build 12,63 s / 2 564,05 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (885 exports, 105 de test seul) · `audit:aria` **0** anomalie (236 contrôles, 285 boutons). |
| Reste | La recherche reste une frappe, pas une adresse (limite assumée depuis P104) · item 14 : `Documents` (2), `Portal` (8), `AdminPages` (2), `AIAssistant` (1), `StatementsWorkshop` (1), `ConformityWorkshop` (2). |

## P119 — Un dossier de pièces dit lequel est vide, et pourquoi (PR #135)
| Point | Détail |
|---|---|
| Symptôme | L'écran Documents n'avait **une** phrase pour cinq situations (`aClasser ? "Rien à classer 🎉" : "Aucune pièce dans ce dossier"`) : un dossier jamais alimenté, un exercice › mois › catégorie vide, une recherche sans résultat et une vue « À classer » filtrée recevaient la même réponse — et « ce dossier » ne nommait rien. Le défaut de la P105/P111/P118, resté ici, avec une variante : la sélection d'un dossier (P103) n'était jamais citée. |
| Décision | **Une raison, quatre cas ordonnés** (`raisonVideDocuments`) : la recherche d'abord (geste le plus récent), puis « à classer », puis le dossier ouvert, puis le dossier client entier. **Le geste suit la cause** : `televerser`, `effacer_recherche`, `vider_selection` (remet `sel` à vide et sort de « À classer »). **Le dossier ouvert est nommé** (« Aucune pièce dans « Exercice 2026 › Mars › Achats » ») et le reste du dossier est compté. **La félicitation reste, mais méritée** : « Rien à classer 🎉 » dit combien de pièces sont classées et ce qu'une pièce non classée empêche (ni imputée ni rapprochée). **L'écran sans dossier** passe par `raisonSansDossierDocumente`. |
| Livré | `src/lib/videDocuments.ts` (nouveau, pur) · `src/pages/Documents.tsx` (`libelleSelection`, vide piloté, trois gestes, écran sans dossier) · `src/lib/__tests__/videDocuments.test.ts` (16 tests). |
| Mesures | Recherche « EDF » → titre citant la recherche + « 12 pièce(s) dans ce dossier », pas « Téléversez » · en vue « À classer », la même recherche compte « 3 pièce(s) restent à classer » · démo : pièces présentes dont des `non_classe`, **aucune** en 2019 → « Exercice 2019 » nommé · garde vérifiée **en échec** : ancien ternaire rétabli → 1 test tombe, restauré → 16/16. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1204/1204** (116 fichiers, 16 nouveaux) · build 15,04 s / 2 565,91 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (887 exports, 105 de test seul — trois types rendus internes) · `audit:aria` **0** anomalie (236 contrôles, 288 boutons). |
| Reste | Recherche en frappe, pas en adresse (limite assumée depuis P104) · item 14 : `Portal` (8), `AdminPages` (2), `AIAssistant` (1), `StatementsWorkshop` (1), `ConformityWorkshop` (2). |

## P120 — Un dossier vide n'est pas un dossier conforme (PR #136)
| Point | Détail |
|---|---|
| Symptôme | L'atelier de conformité affirmait deux choses fausses. **« Conformes »** retenait `score >= 80 && issues === 0` : un dossier **sans aucune écriture** passe les contrôles sur le vide (103 « OK! ») et atteint 100 %, donc était rangé parmi les conformes — et sa carte affichait l'anneau à 100 % sans un mot. Et **« Aucune anomalie 🎉 »** ne comptait que les anomalies **déclarées** (`complianceIssues` non résolues) : les écarts C1…C9 et normatifs n'y entrent pas, si bien qu'un dossier peut afficher 0 anomalie avec 19 écarts ouverts. |
| Décision | **Le vide n'est pas la conformité** (`estConformeDossier` exige `entries > 0`). **La carte d'un dossier vide le dit** à la place de l'anneau. **Quatre vides d'anomalies, quatre phrases** (`raisonAnomalies`) avec un ton : `neutre` « Rien à contrôler » (et la phrase démentit le « OK! » sur le vide), `attention` « Aucune anomalie déclarée — mais des écarts ouverts » (les deux familles comptées, l'onglet où corriger nommé), `attention` pour les avertissements seuls, et `ok` « Aucune anomalie 🎉 » réservé au cas où tout est vide **avec** des écritures ; l'icône suit le ton. **Le portefeuille vide dit où créer le dossier.** |
| Livré | `src/lib/raisonConformite.ts` (nouveau, pur) · `src/pages/ConformityWorkshop.tsx` (compteur, carte, onglet Anomalies, portefeuille) · `src/lib/__tests__/raisonConformite.test.ts` (16 tests). |
| Mesures | Démo : SARL Technologie Lomé 102 écritures / 19 écarts C1…C9 / 1 anomalie déclarée ; Distribution Golfe SARL 0 écriture / 0 écart / 2 déclarées · `estConformeDossier({entries:0,score:100,issues:0})` → `false` · garde vérifiée **en échec** : ancien filtre et ancien titre rétablis → 2 tests tombent, restauré → 16/16. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1220/1220** (117 fichiers, 16 nouveaux) · build 12,78 s / 2 567,82 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (890 exports, 105 de test seul) · `audit:aria` **0** anomalie (236 contrôles, 288 boutons). |
| Reste | Le **score** d'un dossier vide reste calculé à 100 (seul l'affichage de la carte est neutralisé) : changer la formule 60/30/10 sans écritures est un autre sujet · item 14 : `Portal` (8), `AdminPages` (2), `AIAssistant` (1), `StatementsWorkshop` (1). |

## P121 — Le portail client dit la vérité, y compris quand il n'a rien à montrer (PR #137)
| Point | Détail |
|---|---|
| Symptôme | Six vides à un ou deux mots sur le portail client (« Aucune entreprise associée » ×4, « Aucun document », « Aucune demande en attente », « Aucune demande ») — et surtout `PortalInvoices` **ne lisait jamais `db.invoices`** : il affichait « Aucune facture » inconditionnellement, alors que le magasin contient `FAC-2026-0001` (75 000, « Pro mensuel »), portée par l'organisation du cabinet. |
| Décision | **L'écran Factures lit les factures** (filtrées par `organizationId`, triées par émission, numéro/plan/montant/dates/statut). **Un brouillon n'est pas une facture émise** : seules `paid`/`overdue` sont montrées, et les brouillons sont **comptés et nommés** dans le vide — les exclure en silence aurait été un mensonge par omission (règle P116). **Six vides, six phrases** (`videPortail.ts`), avec un geste seulement quand le client en est l'auteur : compte non rattaché → c'est le cabinet qui relie (pas de bouton) ; aucun document → renvoi à la zone de dépôt + « Téléverser » ; demande du cabinet → pas de bouton (elle naît chez le cabinet) ; demande propre → « Nouvelle demande » qui ouvre l'onglet de création ; facture → ni bouton ni promesse. **Les deux vides de demandes ont des titres différents.** |
| Livré | `src/lib/videPortail.ts` (nouveau, pur, cinq raisons) · `src/pages/Portal.tsx` (quatre gardes, documents, deux demandes, écran Factures réécrit) · `src/lib/__tests__/videPortail.test.ts` (15 tests). |
| Mesures | Démo : `client@distgolfe.demo` (co-demo-2) → 0 document, 1 demande du cabinet en retard, 2 demandes propres ; facture unique en `draft` → 0 émise, et le vide nomme le brouillon · garde vérifiée **en échec** : ancien écran Factures rétabli → **4 tests** tombent, restauré → 15/15. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1235/1235** (118 fichiers, 15 nouveaux) · build 12,87 s / 2 570,52 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (895 exports, 105 de test seul) · `audit:aria` **0** anomalie (236 contrôles, 290 boutons). |
| Reste | Aucune action de paiement côté portail (elle demanderait un moyen de paiement et une trace comptable) · item 14 : `AdminPages` (2), `AIAssistant` (1), `StatementsWorkshop` (1, déjà pourvu description + action). |

## P122 — Les trois derniers vides, et l'item 14 se referme (PR #138)
| Point | Détail |
|---|---|
| Symptôme | Derniers écrans muets du registre : « Aucun cabinet » (une phrase pour deux causes — aucun cabinet inscrit, ou une recherche sans résultat, le défaut de P105/P111/P118 encore une fois), « Aucune entreprise » sur le portefeuille d'un cabinet (sans dire que ce portefeuille se remplit **chez le cabinet**), et « Aucune entreprise » sur l'Assistant IA (sans dire qu'il répond **sur un dossier**). |
| Décision | **Deux causes, deux phrases** (`raisonListeCabinets`) : « Aucun cabinet inscrit » ou « Aucun cabinet ne correspond à « zzz » » avec le total hors recherche et le bouton « Effacer la recherche ». **Le portefeuille dit qui le remplit** (`raisonPortefeuilleCabinet`) : depuis l'espace du cabinet, pas depuis la plateforme. **L'assistant dit sur quoi il répond** (`raisonAssistantSansDossier`) et rappelle sa règle : une question générale est signalée comme non vérifiée plutôt qu'inventée. **Item 14 refermé** : la ligne du registre ne dit plus « reste : étendre le branchement aux écrans encore muets ». |
| Livré | `src/lib/videEspaces.ts` (nouveau, pur, trois raisons) · `src/pages/AdminPages.tsx` · `src/pages/AIAssistant.tsx` · `src/lib/__tests__/videEspaces.test.ts` (11 tests). |
| Mesures | Recherche « zzz » → titre citant la recherche + « 3 cabinet(s) sont inscrits » · recherche d'espaces → « Aucun cabinet affiché » (jamais « « » ») · démo : cabinets présents, portefeuilles non vides · garde vérifiée **en échec** : les trois titres fixes rétablis → **3 tests** tombent, restauré → 11/11. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1246/1246** (119 fichiers, 11 nouveaux) · build 12,62 s / 2 571,87 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (898 exports, 105 de test seul) · `audit:aria` **0** anomalie (236 contrôles, 291 boutons). |
| Reste | Le parcours d'amorçage (P24) reste le mécanisme des écrans vides de première utilisation : ce lot branche des **phrases**, pas ce parcours · prochaines promesses : sélection dans les autres tableaux, i18n des libellés, country packs. |

## P123 — La balance se coche, et un lot qui ne modifie rien emporte (PR #139)
| Point | Détail |
|---|---|
| Symptôme | La balance était le dernier grand tableau sans sélection (le journal l'a depuis P96) : exporter « la balance de ces cinq comptes » demandait cinq allers-retours par la fiche de compte. Second défaut, propre aux tableaux **lisibles** : une sélection partiellement filtrée hors de la vue ne disait rien, alors qu'elle produit un fichier que personne ne relit avant de l'envoyer. |
| Décision | **On coche ce qu'on voit** : `etatPage` / `basculer` / `basculerPage` / Échap — exactement les fonctions du journal, aucune seconde implémentation. **Filtrer ne coche ni ne décoche rien** (règle P96), mais la barre annonce « 3 comptes cochés · 1 affiché(s) seulement » et les totaux affichés sont ceux de **ce qui part**. **Le seul lot honnête sur une balance est un export** : aucun bouton de validation, « Exporter la sélection » (désactivé quand rien n'est affiché) + « Effacer ». **Le CSV suit la convention du dépôt** (`;`, cellules entre guillemets échappés, BOM à l'écriture). Les lignes cochées se voient. |
| Livré | `src/lib/selectionBalance.ts` (nouveau, pur : `resumeSelectionBalance`, `csvBalance`) · `src/pages/Accounting.tsx` (`BalanceView` : cases, en-tête à trois états, Échap, barre, export via `telechargerCsv`) · `src/lib/__tests__/selectionBalance.test.ts` (15 tests). |
| Mesures | 3 comptes cochés/affichés → débit 1 100 000, crédit 2 000 000 · cocher 3 puis filtrer la classe 6 → `total 3`, `affiches 1`, totaux 300 000 · sélection hors vue → `affiches 0`, export désactivé · démo : classe 4 → `n + 1` lignes CSV · garde vérifiée **en échec** : export de `ordered` entier et résumé factice rétablis → 2 tests tombent, restauré → 15/15. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1261/1261** (120 fichiers, 15 nouveaux) · build 13,59 s / 2 574,57 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (900 exports, 105 de test seul) · `audit:aria` **0** anomalie (238 contrôles, 293 boutons). |
| Reste | Pas de sélection publiée pour la palette sur la balance (aucune commande n'aurait de sens sur un lot de comptes) · le grand livre reste mono-compte (`?compte=`, P114) tant qu'il n'existe pas de geste multi-comptes (lettrage de masse). |

## P124 — Un tableau se parcourt au clavier (PR #140)
| Point | Détail |
|---|---|
| Symptôme | Suite de la promesse d'accessibilité (item 12) : « navigation par flèches dans les tableaux — seulement la palette ⌘K ». Dans la balance, les lignes étaient cliquables et ouvrables au **double-clic**, mais aucune n'était focusable : un utilisateur au clavier pouvait lire et exporter, pas parcourir ni ouvrir une ligne. |
| Décision | **Une seule ligne dans l'ordre de tabulation** (roving tabindex) : sans cela, soixante tabulations traversent la balance. **Les flèches déplacent la ligne courante, bornées aux extrémités** — un tableau n'est pas un carrousel. **Sans focus, la première flèche entre par l'extrémité correspondante** ; `Home`/`End` vont aux extrémités ; **Entrée ouvre la fiche du compte**, exactement ce que faisait le double-clic, donc aucune fonction réservée à la souris. **Le tableau dit son parcours** (`aria-label` + `title` de ligne). |
| Livré | `src/lib/navigationTableau.ts` (nouveau, pur : `prochainIndex`, `estToucheTableau`) · `src/pages/Accounting.tsx` (`BalanceView` : `tabIndex` mobile, `onKeyDown`, focus par refs, Entrée, `aria-label`) · `src/lib/__tests__/navigationTableau.test.ts` (12 tests). |
| Mesures | Bornes vérifiées : `(4, ArrowDown, 5) → 4`, `(0, ArrowUp, 5) → 0` · sans focus : `ArrowDown → 0`, `ArrowUp → total-1` · tableau vide → `-1` · `Tab`, `Enter`, `a`, `PageDown`, espace ne sont **pas** des touches de parcours · garde vérifiée **en échec** : `tabIndex` retiré et appel détourné → 2 tests tombent, restauré → 12/12. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1273/1273** (121 fichiers, 12 nouveaux) · build 12,56 s / 2 575,53 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (902 exports, 105 de test seul — type `ToucheTableau` interne) · `audit:aria` **0** anomalie (238 contrôles, 293 boutons). |
| Reste | Parcours branché sur la balance seulement (grand livre mono-compte et tableaux de liasse gardent la navigation native ; le motif est prêt) · pas de `PageUp`/`PageDown` (ils gardent leur rôle de défilement). |

## P125 — Le parcours ne vole pas le clavier de ses boutons (PR #141)
| Point | Détail |
|---|---|
| Symptôme | Défaut **créé par P124** : `onKeyDown` posé sur le `<tr>` de la balance écoutait aussi les touches remontées des contrôles de la ligne. Au clavier, `Entrée` sur la **case à cocher** cochait le compte *et* ouvrait la fiche ; une flèche sur le bouton « grand livre » téléportait le focus dans une autre ligne. Aucun test ne pouvait le voir : `prochainIndex` ignore qui a le focus. |
| Décision | **Une touche appartient d'abord au contrôle qui a le focus** : la ligne ne prend la main que si `target === currentTarget`. Trois gestes décidés en un seul endroit (`gesteTableau`) : `ouvrir` (Entrée), `deplacer` (flèches, `Home`, `End`), `laisser` (tout le reste). Le **plan des tiers** reçoit le même parcours — il porte un vrai geste par ligne (« Consulter ») — et garde ses trois boutons intacts. |
| Livré | `src/lib/navigationTableau.ts` (`gesteTableau`, `prochainIndex` tolérant aux touches hors parcours, `estToucheTableau` devenue **interne**) · `src/pages/Accounting.tsx` (`BalanceView` : garde ; `TiersView` : `tabIndex` mobile, `onFocus`, `onKeyDown`, Entrée = « Consulter », `aria-label`, `title`) · `src/lib/__tests__/navigationTableau.test.ts` (18 tests : 12 + 6). |
| Mesures | `gesteTableau("Enter", false) → "laisser"`, `("Enter", true) → "ouvrir"`, flèches avec focus ligne → `"deplacer"`, `Tab`/`a`/`PageDown`/espace → `"laisser"` · `prochainIndex(2, "PageDown", 5) → 2` · garde vérifiée **en échec** : garde remplacée par `true` et `tabIndex` des tiers retiré → 2 tests tombent ; restauré → 18/18. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1279/1279** (121 fichiers, 6 nouveaux) · build 12,59 s / 2 576,22 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (902 exports, 105 de test seul — `estToucheTableau` rendue interne) · `audit:aria` **0** (238 contrôles, 293 boutons). |
| Reste | Parcours sur deux tableaux (balance, plan des tiers) ; grand livre mono-compte et tableaux de liasse en navigation native · `PageUp`/`PageDown` non détournés. |

## P126 — Le plan comptable se parcourt, et le parcours suit l'écran (PR #142)
| Point | Détail |
|---|---|
| Symptôme | `ChartView` (plan comptable) : lignes ouvertes **au double-clic seulement**, sans `tabIndex` ni `onKeyDown`. Troisième tableau du même défaut, avec une difficulté de plus : les comptes sont **repliés** par classe et filtrés, donc un parcours sur la liste complète aurait envoyé le focus dans une ligne invisible. |
| Décision | **Le clavier parcourt ce qui est affiché, pas ce qui existe** : `comptesAffiches` rend l'ordre affiché (classes 1→8, code croissant, classe ouverte ou toutes si recherche). **Entrée n'ouvre que les comptes imputables** — un titre n'a pas de fiche. Et **un test de dépôt** garantit que toute ligne `<tr>` à `onDoubleClick` porte aussi `onKeyDown` + `tabIndex` : la promesse « navigation par flèches dans les tableaux » est refermée, pas seulement honorée ici. |
| Livré | `src/lib/planComptableVisible.ts` (nouveau, pur : `comptesAffiches`) · `src/pages/Accounting.tsx` (`ChartView` : rang dans les lignes affichées, `tabIndex` mobile, `onFocus`, `onKeyDown`, Entrée conditionnée à `postable`, `aria-label` par classe, `title` réécrit) · `src/lib/__tests__/planComptableVisible.test.ts` (12 tests) · `navigationTableau.test.ts` (garde de compte ajustée, 3 tableaux câblés). |
| Mesures | classe 4 → `["401","4111"]`, classe 1 → `["101","102"]`, aucune ouverte → `[]` · recherche `"01"` avec classe 4 ouverte → `["101","401","601","701"]` · compte d'une classe repliée **hors parcours** · tri classe puis code stable, liste d'entrée non modifiée · garde en échec : `tabIndex` retiré + `comptesAffiches` détourné → **5 tests** tombent ; restauré → 12/12 · balayage `src/pages/*.tsx` : **0** ligne à double-clic sans parcours. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1291/1291** (122 fichiers, 12 nouveaux) · build 12,31 s / 2 577,18 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (903 exports, 105 de test seul) · `audit:aria` **0** (238 contrôles, 293 boutons). |
| Reste | Grand livre mono-compte et tableaux de liasse : **aucune action de ligne**, donc navigation native assumée · `PageUp`/`PageDown` non détournés. |

## P127 — Une tâche se rattache à une mission, et seulement à la bonne (PR #143)
| Point | Détail |
|---|---|
| Symptôme | `Task.missionId` existait dans le modèle depuis l'origine et **rien ne l'écrivait** : la modale « Nouvelle tâche » ne proposait aucune mission, `addTask` écrivait `missionId: null` en dur. Une mission ne pouvait jamais montrer ses tâches, une tâche ne pouvait pas dire d'où elle venait. |
| Décision | **On ne rattache une tâche qu'à une mission de son dossier** (une mission porte un client : proposer toutes les missions permettrait de rattacher la tâche de A à la mission de B). **Changer de dossier efface le rattachement** plutôt que de le laisser incompatible. **Une tâche de cabinet n'a aucune mission** : champ vide, désactivé, et la phrase qui dit pourquoi. **Le rattachement se voit** : la mission compte ses tâches, la tâche nomme sa mission. |
| Livré | `src/lib/rattachementTache.ts` (nouveau, pur : `missionsDuDossier`, `missionCompatible`, `missionDeTache`, `tachesDeMission`) · `src/lib/actions.ts` (`addTask(..., missionId = null)` qui écrit) · `src/pages/Missions.tsx` (champ mission filtré/désactivé/remis à zéro, compte par mission, mission sur la ligne de tâche) · `src/lib/__tests__/rattachementTache.test.ts` (14 tests). |
| Mesures | missions `cli-1 → ["m1","m3"]`, `cli-2 → ["m2"]`, cabinet `→ []` · `missionCompatible("m2", …, "cli-1") → null` (autre client), inconnue/vide/sans dossier → `null` · `tachesDeMission("m1") → ["t1","t3"]` · garde en échec : compatibilité neutralisée + `select` actif sans dossier + bouton hors règle → **3 tests** tombent ; restauré → 14/14. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1305/1305** (123 fichiers, 14 nouveaux) · build 12,81 s / 2 578,18 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (907 exports, 105 de test seul) · `audit:aria` **0** (239 contrôles, 293 boutons). |
| Reste | les tâches **déjà** créées restent sans mission (le geste n'existe qu'à la création) · la carte de mission compte, mais ne déplie pas ses tâches. |

## P128 — Le grand livre se lit dans l'ordre du journal, et il porte son solde (PR #144)
| Point | Détail |
|---|---|
| Symptôme | `ledgerForAccount` recopiait les lignes **dans l'ordre de l'écran** (date décroissante) : le grand livre se lisait à l'envers, sans date, sans numéro d'écriture en colonne (collé au libellé), et **sans solde courant**. Une liste de lignes, pas un grand livre. |
| Décision | **Chronologique** (date croissante puis numéro comparé en nombres), **stable** à date et numéro égaux, **solde courant** après chaque ligne (positif = débiteur, affiché « D »/« C »). Et la dette « pas de tri » de P114 est refermée **en règle** : trier par montant ferait mentir le solde courant. |
| Livré | `src/lib/grandLivreOrdre.ts` (nouveau, pur : `mouvementsDuCompte`, `soldeGrandLivre`, `sensSolde`) · `src/lib/accounting.ts` (`ledgerForAccount` retiré) · `src/pages/Accounting.tsx` (colonnes Date, N°, Libellé, Débit, Crédit, **Solde** ; total avec solde final et son sens ; sous-titre) · `src/lib/__tests__/grandLivreOrdre.test.ts` (13 tests) · `grandLivreAdresse.test.ts` migré. |
| Mesures | écritures reçues 3→1 → mouvements `["l1","l2","l3"]` (la plus ancienne d'abord) · brouillon exclu · même jour : n° 9 avant n° 12 · soldes `[1 000 000, 500 000, 100 000]`, final `100 000 D`, créditeur négatif · garde en échec : tri inversé + solde non cumulé + colonne retirée → **5 tests** tombent ; restauré → 13/13. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1318/1318** (124 fichiers, 13 nouveaux) · build 13,71 s / 2 579,36 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (909 exports, 105 de test seul — `MouvementGrandLivre` interne) · `audit:aria` **0** (239 contrôles, 293 boutons). |
| Reste | pas d'export du grand livre (la balance en a un depuis P123) · pas de lien inverse grand livre → balance (assumé P115). |

## P129 — Le grand livre s'exporte tel qu'il se lit (PR #145)
| Point | Détail |
|---|---|
| Symptôme | Le grand livre (remis dans l'ordre du journal et doté du solde courant en P128) **ne pouvait pas sortir de l'écran** : la balance exporte depuis P123, le grand livre non. Le cabinet recopiait, ou exportait la balance et perdait les mouvements. |
| Décision | **Un export dit ce qu'il emporte, et il l'emporte sans le recalculer** : même ordre, même solde courant, même sens. Le solde part **signé** (négatif = créditeur) et le sens part en clair (`D`, `C`, `—`) : le fichier se relit au tableur comme à l'œil. |
| Livré | `src/lib/grandLivreOrdre.ts` (`csvGrandLivre` : `"Date";"N°";"Libellé";"Débit";"Crédit";"Solde";"Sens"`, `;`, guillemets `""`, en-tête seul si vide) · `src/pages/Accounting.tsx` (bouton « Exporter » dans l'en-tête, `disabled` sans mouvement, `title` explicite, nom de fichier daté par compte et par nombre) · `src/lib/__tests__/grandLivreOrdre.test.ts` (20 tests). |
| Mesures | `"2026-01-15";"1";"Ligne l1";"1000000";"0";"1000000";"D"` · compte créditeur → `"-750000";"C"` · solde nul → `"0";"—"` · libellé `Fournisseur "divers"` → `"Fournisseur ""divers"""` · aucun mouvement → une seule ligne · garde en échec : solde vidé + colonne `Sens` retirée → **4 tests** tombent ; restauré → 20/20. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1325/1325** (124 fichiers, 7 nouveaux) · build 12,35 s / 2 580,03 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (910 exports, 105 de test seul) · `audit:aria` **0** (239 contrôles, 294 boutons). |
| Reste | pas de ligne de totaux dans le fichier (le solde final est celui de la dernière ligne) · pas de lien inverse grand livre → balance (assumé P115). |

## P130 — Un dossier sans écriture n'a pas de score (PR #146)
| Point | Détail |
|---|---|
| Symptôme | P120 avait neutralisé l'**affichage**, pas la **formule** : sur un dossier vide, `100×0,6 + 100×0,3 + 100×0,1 = 100` — un nombre qui existait, qui s'affichait « — » mais continuait de remonter dans la moyenne (portefeuille 70 + vide → **85**). |
| Décision | **Le score d'un dossier sans écriture est « aucun »** : ni 100, ni 0, ni un zéro déguisé. Il ne tire pas la moyenne, il ne s'affiche pas, et l'écran écrit « — ». La pondération 60/30/10 reste **inchangée** pour un dossier qui a des écritures : ce lot ne change pas la note, il dit quand il n'y a pas de note. |
| Livré | `src/lib/scoreDossier.ts` (nouveau, pur : `scoreConformite`, `scoreMoyen`, `libelleScore` ; `scoreAnomalies` et `PartsScore` internes) · `src/lib/liveCoherence.ts` (`score: number \| null`, plus aucune formule `* 0.6` recopiée) · `src/lib/raisonConformite.ts` (`estConformeDossier` accepte `null`) · `src/pages/ConformityWorkshop.tsx` (moyenne, tuile, carte sans anneau, badge de détail) · `src/lib/__tests__/scoreDossier.test.ts` (12 tests). |
| Mesures | `(0 écriture, 100, 100, 0) → null` ; une écriture → `100` ; `(100, 50, 0) → 85` ; démo `(80, 100, 1) → 87` · anomalies `88/64/0` (−12) · `scoreMoyen([100, null, 50]) → 75`, `[null, null] → null` · `libelleScore(null) → "—"`, `(0) → "0%"` · garde en échec : garde retirée + `null` comptés zéro + libellé forcé → **4 tests** tombent ; restauré → 12/12. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1337/1337** (125 fichiers, 12 nouveaux) · build 13,19 s / 2 580,46 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (913 exports, 105 de test seul) · `audit:aria` **0** (239 contrôles, 294 boutons). |
| Reste | moyenne non pondérée par la taille des dossiers (assumé, comme avant) · double garde volontaire « Conformes » (écritures **et** score). |

## P131 — Le compte qu'on regardait se retrouve dans la balance (PR #147)
| Point | Détail |
|---|---|
| Symptôme | Le grand livre s'ouvre depuis la balance (`?compte=401`, P115) et **n'avait aucun retour** : pour revoir le compte dans la balance, il fallait retrouver l'onglet, la classe, puis la ligne au milieu d'une centaine. |
| Décision | **Un aller-retour ne perd pas ce qu'on regardait** : le retour pose la balance **de la classe du compte** (`?onglet=balance&classe=4`) et **garde `compte=401`**, ce qui permet à la balance de surligner la ligne. Et **on ne surligne que ce qui est visible** : compte hors filtre → aucun surlignage, la phrase de rappel disparaît (même règle que la sélection de P123). |
| Livré | `src/lib/balanceAdressee.ts` (`compteSurligne`, pure) · `src/pages/Accounting.tsx` (`LedgerView` : bouton « Voir dans la balance » ; `retourBalance` via `useLienEcran` + `classeDuCompte` ; `BalanceView` : relecture de `?compte=`, `aria-current`, anneau, phrase de rappel) · `src/lib/__tests__/lienBalance.test.ts` (8 tests). |
| Mesures | `lienEcran(… "classe", "4", …, "onglet=grand-livre&compte=401")` → `?onglet=balance&classe=4&compte=401` · `classeDuCompte("601") → "6"`, `("X99") → ""` · `compteSurligne("401", ["401"]) → "401"`, `("401", ["601"]) → ""` · garde en échec : surlignage détourné + `aria-current` retiré → **2 tests** tombent ; restauré → 8/8. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1345/1345** (126 fichiers, 8 nouveaux) · build 13,58 s / 2 581,12 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (914 exports, 104 de test seul) · `audit:aria` **0** (239 contrôles, 295 boutons). |
| Reste | la balance surligne mais ne défile pas jusqu'à la ligne · le retour ne porte ni exercice ni période (le grand livre n'en a pas d'adresse). |

## P132 — La balance âgée vieillit par échéance, pas par date de pièce (PR #148)
| Point | Détail |
|---|---|
| Symptôme | `agedBalance` comptait l'âge avec la **date de l'écriture** : une facture du 01/03 à 45 jours, consultée le 20/04, tombait en « 31-60 j » alors qu'elle n'était **pas échue** (5 jours de retard) ; une facture à 30 jours du 01/03, en retard de 20 jours, restait en « 0-30 j » comme une facture du 10/04. Le retard n'était pas mesuré, la date de pièce l'était. |
| Décision | **L'échéance = date de pièce + conditions du tiers** ; **l'âge se compte à partir de l'échéance** (négatif = pas échu) ; **une tranche « Non échu » existe** ; **les libellés des tranches vivent en un seul endroit**, partagés par le tableau et l'export. |
| Livré | `src/lib/conditionsPaiement.ts` (nouveau, pur : `joursEcheance`, l'ancien `parseDays` privé) · `src/lib/ageBalance.ts` (nouveau, pur : `LIBELLES_TRANCHES`, `echeanceDuTiers`, `joursDeRetard`, `trancheAge` ; `echeanceDe` interne) · `src/lib/ledger.ts` (`agedBalance`, `echeancier`, CSV à 5 tranches ; `parseDays`/`addDays` supprimés) · `src/pages/Financials.tsx` (colonnes générées, « Non échu » en tête) · `src/lib/__tests__/ageBalance.test.ts` (13 tests). |
| Mesures | conditions : 30 / 45 / comptant 0 / mensuel 30 / absent 30 · `echeanceDuTiers("2026-03-01","45 jours") → 2026-04-15` · bornes `30→0-30`, `31→31-60`, `60→31-60`, `61→61-90`, `90→61-90`, `91→+90`, `-1→Non échu` · facture 01/03 à 60 j au 20/04 → **Non échu** (retard −10) ; à 45 j → **0-30 j** (retard 5) · garde en échec : échéance ramenée à la date de pièce + tranche « non échu » supprimée → **4 tests** tombent ; restauré → 13/13. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1358/1358** (127 fichiers, 13 nouveaux) · build 13,78 s / 2 580,82 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (919 exports, 104 de test seul) · `audit:aria` **0** (239 contrôles, 295 boutons). |
| Reste | tranches fixes (30/60/90), pas de paramétrage par dossier · pas de lettrage partiel (un règlement partiel reste un mouvement ouvert de son montant) · balance âgée et échéancier gardent deux calculs, mais une seule règle d'échéance. |

## P133 — Un encours réglé ne vieillit plus (PR #149)
| Point | Détail |
|---|---|
| Symptôme | La balance âgée ne regardait que `!line.letter` : une facture **payée mais non lettrée** restait ouverte de son montant entier et vieillissait. Un client qui paie comptant apparaissait en « 61-90 j », et le **total** de la balance âgée ne tombait pas sur le solde réel des 411/401 (qui, lui, était juste). |
| Décision | **Le règlement le plus ancien éteint la facture la plus ancienne** (compensation FIFO par échéance). Une facture soldée **sort** de la balance âgée ; une facture partiellement réglée reste ouverte **de son reste, à son échéance d'origine** ; un trop-perçu reste **en négatif, en « non échu »** (une avance n'est pas un zéro). Seules les lignes non lettrées sont compensées : le lettrage explicite reste souverain. |
| Livré | `src/lib/compensationOuverts.ts` (nouveau, pur : `compenserOuverts` ; type interne) · `src/lib/ledger.ts` (`agedBalance` sur les restes) · `src/pages/Financials.tsx` (sous-titre qui nomme la règle) · `src/lib/__tests__/compensationOuverts.test.ts` (13 tests). |
| Mesures | facture 1 000 000 + règlement −1 000 000 → **rien** · règlement 400 000 → reste 600 000 à l'échéance d'origine · 500 000 sur deux factures → seul le reste du 31/03 subsiste · 600 000 pour 300 000 + 500 000 → reste 200 000 · trop-perçu → −200 000 · démo : tiers **absent** après règlement, reste 600 000 en « +90 j », avance −250 000 en « Non échu » · garde en échec : compensation court-circuitée + restes partiels conservés → **10 tests** tombent ; restauré → 13/13. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1371/1371** (128 fichiers, 13 nouveaux) · build 12,93 s / 2 581,59 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (920 exports, 104 de test seul) · `audit:aria` **0** (239 contrôles, 295 boutons). |
| Reste | compensation globale par tiers (un règlement peut éteindre une facture qu'il ne visait pas) · l'échéancier liste toujours les pièces une à une, non compensées · pas de lettrage partiel explicite depuis l'écran. |

## P134 — L'échéancier lit le même encours que la balance âgée (PR #150)
| Point | Détail |
|---|---|
| Symptôme | `echeancier` listait **chaque ligne non lettrée** sans compensation : une facture **entièrement réglée** restait « à recevoir » montant plein, la même partiellement réglée y figurait pour son montant d'origine, et une avance ressemblait à une facture. Deux écrans, deux lectures du même encours : la balance âgée disait 0, l'échéancier disait 1 000 000. |
| Décision | **Un encours se lit de la même façon partout** : l'échéancier applique la compensation FIFO de P133 et l'échéance de P132. `days` garde son sens d'écran (jours **restants**, `overdue === days < 0`) pour ne pas retourner la colonne ni l'export. |
| Livré | `src/lib/compensationOuverts.ts` (`ref?` : le reste retrouve sa pièce) · `src/lib/ledger.ts` (`echeancier` groupe par tiers → `compenserOuverts` → `joursDeRetard` ; `daysUntil` retiré d'ici) · `src/lib/__tests__/echeancierCompense.test.ts` (12 tests). |
| Mesures | facture + règlement → **rien** · règlement partiel → une ligne de 600 000 (pièce `F1`, échéance 10/01) · 500 000 sur 500 000 + 700 000 → seule `F2` reste · `days` = `-100` (en retard) / `20` (à venir) · ligne lettrée jamais proposée · autre tiers ignoré · avance `-300 000` · tri par échéance conservé · garde en échec : compensation retirée → **4 tests** tombent ; restauré → 12/12. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1383/1383** (129 fichiers, 12 nouveaux) · build 11,78 s / 2 581,81 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (920 exports, 104 de test seul) · `audit:aria` **0** (239 contrôles, 295 boutons). |
| Reste | échéancier global (pas de filtre tiers/période) · l'écran ne dit pas **quel** règlement a éteint une facture · pas de lettrage partiel explicite. |

## P135 — La balance âgée tombe juste, ou elle dit pourquoi (PR #151)
| Point | Détail |
|---|---|
| Symptôme | Après P133, deux totaux décrivent le même encours (balance âgée compensée, solde des comptes 411/401) et **rien ne les confrontait**. Un écart — inévitable dès qu'une ligne collective n'a pas de tiers — passait inaperçu : l'écran montrait un total, l'utilisateur le croyait complet. |
| Décision | **Un total qui peut ne pas tomber juste doit dire s'il tombe juste.** Trois issues, trois phrases : réconcilié · écart **avec** lignes orphelines (cause nommée + renvoi à « Tiers manquants ») · écart **sans** ligne orpheline (« l'écart vient donc des règles d'encours »). Un verdict qui invente une cause serait pire qu'un verdict muet. |
| Livré | `src/lib/rapprochementAgee.ts` (nouveau, pur : `lignesCollectivesSansTiers`, `rapprocherBalanceAgee` ; `estCompteCollectif` et `VerdictRapprochement` internes) · `src/pages/Financials.tsx` (solde `40*`/`41*` + verdict rendu sous le tableau, vert/ambre) · `src/lib/__tests__/rapprochementAgee.test.ts` (12 tests). |
| Mesures | `4011`/`411` collectifs, `512`/`601` non, préfixes paramétrables · 2 orphelines sur 3 lignes, brouillons et montants nuls ignorés · `(1 500 000, 1 500 000, 0)` → réconcilié · `(1 200 000, 1 500 000, 3)` → écart 300 000 + « 3 ligne(s) » + renvoi à « Tiers manquants » · `(1 200 000, 1 500 000, 0)` → pas de cause inventée · bout en bout : réconcilié / écart 250 000 expliqué · garde en échec : filtre « sans tiers » retiré + verdict forcé + appel contourné → **6 tests** tombent ; restauré → 12/12. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1395/1395** (130 fichiers, 12 nouveaux) · build 10,21 s / 2 583,31 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (922 exports, 104 de test seul) · `audit:aria` **0** (239 contrôles, 295 boutons). |
| Reste | verdict global au dossier (pas de réconciliation par tiers) · écart non détaillé ligne à ligne · le solde collectif inclut les seules écritures validées, comme la balance âgée. |

## P136 — Une nature sans compte ne se calcule pas : elle se déclare (PR #152)
| Point | Détail |
|---|---|
| Symptôme | Dette de la P61 : « les charges non justifiées n'ont aucun compte dédié ». Le moteur de propositions ne cherchait que des **préfixes de comptes**, et le formulaire acceptait « charges non justifiées » sans nommer une seule charge — la liasse et la déclaration héritaient d'un montant anonyme. |
| Décision | **Une nature sans compte ne se calcule pas : elle se déclare, et elle nomme ce qui manque.** Deux origines dans un catalogue unique : `compte` (proposée par la balance), `declaree` (saisie, avec **référence obligatoire**). Sans référence, « charge non justifiée » n'est qu'une affirmation : le formulaire refuse, avec la raison à l'écran. |
| Livré | `src/lib/naturesRetraitement.ts` (nouveau, pur : `NATURES_RETRAITEMENT`, `natureRetraitement`, `validerDeclaration` ; types internes) · `src/lib/taxSuggestions.ts` (les règles lisent le catalogue, `SUGGESTION_RULES` disparaît) · `src/pages/Tax.tsx` (champ « Nature », préremplissage, `required` sur la référence, validation avant écriture) · `src/lib/__tests__/naturesRetraitement.test.ts` (14 tests). |
| Mesures | 3 natures à compte, 1 déclarée sans aucun compte · déclaration complète OK ; référence vide, libellé vide, montant 0/négatif/NaN, nature inconnue → **4 refus nommés** ; nature à compte sans référence → acceptée · aucune proposition `charges-non-justifiees/…` ne sort d'une balance · garde en échec : exigence neutralisée + refus du montant retiré + `required` retiré → **3 tests** tombent ; restauré → 14/14. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1409/1409** (131 fichiers, 14 nouveaux) · build 10,00 s / 2 585,16 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (924 exports, 103 de test seul) · `audit:aria` **0** (240 contrôles, 295 boutons). |
| Reste | la déclaration n'est pas rattachée aux écritures concernées (montant + référence, pas la liste des lignes) · aucun plafond par nature (les dons en ont un) · le cas n'est pas illustré dans la démo : il faudrait une pièce réelle. |

## P137 — Un module qui ne dort plus est un module qui compte (PR #153)
| Point | Détail |
|---|---|
| Symptôme | `audit:dead` compte les **exports** ; rien ne comptait les **fichiers**. Un module entier pouvait cesser d'être importé sans qu'un test s'en aperçoive — c'est arrivé quatre fois (`declarationEngine`, `financialStatements`, `liasseFiller`, `formulaRegistry`, archivés en P40), découvert par lecture, jamais par mesure. |
| Décision | **Un module qui ne dort plus est un module qui compte** : tout fichier de `src/lib` et `src/components` est importé par un fichier applicatif, sauf une liste d'**oracles justifiés** — courte, et vérifiée : un oracle n'est légitime que si un **test l'importe réellement**. |
| Livré | `src/lib/__tests__/modulesVivants.test.ts` (5 tests : orphelins hors `ORACLES`, liste ≤ 2 et entrées existantes, oracle réellement importé par un test, contrôle négatif des volumes, graphe d'imports réel des écrans). |
| Mesures | `src/lib` **128** modules / **1** orphelin (`engine/index.ts`, oracle P98) · `src/components` **17** / **0** · 172 fichiers applicatifs hors tests · 23 écrans importent > 40 modules distincts · garde en échec : module dormant ajouté → **1 rouge** ; oracle fantôme → **3 rouges** dont « déclaré oracle mais aucun test ne l'importe » ; restauré → 5/5. Seuils corrigés par la mesure (`tous.length > 250` → réel 172). |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1414/1414** (132 fichiers) · build 10,15 s / 2 585,16 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (924 exports, 103 de test seul) · `audit:aria` **0** (240 contrôles, 295 boutons). |
| Reste | imports **relatifs** seulement (un alias `@/lib/…` compterait à tort comme dormant) · `src/pages` et `src/hooks` hors périmètre · la garde décrit le graphe, pas la qualité du branchement. |

## P138 — Une trace de lettrage nomme ses lignes (PR #154)
| Point | Détail |
|---|---|
| Symptôme | La P62 datait `DateLet` par le **code** de lettrage. Un code réutilisé (deux comptes, reprise après délettrage) ne datait plus **aucune** ligne alors que l'audit savait lesquelles ; et `unletterLines` n'écrivait **aucune** trace : un `EcritureLet` quittait le FEC sans que le journal en dise un mot. |
| Décision | **Une trace nomme ce qu'elle a touché** : texte lisible en tête, puis une partie machine (`· lignes: e:l, …`) portant les couples. `DateLet` suit la ligne, le code unique ne sert que de repli pour l'historique ; le délettrage a enfin sa trace `UNLETTER`, et l'écran d'audit masque les identifiants (`texteSansRefs`). |
| Livré | `src/lib/lettrageTrace.ts` (nouveau, pur : `resumerLettrage`, `resumerDelettrage`, `refsTrace`, `datesDeLettrageParLigne`, `texteSansRefs` ; type interne) · `src/lib/actions.ts` (`letterLines` nomme ses lignes, `unletterLines` trace par code) · `src/lib/fec.ts` (`DateLet` par ligne puis par code) · `src/pages/AdminPages.tsx` · `src/lib/__tests__/lettrageTrace.test.ts` (13 tests). |
| Mesures | deux lignes de code `A` → **20260504** et **20260509**, contrôle `ok` « 2 par la trace de leur propre ligne » ; traces P62 → date vide et « 2 sans date » (comportement préservé) ; `letterLines` → `LETTER` nommant la ligne, `unletterLines` → `UNLETTER`, journal +2 ; délettrage sans code → aucune trace vide · garde en échec : `fec.ts` revenu au code seul et `letterLines` au texte P62 → **2 rouges** ; restauré → 13/13. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1427/1427** (133 fichiers) · build 10,3 s / 2 586,4 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (929 exports, 103 de test seul) · `audit:aria` **0** (240 contrôles, 295 boutons). |
| Reste | une trace par code (lettrage groupé = plusieurs traces, voulu) · partie machine textuelle (identifiants UUID, sans `:` ni `,`) · le lettrage **partiel** explicite reste ouvert. |

## P139 — Une fiche tiers qui porte des écritures ne s'efface pas (PR #155)
| Point | Détail |
|---|---|
| Symptôme | `deleteThirdParty` retirait la fiche du tableau sans rien vérifier : sur la démo, supprimer `CLI001` laissait **10 lignes** pointant vers un tiers inexistant (« tiers inconnu du dossier » à l'écran), la balance âgée perdait la fiche, le FEC son `CompAuxNum` — et **aucune trace d'audit** n'était écrite (2 → 2). Les 9 fiches de la démo portent des écritures : la corbeille ne pouvait pas être honnête. |
| Décision | **On ne peut pas effacer ce qu'on ne peut pas détacher** : une fiche utilisée refuse la suppression en nommant ses pièces, ses lignes et le chemin de réparation ; une fiche libre part avec une trace ; un lot juge chaque fiche avant de retirer et nomme chaque refus. Le plan des tiers reçoit la sélection de la P111 : cases nommées, en-tête indéterminé, barre (hors vue, clients/fournisseurs, solde **affiché**), export CSV et suppression en lot. |
| Livré | `src/lib/suppressionTiers.ts` (nouveau, pur : `ecrituresDuTiers`, `motifRefusSuppression`, `planifierSuppression` ; types internes) · `src/lib/selectionTiers.ts` (nouveau, pur : `resumeSelectionTiers`, `csvTiers`) · `src/lib/actions.ts` (`deleteThirdParty` → `ActionIssue` + `DELETE_THIRD_PARTY` ; `deleteThirdParties`) · `src/pages/Accounting.tsx` (sélection, barre, deux lots, corbeille qui affiche le refus) · `src/lib/__tests__/tiersLot.test.ts` (18 tests). |
| Mesures | refus « CLI001 : 2 écriture(s) sur 2 ligne(s) … VE-001, VE-002 … Tiers › Lignes incohérentes » · fiche utilisée → `ok:false`, fiche présente, journal inchangé · fiche libre → supprimée, journal **+1** `DELETE_THIRD_PARTY` · lot `[LIB1, LIB2, CLI001]` → **2** partis, **1** refus nommée · après refus **0** ligne orpheline, `incoherencesTiers` vide · sélection 3 cochées / 1 hors vue → `total 3 · affichées 2`, solde **600** · garde en échec : refus et trace retirés → **3 rouges**, cases renommées + barre sans solde → **2 rouges** ; restauré → 18/18. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1445/1445** (134 fichiers) · build 9,74 s / 2 591,16 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (935 exports, 104 de test seul) · `audit:aria` **0** (242 contrôles, 298 boutons). |
| Reste | plan comptable et grand livre sans sélection · pas de confirmation sur le lot (le refus protège les fiches utilisées) · une fiche dont les écritures sont toutes en brouillon est refusée comme une autre · sélection non publiée pour la palette. |

## P140 — L'écart de la balance âgée a un nom : le tiers (PR #156)
| Point | Détail |
|---|---|
| Symptôme | Le verdict de la P135 ne connaît que trois nombres (total âgé, solde collectif, lignes sans tiers) : il conclut « l'écart vient des règles d'encours » sans jamais nommer **la fiche**. Deux causes concrètes y étaient fondues — une ligne **lettrée** (sortie de la balance âgée, pas du grand livre) et une ligne **imputée à un autre compte que son collectif** (411 au lieu de 4111). |
| Décision | **Un écart sans nom est un écart qu'on ne corrige pas** : partition exhaustive du solde collectif (fiches / sans tiers / tiers inconnus), un écart et ses causes **constatées** par fiche, et le silence quand aucune ne l'explique. |
| Livré | `src/lib/encoursParTiers.ts` (nouveau, pur : `partitionnerEnCours` ; types internes) · `src/pages/Financials.tsx` (sous le verdict : 3 fiches les plus écarts, causes, seaux hors fiches) · `src/lib/__tests__/encoursParTiers.test.ts` (14 tests). |
| Mesures | partition : 100 000 + 420 000 + 30 000 + 12 000 = **562 000** = solde collectif, brouillon de 999 000 ignoré · causes : lettrée → « le lettrage sort de la balance âgée », mal imputée → « au compte 411 au lieu de son collectif 4011 », les deux → 2 motifs dans l'ordre, aucune → `[]` · signe : −25 000 quand la balance âgée porte plus · ordre : `FOU001, CLI001, CLI002` · pont démo : `ecartParTiers + sansTiers + tiersInconnus === verdict.ecart` · garde en échec : causes neutralisées → **3 rouges**, garde d'écran → **1 rouge** ; restauré → 14/14. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1459/1459** (135 fichiers) · build 12,20 s / 2 594,07 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (936 exports, 104 de test seul) · `audit:aria` **0** (242 contrôles, 298 boutons). |
| Reste | écart non détaillé ligne à ligne · deux causes seulement (le reste se tait) · préfixes `40`/`41` en dur · l'écran affiche les 3 plus gros écarts. |

## P141 — La recherche aussi a une adresse (PR #157)
| Point | Détail |
|---|---|
| Symptôme | Dernier reste du point 13 : « la recherche `q` reste une frappe ». Les deux recherches de Comptabilité vivaient dans un `useState("")` — recharger les perdait, « les comptes 401 » ne se partageait pas, et rien ne bornait un collage de 5 000 caractères. |
| Décision | **Un texte libre ne se valide pas : il se borne.** Espaces de bord retirés, longueur limitée à 80, vide = paramètre retiré, autres paramètres conservés ; la frappe écrit en `replace` (pas une entrée d'historique par lettre) et l'adresse fait foi (règle P112). |
| Livré | `src/lib/filtresUrl.ts` (`TEXTE_MAX`, `lireTexte`, `ecrireTexte`) · `src/lib/useOngletUrl.ts` (`useRechercheUrl`) · `src/pages/Accounting.tsx` (plan comptable et plan des tiers, `maxLength={TEXTE_MAX}`, plus aucun `useState("")`) · `src/lib/__tests__/rechercheUrl.test.ts` (13 tests). |
| Mesures | `?q=` absent/vide/espaces → `""` · `"  ciment portland  "` → `"ciment portland"` · 120 caractères → 80 · écrire dans `?onglet=tiers` → `?onglet=tiers&q=ciment` · écrire vide → paramètre retiré · `?q=ciment` + `"   "` → `""` · `"R&D = 50 %"` → `?…&q=R%26D+%3D+50+%25` relu identique · clé libre `ville`/`Lomé` · garde en échec : `useState("")` + `maxLength` retirés → **2 rouges**, bornes retirées → **4 rouges** ; restauré → 13/13. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1472/1472** (136 fichiers) · build 12,29 s / 2 594,60 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (941 exports, 104 de test seul) · `audit:aria` **0** (242 contrôles, 298 boutons). |
| Reste | les autres écrans gardent leurs recherches locales · `TEXTE_MAX` non paramétrable · aucune normalisation (accents/casse) dans l'adresse. |

## P142 — Le plan comptable se coche (PR #158)
| Point | Détail |
|---|---|
| Symptôme | Dernier grand tableau de Comptabilité sans sélection (après journal P96, balance P123, tiers P139) : « donne-moi les comptes de trésorerie avec leur sens » demandait de recopier à la main. Le piège propre au plan : une sélection naïve prendrait `accounts`, donc des comptes **repliés**, invisibles. |
| Décision | **Ce qui est replié n'est pas sélectionnable, et le seul lot honnête est un export** : un compte ne se valide pas, ne se rejette pas, ne se supprime pas. La barre dit ce que l'export emporte — imputables, titres, classes. |
| Livré | `src/lib/selectionComptes.ts` (nouveau, pur : `resumeSelectionComptes`, `csvComptes` ; type interne) · `src/pages/Accounting.tsx` (case d'en-tête indéterminée, case par compte nommée, barre, export, Échap) · `src/lib/__tests__/selectionComptes.test.ts` (17 tests). |
| Mesures | 4 cochés dont 3 affichés → `total 4 · affichés 3`, 2 imputables, 1 titre, classes `[4, 6]` triées quel que soit l'ordre reçu · cochée mais repliée → `affiches: 0`, `classes: []` · tout replié → `comptesAffiches` vide (pas de « tout cocher » invisible) · CSV `"401";"Fournisseurs";"4";"Crédit";"Non"`, guillemets échappés, liste vide = en-tête · démo : classe 4 = une ligne par compte · garde en échec : gardes de source → **3 rouges**, module pur (visibles ignorés, classes non triées) → **4 rouges** ; restauré → 17/17. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1489/1489** (137 fichiers) · build 13,06 s / 2 597,26 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (943 exports, 104 de test seul) · `audit:aria` **0** (244 contrôles, 300 boutons). |
| Reste | grand livre sans sélection · sélection non publiée pour la palette · aucune action autre que l'export · sélection perdue au rechargement (hors URL). |

## P143 — Les tranches d'âge se règlent (PR #159)
| Point | Détail |
|---|---|
| Symptôme | Reste de la P132 : grille figée à 30/60/90 (`trancheAge` en dur, `LIBELLES_TRANCHES` constante). En la rouvrant, un défaut plus grave : `exportAgedCSV` passait **chaque** cellule par `fc(Number(c))`, donc l'en-tête **et le nom des tiers** sortaient en `"0"` — mesuré : `expected '"0";"0";…' to be '"Tiers";"Type";…'`. |
| Décision | **Une grille de vieillissement est un choix, et un choix se dit** : trois bornes décrivent la grille, les libellés, le tableau et le CSV en découlent ; le total d'un tiers, lui, ne change jamais avec la grille. |
| Livré | `src/lib/ageBalance.ts` (`SeuilsAge`, `SEUILS_AGE`, `TRANCHES_AGE`, `seuilsTranches`, `libellesTranches`, `trancheAge(retard, seuils)` ; `LIBELLES_TRANCHES` supprimé) · `src/lib/ledger.ts` (`agedBalance(…, seuils)`, `csvAged` pur, `exportAgedCSV(…, seuils)`, noms en texte) · `src/pages/Financials.tsx` (`?tranches=` + sélecteur) · `src/lib/__tests__/tranchesAge.test.ts` (13) · `ageBalance.test.ts` (gardes P132 réécrites). |
| Mesures | bornes par défaut `-1,0,30,31,60,61,90,91` → `0,1,1,2,2,3,3,4` · bornes fines `[15,30,45]` mêmes règles · **invariant** : 5 factures de 100 000, trois grilles → total **500 000** partout, répartition différente · grille inconnue → défaut · CSV : `"Client";"Client"` et montants `100 000`/`500 000`, en-tête de la grille utilisée · garde en échec : bornes en dur + libellés décalés + écran sans `seuils` → **7 rouges** ; restauré → 13/13 (26/26 avec P132). |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1502/1502** (138 fichiers) · build 12,51 s / 2 598,07 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (948 exports, 105 de test seul, plafond tenu sans le relever) · `audit:aria` **0** (245 contrôles, 300 boutons). |
| Reste | trois grilles prédéfinies (pas de bornes libres) · grille non mémorisée par dossier (elle vit dans l'adresse) · l'échéancier n'affiche pas de tranches · montants du CSV en format français. |

## P144 — Le grand livre se parcourt, et ses lignes ouvrent leur écriture (PR #160)
| Point | Détail |
|---|---|
| Symptôme | Reste du point 13 (« le grand livre garde la navigation native ») : la table n'avait pas de nom accessible, **aucune** ligne n'était dans l'ordre de tabulation, ni flèches ni Entrée — et `MouvementGrandLivre` ne portait que l'`id` de la ligne, donc rien ne menait du mouvement à l'**écriture** qui le contient. Sur un 411 à 200 mouvements, l'auditeur cherchait la pièce dans un autre onglet. |
| Décision | **Un tableau qui se lit se parcourt, et une ligne de grand livre sait de quelle écriture elle vient.** L'ordre ne bouge pas : la P128 a fait du journal une règle, pas un réglage — aucune colonne triable n'est ajoutée, et une garde le vérifie. |
| Livré | `src/lib/grandLivreOrdre.ts` (`entryId` par mouvement) · `src/pages/Accounting.tsx` (`aria-label`, une ligne tabulable, flèches/Début/Fin, Entrée → éditeur d'écriture, `onOuvrirEcriture` câblé) · `src/lib/__tests__/grandLivreNavigation.test.ts` (11 tests). |
| Mesures | `401` → `["e1","e2"]`, `512` → `["e3"]` · deux lignes d'une même écriture partagent `entryId`, pas `id` · démo : **tous** les mouvements de **tous** les comptes mouvementés pointent vers une écriture existante · ordre intact (soldes `[-100 000, -60 000]`, final `-60 000`) · `Home`/`End` bornés · `Enter` sur un contrôle de la ligne → `laisser` · **`PageUp`/`PageDown`/`Tab` non détournés** · garde en échec : `entryId` retiré → **3 rouges**, `aria-label` + `tabIndex`/`onKeyDown` retirés → **2 rouges** ; restauré → 11/11. |
| Vérifications | `tsc --noEmit` 0 erreur · `vitest` **1513/1513** (139 fichiers) · build 12,45 s / 2 598,77 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne** (948 exports, 105 de test seul) · `audit:aria` **0** (245 contrôles, 300 boutons). |
| Reste | grand livre sans sélection · tableaux de la liasse toujours en navigation native · Entrée ouvre l'éditeur, pas les pièces jointes · pas de surlignage mémorisé de la ligne ouverte. |

## P145 — Le grand livre d'une période, avec son solde d'ouverture (PR #161)
| Point | Détail |
|---|---|
| Symptôme | Le grand livre se lisait **entier** : aucune borne, donc « le grand livre de mars » se filtrait à l'œil ; la première ligne du mois portait un solde cumulé **sans que l'écran dise d'où il venait**. |
| Décision | **Un grand livre qui commence quelque part dit où il commence.** Les soldes ne sont pas recalculés (une somme ne change pas parce qu'on la coupe) : c'est l'**ouverture** qui est calculée et annoncée, avec le nombre de mouvements hors période. Fenêtre invalide = aucun filtre. |
| Livré | `src/lib/grandLivrePeriode.ts` (`mouvementsDansFenetre`, `resumerFenetre`, `fenetreValide` interne) · `src/pages/Accounting.tsx` (`?du=`/`?au=` par `useRechercheUrl`, deux champs de date nommés, phrase d'ouverture, bouton « retirer la période », export nommé avec la fenêtre) · `src/lib/grandLivreOrdre.ts` (`MouvementGrandLivre` exporté) · `src/lib/__tests__/grandLivrePeriode.test.ts` (15 tests). |
| Mesures | Mars → `l1, l2`, ouverture `0`, soldes `[100 000, 60 000]`, `1` hors période · avril → ouverture **60 000** · `du = 10/03` seul → ouverture `100 000`, soldes `[60 000, 70 000]` · période vide → 0 ligne, 3 hors période · `ouverture + Σ` = solde final · dates illisibles et ordre inversé → **tout** le grand livre · démo : vérifié sur **tous** les comptes mouvementés. |
| Défauts trouvés | Le « rebasage » annoncé est un no-op (`ouverture + cumul` = solde d'origine) : doc et commentaire de test corrigés · `fenetreValide` exporté pour rien → `106 > 105` d'exports de test seul → passé **interne**. |
| Gardes | `ouverture` forcée à 0 → **4 rouges** ; fenêtre remplacée par « tout le grand livre » + phrase retirée → **2 rouges** ; restauré → 15/15. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1528/1528** (140 fichiers) · build 14,30 s / 2 600,41 kB · `check:conflicts` propre · `audit:dead` **0 mort, 0 interne, 105 de test seul** (951 exports) · `audit:aria` **0** (247 contrôles, 301 boutons). |
| Reste | grand livre toujours **sans sélection** · période libre, pas d'exercices proposés · export sans ligne d'ouverture · liasse en navigation native. |

## P146 — Le grand livre se coche, mais son solde ne se découpe pas (PR #162)
| Point | Détail |
|---|---|
| Symptôme | Dernier tableau de Comptabilité **sans sélection** (après journal P96, balance P123, tiers P139, plan P142) : les 200 mouvements d'un 411 ne se rassemblaient qu'à la main dans le CSV entier. Et le seul export existant porte 7 colonnes **dont le solde** : un sous-ensemble avec des soldes troués aurait menti. |
| Décision | **Une sélection de grand livre ne filtre rien — et n'emporte pas de solde.** Totaux, solde final et export du compte restent ceux du compte entier ; l'export d'une sélection a 5 colonnes avec le **numéro d'écriture** ; la sélection porte sur la **ligne** (une contre-passation en met deux sur le même compte) et la barre compte les **écritures distinctes**. |
| Livré | `src/lib/selectionGrandLivre.ts` (`resumeSelectionGrandLivre`, `csvGrandLivreCoches`, `phraseSelectionGrandLivre`) · `src/pages/Accounting.tsx` (case d'en-tête indéterminable, case par ligne « Sélectionner la ligne *n° du date* », Échap, barre, « Exporter la sélection ») · `src/lib/__tests__/selectionGrandLivre.test.ts` (14 tests). |
| Mesures | Rien de coché → phrase vide · `l1+l2` → D `100 000`, C `40 000`, bornes 05/03 → 10/04 · contre-passation → **2 lignes, 1 écriture** · hors période → « 2 cochées · 1 affichée(s) seulement · 1 écriture » · en-tête `partielle` sur le compte, 2ᵉ clic décoche exactement la période · CSV sélection 5 colonnes **sans** « solde », CSV compte 7 colonnes **avec** `Solde`/`Sens` · démo : cocher tout ne change ni débit ni crédit. |
| Gardes | Résumé comptant les lignes + colonne « Solde » dans l'export de sélection → **2 rouges** · totaux réduits à la sélection → **1 rouge** · les deux → **4 rouges** · restauré → 14/14. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1542/1542** (141 fichiers) · build 12,30 s / 2 603,23 kB · `check:conflicts` propre · `audit:dead` **954 exports, 0 mort, 0 interne, 105 de test seul** · `audit:aria` **0** (249 contrôles, 303 boutons). |
| Reste | sélection du grand livre **non publiée** pour la palette ⌘K (promesse 12, avec balance, tiers, plan) · liasse en navigation native · pas de « cocher l'écriture entière » d'un clic. |

## P147 — Une sélection publiée dit ce qu'elle est (PR #163)
| Point | Détail |
|---|---|
| Symptôme | Promesse 12 : la sélection n'était publiée pour la palette ⌘K que par le journal. Publier les quatre autres écrans telle quelle aurait été pire : leurs identifiants sont des **codes de compte**, des **id de fiche** ou des **id de ligne**, et la palette en déduisait « valider / rejeter » → `setEntryStatus("401")`. Et `if (!hasPermission(role, "accounting.validate")) return []` supprimait même « Effacer ». |
| Décision | **Une sélection publiée dit sa nature**, et la palette ne propose que les lots que cette nature autorise : `ecritures` → valider/rejeter/effacer (avec permission) ; `comptes`, `tiers`, `lignes` → **effacer seulement**, le lot honnête de ces écrans étant un export qui part de l'écran. |
| Livré | `src/lib/selectionNature.ts` (`actionsOffertes`, `libelleSelection`) · `src/lib/selectionPartagee.ts` (`nature` dans l'état, `natureDeLEcran`) · `src/lib/usePublierSelection.ts` (câblage unique) · `src/pages/Accounting.tsx` (les 5 écrans publient leur nature) · `src/components/GlobalSearch.tsx` (commandes par les règles pures) · `src/lib/__tests__/selectionNature.test.ts` (13 tests) · `selectionPartagee.test.ts` (2 gardes P97 réécrites). |
| Mesures | `ecritures` + permission → `[valider, rejeter, effacer]` · sans permission → `[effacer]` · `comptes`/`tiers`/`lignes` **avec** permission → `[effacer]` · `n = 0` → `[]` · libellés « 1 écriture sélectionnée (journal) », « 3 comptes sélectionnés, export à faire depuis l'écran », « 2 **lignes** sélectionn**ées** » · la nature voyage et se réinitialise avec la sélection. |
| Défauts trouvés | Accord faux « 2 lignes sélectionn**és** » → `FEMININ` par nature · `publierSelection` devenu export de test seul (`106 > 105`) → câblage React extrait dans `usePublierSelection.ts`, `nommerSelection` repassé **interne**. |
| Gardes | validation offerte à toutes les natures + palette testant `peutValider` seule → **2 rouges** (+ la garde P97) ; restauré → **24/24**. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1555/1555** (142 fichiers) · build 12,95 s / 2 604,07 kB (gzip 740,01) · `check:conflicts` propre · `audit:dead` **959 exports, 815 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** (249 contrôles, 303 boutons). |
| Reste | la palette nomme mais n'exporte pas les sélections non-écritures · liasse en navigation native · pas de « cocher l'écriture entière » · la sélection ne survit pas au rechargement. |

## P148 — Un tableau de chiffres se nomme (PR #164)
| Point | Détail |
|---|---|
| Symptôme | Reste de la promesse 13 (« les tableaux de la liasse gardent la navigation native »). Mesure AST avant d'écrire : **52 des 56 `<table>`** sans nom accessible, **229 des 230 `<th>`** sans `scope`, `<thead>` absent dans quatre fichiers. Un lecteur d'écran annonçait « tableau », puis lisait des cellules sans dire ce que coiffait l'en-tête. |
| Décision | **Un tableau qui n'a aucune action par ligne ne se « parcourt » pas : il se nomme.** C'est l'inverse de la P144, et pour une raison nommée : une ligne de grand livre ouvre son écriture, une ligne de bilan n'ouvre rien — lui donner `tabIndex`, flèches et Entrée aurait doublé les arrêts de tabulation pour une action qui n'existe pas. |
| Livré | `scripts/audit-tables.mjs` (balayage AST, `--json`, sortie en erreur) · `npm run audit:tables` · **56 noms de tableaux** dans 13 fichiers · **230 `scope="col"`** · `src/lib/__tests__/tablesNommees.test.ts` (6 tests, contrôle négatif compris). |
| Mesures | Avant : `56` tableaux, `4` nommés, `230` en-têtes, `1` avec portée → **52 + 229 anomalies**. Après : `56/56`, `230/230`, **0 anomalie**. Noms de la liasse vérifiés un par un (« Bilan — actif », « Tableau des flux de trésorerie (TAFIRE) », « Notes annexes calculées depuis la balance », « Balance 6 colonnes — N et N-1 »…). |
| Défauts trouvés | Trois gardes de source des lots précédents (P128, P132, P143) comparaient l'ancienne balise exacte `<th className=…>` : **réécrites** avec `scope`, pas supprimées. |
| Gardes | `aria-label` retiré d'un tableau + un `scope` retiré → script **exit 1 / 2 anomalies**, test **4 rouges** ; restauré → 0 anomalie, 6/6. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1561/1561** (143 fichiers) · build 11,94 s / 2 609,29 kB (gzip 740,67) · `check:conflicts` propre · `audit:dead` **959 exports, 815 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** (249 contrôles, 303 boutons) · `audit:tables` **0 anomalie**. |
| Reste | `<thead>` absent de quatre écrans · la liasse n'offre pas de sélection (décision du lot) · `audit:tables` hors de `verify`/CI. |

## P149 — Un seul calcul d'encours, deux présentations (PR #165)
| Point | Détail |
|---|---|
| Symptôme | Promesse 16 : `agedBalance` et `echeancier` parcouraient chacun les écritures, filtraient, compensaient et projetaient. Les règles P132 (échéance du tiers) et P133 (compensation FIFO) étaient écrites **deux fois**, et aucune assertion ne comparait les deux totaux : les écrans pouvaient diverger en silence. |
| Décision | **Un encours se calcule une fois ; ce qui change, c'est la présentation.** Le moteur rend les pièces ouvertes avec leur identité, leur échéance, leur reste **signé** et leur retard ; la balance âgée en fait des tranches, l'échéancier une liste triée. |
| Livré | `src/lib/encoursOuverts.ts` (`encoursParTiers`) · `src/lib/ledger.ts` (`agedBalance`/`echeancier` deviennent des projections, plus de boucle sur `entries` ni de `compenserOuverts`) · `src/lib/__tests__/encoursOuverts.test.ts` (16 tests) · gardes P132/P133/P134 **réécrites** vers le moteur. |
| Mesures | Client : 1 pièce, reste 60 000, échéance 09/02, retard 70 j · fournisseur : −50 000 · lettrée et brouillon exclues · par tiers `total` balance = somme échéancier, nombre de pièces identique · globalement mêmes sommes · tranches `[0,0,0,60 000]` = total · échéancier `days = −70` (restants) contre balance `days = 70` (retard) · démo : coïncidence vérifiée sur **toutes** les fiches, somme non nulle. |
| Gardes | moteur ignorant `line.letter` + sens des jours inversé → **8 rouges** ; restauré → 16/16 et 77/77 sur les six fichiers d'encours. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1577/1577** (144 fichiers) · build 12,00 s / 2 609,32 kB · `check:conflicts` propre · `audit:dead` **961 exports, 817 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | échéancier plat (pas de regroupement par fiche) · pas de pièces lettrées dans le moteur · la balance âgée ne nomme pas la pièce qui vieillit dans une tranche · ni sélection ni export par ligne sur ces deux écrans. |

## P150 — Le lettrage partiel se déclare, il ne se devine pas (PR #166)
| Point | Détail |
|---|---|
| Symptôme | Promesse 17. Le bouton de lettrage exigeait `ecart === 0` : facture 100 000 + règlement 60 000 était **impossible à lettrer**. `letterLines` ne savait écrire qu'un code sur toute la ligne, et la compensation FIFO (P133) réglait le reste **implicitement** — un règlement partiel existait donc dans les encours sans qu'aucun écran ne l'ait déclaré. |
| Décision | **On ne lettre à moitié que si on le dit — et le reste s'attribue dans l'ordre des dates.** Le lettrage partiel nomme son montant (`letteredAmount`) ; le côté le plus petit part en entier, l'autre du plus ancien au plus récent ; le reste est annoncé **avant** le clic et reste ouvert dans l'encours. |
| Livré | `src/lib/lettragePartiel.ts` (`repartirLettrage`, `montantLettre`, `montantOuvert`) · `types.ts` (`letteredAmount`) · `encoursOuverts.ts` (le reste partiel reste ouvert) · `encoursParTiers.ts` (motif d'écart = part lettrée) · `actions.ts` (`letterLines` accepte un montant, `unletterLines` l'efface) · `Accounting.tsx` (case explicite, reste annoncé, badge « partiel ») · `lettragePartiel.test.ts` (20 tests). |
| Mesures | `100 000/100 000` → reste 0 · `100 000/60 000` → 60 000 des deux côtés, reste **40 000** · `300 000 + 400 000 / 500 000` → 300 000 + **200 000** + 500 000, reste 200 000 · une seule sorte de lignes → `allocations = []` · avoir 50 000 lettré à 20 000 → ouvert **−30 000** · encours : 40 000 à l'échéance du 09/02, balance âgée et échéancier d'accord · réconciliation : écart 60 000 porté par la fiche, motif « 60 000 FCFA de lignes lettrées » · démo : aucune ligne partielle, invariant P149 intact. |
| Gardes | lettrage partiel sortant la ligne entière → **5 rouges** · bouton rebloqué sur écart → **1 rouge** · restauré → 20/20. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1597/1597** (145 fichiers) · build 14,71 s / 2 611,75 kB · `check:conflicts` propre · `audit:dead` **964 exports, 820 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | part partielle invisible au grand livre · FEC sans montant partiel · `autoLetter` n'apparie que des montants égaux · pas de « délettrage partiel ». |

## P151 — La lettre se voit dans le grand livre, et l'export la porte (PR #167)
| Point | Détail |
|---|---|
| Symptôme | Suite de la P150 : le lettrage partiel existait en base, mais `MouvementGrandLivre` ne portait pas `letter`, la colonne n'existait pas à l'écran et l'export du grand livre n'en disait rien. Une ligne soldée et une ligne réglée à 60 % se lisaient pareil. |
| Décision | **Un mouvement dit s'il est lettré, et de combien.** `lettre` (code) et `lettrePartielle` (montant réglé strictement inférieur à la ligne) ; badge vert pour un lettrage entier, ambre pour un partiel ; export `""`/`A`/`A (60000/100000)`. |
| Livré | `src/lib/grandLivreOrdre.ts` (champs + `csvGrandLivre` à **8 colonnes**, « Lettrage » entre « Crédit » et « Solde », `lettreEnClair` interne) · `src/pages/Accounting.tsx` (colonne, badge, part, « N lettrée(s) », `colSpan`) · `src/lib/__tests__/lettrageGrandLivre.test.ts` (13 tests) · gardes P129/P146 **réécrites** (7 → 8 colonnes, sélection toujours à 5). |
| Mesures | Entier → `{A, null}` · partiel → `{B, 60 000}` · non lettré → `{null, null}` · `letteredAmount` égal à la ligne → `null` · ordre et soldes `[100 000, 200 000, 160 000, 210 000]` intacts · CSV colonne 5 = `"A"` / `"B (60000/100000)"` / `""`, solde et sens inchangés · en-têtes de l'écran dans l'ordre · démo : **aucune** ligne lettrée (fait figé par test). |
| Défauts trouvés | `text-slate-300` (1,48:1) refusé par la garde de contraste → `slate-500` · `lettreEnClair` exporté pour rien (106 > 105) → **interne** · la démo n'a aucun lettrage → constat figé. |
| Gardes | export sans la part + lettrage complet déclaré partiel + badge unique → **5 rouges** ; restauré → 13/13. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1610/1610** (146 fichiers) · build 11,88 s / 2 612,71 kB · `check:conflicts` propre · `audit:dead` **965 exports, 820 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** · `audit:tables` **0** · contraste **0**. |
| Reste | FEC sans la part lettrée · démo sans aucun lettrage · export de sélection toujours à 5 colonnes (décision P146) · pas de filtre par lettre. |

## P152 — Le dossier de démonstration est lettré (PR #168)
| Point | Détail |
|---|---|
| Symptôme | Reste de la P151 : la démo ne posait **jamais** `line.letter`. La colonne « Lettrage » du grand livre restait vide, les badges vert/ambre et l'export `A (60000/100000)` n'avaient rien à montrer, et l'écran de lettrage s'ouvrait sur « tout est à lettrer ». |
| Décision | **Une démonstration montre ce que le produit sait faire — sans déplacer un chiffre.** Deux paires équilibrées : `A` (vente `FAC-1001` ↔ encaissement `VIR-20252`, lettrage entier) et `P` (facture `FF-5050` ↔ règlement `VIR-20251`, lettrage **partiel** 300 000 des deux côtés). |
| Livré | `src/lib/seed.ts` (paires retrouvées **par référence**, règle écrite sur place) · `lettragePartiel.test.ts` (3 tests de démo réécrits) · `lettrageGrandLivre.test.ts` (le constat « aucune ligne lettrée » devient la preuve que `A` et `P (300000/590000)` se lisent au grand livre). |
| Mesures | 2 lignes partielles, code `P`, 300 000 chacune · **contrôle par différence** : même dossier sans lettrage = **même total d'encours** · `tier-fourn-1` reste à 0 (deux restes de 290 000 qui se compensent) · grand livre 4111 : 2 mouvements `A` ; 4011 : 2 mouvements `P` avec part, CSV `"P (300000/590000)"` · les 1612 tests passent sans retouche des invariants de la démo. |
| Gardes | paire partielle lettrant deux fois la même référence (un seul côté) → **4 rouges** ; restauré → 35/35. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1612/1612** (146 fichiers) · build 13,39 s / 2 613,08 kB · `check:conflicts` propre · `audit:dead` **965 exports, 820 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | aucune trace d'audit de ces lettrages (FEC sans date de lettrage) · délettrage de démo non signalé · pas d'exemple d'écart « lignes lettrées » · toujours pas de note annexe saisie dans la démo. |

## P153 — Le dossier de démonstration a une note annexe saisie (PR #169)
| Point | Détail |
|---|---|
| Symptôme | Reste du point 2 : `seed.ts` portait `manualNotes: []`. Les **15** notes qui ne se déduisent d'aucune balance restaient « à compléter » à perpétuité, l'écran de saisie n'avait jamais servi, et `describeCompletion` n'avait rien à comparer. |
| Décision | **Une démonstration montre un dossier tenu, pas un dossier vierge.** Une seule note saisie (`NOTE_23`, effectif moyen), complète, datée, attribuée ; les quatorze autres restent à compléter. Des effectifs sont des entiers **saisis**, pas des montants calculés (règle P17). |
| Livré | `src/lib/seed.ts` (note `NOTE_23`, 5 lignes N et N-1) · `src/lib/__tests__/demoNotesAnnexes.test.ts` (5 tests) · `src/lib/__tests__/manualNotes.test.ts` (4 tests de persistance **réécrits** : ils comptaient un dossier vide). |
| Mesures | 1 entrée `{company.id, 2026, NOTE_23, user-accountant}` · **5/5** lignes, `N = [12, 14, 13, 3, 10]`, `isNoteComplete` vrai · une seule note saisie · liasse : la note vit dans `manualNotes` (pas dans les calculées), `entered: true`, `manual: true`, `rows[0].n = 12` · `describeCompletion` change de phrase · les 1617 tests passent. |
| Gardes | une ligne vide + note datée sur `YEAR - 1` → **6 rouges** ; restauré → 21/21. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1617/1617** (147 fichiers) · build 12,90 s / 2 613,43 kB · `check:conflicts` propre · `audit:dead` **965 exports, 820 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | une note sur quinze · pas de trace d'audit `SAISIE_NOTE` pour la démo · valeurs plausibles non sourcées · aucun scellement de liasse dans la démo. |

## P154 — La règle qui calcule est celle qui est annoncée (PR #170)
| Point | Détail |
|---|---|
| Symptôme | La P21 annonçait la règle applicable, mais `computeTax` prenait `rules.find(r => r.code === taxCode)` : la **première** règle du tableau calculait. Avec `[{IS 27 %}, {IS PME 25 %}]` et un dossier PME, l'écran annonçait 25 % et le calcul produisait 27 %. `actions.ts` appelait `resolveTaxRule` comme **garde** puis recalculait avec la première règle ; `exact[0]`/`generic[0]` faisaient gagner la version la plus ancienne, et une version postérieure à l'exercice calculait l'exercice. |
| Décision | **Le montant vient de la règle annoncée, et de la version de l'exercice.** `computeTax` accepte `rule` ; `resolveTaxRule(rules, code, profile, exercise?)` retient la version la plus récente non postérieure, écarte et **nomme** les versions futures (`versionsEcartees`). Une version **unique** n'est jamais écartée (cela bloquerait un exercice antérieur au registre) ; un registre en avance retient la plus ancienne et l'annonce « postérieure », montant indicatif. |
| Livré | `taxRegime.ts` (versions applicables, `versionsEcartees`, mention) · `tax.ts` (`opts.rule`) · `actions.ts` (TVA période + détail mensuel, IS) · `Tax.tsx` (scopes résolus avant les calculs, ventilations masquées quand rien ne se calcule) · `src/lib/__tests__/regleAnnoncee.test.ts` (8 tests dont une garde de source). |
| Mesures | démo : `rule-tva`, version 2026, `versionsEcartees = []` · `[{générique 27}, {PME 25}]` → annoncé `pme`, calculé **25 %** (ancien chemin : 27 %) · `[v2025 20 %, v2026 30 %]` → 2026 : `v2026` ; 2025 : `v2025`, écartée `2026` · registre `[v2027, v2028]` : `v2027` retenue, message « postérieure à l'exercice 2026 » · déclaration IS PME : ligne `au taux de 20 %`, aucune `27 %` · 5 appels `computeTax(` de `actions.ts`/`Tax.tsx` portent `rule`. |
| Gardes | `computeTax` ignorant `opts.rule` → **2 rouges** ; versions non écartées → **2 rouges** ; restauré → 8/8. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1625/1625** (148 fichiers) · build 14,66 s / 2 614,78 kB · `check:conflicts` propre · `audit:dead` **965 exports, 820 vivants, 105 de test seul, 0 interne, 0 mort** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | aucune règle réelle versionnée par régime (source OTR, point 5) · règles non éditables à l'écran · effet par **date** non géré (la TVA est résolue à l'année de la période). |

## P155 — Un audit qui ne peut pas échouer n'audite rien (PR #171)
| Point | Détail |
|---|---|
| Symptôme | `scripts/audit-aria.mjs` et `scripts/dead-exports.mjs` affichaient leur rapport puis sortaient **toujours en 0** (aucun `process.exit`) ; `npm run verify` n'exécutait **aucun** des trois audits. Un contrôle muet ou un export mort passait donc une vérification verte. |
| Décision | **Une garde échoue sur ce qu'elle dénonce, et la vérification l'exécute.** `audit:aria` échoue à la première anomalie ; `audit:dead` échoue sur les exports morts et les `export` inutiles (les 105 de test seul restent comptés, décision P106) ; `verify` lance les trois **avant** Vitest ; les trois scripts acceptent `--dir` pour prouver l'échec sur un dépôt fabriqué. |
| Livré | `scripts/audit-aria.mjs`, `scripts/dead-exports.mjs` (sortie non nulle + `--dir`), `scripts/audit-tables.mjs` (`--dir`), `package.json` (`verify`), `src/lib/__tests__/auditsEchouent.test.ts` (6 tests). |
| Mesures | dépôt réel : aria **0** (250 contrôles, 304 boutons, 8 images), exports **964 / 820 vivants / 105 test / 0 inutile / 0 mort**, tables **0 anomalie**, trois sorties en **0** · `<input value="x" />` → aria **exit 1** · `export function jamaisUtilisee()` → dead **exit 1** · `<table>` sans nom → tables **exit 1** · dépôt fabriqué propre → **exit 0** · `npm run verify` complet : 1631/1631 tests, build 12,27 s / 2 614,78 kB. |
| Gardes | retour au « toujours 0 » sur les deux scripts + `audit:aria` retiré de `verify` → **3 rouges** ; restauré → 6/6. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1631/1631** (149 fichiers) · `npm run verify` vert de bout en bout · `check:conflicts` propre · `audit:dead` **0 interne, 0 mort** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | pas de CI sur les PR · `audit:dead` lit les exports **au texte** (une chaîne `export function …` est comptée) · les audits ne lisent que `src`. |

## P156 — La garde des modules ne voyait que la moitié du dépôt (PR #172)
| Point | Détail |
|---|---|
| Symptôme | La garde P137 ne parcourait que `src/lib` + `src/components` (**150** fichiers sur **183**), ne lisait que `from "./…"` (un module chargé par `import()` ou par effet de bord passait pour mort), et comparait des **noms de fichier** : le dépôt compte **3** `types.ts` et **2** `fiscalite.ts`, donc un `types.ts` mort restait couvert par un vivant. Preuve exécutée : deux orphelins déposés (`src/pages/Morte.tsx`, `src/utils/orphelin.ts`) laissaient l'ancienne garde **5/5 verte**. |
| Décision | **Une garde de modules compte des chemins, lit les trois formes d'import et regarde tout `src`.** Résolution vers un fichier réel (`.ts`, `.tsx`, `index.ts(x)`), imports de type exclus, deux exceptions nommées : `src/main.tsx` (point d'entrée) et l'oracle `engine/index.ts`. |
| Livré | `src/lib/__tests__/modulesVivants.test.ts` réécrit : 10 tests dont 4 sur dépôt fabriqué (écran orphelin, import dynamique + effet de bord, homonymes, résolution `index.ts`). |
| Mesures | **183** fichiers analysés, **0** orphelin hors liste, `pages` 23 · injections → **ancienne 5/5 verte**, **nouvelle 1 rouge** nommant les deux fichiers · fixture : `paresseux.ts` (import dynamique) et `styles-effet.ts` (effet de bord) vivants, `vraimentMort.ts` orphelin · `lib/types.ts` ne couvre plus `engine/types.ts` · `./boite` résout `boite/index.ts`. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1636/1636** (149 fichiers) · `npm run verify` vert · build 12,61 s / 2 614,78 kB · `audit:dead` **964 / 820 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | imports par **alias** non résolus · imports **de type** comptés comme usage · seuls `.ts`/`.tsx` sont jugés. |

## P157 — Un tableau de chiffres dit aussi où sont ses en-têtes (PR #173)
| Point | Détail |
|---|---|
| Symptôme | Reste de la promesse 13 (« `<thead>` absent de 4 écrans ») : la mesure en trouve **12 tableaux sur 56** sans aucune ligne d'en-tête — bilans, compte de résultat et TAFIRE imprimés, balance générale imprimée, liste des comptes, TAFIRE de l'écran, rapprochement bancaire (2). Les 230 `<th>` existants avaient tous `scope`, mais ces 12 tableaux n'en avaient aucun : un lecteur d'écran lisait « 2 500 000 » sans dire de quelle colonne. |
| Décision | **Un tableau de chiffres nomme ses colonnes, sinon la colonne ne veut rien dire.** En-tête (`<thead>` + `<th scope="col">`) ajouté aux 12 tableaux avec des libellés qui disent la colonne ; `sr-only` pour ne pas déplacer la mise en page imprimée. `audit:tables` refuse désormais un `<table>` sans `<thead>`. |
| Livré | `StatementsPrint.tsx` (3), `LiassePrint.tsx` (5), `Accounting.tsx` (1), `Liasse.tsx` (1), `Operations.tsx` (2) · `scripts/audit-tables.mjs` (anomalie « table sans en-tête ») · `src/lib/__tests__/tablesNommees.test.ts` (2 tests). |
| Mesures | **56** tableaux, tous nommés, tous avec `<thead>` · `<th>` **261** (230 avant), toutes à portée · cas fabriqué détecté · injection (en-tête retiré d'`Operations.tsx`) → **1 rouge** `Operations.tsx:94 — table sans en-tête`, restauré → 8/8, `audit:tables` exit 1. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1638/1638** (149 fichiers) · `npm run verify` vert · build 13,02 s / 2 617,52 kB · `audit:dead` **964 / 820 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0 anomalie**. |
| Reste | en-têtes `sr-only` : rien de visible pour un lecteur voyant · un en-tête vide ou mal aligné n'est pas détecté · la liasse n'a toujours pas de sélection de lignes. |

## P158 — Une moyenne de portefeuille dit ce qu'elle pèse (PR #174)
| Point | Détail |
|---|---|
| Symptôme | Reste de l'inventaire « moyenne de conformité non pondérée » : `scoreMoyen` divisait par le **nombre** de dossiers évalués. Sur `[{100 %, 2 écritures}, {20 %, 2 000 écritures}]`, l'atelier annonçait **60 %** alors que 2 000 des 2 002 écritures du portefeuille étaient dans le dossier à 20 % ; la carte s'appelait « Score moyen » sans dire ce que le nombre pesait. |
| Décision | **Une moyenne de portefeuille dit ce qu'elle pèse.** Moyenne pondérée par les écritures évaluées ; un dossier sans score ne pèse rien ; l'écran renomme la carte « Score moyen **pondéré** » et affiche « Moyenne pondérée par les écritures : 2 002 écritures évaluées — un dossier de 2 écritures ne pèse pas comme un dossier de 2 000 ». |
| Livré | `src/lib/scoreDossier.ts` (`ScorePondere` interne, `poidsMoyenne`, `scoreMoyen` pondérée) · `src/pages/ConformityWorkshop.tsx` · `src/lib/__tests__/scoreDossier.test.ts` (3 tests P130 réécrits + 3 tests P158). |
| Mesures | `[{100,2},{20,2000}]` → **20** (avant : 60), poids **2 002** · `[{90,300},{60,100}]` → **83** quel que soit l'ordre · `[{100,0},{40,50}]` → **40** · `poidsMoyenne([{100,0}])` → **0** · `[{100,10},{null,0},{50,10}]` → **75** (P130 conservé) · aucun évalué → `null`. |
| Gardes | retour à `/ evalues.length` → **2 rouges** ; restauré → 15/15. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1641/1641** (149 fichiers) · `npm run verify` vert · build 14,81 s / 2 618,07 kB · `audit:dead` **965 / 821 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | poids = nombre d'**écritures** (pas les montants ni les lignes) · `ScorePondere` interne · la formule 60/30/10 du dossier reste non vérifiée (point 5) · aucune trace de la moyenne affichée. |

## P159 — Une écriture se coche d'un clic (PR #175)
| Point | Détail |
|---|---|
| Symptôme | Reste de l'inventaire : « grand livre : pas de cocher l'écriture entière d'un clic ». Le grand livre affiche **une ligne par mouvement** ; la démonstration compte **24 écritures** (`ACH-2026xx`, `VIR-2026xx`) qui portent **2 lignes** sur `4011`. L'écran n'offrait que deux cases — une par ligne, une pour toutes les lignes affichées : deux clics par écriture, sans rien qui signale la seconde oubliée, et aucun geste pour compléter une écriture partielle. |
| Décision | **Ce qui a été saisi ensemble se coche ensemble.** `lignesDeLEcriture`, `etatEcriture` (toutes/partielle/aucune), `basculerEcriture` (coche, décoche, **complète** — un clic ne jette pas le travail fait), bouton par écriture annonçant ce qu'il fera. La sélection reste **celle des lignes** : totaux, solde et export inchangés (P146). |
| Livré | `src/lib/selectionGrandLivre.ts` · `src/pages/Accounting.tsx` (bouton `✓ / ± / +` dans la colonne « N° », `stopPropagation`, `aria-label`) · `src/lib/__tests__/selectionGrandLivre.test.ts` (+8 tests). |
| Mesures | `lignesDeLEcriture(e3)` → `["l3a","l3b"]` · états `aucune` / `partielle` / `toutes` · `∅ → {l3a,l3b}` · `{l3a,l3b} → ∅` · `{l3a} → {l3a,l3b}` · sélection d'origine non mutée · **24** écritures à deux lignes dans la démo · garde de source sur les 4 appels. |
| Gardes | ajout seul (plus de décochage) + bouton retiré → **2 rouges** ; restauré → 22/22. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1649/1649** (149 fichiers) · `npm run verify` vert · build 14,07 s / 2 619,44 kB · `audit:dead` **969 / 825 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | geste disponible **seulement** dans le grand livre (journal et balance cochent encore ligne par ligne) · aucun raccourci clavier (Maj+clic) · sélection volatile. |

## P160 — Le lettrage de la démonstration est daté comme un vrai (PR #176)
| Point | Détail |
|---|---|
| Symptôme | La P152 avait lettré deux paires **en écrivant sur les lignes**, sans trace d'audit. Mesure sur le FEC du dossier démo : « 4 ligne(s) lettrée(s) ; **0 datée(s)** … 4 sans date (code réutilisé ou historique) — le code est exporté, la date reste vide », contrôle en `warning`. La démonstration produisait l'écart qu'elle prétend expliquer. Second défaut : la phrase du contrôle portait **toujours** la réserve, même quand tout était daté. |
| Décision | **Une démonstration lettre comme le produit lettre : avec une trace, datée.** `paire()` écrit une trace `LETTER` par code, à la date du règlement qui solde la pièce, nommant ses lignes (P138). Le contrôle du FEC ne réserve « la date reste vide » que s'il manque une date. |
| Livré | `src/lib/seed.ts` · `src/lib/fec.ts` · `src/lib/__tests__/demoLettrageDate.test.ts` (8 tests dont un contrôle négatif). |
| Mesures | 2 traces `LETTER` (`A`, `P`), `texteSansRefs` = « 2 ligne(s) lettrées : A » · dates `A: 2026-01-28`, `P: 2026-01-25`, aucun code ambigu · FEC : `FAC-1001`/`VIR-20252` sur `4111` → `A` + `20260128`, `FF-5050`/`VIR-20251` sur `4011` → `P` + `20260125` · contrôle « 4 lettrée(s) ; 4 datée(s) … chaque ligne lettrée porte sa date de lettrage », niveau **ok** · sans les traces : « 0 datée(s) », réserve, **warning**. |
| Gardes | trace retirée + réserve rendue inconditionnelle → **6 rouges** ; restauré → 8/8. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1657/1657** (150 fichiers) · `npm run verify` vert · build 13,76 s / 2 619,83 kB · `audit:dead` **969 / 825 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | traces démo **non chaînées** (`seq`/`prevHash`/`hash` absents) · aucun exemple de **délettrage** · date = celle du règlement seulement · codes tracés une seule fois (cas ambigu non montré). |

## P161 — Un relevé dit d'où il part et ce qu'il totalise (PR #177)
| Point | Détail |
|---|---|
| Symptôme | `csvGrandLivre` écrivait huit colonnes et rien d'autre : un fichier relu hors de l'écran affichait « Solde 1 350 000 D » sans dire si le compte partait de zéro ou de deux millions. Ni solde d'ouverture, ni total du débit, ni total du crédit. L'export ne se vérifiait pas lui-même. |
| Décision | **Un relevé dit d'où il part et ce qu'il totalise.** Ligne « Solde d'ouverture » avant les mouvements, ligne « Totaux (N mouvements) » à la fin (débit, crédit, solde final, sens). L'ouverture se **déduit** du premier mouvement (`solde − (débit − crédit)`) : une valeur saisie pourrait contredire la ligne qui la suit. Export vide = en-tête seul. La sélection cochée (P146) reste sans solde ni totaux. |
| Livré | `src/lib/grandLivreOrdre.ts` · `src/pages/Accounting.tsx` (sous-titre + infobulle) · `src/lib/__tests__/grandLivreReleve.test.ts` (9 tests) · gardes P129/P151 recalées. |
| Mesures | démo `4111` : ouverture `0 D`, `Totaux (4 mouvements)`, solde final `1 350 000 D` · `RELEVE` de test : ouverture `1 200 000 D`, débit `400 000`, crédit `250 000`, final `1 350 000 D` · créditeur → `C`, nul → `—` · `1 mouvement` au singulier · export vide : 1 ligne · sélection : ni ouverture ni totaux. |
| Gardes | ouverture forcée à `0` + totaux supprimés → **6 rouges** ; restauré → 9/9 et 33/33. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1666/1666** (151 fichiers) · `npm run verify` vert · build 14,34 s / 2 620,23 kB · `audit:dead` **969 / 825 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | ouverture = celle de la **fenêtre** filtrée, pas de l'exercice · totaux sur les lignes affichées seulement · CSV `;` sans en-tête de dossier · pas de rappel du montant de ligne dans la colonne de lettrage. |

## P162 — Le journal d'audit parle la langue du dossier (PR #178)
| Point | Détail |
|---|---|
| Symptôme | L'écran d'audit affichait les codes machine : `LETTER` sur `JournalEntryLine`, `VALIDATE_ENTRY` sur `JournalEntry` ; le fil d'activité du tableau de bord recopiait le code en minuscules (`letter`) ; le tableau s'appelait **« Country packs disponibles »** (copié-collé) ; la recherche portait sur `l.action`, donc « lettrage » ne trouvait rien. Démo mesurée : 3 traces, 3 actions, 3 entités, **aucune** en français. Code : **70** codes d'action et **25** entités. |
| Décision | **Le journal d'audit parle la langue du dossier — et ne cache rien.** Dictionnaire français pour les codes connus, repli sur le code brut pour les autres (une action sans libellé se voit), recherche sur ce que l'écran montre, tableau nommé par son nom. |
| Livré | `src/lib/auditLibelles.ts` (nouveau) · `src/pages/AdminPages.tsx` · `src/lib/__tests__/auditLibelles.test.ts` (7 tests). |
| Mesures | couverture **70/70** actions et **25/25** entités, **0** repli mesuré par script · aucun libellé avec `_` ni égal au code en minuscules · démo : « Lettrage », « Initialisation de la plateforme », « Validation d'écriture » / « Écriture », « Ligne d'écriture », « Système » · détail toujours sans `lignes:`. |
| Gardes | `LETTER`/`UNLETTER` retirés + écran remis sur `{l.action}` + ancien `aria-label` → **4 rouges** ; restauré → 7/7. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1673/1673** (152 fichiers) · `npm run verify` vert · build 13,61 s / 2 624,46 kB · `audit:dead` **972 / 828 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | traduction **statique** (pas de bascule de langue ni de fichier de messages) · codes hors `actions.ts` laissés bruts · libellé orphelin non signalé · pas de recherche plein texte au-delà du filtre. |

## P163 — La démonstration montre aussi un délettrage (PR #179)
| Point | Détail |
|---|---|
| Symptôme | Le dossier de démonstration portait **2** traces `LETTER` (`A`, `P`) et **aucune** trace `UNLETTER` : l'écran d'audit ne pouvait pas montrer à quoi ressemble un délettrage, et le cas « lettré puis délettré » de `datesDeLettrageParLigne` n'existait dans aucun dossier. Rien ne montrait non plus qu'après un délettrage les lignes redeviennent à lettrer. |
| Décision | **La démonstration montre aussi le geste inverse : lettrer, puis défaire.** Paire équilibrée (`LOY-202601` 250 000 au crédit / `VIR-202601` 250 000 au débit, tous deux sur `4011`) lettrée le **2026-01-20** puis délettrée le **2026-01-27** ; deux traces nommées, les mêmes deux lignes, et les lignes rendues **ouvertes** : aucun chiffre ne bouge. |
| Livré | `src/lib/seed.ts` (`tracer`, `delettrer`) · `src/lib/__tests__/demoDelettrage.test.ts` (8 tests) · garde P160 recalée (3 lettrages). |
| Mesures | 4 traces de lettrage : `LETTER A` 28/01, `LETTER P` 25/01, `LETTER D` **20/01**, `UNLETTER D` **27/01** · textes « 2 ligne(s) lettrées : D » / « 2 ligne(s) délettrée(s) : D », mêmes lignes · `ACH-0001` et `BAQ-0002` : `letter` **null**, `letteredAmount` **null** · FEC : `EcritureLet` et `DateLet` **vides** pour ces deux lignes · contrôle toujours **4** lettrées / **4** datées, niveau **ok**. |
| Gardes | trace `UNLETTER` retirée + lettres laissées posées → **7** rouges (P163) **+ 3** (P160) ; restauré → 8/8 et 8/8. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1681/1681** (153 fichiers) · `npm run verify` vert · build 12,84 s / 2 625,31 kB · `audit:dead` **972 / 828 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | délettrage **total** seulement (pas de partiel) · traces démo **non chaînées** · pas de **relettrage** après délettrage · aucun **motif** dans la trace du geste inverse. |

## P164 — La chaîne de vérification tourne sur chaque PR (PR #180)
| Point | Détail |
|---|---|
| Symptôme | `npm run verify` (7 étapes : conflits, `tsc`, `audit:dead`, `audit:aria`, `audit:tables`, tests, build) n'était lancé par **personne** à la réception d'une PR : le dépôt n'avait aucun `.github/`, et `install-hooks.sh` ne protège que les commits locaux. Une PR ne pouvait donc pas être « verte sans vérification » — elle l'était toujours. |
| Décision | **Une PR ne se dit pas verte : elle a été vérifiée.** Workflow GitHub `verify.yml` : `npm ci` puis `npm run verify` sur `pull_request` et sur `push: main`, même majeure de Node que le poste (22), une exécution par référence. Une **garde de dérive** dans la suite échoue si une étape disparaît de `verify`, si le workflow cesse de l'appeler, ou si la version de Node diverge. |
| Livré | `.github/workflows/verify.yml` (nouveau) · `src/lib/__tests__/chaineDeVerification.test.ts` (4 tests). |
| Mesures | `verify` contient ses **7** étapes · les 3 audits sont des scripts réels · le workflow déclenche sur `pull_request`, installe par `npm ci`, ne contient **pas** `npm install` · poste `v22.22.3` / CI `node-version: 22`. |
| Gardes | `audit:tables` retiré de `verify` → 1 rouge · `node-version: 20` → 1 rouge · workflow supprimé → 2 rouges · restauré → 4/4. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1685/1685** (154 fichiers) · `npm run verify` vert · build 12,81 s / 2 625,31 kB · `audit:dead` **972 / 828 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | la CI ne **bloque** pas la fusion (statut non requis côté dépôt) · pas de couverture de tests mesurée · un seul OS et une seule version de Node · un commit direct sur `main` sans PR ne passe par aucun contrôle. |

## P165 — La mémoire d'un groupe d'onglets survit au changement d'écran (PR #181)
| Point | Détail |
|---|---|
| Symptôme | La mémoire des groupes (P108) vivait dans un `useState({})` : **démontage = oubli**. Ouvrir « Notes annexes », passer à un autre écran, revenir : le groupe rouvrait « Génération ». Mesure : `ongletCible(GROUPES, "liasse", "balance", {})` → `generation`. Second défaut : un onglet ouvert par l'URL (lien profond, ⌘K) n'entrait jamais dans la mémoire. |
| Décision | **La mémoire d'un groupe est une préférence de session : elle survit à l'écran et au rechargement, pas à la fermeture du navigateur.** Écriture dans `sessionStorage` (jamais l'URL — P77 — ni `localStorage`), clé déduite des groupes de l'écran, lecture qui ignore tout ce qui n'est pas lisible et n'invente rien, écriture refusée sans casser l'écran. |
| Livré | `src/lib/memoireOnglets.ts` (nouveau) · `src/components/ui.tsx` · `src/lib/__tests__/memoireOnglets.test.ts` (8 tests) · garde P108 recalée. |
| Mesures | clé `fimaac_onglets_compta|liasse` · session 1 `{ liasse: "notes" }` → session 2 `ongletCible(…, "journal", memoire)` = **`notes`**, groupe jamais visité = premier onglet · onglet disparu → premier du groupe · **6** formes illisibles → `{}` · `{ compta: "balance", liasse: 3, autre: "", chose: null }` → `{ compta: "balance" }` · stockage en échec → `false` sans casser l'écran. |
| Gardes | écran remis sur `useState({})` + écriture retirée + stockage sur `localStorage` → 1 rouge · lecture sans filtrage → 1 rouge · restauré → 8/8 et 20/20 (avec P108). |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1693/1693** (155 fichiers) · `npm run verify` vert · build 9,24 s / 2 625,99 kB · `audit:dead` **975 / 831 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | mémoire **par onglet de navigateur** (un lien partagé ne porte que l'onglet actif) · pas de purge des clés d'écrans disparus · `useEffect` réécrit à chaque rendu (`groups` recréé) · comportement du composant vérifié par garde de source, faute de jsdom. |

## P166 — Le second dossier de la démonstration a ses tiers (PR #182)
| Point | Détail |
|---|---|
| Symptôme | La démonstration porte deux sociétés, mais `co-demo-2` (Distribution Golfe SARL) avait **0 tiers** pour 12 périodes et un exercice : plan des tiers vide, sélecteur de tiers de la saisie vide, « Tiers manquants » sans rien à montrer. Un cabinet qui tient plusieurs dossiers n'était pas montré. |
| Décision | **La démonstration montre deux dossiers tenus, pas un dossier et son ombre.** 6 tiers nommés d'après l'activité du dossier (3 clients `4111`, 3 fournisseurs `4011`), codes auxiliaires **propres au dossier** (deux `CLI001` légitimes), et **aucune écriture** ajoutée : le dossier 1 garde ses 102 écritures et ses 9 tiers. |
| Livré | `src/lib/seed.ts` · `src/lib/__tests__/demoSecondDossier.test.ts` (7 tests) · gardes P75/P107 recalées sur les tiers **du dossier**. |
| Mesures | tiers **15** au total (9 + 6, avant 9 + 0) · dossier 2 : 3 clients `4111` `CLI001`–`CLI003`, 3 fournisseurs `4011` `FOU001`–`FOU003` · `tiersEligibles(…, "4111", co-demo-2)` → 3 · `tiersForAccount(…, "4011", co-demo-2)` → 6 · écritures : 102 / 0, aucune ligne ne désigne un tiers du dossier 2. |
| Gardes | second dossier retiré du seed → **5 rouges** ; restauré → 7/7. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1700/1700** (156 fichiers) · `npm run verify` vert · build 10,30 s / 2 627,41 kB · `audit:dead` **975 / 831 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | dossier 2 **sans écriture** (balance, journal, TVA, liasse vides) · tiers **sans mouvement** (pas de balance âgée) · périodes sans pièce · fiche société sans adresse ni téléphone. |

## P167 — Une tâche se rattache à une mission, même après coup (PR #183)
| Point | Détail |
|---|---|
| Symptôme | Le rattachement n'existait qu'à la **création** (P127) : aucune action n'écrivait `missionId` après `addTask`. Une tâche créée sans mission le restait à jamais ; une tâche rattachée au mauvais dossier ne pouvait être détachée qu'en la supprimant. Mesure : 3 tâches, 3 avec mission, **0** trace de rattachement. |
| Décision | **Une tâche se rattache à une mission, et seulement à la bonne — même après coup.** Détacher toujours permis ; tâche de cabinet refusée (nommément) ; mission d'un autre dossier refusée en la nommant ; mission inconnue refusée ; geste tracé (`AFFECT_TASK_MISSION`, entité `Task`, scellé) et **non tracé** quand il ne change rien. |
| Livré | `src/lib/rattachementTache.ts` · `src/lib/actions.ts` (`setTaskMission`) · `src/pages/Missions.tsx` (sélecteur par tâche) · `src/lib/auditLibelles.ts` (libellés de l'action et de l'entité) · `src/lib/__tests__/rattachementApresCoup.test.ts` (12 tests). |
| Mesures | détachement → `null` + trace « Tâche détachée de sa mission » · rattachement → `missionId` écrit + trace « Tâche rattachée à la mission « Clôture annuelle » » avec `hash` · mission d'un autre dossier → **0** écriture et **0** trace · même mission → **0** trace · tâche inconnue → refus nommé. |
| Gardes | contrôle de dossier retiré → **2 rouges** · sélecteur débranché → **1 rouge** · restauré → 12/12. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1712/1712** (157 fichiers) · `npm run verify` vert · build 10,20 s / 2 628,72 kB · `audit:dead` **978 / 834 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | **dépliage** mission → tâches toujours absent (`tachesDeMission` écrite, jamais branchée) · changer le dossier d'une tâche ne retire pas sa mission · la trace dit où l'on va, pas d'où l'on vient · aucun rattachement antérieur n'est tracé. |

## P168 — Une mission s'ouvre sur ses tâches (PR #184)
| Point | Détail |
|---|---|
| Symptôme | La carte d'une mission affichait `tachesDeMission(tasks, m.id).length` — le **compte** — et `tachesDeMission` n'était lue que pour ce nombre. Pour savoir lesquelles, il fallait recouper à la main la liste des tâches. Démonstration : 3 missions, 3 tâches, « 1 tâche(s) » par carte, aucune carte ouvrable. |
| Décision | **Une mission s'ouvre sur ses tâches, et dit ce qu'elles sont.** Bouton `aria-expanded` + `aria-controls`, une seule mission ouverte à la fois, liste absente du DOM quand repliée, chaque tâche avec son état, son titre et son échéance ; une mission sans tâche le dit et dit où l'on rattache ; résumé accordé en français (« 1 tâche, terminée », « 3 tâches · 2 terminées · 1 à faire », jamais « 0 terminée »). |
| Livré | `src/lib/rattachementTache.ts` (`resumeTachesDeMission`) · `src/pages/Missions.tsx` · `src/lib/__tests__/missionDepliage.test.ts` (5 tests) · garde P127 recalée. |
| Mesures | 0 tâche → « Aucune tâche rattachée » · 1 à faire / terminée → « 1 tâche, à faire » / « 1 tâche, terminée » · 2 dont 1 faite → « 2 tâches · 1 terminée · 1 à faire » · tout fait → « 2 tâches · 2 terminées » · rien de fait → « 3 tâches · 3 à faire » · démonstration : 3 missions × 1 tâche, somme = tâches rattachées. |
| Gardes | `if (faites > 0)` toujours vrai → 1 rouge · liste rendue repliée → 1 rouge · restauré → 5/5. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1717/1717** (158 fichiers) · `npm run verify` vert · build 9,67 s / 2 630,17 kB · `audit:dead` **979 / 835 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | pas d'action sur une tâche depuis la mission · `progress` reste saisi (il peut contredire les tâches faites) · dépliage non mémorisé · aucune mise en avant des tâches en retard. |

## P169 — La progression d'une mission ne contredit pas ses tâches en silence (PR #185)
| Point | Détail |
|---|---|
| Symptôme | `progress` n'est écrit par aucun geste et n'était confronté à rien. Démonstration : **60 %**, **10 %** et **40 %** déclarés, **0** tâche terminée sur les trois missions — les deux nombres se contredisaient à l'écran sans que rien ne le dise. |
| Décision | **Un chiffre qui peut mentir sans être repris est pire qu'un chiffre absent.** La progression des tâches se calcule (faites / total, arrondie ; « en cours » ≠ faite) ; au-delà d'un point d'écart, la phrase s'affiche sous la barre et **nomme** l'écart sans le corriger ; silence quand les deux se valent ; une mission sans tâche ne se compare à rien. |
| Livré | `src/lib/rattachementTache.ts` (`ecartProgression`, `progressionDesTaches` **interne**) · `src/pages/Missions.tsx` · `src/lib/__tests__/progressionMission.test.ts` (6 tests). |
| Mesures | m1 60/0, m2 10/0, m3 40/0 → **3** écarts nommés · calcul : `[]`→`null`, `1` faite→`100`, `1` à faire→`0`, 1/2→`50`, 1/3→`33`, en cours→`0` · phrase « 60 % déclaré · 0 % fait selon les tâches — l'écart est nommé, pas corrigé. » · aucune phrase pour `100/100`, `50/50`, `0/0` ni sans tâche. |
| Gardes | seuil d'écart supprimé → **3 rouges** · phrase d'écran débranchée → **1 rouge** · restauré → 6/6. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1723/1723** (159 fichiers) · `npm run verify` vert · build 10,92 s / 2 630,62 kB · `audit:dead` **980 / 836 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | écart **nommé** mais pas actionnable (aucun « aligner ») · aucune action ne change `progress` · mesure binaire (une tâche en cours ne pèse rien) · ces phrases ne sont pas tracées dans l'audit. |

## P170 — La progression d'une mission se change d'un geste, et ce geste est borné (PR #186)
| Point | Détail |
|---|---|
| Symptôme | La P169 nommait l'écart (« 60 % déclaré · 0 % fait selon les tâches ») sans aucun moyen de le résoudre : `progress` n'était écrit par **aucune** action, et rien ne bornait une valeur à 120 % ou −5 %. Démonstration : 3 écarts nommés, 0 geste, 0 trace. |
| Décision | **Un écart nommé doit pouvoir se résoudre là où il est nommé.** `setMissionProgress` borne (0–100, arrondi), refuse nommément ce qui n'est pas un nombre (`NaN`, `null`, `Infinity` ne deviennent pas 0), refuse une mission inconnue, trace `MISSION_PROGRESS` avec l'avant et l'après, et **ne trace rien** quand rien ne change. Bouton « Aligner sur les tâches (N %) » sous la phrase d'écart. |
| Livré | `src/lib/rattachementTache.ts` (`bornerProgression`) · `src/lib/actions.ts` (`setMissionProgress`) · `src/lib/auditLibelles.ts` (action + entité `Mission`) · `src/pages/Missions.tsx` · `src/lib/__tests__/progressionGeste.test.ts` (8 tests) · gardes P162/P169 recalées. |
| Mesures | bornage `120`→`100`, `-5`→`0`, `42.6`→`43`, non numérique → `null` · `m1` 60 % → 0 % : **1** trace `after: "Progression 60 % → 0 %"` avec `hash`, et l'écart de la P169 disparaît · `m2` 120 → 100 · `NaN` → refus, `progress` intact, **0** trace · même valeur → **0** trace. |
| Gardes | idempotence retirée + bouton débranché → **2 rouges** · restauré → 8/8. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1731/1731** (160 fichiers) · `npm run verify` vert · build 12,70 s / 2 631,76 kB · `audit:dead` **982 / 838 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | seule l'alignement est offert à l'écran (pas de saisie libre) · une tâche « en cours » ne pèse rien dans la cible · la trace ne dit pas la raison · `Mission` est la première entité dont le libellé **est** le code (exception nommée dans la garde P162). |

## P171 — Une tâche en retard se voit (PR #187)
| Point | Détail |
|---|---|
| Symptôme | Chaque tâche porte une `dueDate` et **rien** ne la comparait à aujourd'hui : les trois tâches de la démonstration (2026-02-20, 2026-03-30, 2026-02-18) sont échues au 3 décembre 2026 et aucune n'est terminée — ni badge, ni compteur, ni ordre ne le signalait. |
| Décision | **Une échéance dépassée se dit là où la tâche se lit.** Retard jugé sur la date (aujourd'hui **en paramètre**, aucune horloge cachée), une tâche faite ou sans échéance n'est jamais en retard, le jour même ne l'est pas encore ; badge « En retard » dans la liste **et** dans le dépliage de mission ; compteur « 3 tâches en retard au 03/12/2026 » sous le titre. |
| Livré | `src/lib/rattachementTache.ts` (`tacheEnRetard`, `phraseRetard` ; `tachesEnRetard` et `jourEnClair` **internes**) · `src/pages/Missions.tsx` · `src/lib/__tests__/retardTache.test.ts` (4 tests). |
| Mesures | démonstration : **3** tâches, **3** en retard, « 3 tâches en retard au 03/12/2026 » · singulier « 1 tâche… » · terminée / sans échéance / jour même / future → jamais en retard · date non formatée écrite telle quelle · deux badges dans la page (liste + dépliage). |
| Gardes | tâche faite comptée en retard + compteur supprimé → **3 rouges** · restauré → 4/4. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1735/1735** (161 fichiers) · `npm run verify` vert · build 13,58 s / 2 632,48 kB · `audit:dead` **984 / 840 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | retard non **trié** · aucun geste de **report** d'échéance · démonstration en retard partout (3/3) · retard non tracé ni alerté. |

## P172 — Une règle fiscale ne vaut qu'à partir de sa date d'effet (PR #188)
| Point | Détail |
|---|---|
| Symptôme | Le registre empilait des versions choisies par **exercice** (P154) mais rien ne portait la **date d'effet** : deux règles de version « 2026 » étaient indiscernables et la première du tableau calculait — un taux changé au 1er juillet recalculait juin. Mesure : les trois règles de la démonstration (`rule-tva` 18 %, `rule-is` 27 %, `rule-tss` 0 %) n'ont **aucune** `effectiveFrom`, donc le défaut ne se voyait pas. |
| Décision | **Une règle fiscale ne vaut qu'à partir de sa date d'effet.** `TaxRuleRef.effectiveFrom` (absente = toute période, comportement d'avant) ; la date de référence est la **fin de la période déclarée** (30 juin, dernier jour du trimestre, 31 décembre) et jamais « aujourd'hui » ; parmi les règles en vigueur la plus récente l'emporte, une règle sans date passant après ; une règle postérieure est **écartée et nommée** ; sans aucune règle en vigueur, la plus proche est retenue en **indicatif**. |
| Livré | `src/lib/types.ts` · `src/lib/taxRegime.ts` (`reglesEnVigueurAu` **interne**, lue par `resolveTaxRule`) · `src/lib/actions.ts` (`finDePeriode`, `${exercise}-12-31`) · `src/pages/Tax.tsx` · `src/lib/__tests__/reglesParDate.test.ts` (8 tests). |
| Mesures | 30/06 → 18 % et « 1 version(s) écartée(s) car prenant effet après (2026-07-01) » · 31/07 → 9 %, aucune écartée · bascule exacte au **01/07** · registre sans date → règle identique avec ou sans paramètre, aucune mention « en vigueur au » · aucune règle en vigueur → la plus proche + `indicativeOnly` · déclaration de juillet : la ligne « TVA collectée » porte la **source** de la règle du 1er juillet · règle au 01/09 → juillet garde la source OTR. |
| Gardes | `dateEffet` retiré de l'appel TVA → **2 rouges** · restauré → 8/8. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1743/1743** (162 fichiers) · `npm run verify` vert · build 13,03 s / 2 633,40 kB (gzip 747,93) · `audit:dead` **984 / 840 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | date d'effet **non éditable** à l'écran · registre de démonstration **sans** date (aucune bascule montrée) · échéances et paie ne consultent pas encore le registre · taux du seed toujours `verified: false`. |

## P173 — Une tâche se termine là où la mission la montre (PR #189)
| Point | Détail |
|---|---|
| Symptôme | Depuis la P168 une mission s'ouvre sur ses tâches, depuis la P171 chacune porte son retard — mais la liste dépliée était **muette** : on y lit une tâche, on ne peut pas la terminer. Et le geste lui-même, mesuré : `setTaskStatus(t.id, "done")` → retour `undefined`, statut écrit, **0** trace d'audit ; `setTaskStatus("inexistante", …)` → **0** trace, aucune erreur, rien ne le signale. |
| Décision | **Une tâche se termine là où la mission la montre — et un statut qui change laisse une trace qui dit l'avant et l'après.** Même coche dans le dépliage et dans la liste ; `setTaskStatus` refuse nommément une tâche inconnue et un statut inconnu, ne trace rien quand le statut ne change pas, trace `TASK_STATUS` (« Tâche « … » : à faire → terminée. ») sinon ; la coche ne touche **pas** la progression déclarée : elle déplace l'écart (P169), c'est l'humain qui l'aligne (P170). |
| Livré | `src/lib/statutTache.ts` (`TASK_STATUS_LABELS`, `estStatutTache`, `basculerStatut`, `phraseStatutTache`) · `src/lib/actions.ts` (`setTaskStatus` → `ActionIssue`, trace `TASK_STATUS`) · `src/lib/auditLibelles.ts` (action en français, entité `Task`) · `src/pages/Missions.tsx` (coche + libellé accessible « Marquer « … » comme terminée ») · `src/lib/__tests__/statutTache.test.ts` (10 tests). |
| Mesures | cocher depuis la mission → `done` + **1** trace « à faire → terminée » · décocher → « terminée → à faire » · même statut → **0** trace, `ok: true` · tâche inconnue → « Tâche inconnue : … », **0** trace, rien d'écrit · statut `"fini"` → « Statut inconnu », tâche intacte · coche → résumé des tâches de `m1` +1 terminée, **progression déclarée inchangée** (60 %), écart recalculé · `basculerStatut` : `todo`/`in_progress` → `done`, `done` → `todo`. |
| Gardes | trace retirée de `setTaskStatus` + coche débranchée → **3 rouges** · refus de la tâche inconnue retiré → **1 rouge** · restauré → 10/10. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1753/1753** (163 fichiers) · `npm run verify` vert · build 12,74 s / 2 634,15 kB (gzip 748,27) · `audit:dead` **988 / 844 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0**. |
| Reste | la coche ne demande ni commentaire ni pièce · pas de statut « en cours » offert par la coche (il s'écrit ailleurs) · les compteurs d'en-tête ne disent pas qui a terminé quoi · la tâche n'est toujours pas modifiable (titre, échéance) depuis la mission. |

## P174 — Aucun geste ne se fait sans trace (PR #190)
| Point | Détail |
|---|---|
| Symptôme | La P173 avait trouvé **une** action qui écrivait sans trace (`setTaskStatus`). Question posée : combien d'autres ? Mesure sur `src/lib/actions.ts` : **26** fonctions exportées appellent `mutate(` sans appeler `audit(` une seule fois — et aucune garde ne pouvait le dire, la dette pouvait donc grandir. |
| Décision | **Un geste qui écrit dans le dossier laisse une trace, ou il est exempté avec son motif.** La P174 trace **13** gestes (journal, mission, tâche, immobilisation, stock ×3, échéance fiscale, modèle d'écriture, règles de rapprochement ×2, reclassement et comptabilisation de pièce), les **13** autres deviennent des exemptions **motivées** dans le script, et `npm run audit:trace` (branché dans `verify`) refuse : un geste muet, une exemption sans motif, une exemption qui désigne une fonction disparue ou devenue tracée. Une dette nommée ne peut donc que diminuer. |
| Livré | `scripts/audit-trace.mjs` (lecture de l'**arbre syntaxique** : un `audit(` en commentaire ne trace rien) · `package.json` (`audit:trace` dans `verify`) · `src/lib/actions.ts` (13 gestes tracés, l'avant/après quand il y en a un) · `src/lib/auditLibelles.ts` (13 actions + 5 entités en français) · `src/lib/__tests__/traceGeste.test.ts` (10 tests). |
| Mesures | `Gestes mutants : 103 · tracés : 90 · exemptions motivées : 13` · dépôt réel → sortie 0 · `gesteMuet` fabriqué → sortie **1** et nommé · `audit(` en commentaire → sortie **1** (l'arbre, pas le texte) · exemption qui désigne une fonction disparue → « exemption périmée » · mission « Révision 2026 » → « Mission « Révision 2026 » (révision) · échéance 2026-12-31 » · camion → « Camion · 12000000 FCFA · 5 ans · acquise le 2026-03-01 » · stock `10 → 15 (+5)`, puis `15 → 0 (-1000)`, et **rien** quand la quantité ne bouge pas · échéance déjà dans son état → **0** trace. |
| Gardes | trace retirée de `addMission` → audit **1** + **2 rouges** · `markNotificationRead` retirée des exemptions → audit **1** · restauré → 10/10 et sortie 0. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1763/1763** (164 fichiers) · `npm run verify` vert · build 13,99 s / 2 636,63 kB (gzip 748,99) · `audit:dead` **988 / 844 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **103 / 90 / 13**. |
| Reste | 13 gestes encore muets (portail, pièces permanentes, paie, conformité, prix) — nommés dans le script · la garde lit `actions.ts` seul : un `mutate` écrit ailleurs (store, seed) n'est pas vu · `audit:dead` lit toujours les exports au texte (une fixture qui contient `export function` le trompe, la P174 a dû reconstruire le mot dans son test). |

## P175 — La dette des gestes muets se solde, et une trace non scellée se voit (PR #191)
| Point | Détail |
|---|---|
| Symptôme | La P174 laissait **13** exemptions : deux constats, onze vraies dettes (portail, pièces permanentes, session d'états financiers, paie, conformité) — plus un cas plus grave trouvé en lisant `updatePlanPrice` : ce geste **écrivait** une trace, mais **à la main**, sans `audit()`. Mesure : `{ action: "PLAN_PRICE_UPDATE", hash: null, seq: null }` et `verifyAuditChain` passait de 6 à **7** entrées non scellées — une ligne du journal que la chaîne de la P14 ne défendait pas. |
| Décision | **Un geste écrit par `audit()` ou n'écrit pas de trace — jamais une trace fabriquée à la main.** Les huit gestes ci-dessus passent par `audit()`, nommant leur objet (numéro de demande, nom de la pièce, libellé de la session) ; `updatePlanPrice` est désormais **scellé** (`seq` + `hash`) et porte l'ancien tarif en `before` (`audit()` accepte un `before` optionnel) ; un geste sans effet ne trace rien (contrôle déjà clos, patch de paie vide) ; il ne reste que **4** exemptions, toutes des constats. |
| Livré | `src/lib/actions.ts` (8 gestes tracés, `updatePlanPrice` scellé, `audit(…, after, before?)`) · `scripts/audit-trace.mjs` (exemptions 13 → 4, et une exemption qui désigne un geste désormais tracé est refusée) · `src/lib/auditLibelles.ts` (9 actions + 4 entités) · `src/lib/__tests__/traceGeste.test.ts` (+6 tests, 16 au total). |
| Mesures | `Gestes mutants : 103 · tracés : 99 · exemptions motivées : 4` · message portail → « DEM-… · message cabinet : Merci d'envoyer le relevé de mars. » · pièce jointe → « … · pièce « releve-mars.pdf » (client) » · pièce permanente → « Statuts · Juridique · 2020-01-15 » (création **et** suppression) · paie → « cnssEmployeeRate : 5 → 6 », patch vide → **0** trace · contrôle clos → « … (warning) », re-clos → **0** trace · prix → `hash` présent, `seq` non nul, `before` = ancien tarif, `verifyAuditChain` toujours `ok`. |
| Gardes | `audit()` retiré d'`addRequestMessage` → `audit:trace` **1** · garde `resolved` retirée → **3 rouges** · trace de prix remise à la main → `audit:trace` **1** et test de scellement rouge · restauré → 16/16. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1769/1769** (164 fichiers) · `npm run verify` vert · build 11,04 s / 2 638,27 kB (gzip 749,44) · `audit:dead` **988 / 844 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **103 / 99 / 4**. |
| Reste | la garde lit `actions.ts` seul (un `s.auditLogs.unshift` écrit dans un autre module échapperait à `audit:trace` — cette fois c'était dans le même fichier) · `before` n'est renseigné que pour le prix d'une formule · aucune trace ne dit l'**acteur** quand `currentUserId()` est vide. |

## P176 — Un délettrage dit pourquoi, et un lettrage refait porte sa dernière date (PR #192)
| Point | Détail |
|---|---|
| Symptôme | Dernier reste de la P163 : le délettrage **retire** un état comptable sans dire pourquoi (« 1 ligne(s) délettrée(s) : A · lignes: … »), et deux gestes nuls passaient pour des succès — viser une ligne jamais lettrée ou une liste vide rendait `ok: true`, **0** trace, aucun changement. Le relettrage, lui, n'était couvert par aucun test : la règle « la date suit la trace la plus récente » ne vivait que dans un commentaire. |
| Décision | **Un geste qui retire dit pourquoi — et un lettrage refait porte sa dernière date.** `unletterLines(targets, motif)` : motif obligatoire (trois caractères après nettoyage) sinon refus ; lot sans aucune ligne lettrée → refus nommé, sans trace ; la trace porte le motif **avant** le marqueur machine (`1 ligne(s) délettrée(s) : D — motif : … · lignes: …`) avec `before` = l'état lettré ; l'écran demande le motif dans une fenêtre qui nomme le code et le nombre de lignes ; la démonstration délettre avec son motif. |
| Livré | `src/lib/lettrageTrace.ts` (`resumerDelettrage(code, refs, motif?)`, suffixe avant le marqueur) · `src/lib/actions.ts` (`unletterLines` refusant le geste nul, `before` renseigné) · `src/pages/Accounting.tsx` (fenêtre « Délettrer — motif requis ») · `src/lib/seed.ts` (motif de démonstration) · `src/lib/__tests__/delettrageMotif.test.ts` (9 tests) · `demoDelettrage.test.ts` recalé. |
| Mesures | motif vide / `"   "` / `"ok"` → refus, **0** trace, ligne toujours lettrée · `"  erreur de code  "` → ligne ouverte, trace nette « 1 ligne(s) délettrée(s) : A — motif : erreur de code », `before` = « 1 ligne(s) lettrées : A » · ligne jamais lettrée → « aucune de ces lignes n'est lettrée » · lot mixte → seule la lettrée part, trace « 1 ligne(s) » · lettrer → délettrer → relettrer : 2 `LETTER` + 1 `UNLETTER`, code `B`, et la date retenue est **2026-03-12** (la plus récente), pas le 2 mars. |
| Gardes | refus du motif retiré → **2 rouges** · motif rendu en parenthèses → **5 rouges** · restauré → 9/9. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1778/1778** (165 fichiers) · `npm run verify` vert · build 11,04 s / 2 639,70 kB (gzip 749,92) · `audit:dead` **988 / 844 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **103 / 99 / 4**. |
| Reste | délettrage toujours **total** (on ne retire pas une part d'un lettrage partiel) · le motif n'est pas proposé en liste (saisie libre) · aucun écran ne montre l'**historique** d'un code de lettrage (le journal le porte, la fiche tiers ne le lit pas). |

## P177 — Une règle datée se voit et s'édite là où on la lit (PR #193)
| Point | Détail |
|---|---|
| Symptôme | Restes de la P172 : le moteur respectait `effectiveFrom` mais **rien à l'écran** ne la montrait ni ne l'écrivait — `RuleRow` ne modifiait que le taux, le moteur réglementaire affichait code/version/taux/base, et le registre de démonstration ne portait **aucune** date (`rule-tva`, `rule-is`, `rule-tss` : `effectiveFrom` absent) : la résolution par date était correcte et invisible. |
| Décision | **Une date d'effet se pose là où la règle se lit — et une date qui n'existe pas ne s'écrit pas.** `estDateEffetValide` exige le format AAAA-MM-JJ **et** une date réelle (le calendrier tranche : `2026-02-30`, `2026-04-31`, `2026-13-01`, `01/07/2026` refusés) ; `daterRegleFiscale(id, date \| null)` refuse une règle inconnue, refuse une date invalide en disant pourquoi, ne trace rien quand rien ne change, et trace `TAX_RULE_DATE` sinon (« … → 2026-07-01 », `null` s'écrivant « aucune (toute période) ») ; l'écran prévient qu'une déclaration déjà générée **n'est pas recalculée** ; le registre de démonstration est daté au 1er janvier de l'exercice. |
| Livré | `src/lib/dateEffet.ts` (`estDateEffetValide`, `libelleDateEffet`) · `src/lib/actions.ts` (`daterRegleFiscale`) · `src/lib/auditLibelles.ts` (`TAX_RULE_DATE`) · `src/pages/Tax.tsx` (champ « En vigueur depuis », libellé d'état, avertissement) · `src/pages/AdminPages.tsx` (date au moteur réglementaire) · `src/lib/seed.ts` (trois règles datées) · `src/lib/__tests__/dateEffetEcran.test.ts` (11 tests) · `reglesParDate.test.ts` recalé. |
| Mesures | `2026-07-01`, `2026-02-28`, `2028-02-29` valides ; `2026-02-30`, `2026-13-01`, `2026-04-31`, `01/07/2026`, `""`, `null` refusés · règle inconnue → refus, **0** trace · date invalide → refus, date intacte, **0** trace · date posée → « TVA — date d'effet : 2026-01-01 → 2026-07-01 » · date retirée → « … → aucune (toute période) » · même date → **0** trace · règle datée au 01/07 : le 30/06 « Aucune règle n'est encore en vigueur au 2026-06-30 », le 31/07 elle reprend · datation tardive : déclarations figées, lecture du moteur changée. |
| Gardes | contrôle de date retiré → **1 rouge** · idempotence retirée → **1 rouge** · restauré → 11/11. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1789/1789** (166 fichiers) · `npm run verify` vert · build 11,55 s / 2 641,58 kB (gzip 750,48) · `audit:dead` **986 / 842 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **104 / 100 / 4**. |
| Reste | la date n'est pas **versionnée** (on écrase celle de la règle ; une nouvelle version se crée à la main) · aucune garde n'empêche deux règles du même code de se chevaucher sur la même période · le taux et la date s'enregistrent par deux boutons distincts (deux traces pour un seul geste si l'on change les deux). |

## P178 — Un seuil fiscal n'est pas une constante du code (PR #194)
| Point | Détail |
|---|---|
| Symptôme | Deux valeurs fiscales vivaient en dur : `SEUIL_TRIMESTRIEL_DEFAUT = 50_000_000` (`tvaPeriodicite.ts`) et `REPORT_DEFICIT_ANNEES_DEFAUT = 5` (`fiscalite.ts`). Les deux fonctions acceptaient un paramètre (`seuil?`, `limiteAnnees?`) que **personne** ne passait : la page Fiscalité appelait la recommandation sans seuil, et `generateIsDeclaration` calculait les déficits sans fenêtre. Un cabinet qui obtient du fisc une autre valeur ne pouvait que demander une livraison — les seuils ne portaient ni source, ni date, ni état de vérification. |
| Décision | **Un seuil fiscal s'attache à la règle qui le porte, s'y règle à l'écran et se trace — le défaut du code n'est qu'un repli nommé.** `TaxRuleRef` porte `seuilTvaTrimestrielle` (TVA) et `reportDeficitAnnees` (IS) ; `parametrerRegle` refuse une règle inconnue, un paramètre qui ne concerne pas ce code, une valeur non finie, nulle ou négative, une durée non entière ou hors 1–30 ans ; `null` ramène au défaut en le disant ; une valeur identique ne trace rien ; sinon `TAX_RULE_PARAM` avec la valeur par défaut en face ; la recommandation de périodicité expose son `origine` (« registre » ou « défaut ») et la déclaration d'IS impute sur la fenêtre de sa règle. |
| Livré | `src/lib/types.ts` (deux champs) · `src/lib/seuilsFiscaux.ts` (`SEUIL_TVA_DEFAUT`, `REPORT_DEFICIT_DEFAUT`, `validerParametreRegle`, `phraseParametre`) · `src/lib/tvaPeriodicite.ts` (`origine`, message qui dit la provenance) · `src/lib/actions.ts` (`parametrerRegle`, fenêtre IS lue dans la règle) · `src/lib/auditLibelles.ts` (`TAX_RULE_PARAM`) · `src/pages/Tax.tsx` (champ par code, état « valeur par défaut » / « (registre) », seuil passé à la recommandation) · `src/lib/__tests__/seuilsRegistre.test.ts` (10 tests). |
| Mesures | seuil 60 000 000 sur la TVA → « TVA — seuil de trimestrialité : valeur par défaut (50000000 FCFA) → 60000000 FCFA » · retrait → « 60000000 FCFA → valeur par défaut (50000000 FCFA) » · seuil posé sur l'IS → refus « appartient à la règle TVA » · durée `0`, `2.5`, `31` → refus, **0** trace · même valeur → **0** trace · recommandation : « seuil du registre » vs « à confirmer (seuil par défaut) » · `NaN` retombe sur le défaut · la démonstration ne porte **aucun** seuil (le repli est donc ce qu'on voit, et il est nommé). |
| Gardes | contrôle « ce paramètre appartient à ce code » neutralisé → **2 rouges** · idempotence retirée → **1 rouge** · restauré → 10/10. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1799/1799** (167 fichiers) · `npm run verify` vert · build 10,63 s / 2 644,69 kB (gzip 751,54) · `audit:dead` **991 / 849 / 103 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **105 / 101 / 4**. |
| Reste | les **valeurs** restent à confirmer (section 5 : 27 bis et 27 ter) · un seul seuil par règle : deux régimes différents demanderaient deux règles, pas deux seuils · le contrôle `deficit-expire` de la P63 lit encore le défaut dans son propre écran, pas la règle. |

## P179 — Une règle qui change prend une version, elle ne se réécrit pas (PR #195)
| Point | Détail |
|---|---|
| Symptôme | Trois restes de la P177, mesurés : (a) `updateTaxRate(code, …)` réécrivait **toutes** les reprises du code, y compris celles qui portaient une date passée, et l'ancien taux ne survivait que dans le journal ; (b) `daterRegleFiscale` **écrasait** `effectiveFrom` — la version précédente n'existait plus ; (c) rien n'empêchait deux règles du même code de prendre effet le même jour : la plus récente l'emportait en silence, l'autre devenait inatteignable ; (d) deux boutons (« Enregistrer », « Enregistrer la date ») produisaient **deux** traces pour un seul geste métier. |
| Décision | **Un changement de taux est un fait daté : il crée une version. Une date déjà prise, ou antérieure à celle qu'on remplace, est refusée — et un seul bouton enregistre le geste, donc une seule trace le raconte.** `verdictNouvelleVersion` (pure) rend quatre issues : `rien`, `maj` (même date), `date` (même taux, la date de cette version se corrige), `nouvelle` (le taux change : la version naît datée, la devancière reste intacte, seuils recopiés). `updateTaxRate` et `daterRegleFiscale` sont **supprimés** — un seul geste, une seule main. |
| Livré | `src/lib/versionsRegle.ts` (`versionsDuCode`, `libelleVersion`, `verdictNouvelleVersion`, `idVersion`) · `src/lib/actions.ts` (`enregistrerVersionRegle`, deux actions retirées) · `src/lib/auditLibelles.ts` (`TAX_RULE_VERSION`) · `src/pages/Tax.tsx` (un bouton, liste « Versions de TVA (2) » triée par date, la version courante marquée « celle-ci ») · `src/lib/__tests__/versionsRegle.test.ts` (12 tests) · `src/lib/__tests__/dateEffetEcran.test.ts` migré sur le geste unique (11/11). |
| Mesures | 20 % au 2026-07-01 → 2 versions (18 % au 01/01, 20 % au 01/07), devancière intacte (taux, date, badge) · juin 18 %, juillet 20 % · date déjà prise → « prend déjà effet au 2026-07-01 », **0** trace · 2025-12-31 → « ne peut pas prendre effet avant celle qu'elle remplace (2026-01-01) » · même date + même taux → **0** trace · même date + taux corrigé → `TAX_RULE_EDIT`, **1** trace · même taux + date corrigée → `TAX_RULE_DATE` « 2026-01-01 → 2026-02-01 », **aucun** doublon · taux `-1`/`120`/`NaN`, dates `2026-02-30`/`01/07/2026` → refus, **0** trace · version héritant d'un seuil posé en P178. |
| Gardes | contrôle « date déjà prise » neutralisé → **1 rouge** · contrôle « pas avant celle qu'elle remplace » neutralisé → **1 rouge** · idempotence (`rien`) retirée → **1 rouge** · restauré → 12/12. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1811/1811** (168 fichiers) · `npm run verify` vert · build 13,15 s / 2 646,92 kB (gzip 752,26) · `audit:dead` **995 / 853 / 103 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **104 / 100 / 4**. |
| Reste | une version ne se **supprime** pas encore (on en crée une plus récente) · l'historique complet d'un code reste la liste des reprises, pas un diff de taux · `AdminRegulatory` montre les règles une à une sans les regrouper par code · un taux ne peut pas être **rectifié rétroactivement** (la date antérieure est refusée : c'est une décision, pas un oubli). |

## P180 — Une seule fenêtre de report, lue dans la règle (PR #196)
| Point | Détail |
|---|---|
| Symptôme | La P178 n'avait branché que la **déclaration d'IS** sur `reportDeficitAnnees`. Trois autres lecteurs de la même fenêtre restaient sur la constante de 5 ans : `deficit-chaine` et `deficit-expire` (`fiscalCoherence.ts`) et la liquidation de la liasse (`liasseLiquidation.ts`). **Mesuré** : règle IS datée au 2026-01-01 avec `reportDeficitAnnees: 1`, déficit né en 2023, exercice 2026 → `runFiscalChecks` ne rendait **aucun** contrôle `deficit-expire`. Le déficit était déjà perdu pour la déclaration, et le contrôle qui existe pour dire une perte n'en disait rien. |
| Décision | **La fenêtre de report se lit une fois, dans la règle en vigueur — et tous les lecteurs lisent celle-là.** `fenetreReportDepuisRegles(rules, exercise)` retient, parmi les règles `IS` datées au plus tard au 31/12 de l'exercice et portant `reportDeficitAnnees`, la plus récente ; `phraseFenetre` nomme la provenance (« règle IS du 2026-01-01 » / « valeur par défaut, à confirmer ») ; déclaration, les deux contrôles et la liasse passent par `optionsFenetre`. |
| Livré | `src/lib/fenetreDeficit.ts` (`fenetreReportDepuisRegles`, `optionsFenetre`, `phraseFenetre`) · `src/lib/actions.ts` (la déclaration d'IS lit la fonction) · `src/lib/fiscalCoherence.ts` (`taxRules?` dans les deux entrées, deux contrôles sur la même fenêtre, témoin de provenance) · `src/lib/liasseLiquidation.ts` (`taxRules?` dans le contexte de liquidation) · `src/pages/Tax.tsx` et `src/pages/Liasse.tsx` (passent `db.taxRules`) · `src/lib/__tests__/fenetreDeficit.test.ts` (11 tests). |
| Mesures | règle à 1 an → contrôle présent, 1 000 000, « report limité à 1 an (règle IS du 2026-01-01) », « né en 2023, imputable jusqu'en 2024 » · sans règle → aucun contrôle (défaut d'avant, désormais explicite ailleurs) · règle à 7 ans → aucun contrôle, le chaînage reste · deux versions IS → la plus récente en vigueur gagne, une règle postérieure à l'exercice est ignorée · une règle TVA ne règle pas le report · liasse : `deficitsReportables` 1 000 000 sans règle, **0** avec la règle à 1 an. |
| Gardes | fenêtre forcée au repli dans `fiscalCoherence` → **1 rouge** · idem dans `liasseLiquidation` → **1 rouge** · restauré → 11/11. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1822/1822** (169 fichiers) · `npm run verify` vert · build 9,98 s / 2 647,63 kB (gzip 752,46) · `audit:dead` **998 / 856 / 103 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **104 / 100 / 4**. |
| Reste | la fenêtre reste une **valeur unique** : un régime spécial qui aurait sa propre durée demanderait une règle `IS` par régime, pas un second champ · `deficit-chaine` compare toujours le champ stocké de la déclaration (écrit sous l'ancienne fenêtre) à un recalcul sous la nouvelle : après changement de règle, l'écart est **attendu** et n'est pas expliqué à l'écran · la vue cabinet (`runCabinetFiscalChecks`) ne reçoit pas encore les règles. |

## P181 — Un écart de déficit s'explique, et le cabinet lit la règle (PR #197)
| Point | Détail |
|---|---|
| Symptôme | Deux restes nommés par la P180. (a) `deficit-chaine` affichait « Chaînage : 0 ; montant porté : 1 000 000 » sans dire que l'écart venait d'un changement de fenêtre, ni qu'il suffit de régénérer la déclaration : l'écart le plus fréquent ressemblait à une erreur de saisie. (b) La vue cabinet (`Financials.tsx` → `runCabinetFiscalChecks`) ne recevait pas `taxRules` : le cabinet expirait les déficits sur 5 ans quand le dossier les expirait sur 1 — la même perte visible dans un écran, invisible dans l'autre. |
| Décision | **Un écart qui a une cause la nomme, et il se résout là où il se lit.** `expliquerEcartDeficit` distingue deux sens : la déclaration porte **plus** que la fenêtre ne permet → écart attendu, la phrase dit combien et la résolution (« Régénérer la déclaration IS de 2026 la réécrira avec report limité à 1 an (règle IS du 2026-01-01) ») ; elle porte **moins** → un déficit n'a pas été transporté. `deficit-chaine` gradue : `warning` pour un écart de fenêtre, `critical` pour un déficit manquant. La vue cabinet reçoit les règles. |
| Livré | `src/lib/fenetreDeficit.ts` (`expliquerEcartDeficit`) · `src/lib/fiscalCoherence.ts` (`deficit-chaine` explique et gradue) · `src/pages/Financials.tsx` (`taxRules: db.taxRules`) · `src/lib/__tests__/ecartDeficit.test.ts` (9 tests). |
| Mesures | stocké 1 000 000 / fenêtre 1 an → « 1000000 FCFA de plus que ce que la fenêtre actuelle permet », « Régénérer la déclaration IS de 2026 », `warning` · stocké 0 / recalcul 400 000 → « 400000 FCFA de moins… un déficit n'a pas été transporté », `critical` · sans règle → « valeur par défaut, à confirmer » · sans écart → aucune phrase « Régénérer » · cabinet avec règle → `deficit-expire` présent, sans règle → absent. |
| Gardes | explication retirée (`ecartDeficit = null`) → **2 rouges** · `taxRules` retiré de l'écran cabinet → **2 rouges** · restauré → 9/9. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1831/1831** (170 fichiers) · `npm run verify` vert · build 13,01 s / 2 648,22 kB (gzip 752,69) · `audit:dead` **999 / 857 / 103 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **104 / 100 / 4**. |
| Reste | la déclaration stockée ne garde **pas** la fenêtre sous laquelle elle a été calculée : la phrase déduit la cause du sens de l'écart, elle ne la prouve pas · le cabinet ne lit pas encore la règle **TVA** dossier par dossier (`tauxTva` reste la première trouvée) · un écart attendu ne se solde pas d'un bouton : il faut régénérer la déclaration depuis son écran. |

## P182 — Le cabinet rejoue la règle du dossier, pas la première trouvée (PR #198)
| Point | Détail |
|---|---|
| Symptôme | `Financials.tsx` composait **un** taux de TVA pour tous les dossiers : `db.taxRules.find((r) => r.code === "TVA")?.rate ?? 18`. `find` rend la première règle du code — sans régime, sans catégorie, sans date. Depuis la P179 le registre peut porter plusieurs versions d'une même règle : la seconde n'était jamais lue. **Mesuré** avec une TVA versionnée à 20 % au 2027-01-01 : le dossier 2027 vaut 20 %, le cabinet lit 18 % → il annonce un écart de TVA sur des déclarations justes. |
| Décision | **Chaque dossier se contrôle avec sa règle — régime, catégorie, exercice, bornes — et le contrôle dit le taux qu'il a utilisé.** `tauxTvaDuDossier` passe par `resolveTaxRule` (donc par la date, la portée et les versions) ; `phraseTaux` écrit « 20 % (règle du 2027-01-01, vérifiée) », « 18 % (règle du 2026-01-01, non vérifiée) » ou « 18 % (aucune règle TVA : hypothèse de travail) » ; une règle retenue faute d'être en vigueur reste annoncée « montant indicatif » (P172) ; `tva-somme` porte ce libellé dans son détail. |
| Livré | `src/lib/tauxDossier.ts` (`TAUX_TVA_HYPOTHESE`, `tauxTvaDuDossier`, `tauxTvaDeEntreprise`, `phraseTaux`) · `src/lib/fiscalCoherence.ts` (`tvaRateLibelle?` dans les deux entrées, repris par `tva-somme`) · `src/pages/Financials.tsx` (un taux par dossier, exercice et bornes) · `src/pages/Tax.tsx` (le dossier nomme son taux) · `src/lib/__tests__/tauxDossier.test.ts` (10 tests). |
| Mesures | 18 % au 2026 / 20 % au 2027 → 2026 lit 18, 2027 lit 20 (règle `rule-tva-2027`, vérifiée) · règle réservée au régime `exempt` → 0 % pour lui, 18 % pour les autres · exercice décalé au 30/06/2027 → 20 % · règle 2028 seule → retenue **indicative** (« montant indicatif ») · registre vide → 18 %, « hypothèse de travail » · même déclaration TVA avec deux taux → deux détails différents, chacun nommant son taux. |
| Gardes | date de résolution retirée (`date = undefined`) → **2 rouges** · `tvaRate: 18` remis en dur dans le cabinet → **1 rouge** · restauré → 10/10. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1841/1841** (171 fichiers) · `npm run verify` vert · build 11,82 s / 2 649,06 kB (gzip 753,06) · `audit:dead` **1003 / 859 / 103 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **104 / 100 / 4**. |
| Reste | le taux du cabinet reste **un seul taux** par dossier : un dossier à taux mixtes (18 % et 9 %) est recalculé sur le taux normal, la ventilation par tranche n'étant contrôlée qu'au niveau `tva-ventilation` · la déclaration garde le taux de son calcul seulement dans sa ventilation, pas dans un champ dédié · `TAUX_TVA_HYPOTHESE` reste une valeur de travail (section 5). |

## P183 — L'historique d'un code de lettrage se lit là où on le délettre (PR #199)
| Point | Détail |
|---|---|
| Symptôme | L'écran de lettrage (`LettrageView`) montrait pour chaque code un badge, ses lignes, ses soldes D/C et un bouton « Délettrer » — **rien de son passé**. Un code **repris** après délettrage (P163) ressemblait à un lettrage neuf ; le **motif** exigé par la P176 ne se relisait qu'en texte brut dans le journal, mêlé aux identifiants de lignes ; et les traces antérieures à la P138 étaient traitées comme indatables alors que leur tête annonce « 2 ligne(s) ». Reste nommé par la P176 : « l'historique d'un code à l'écran ». |
| Décision | **Un code qui a servi se raconte là où on le manipule : quand, quoi, combien — et pourquoi quand il a été retiré.** `historiqueParCode` rend, par code, les traces `LETTER`/`UNLETTER` du plus récent au plus ancien ; `motifTrace` relit le motif hors de la partie machine ; `nombreLignesTrace` lit la désignation P138 et, à défaut, la tête de la trace — jamais zéro par défaut ; un code repris porte un badge « code repris » et une phrase chiffrée ; une trace non datable reste listée avec « date inconnue ». |
| Livré | `src/lib/historiqueLettrage.ts` (`historiqueParCode`, `reprisesDuCode`, `phraseCodeRepris`, `phraseEvenement` ; `historiqueDuCode` reste interne) · `src/lib/lettrageTrace.ts` (`motifTrace`, `nombreLignesTrace`) · `src/pages/Accounting.tsx` (bouton « Historique » avec `aria-expanded`, panneau daté, badge « code repris », « Aucune trace pour ce code ») · `src/lib/__tests__/historiqueLettrage.test.ts` (9 tests). |
| Mesures | lettrage du 12/03 (2 lignes) puis délettrage motivé du 02/04 → `[delettrage, lettrage]`, motif « code erroné » · trace « 3 ligne(s) lettrées : B » → 3 lignes · action étrangère (`ENTRY_POST`) ignorée · code servi deux fois → « Ce code a déjà servi 2 fois… » · `motifTrace` ne laisse pas fuir « lignes: » · trace non datable → jour `""`, « date inconnue ». |
| Gardes | tri chronologique retiré → **1 rouge** · lecture du nombre de lignes dans la tête retirée → **1 rouge** (après avoir réordonné le test pour que l'entrée soit chronologique) · restauré → 9/9. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1850/1850** (172 fichiers) · `npm run verify` vert · build 10,31 s / 2 651,39 kB (gzip 753,84) · `audit:dead` **1009 / 865 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **104 / 100 / 4**. |
| Reste | l'historique est **global au dossier**, pas borné à l'écriture affichée : deux dossiers partageant un code (A) verraient leurs histoires mêlées · le délettrage **partiel** reste absent (P176) · un code supprimé par une réaffectation de ligne n'apparaît plus, faute de trace le concernant · l'écran n'offre pas d'**export** de cet historique. |

## P184 — Le registre se lit par code, et la version en vigueur se voit (PR #200)
| Point | Détail |
|---|---|
| Symptôme | `AdminRegulatory` listait `db.taxRules.map(...)` — **à plat**. Depuis la P179 un même code peut porter plusieurs reprises : avec 18 % au 2026-01-01 et 20 % au 2027-01-01, l'écran affichait deux cartes « TVA — TVA taux normal » identiques en apparence, sans hiérarchie ni indication de celle qui vaut aujourd'hui. Et deux versions datées du même jour (possibles dans les données antérieures, refusées à la saisie depuis la P179) restaient invisibles : la plus récente l'emportait en silence. Reste nommé par la P179. |
| Décision | **Un code se lit une fois, ses versions se lisent en dessous — et celle qui vaut aujourd'hui est désignée.** `regrouperParCode(rules, dateDuJour)` rend des groupes triés par code avec versions triées par date (sans date d'abord), `enVigueur` (la plus récente datée au plus tard du jour) et `doublons` (dates portées par plus d'une version) ; `phraseGroupe` écrit « 2 versions · en vigueur au 2027-03-01 : 20 % depuis le 2027-01-01 » ; `phraseDoublons` nomme le chevauchement et sa conséquence. |
| Livré | `src/lib/registreParCode.ts` (`regrouperParCode`, `phraseGroupe`, `phraseDoublons`) · `src/pages/AdminPages.tsx` (`AdminRegulatory` groupé, badge « en vigueur », alerte de doublon) · `src/lib/__tests__/registreParCode.test.ts` (10 tests). |
| Mesures | deux versions TVA → un groupe, `enVigueur` = 2026 au 30/06/2026 puis 2027 au 01/03/2027 · aucune version datée avant le jour → `enVigueur = null`, « aucune version en vigueur au 2026-06-30 » · règle sans date → première de la liste, la version datée reste en vigueur · trois codes → `["IS","TSS","TVA"]` · deux versions au même jour → `doublons = ["2026-01-01"]` + phrase · registre vide → aucun groupe. |
| Gardes | sélection de la version en vigueur remplacée par `versions[0]` → **4 rouges** · détection de doublons neutralisée → **1 rouge** · restauré → 10/10. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1860/1860** (173 fichiers) · `npm run verify` vert · build 13,13 s / 2 652,95 kB (gzip 754,40) · `audit:dead` **1012 / 868 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **104 / 100 / 4**. |
| Reste | l'écran d'administration reste en **lecture seule** : on règle depuis la page Fiscalité, pas ici · les doublons ne se **résolvent** pas sur place (aucun bouton pour retirer une des deux versions) · la date du jour est celle du navigateur, non une date d'exercice · les paramètres P178 (seuil, report) ne s'affichent pas dans cette vue. |

## P185 — Un chevauchement nommé se résout là où il est nommé (PR #201)
| Point | Détail |
|---|---|
| Symptôme | La P184 signale « Deux versions portent la même date d'effet (2026-01-01) : une seule peut s'appliquer, la plus récente l'emporte en silence » — et s'arrête là : aucun geste n'existe pour retirer la version fautive. C'est l'écart que la P170 interdit (« un écart nommé doit pouvoir se résoudre là où il est nommé »). Reste nommé par le journal de la P184. |
| Décision | **Le registre accepte qu'on retire une version — à condition de dire pourquoi, de laisser une trace, et de ne jamais vider un code de sa dernière version.** `verdictRetraitVersion` refuse un code inconnu, une version inconnue, la **dernière** version du code (« la retirer effacerait la règle au lieu de la corriger ») et un motif de moins de 3 caractères ; `retirerVersionRegle` retire et trace `TAX_RULE_DELETE` avec la date, le taux et le motif. |
| Livré | `src/lib/registreParCode.ts` (`verdictRetraitVersion`) · `src/lib/actions.ts` (`retirerVersionRegle`) · `src/lib/auditLibelles.ts` (`TAX_RULE_DELETE`) · `src/pages/AdminPages.tsx` (bouton « Retirer » dès deux versions, modale de motif, rappel « les déclarations déjà générées ne sont pas recalculées ») · `src/lib/__tests__/retraitVersion.test.ts` (7 tests). |
| Mesures | règle à une version → refus « n'a qu'une version » · motif `"ab"` → « au moins 3 caractères » · motif `"   "` → refus, **0** trace, 2 versions intactes · retrait de la 20 % au 2027-01-01 → trace « TVA — version du 2027-01-01 (20 %) retirée — motif : doublon de date d'effet » · au 30/06/2027, `enVigueur` repasse de 20 % à **18 %**. |
| Gardes | refus de la dernière version neutralisé → **2 rouges** · trace réduite à « version retirée » → **1 rouge** · restauré → 7/7. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1867/1867** (174 fichiers) · `npm run verify` vert · build 11,62 s / 2 655,43 kB (gzip 755,08) · `audit:dead` **1014 / 870 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **105 / 101 / 4**. |
| Reste | le retrait n'est pas **annulable** (il faut recréer la version) · une version retirée n'est plus lisible que dans le journal, pas dans une corbeille · les déclarations déjà générées gardent le taux de leur calcul sans que l'écran le rappelle ailleurs que dans la modale · aucun retrait en masse d'un code entier. |

## P186 — Un délettrage peut retirer un montant, pas tout le code (PR #202)
| Point | Détail |
|---|---|
| Symptôme | La P150 savait **lettrer** un montant partiel (60 000 sur une facture de 100 000, le reste ouvert) ; le geste inverse n'existait pas : `unletterLines` retire le code de **toutes** ses lignes, en entier. Ramener un règlement de 60 000 à 40 000 obligeait à délettrer tout le code puis à relettrer — deux gestes, deux traces, nuance perdue. Dernier reste du lettrage, nommé depuis la P150. |
| Décision | **Ce que le lettrage a su faire à l'endroit, le délettrage le fait à l'envers : retirer un montant, et dire ce qui reste.** `verdictDelettragePartiel` refuse une ligne non lettrée, un montant nul/négatif/non fini, et un montant supérieur à ce qui est lettré (« on ne retire pas plus qu'il n'y a ») ; `retireTout` efface le code, sinon `letteredAmount` diminue. `unletterMontant` exige le motif, refuse une période clôturée, et trace dans la forme de la P138/P176 pour rester lisible par `motifTrace`, `refsTrace` et l'historique P183. |
| Livré | `src/lib/delettragePartiel.ts` (`verdictDelettragePartiel`, `phraseDelettragePartiel`) · `src/lib/actions.ts` (`unletterMontant`) · `src/pages/Accounting.tsx` (lignes de chaque code avec leur montant lettré, bouton « Retirer un montant », modale montant + motif) · `src/lib/__tests__/delettragePartiel.test.ts` (8 tests). |
| Mesures | 60 000 lettrés, retrait de 20 000 → **40 000 restent lettrés**, la ligne reste partielle et ouverte de 60 000 · retrait égal au lettrage → code `null`, `letteredAmount` `null`, ligne ouverte en entier · retrait `lettre + 1` → « on ne retire pas plus qu'il n'y a », 0 trace · motif `"ab"` → refus, 0 trace · trace « lettrage C : … FCFA retirés, … FCFA restent lettrés — motif : … · lignes: e:l ». |
| Gardes | contrôle « pas plus qu'il n'y a » neutralisé → **2 rouges** · branche « retrait total vs partiel » remplacée par un délettrage complet → **1 rouge** · restauré → 8/8. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1875/1875** (175 fichiers) · `npm run verify` vert · build 12,45 s / 2 658,95 kB (gzip 755,99) · `audit:dead` **1017 / 873 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **106 / 102 / 4**. |
| Reste | le retrait partiel ne se **répartit** pas sur plusieurs lignes d'un même code (il vise une ligne à la fois) · un code dont toutes les lignes sont retirées partiellement n'est pas signalé comme « resté partiel » au niveau du groupe · la modale ne propose pas le montant restant comme valeur par défaut · la liste des lignes du code n'est pas plafonnée : un code à cinquante lignes allonge la carte. |

## P187 — Aucun geste n'écrit hors du module d'actions, ou il est nommé (PR #203)
| Point | Détail |
|---|---|
| Symptôme | `scripts/audit-trace.mjs` ouvrait **un seul fichier** (`src/lib/actions.ts`) : tout module ailleurs pouvait écrire dans l'état sans que la garde le voie. Et deux modules le font déjà — `src/lib/auth.ts` (4 gestes, tracés par `pushAudit`, jamais vérifiés) et `src/lib/store.ts` (qui **définit** `mutate`). Une page ou un module neuf important `mutate` serait passé inaperçu. Reste nommé par la P175. |
| Décision | **Un geste qui écrit dans l'état est dans `actions.ts`, ou il est nommé avec son motif — et dans les deux cas, il trace.** Le script lit tout `src/` (`.ts`/`.tsx`, tests exclus), repère les modules qui appellent `mutate(`, exige leur nom dans `MODULES_HORS_ACTIONS` **avec un motif**, et vérifie que **chaque** fonction exportée trace par `audit(` ou `pushAudit(`. Un module nommé qui n'écrit plus est une dette périmée signalée sur le dépôt réel. |
| Livré | `scripts/audit-trace.mjs` (lecture de `src/`, `MODULES_HORS_ACTIONS`, motifs obligatoires, dette périmée, sortie « Modules hors actions.ts : … ») · `src/lib/__tests__/traceHorsActions.test.ts` (7 tests : dépôt réel + 5 fixtures). |
| Mesures | dépôt réel : exit 0, « Modules hors actions.ts : 2 (src/lib/auth.ts, src/lib/store.ts) », **110** gestes mutants / **106** tracés / **4** exemptions · module mutant non nommé → exit 1 « écrit dans l'état sans passer par actions.ts, et n'est pas nommé » · geste muet dans `auth.ts` → exit 1 « src/lib/auth.ts:oubli — écrit dans le dossier sans laisser de trace » · geste tracé par `pushAudit` → accepté · écriture depuis une page `.tsx` → exit 1 · `mutate` dans un test → ignoré. |
| Gardes | contrôle « module non nommé » retiré → **2 rouges** · lecture des modules hors actions retirée → **4 rouges** · restauré → 7/7 (et les 16 tests de la P174/P175 restent verts). |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1882/1882** (176 fichiers) · `npm run verify` vert · build 12,81 s / 2 658,95 kB (gzip 755,99) · `audit:dead` **1017 / 873 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **110 / 106 / 4**. |
| Reste | la garde reconnaît `audit(` et `pushAudit(` : un futur helper de trace nommé autrement passerait pour muet (il faudra l'ajouter) · elle ne regarde pas **ce qui** est écrit (un geste peut tracer un texte vide) · `store.ts` est nommé, non inspecté : `mutate` lui-même n'est pas vérifié · les scripts (`scripts/*.mjs`) restent hors périmètre. |

## P188 — Le seuil dont parle l'écran est celui que le calcul utilise (PR #204)
| Point | Détail |
|---|---|
| Symptôme | Reste nommé par la P184 : la vue par code du registre ne montrait pas les paramètres P178 (seuil de trimestrialité 27 bis, durée de report 27 ter). Pire, deux lectures divergentes du même registre : `src/pages/Tax.tsx` prenait `db.taxRules.find((r) => r.code === "TVA")` — depuis la P179 un code a plusieurs versions, la plus ancienne en tête : le seuil du registre était ignoré (ou une valeur périmée lue) — pendant que `fenetreDeficit.ts` faisait sa propre sélection. |
| Décision | **Un paramètre fiscal se lit une fois, dans la version en vigueur.** `parametreEnVigueur(rules, parametre, dateMax)` : la version du code porteur la plus récemment datée qui porte le paramètre et dont la date d'effet est passée, sinon le repli nommé. Une version postérieure qui ne dit rien du paramètre ne l'efface pas. La fenêtre IS et l'écran de TVA lisent cette fonction ; la vue par code affiche les paramètres du code avec leur provenance, et chaque version ce qu'elle porte elle-même. |
| Livré | `src/lib/seuilsFiscaux.ts` (`parametreEnVigueur`, `parametresDuCode`, `phraseParametreEnVigueur`, `parametrePorte`) · `src/lib/fenetreDeficit.ts` (fenêtre IS par la lecture unique) · `src/lib/registreParCode.ts` (`GroupeRegles.parametres`) · `src/pages/AdminPages.tsx` (paramètres sous le groupe, paramètre porté sur chaque version) · `src/pages/Tax.tsx` (seuil de périodicité lu dans la version en vigueur) · `src/lib/__tests__/parametreEnVigueur.test.ts` (12 tests). |
| Mesures | aucune règle → repli 50 000 000 FCFA / 5 ans · deux versions datées → la plus récente l'emporte · version postérieure sans le champ → la valeur du registre tient · date d'effet future → ne compte pas encore, compte le jour venu · seuil posé sur l'IS → ignoré · **défaut mesuré** : `.find` rend `undefined` là où `parametreEnVigueur` rend 40 000 000 (registre) · fenêtre IS : même valeur et même `regleId` que l'écran · registre : « seuil de trimestrialité : 40000000 FCFA (règle du 2026-01-01) », `TFE` sans paramètre. |
| Gardes | filtre « date d'effet pas encore passée » retiré → **2 rouges** · filtre « porte le paramètre » retiré → **1 rouge** · restauré → 12/12. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1894/1894** (177 fichiers) · `npm run verify` vert · build 13,89 s / 2 660,23 kB (gzip 756,35) · `audit:dead` **1021 / 877 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **110 / 106 / 4**. |
| Reste | les **valeurs** 27 bis / 27 ter restent à confirmer par un professionnel (section 5) · un seul paramètre par règle et par nature : deux seuils de natures différentes sur la même règle se lisent indépendamment · la vue par code affiche le paramètre en vigueur, pas l'historique des valeurs successives d'un même paramètre · `parametrePorte` décrit ce qu'une version porte, sans dire si c'est celle qui gouverne (l'écran le fait par le badge « en vigueur »). |

## P189 — Une version retirée se range, elle ne s'évapore pas (PR #205)
| Point | Détail |
|---|---|
| Symptôme | Reste nommé par la P185 : le retrait effaçait la ligne du registre — `s.taxRules.splice(i, 1)` — en laissant le motif au journal. Le taux, la base, la date, la source, les paramètres et l'id disparaissaient : une version retirée par erreur (un doublon qu'on croyait fautif) ne se remettait qu'à la main, et le registre ne disait nulle part qu'il lui manquait quelque chose. |
| Décision | **Ce qui a été retiré reste lisible, et se restaure là où il a été retiré.** Le retrait range la version intacte dans `taxRuleTrash` avec la date et le motif ; `verdictRestauration` refuse une entrée inconnue, un motif de moins de 3 caractères, une version déjà au registre et une date d'effet déjà portée par ce code (« deux versions du même jour se chevaucheraient ») ; `restaurerVersionRegle` remet la version telle quelle, vide la corbeille et trace `TAX_RULE_RESTORE`. |
| Livré | `src/lib/types.ts` (`TaxRuleTrashEntry`, `DBState.taxRuleTrash`) · `src/lib/store.ts` (`DB_VERSION` 9, `COLLECTION_KEYS`) · `src/lib/seed.ts` (corbeille vide) · `src/lib/corbeilleRegles.ts` (`verdictRestauration`, `phraseEntree`) · `src/lib/actions.ts` (retrait archivant, `restaurerVersionRegle`) · `src/lib/auditLibelles.ts` (`TAX_RULE_RESTORE`) · `src/pages/AdminPages.tsx` (corbeille du registre + modale) · `src/lib/__tests__/restaurationVersion.test.ts` (10 tests). |
| Mesures | retrait → version **intacte** dans la corbeille, absente du registre · entrée inconnue et motif `"ab"` → refus, **0** trace · version déjà au registre → « déjà au registre » · même date d'effet → « TVA porte déjà une version du … — deux versions du même jour se chevaucheraient » · restauration → version identique remise, corbeille vidée, trace `TAX_RULE_RESTORE` « TVA — version du 2027-01-01 (20 %) restaurée — motif : retrait fait par erreur » · restauration refusée → ni registre, ni corbeille, ni journal · restaurer deux fois → refus · version restaurée → **de nouveau en vigueur au 2027-06-30 (20 %)** · état antérieur → collection reçue **vide**, jamais déduite. |
| Gardes | `s.taxRuleTrash.push(...)` retiré → **6 rouges** · contrôle de chevauchement neutralisé → **1 rouge** · restauré → 10/10. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1904/1904** (178 fichiers) · `npm run verify` vert · build 12,61 s / 2 663,39 kB (gzip 757,04) · `audit:dead` **1025 / 881 / 105 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **111 / 107 / 4**. |
| Reste | la corbeille ne se **purge** pas (une version retirée y reste indéfiniment) · une version retirée **avant** ce lot n'est pas restaurée (le journal seul en garde la trace, c'est dit) · restaurer ne recalcule pas les déclarations déjà générées · rien n'empêche deux entrées de corbeille pour un même code à la même date (la restauration, elle, les refuse une à une). |

## P190 — Un test n'attend pas au hasard : il attend la file (PR #206)
| Point | Détail |
|---|---|
| Symptôme | Dette de test révélée par la P189 : `verify` a échoué en CI (1m39s) puis est repassé à la relance (1m11s) sans qu'une ligne change. Cause : la file de mutations est asynchrone et les tests dormaient — `await new Promise((r) => setTimeout(r, 150))`, `sleep(120)`, `flush()` à 80 ms. **67** attentes par délai dans **49** fichiers (0 à 180 ms) ; durée des tests **67,84 s**. Un pari : faux sur un runner plus lent, payé 67 fois sur tous les autres. |
| Décision | **Un test n'attend pas au hasard : il attend la file.** `attendreMutations()` rend la file observable (tout ce qui est en attente au moment de l'appel est appliqué au retour) ; les 49 fichiers passent par lui ; une garde statique refuse le retour du pari (aucun `setTimeout` dans les tests, toute attente nommée doit appeler `attendreMutations`). Le plafond d'exports de test seul devient **98 + le nombre de règles nommées** : le seul chemin pour le dépasser est de justifier une règle. |
| Livré | `src/lib/store.ts` (`attendreMutations`) · 49 fichiers de `src/lib/__tests__` (attentes par la file) · `src/lib/__tests__/attenteFile.test.ts` (6 tests) · `src/lib/__tests__/exportsMorts.test.ts` (règle nommée + plafond dérivé). |
| Mesures | attentes par délai : **67 → 0** · durée des tests : **67,84 s → 19,42 s** (1 904 → 1 910 tests) · mutation appliquée au retour de l'attente (garanti) · deux mutations en file, un seul `await` → les deux appliquées · mutation qui échoue → la suivante passe · exports de test seul **105 → 106**, plafond dérivé **98 + 8 règles = 106**. |
| Gardes | `attendreMutations` rendu immédiat (`Promise.resolve()`) → **2 rouges** · `setTimeout` réintroduit dans `pays.test.ts` → **3 rouges** · restauré → 6/6. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1910/1910** (179 fichiers) · `npm run verify` vert · build 12,18 s / 2 663,39 kB (gzip 757,04) · `audit:dead` **1026 / 881 / 106 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **111 / 107 / 4**. |
| Reste | `attendreMutations` n'attend que la file **du magasin** : une écriture hors `mutate` (aucune aujourd'hui, cf. P187) n'est pas couverte · les tests qui attendent un `storage` event gardent leur propre mécanisme · la CI reste mono-OS, mono-Node (P164) et ne bloque pas la fusion. |

## P191 — Un code partiel dit ce qui reste ouvert (PR #207)
| Point | Détail |
|---|---|
| Symptôme | Reste nommé par la P186 : le groupe d'un code partiel affichait un badge « partiel 40000 » — le montant **lettré** sous un mot qui se lit aussi « reste à lettrer », sans le total des lignes ni le reste ouvert ; et la fenêtre « Retirer un montant » s'ouvrait vide, sans dire la borne (« on ne retire pas plus qu'il n'y a »). |
| Décision | **Un badge de lettrage dit trois nombres — lettré, total, reste — et propose ce que la ligne porte.** `resteDuCode` lit les trois (reste jamais négatif, montants arrondis, un code qui ne lettre rien n'est pas « partiel »), `phraseResteDuCode` les met en phrase, et la fenêtre de retrait s'ouvre avec le montant porté par la ligne et la borne dite. |
| Livré | `src/lib/lettrageReste.ts` (`resteDuCode`, `phraseResteDuCode`) · `src/pages/Accounting.tsx` (badge à trois nombres, montant proposé, borne affichée) · `src/lib/__tests__/lettrageReste.test.ts` (11 tests). |
| Mesures | tout lettré → phrase `null` · 60 000 sur 100 000 → « partiel : 60000 FCFA lettrés sur 100000 · 40000 encore ouverts » · 3 lignes (60 000 + 40 000 + 5 000) → lettré 105 000 · total 150 000 · reste 45 000 · ligne lettrée sans `letteredAmount` → compte pour son total · montant déclaré = total → ligne entière · code sans lettrage → `partiel: false` · montants non entiers → entiers et `lettre + reste = total` · code vide → `{0,0,0,false,0}`. |
| Gardes | `partiel` réduit à `reste > 0` → **1 rouge** · chaque ligne comptée comme lettrée en entier → **3 rouges** · restauré → 11/11. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1921/1921** (180 fichiers) · `npm run verify` vert · build 12,37 s / 2 663,71 kB (gzip 757,15) · `audit:dead` **1028 / 883 / 106 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **111 / 107 / 4**. |
| Reste | le reste du code est dit **en montant**, pas ligne à ligne dans le badge (la liste du dessous le fait) · rien ne propose de **lettrer** le reste (c'est le geste de la P150, à la sélection) · un code dont toutes les lignes sont partiellement lettrées affiche un reste sans dire combien de lignes le portent. |

## P192 — La CI garde la preuve de son échec (PR #207, avec la P191)
| Point | Détail |
| Symptôme | Deux lots de suite (P189, P191), `verify` est passé rouge en CI puis vert à la relance **sans qu'une ligne change** — et **aucun journal n'était lisible** (`gh run view --log-failed` et l'API des jobs rendent `EOF`). Deux fois, la question « pourquoi ? » est restée sans réponse. Cause probable et mesurable : le délai par défaut de Vitest est **5 s par test**, insuffisant sur un runner partagé pour un test qui lit 181 fichiers ou lance un script Node. |
| Cause nommée | L'annotation du check (pas le journal, illisible) : `auditsEchouent.test.ts:60 — Error: Test timed out in 5000ms`. Ce test lance **trois scripts Node** sur le dépôt réel : le délai par défaut de 5 s le condamnait au hasard selon la charge. La suspicion de la P192 est donc **prouvée**, et le remède (20 s) est le bon. |
| Décision | **Une CI qui échoue doit pouvoir dire pourquoi — sinon on ne corrige que le symptôme.** La sortie de `verify` est recopiée dans `verify.log` (`set -o pipefail`, sinon le code de sortie serait celui de `tee`), l'échec dépose un artefact lisible, le job est borné à 15 min, et le délai d'un test passe à **20 s**. Une garde tient les cinq points. |
| Livré | `.github/workflows/verify.yml` (`tee verify.log`, `pipefail`, artefact, `timeout-minutes`) · `vite.config.ts` (`testTimeout`/`hookTimeout` 20 s) · `src/lib/__tests__/preuveCi.test.ts` (5 tests) · `src/lib/__tests__/chaineDeVerification.test.ts` (la garde P164 accepte la commande recopiée). |
| Mesures | artefact retiré → **1 rouge** · délai ramené à 5 s → **1 rouge** · restauré → 5/5 (et 9/9 avec la garde P164) · suite **1 926 tests / 181 fichiers**. |
| Gardes | l'absence d'`upload-artifact` fait échouer `preuveCi` · un `tee` sans `pipefail` fait échouer `preuveCi` · un `testTimeout` hors [10 s, 60 s] fait échouer `preuveCi`. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1926/1926** (181 fichiers) · `npm run verify` vert · build 13,71 s / 2 663,71 kB (gzip 757,15) · `audit:dead` **1028 / 883 / 106 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **111 / 107 / 4**. |
| Reste | **la fusion n'est pas techniquement bloquée** : la protection de branche exige un droit d'administration que l'intégration n'a pas (`403 Resource not accessible by integration`) — le contrôle reste humain · CI mono-OS / mono-Node (P164) · pas de couverture mesurée (P155) · l'artefact ne dit pas encore **quel** maillon a cassé (la sortie brute le fait, ligne à ligne). |

## P193 — Une corbeille ne grossit pas sans fin (PR #208)
| Point | Détail |
|---|---|
| Symptôme | Reste nommé par la P189 : la corbeille gardait les versions retirées **sans sortie** — `taxRuleTrash` ne faisait que croître. Un registre qui garde tout pour toujours n'a pas de corbeille, il a une seconde archive, et le mot « oublié » n'était plus possible dans le produit. |
| Décision | **Une version retirée peut être oubliée — après un trimestre, avec son motif, et le journal garde ce qui disparaît.** `verdictOubli` refuse une entrée inconnue, un motif court et une entrée trop récente (en donnant les jours écoulés et la date d'oublisabilité) ; `JOURS_AVANT_OUBLI = 90` ; `oublierVersionRegle` retire l'entrée et trace `TAX_RULE_FORGET` avec code, date d'effet, taux, motif du retrait et motif de l'oubli ; la corbeille affiche l'échéance et un bouton **Oublier**. |
| Défaut trouvé en écrivant les tests | `phraseOubli` levait `RangeError: Invalid time value` sur une date de retrait illisible — et l'écran rend ce badge pour **chaque** entrée : une seule date abîmée cassait l'écran d'administration. Elle dit désormais « date de retrait illisible — oubliable après vérification », et le verdict refuse l'oubli. |
| Livré | `src/lib/corbeilleRegles.ts` (`JOURS_AVANT_OUBLI`, `joursEnCorbeille`, `phraseOubli`, `verdictOubli`, `phraseOubliTrace`) · `src/lib/actions.ts` (`oublierVersionRegle`) · `src/lib/auditLibelles.ts` (`TAX_RULE_FORGET`) · `src/pages/AdminPages.tsx` (échéance, bouton, modale) · `src/lib/__tests__/oubliVersion.test.ts` (8 tests). |
| Mesures | 3 jours → « depuis 3 jour(s) — … qu'après 90 jours (oubliable à partir du …) » · 89 jours → refus · **90 jours → accepté** · motif `"ab"` → refus · entrée inconnue → refus · oubli accepté → entrée retirée, registre inchangé, trace « TVA — version du 2027-01-01 (20 %) oubliée de la corbeille (retirée le …, motif du retrait : doublon de date d'effet) — motif de l'oubli : retrait confirmé » · oubli refusé → ni corbeille, ni registre, ni journal, **0** trace · oublier deux fois → refus · date illisible → phrase dédiée, aucun `Invalid time value`. |
| Gardes | contrôle du délai neutralisé → **2 rouges** · `splice` de l'entrée retiré → **2 rouges** · restauré → 8/8. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1934/1934** (182 fichiers) · `npm run verify` vert · build 10,29 s / 2 666,85 kB (gzip 757,87) · `audit:dead` **1032 / 887 / 106 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **112 / 108 / 4**. |
| Reste | l'oubli n'est **pas** réversible (c'est le but), et rien ne dit combien d'entrées ont été oubliées sinon le journal · le délai de 90 jours est une décision produit, non un texte fiscal · aucune alerte « la corbeille approche de sa limite » (elle n'en a pas : c'est le trimestre qui la vide) · rien ne purge automatiquement : l'oubli reste un geste humain. |

## P194 — Une langue se choisit, et un libellé se dit (PR #209)
| Point | Détail |
|---|---|
| Symptôme | Promesse 2, reste nommé depuis la P1 : le produit n'existait qu'en français — non par décision, mais **par accident**. Mesure : **≈ 1 324** littéraux de texte en dur dans `src/pages/*.tsx`, **34** libellés de navigation en dur, aucun mécanisme de traduction, aucune préférence de langue gardée. |
| Décision | **Une langue se choisit, et un libellé se dit — jamais depuis une clé.** Catalogue typé (`FR` est la référence, `Cle` en découle, `EN` est un `Record<Cle, string>` : une clé oubliée est une erreur de compilation), `t(cle, langue)` avec repli français, langue gardée dans le dossier (`preferences.langue`, DB_VERSION 10), navigation portant des **clés**, sélecteur FR/EN à l'écran. |
| Portée dite | La navigation (sections et 34 entrées des trois espaces) et le menu utilisateur. Les **≈ 1 300 chaînes des écrans restent en français** : le produit est « navigable en deux langues », pas « traduit » — la promesse 2 reste ouverte, et c'est écrit. |
| Livré | `src/lib/i18n.ts` (`Langue`, `LANGUES`, `NOM_LANGUE`, `CATALOGUE`, `Cle`, `langueDepuis`, `t`) · `src/lib/types.ts` / `store.ts` / `seed.ts` (`preferences.langue`, DB_VERSION 10, migration, défaut fr) · `src/lib/actions.ts` (`setLangue`) · `scripts/audit-trace.mjs` (exemption motivée, **5** constats) · `src/components/AppLayout.tsx` (nav par clés, titres, sélecteur) · `src/lib/__tests__/basculeLangue.test.ts` (11 tests). |
| Mesures | parité fr/en exacte, aucune valeur vide · aucune valeur ressemblant à une clé · « Tableau de bord » / « Dashboard » / « Sign out » · `langueDepuis("de")` → `fr` · `t(cle, "xx")` → français · `setLangue("en")` persiste avec **0** trace · `setLangue("klingon")` → `fr` sans écriture · choisir la langue déjà en place ne touche pas l'état · `AppLayout.tsx` sans aucun `label: "…"`, **34** clés toutes au catalogue. |
| Gardes | repli de `t` (« toute langue ≠ fr → anglais ») → **1 rouge** · trace d'audit ajoutée à `setLangue` → **1 rouge** · restauré → 11/11. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1945/1945** (183 fichiers) · `npm run verify` vert · build 10,32 s / 2 670,90 kB (gzip 759,25) · `audit:dead` **1040 / 894 / 107 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **113 / 108 / 5**. |
| Reste | **≈ 1 300 chaînes d'écrans** à passer au catalogue, écran par écran · les messages d'erreur des actions (`actions.ts`) restent en français · le format des dates et des montants (`formatDate`, `fcfa`) est monolingue · aucune autre langue que fr/en (pas d'arabe, pas de langues locales) · la langue est par **dossier**, pas par utilisateur · les libellés d'audit (`auditLibelles.ts`) ne sont pas traduits. |

## P195 — Le journal se lit dans la langue choisie, la base garde ses codes (PR #210)
| Point | Détail |
|---|---|
| Symptôme | Suite de la P194 : la navigation parle deux langues, mais le journal d'audit — l'écran le plus lu par un comptable — restait français. Mesure : **106** actions et **41** entités traduites, **une seule** langue ; un lecteur anglophone lisait « Ajustement de stock », « Ligne d'écriture ». |
| Décision | **Le journal se lit dans la langue choisie ; la base garde ses codes machine.** Deux tables anglaises typées (`Record<CodeAction, string>`, `Record<CodeEntite, string>` : une action sans traduction ne compile pas), `libelleActionAudit(action, langue = "fr")` et `libelleEntiteAudit(entity, langue = "fr")`, code inconnu rendu tel quel dans les deux langues, écran et recherche bilingues (taper « lettrage » ou « lettering » trouve la même ligne). |
| Garde de traduction | Une égalité fr/en ne prouve rien (« Mission », « Note ») : ce qui trahit une copie, c'est **le français dans l'anglais**. La garde refuse accents, élisions et articles (`[éèêëàâçùûôîïœ]`, `d'`, `l'`, `une`, `des`, `du`, `au(x)`, `d'un`, `d'une`) et vérifie la parité des codes en lisant le source. |
| Livré | `src/lib/auditLibelles.ts` (`ACTIONS_EN`, `ENTITES_EN`, signatures) · `src/pages/AdminPages.tsx` (journal et fil d'activité, recherche bilingue) · `src/lib/__tests__/libelleAuditBilingue.test.ts` (7 tests) · `src/lib/__tests__/auditLibelles.test.ts` (garde de source P162 adaptée). |
| Mesures | « Ajustement de stock » / « Stock adjustment » · « Ligne d'écriture » / « Entry line » · « Withdrawn version forgotten (trash) » · code inconnu rendu tel quel · langue inconnue → français · **106** actions et **41** entités à parité. |
| Gardes | un libellé anglais laissé en français → **1 rouge** · `libelleActionAudit` ignorant la langue → **2 rouges** · restauré → 7/7. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1952/1952** (184 fichiers) · `npm run verify` vert · build 9,71 s / 2 676,27 kB (gzip 760,71) · `audit:dead` **1040 / 894 / 107 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **113 / 108 / 5**. |
| Reste | **≈ 1 300 chaînes d'écrans** encore françaises (reste P194) · les messages d'erreur d'`actions.ts` et les textes `after` du journal sont écrits en français au moment du geste — un journal ne réécrit pas son passé · dates et montants monolingues · fr/en seulement. |

## P196 — Un écran entier parle deux langues : le portail client (PR #211)
| Point | Détail |
|---|---|
| Symptôme | Après P194 (mécanique) et P195 (journal), le catalogue n'avait qu'un consommateur. Mesure dans `src/pages/Portal.tsx` : **41** caractères accentués hors commentaires, **57** phrases françaises en dur, **5** vides monolingues, et un `<Button> aria-label="…"` écrit **dans** le texte du bouton — étiquette affichée, bouton sans nom accessible. |
| Décision | **Un écran se traduit en entier, ou il ne se traduit pas.** Traduire la moitié d'un écran produit le pire des deux mondes. |
| Livré | 52 clés `portail.*` (FR/EN) dans `i18n.ts` · `Portal.tsx` : cinq écrans localisés, reformatés (lignes de 1 400–3 300 caractères), `aria-label` réparé en attribut · `videPortail.ts` : `langue: Langue = "fr"` sur les cinq vides · étiquettes de statut de facture en clés · `portailBilingue.test.ts` (12 tests) · gardes P121 de `videPortail.test.ts` adaptées. |
| Gardes | phrase française remise en dur → **2 rouges** · anglais laissé en français → **1 rouge** · `aria-label` dans le texte → **2 rouges** · clé retirée du catalogue → **ne compile pas** (`TS2345`) · restauré → 12/12. |
| Thermomètre | Accents hors commentaires : `Portal.tsx` **41 → 0** ; reste **2 411** sur 19 fichiers d'écrans (`Accounting` 443, `Liasse` 375, `Tax` 349…). Grossier par construction (41 des 57 phrases), d'où la liste des phrases sans accent dans la garde. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1964/1964** (185 fichiers) · `npm run verify` vert · build 18,58 s / 2 682,51 kB (gzip 762,76) · `audit:dead` **1040 / 894 / 107 / 0 / 0** · `audit:aria` **0** (259 contrôles, 324 boutons) · `audit:tables` **0** · `audit:trace` **113 / 108 / 5**. |
| Reste | 19 fichiers d'écrans (2 411 accents) · libellés de données du portail (`STATUS_LABELS`, `r.category`, `r.docType`, `d.status`, `f.plan`) : lot de données, pas d'écran · textes `after` du journal et messages d'erreur d'`actions.ts` (reste P195) · dates et montants monolingues · fr/en seulement. |

## P197 — Un deuxième écran entier, et la langue qui cesse d'être recopiée (PR #212)
| Point | Détail |
|---|---|
| Symptôme | P196 avait laissé une fonction locale `texteur(langue)` dans `Portal.tsx` ; un deuxième écran allait la copier. Mesure dans `Settings.tsx` : **82** caractères accentués hors commentaires, **95** phrases françaises en dur, et l'offre commerciale écrite dans la constante `PLANS` (`features: ["3 utilisateurs", "Clients illimités", …]`) — un client anglophone lisait « 3 utilisateurs » sous un bouton « Choose ». |
| Décision | **La langue se lit à un seul endroit, sinon elle se recopie.** |
| Livré | `texteur()` exporté par `i18n.ts` (le portail l'importe) · 95 clés (`parametres.*` 70, `facturation.*` 25) · `Settings.tsx` : Paramètres (profil, sécurité, organisation, données), Facturation (abonnement, plans, factures), politique de tiers et `SecurityPanel` localisés et reformatés · `PLANS` typé en clés (`nom: Cle`, `features: Cle[]`) · `parametresBilingues.test.ts` (10 tests). |
| Gardes | `title="Factures"` remis en dur → **2 rouges** · `facturation.planEssai` = « Essai » en anglais → **1 rouge** · `texteur` recopié dans un écran → **1 rouge** · clé retirée du catalogue → **ne compile pas** (`TS2345`) · restauré → 10/10. |
| Thermomètre | Accents hors commentaires : `Settings.tsx` **82 → 0** ; reste **2 642** sur 32 fichiers pages+composants (`Accounting` 443, `Liasse` 375, `Tax` 349…). |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1974/1974** (186 fichiers) · `npm run verify` vert · build 15,88 s / 2 693,15 kB (gzip 765,33) · `audit:dead` **1042 / 896 / 107 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **113 / 108 / 5**. |
| Reste | 32 fichiers d'écrans (2 642 accents) · libellés de données (`ROLE_LABELS`, plans en base, statuts) · messages d'erreur d'`actions.ts` (lus par `r.error`) · dates et montants monolingues · fr/en seulement. |

## P198 — Un troisième écran, et les phrases qui venaient d'ailleurs (PR #213)
| Point | Détail |
|---|---|
| Symptôme | P196/P197 avaient traduit les libellés **écrits dans l'écran**. Mesure dans `Missions.tsx` : **26** accents hors commentaires, **43** phrases, et surtout des phrases qui n'étaient pas dans le fichier — trois bibliothèques (`videMissions.ts` : les deux vides et `libelleDossier` ; `rattachementTache.ts` : résumé des tâches, écart de progression, retard ; `statutTache.ts` : les trois états) rendaient du français quel que soit le lecteur. Deux codes machine s'affichaient tels quels : la priorité (`medium`) et le type de mission. |
| Décision | **Une phrase se traduit là où elle est écrite, pas là où elle s'affiche.** Traduire l'écran seul aurait rendu un mélange. |
| Livré | 43 clés `missions.*` · `langue: Langue = "fr"` sur les trois bibliothèques (aucun appelant existant ne change) · `PRIORITE` et `TYPE_MISSION` en tables typées, code inconnu rendu tel quel · `libelleStatutTache(statut, langue)` pour l'écran, `phraseStatutTache` (trace d'audit) laissé en français, `TASK_STATUS_LABELS` **dés-exporté** · `missionsBilingues.test.ts` (15 tests, dont le plafond) · 9 gardes de source P117→P173 mises à jour. |
| Plafond | La mesure d'accents devient un **plafond qui ne baisse qu'à la baisse** : `PLAFOND = 2619` (2 642 avant le lot). Ajouter du français dans un autre écran fait échouer un test. |
| Gardes | `title="Nouvelle mission"` en dur → **2 rouges** · anglais laissé en français → **1 rouge** · `phraseRetard` ignorant la langue → **1 rouge** · phrase française ajoutée dans un autre écran → **1 rouge** (2621 > 2619) · clé retirée → **ne compile pas** (`TS2345`) · restauré → 15/15. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **1989/1989** (187 fichiers) · `npm run verify` vert · build 14,75 s / 2 698,50 kB (gzip 766,91) · `audit:dead` **1042 / 896 / 107 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **113 / 108 / 5**. |
| Reste | 32 fichiers d'écrans (2 619 accents) · libellés de données (`StatusBadge`, `ROLE_LABELS`, types stockés) · **messages d'erreur d'`actions.ts`** (142 sites, le plus rentable) · dates et montants monolingues · fr/en seulement. |

## P199 — Les libellés de données parlent la langue du dossier (PR #214)
| Point | Détail |
|---|---|
| Symptôme | P196–P198 avaient traduit les mots **écrits dans les écrans** ; restaient ceux que les écrans ne portent pas. Mesure : `ui.tsx` gardait **25** statuts (code → couleur → libellé français, lus par `StatusBadge` dans six écrans), `permissions.ts` **13** rôles, `clientCatalog.ts` **6** états de demande — une seule langue. Pire, le portail lisait `STATUS_LABELS[req.status]?.label` : un état inconnu rendait un **badge vide**, qui ne disait même pas le code. |
| Décision | **La couleur est une présentation ; le mot est une donnée.** |
| Livré | `libellesStatut.ts` (25 codes × 2 langues, repli sur le code) · `ui.tsx` : `STATUS_TONES` seulement, `StatusBadge({ status, langue })` · `libelleRole` et table française non exportée · `STATUS_TONES` + `libelleStatutDemande` dans `clientCatalog` · Portal, Requests, Settings, AdminPages, Missions, AppLayout passent la langue · `libellesDonnees.test.ts` (12 tests). |
| Gardes | `validated` traduit « Validée » en anglais → **2 rouges** · code retiré de `STATUS_TONES` → **1 rouge** (les deux listes divergent) · code inconnu rendu vide → **1 rouge** · rôle sans traduction → **ne compile pas** (`TS2741`) · restauré → 12/12. |
| Plafond | 2 619 → **2 603** : les étiquettes quittent `ui.tsx`. La règle du plafond ne change pas — il ne se met à jour qu'à la baisse. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **2001/2001** (188 fichiers) · `npm run verify` vert · build 13,30 s / 2 699,65 kB (gzip 767,41) · `audit:dead` **1047 / 901 / 107 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **113 / 108 / 5**. |
| Reste | 32 fichiers d'écrans (2 603 accents) · types stockés, priorités, catégories de documents (lot de données) · **messages d'erreur d'`actions.ts`** (142 sites) · dates et montants monolingues · fr/en seulement. |

## P200 — Un refus se dit dans la langue du dossier (PR #215)
| Point | Détail |
|---|---|
| Symptôme | Dernière source de français du produit : `actions.ts`. Mesure : **142** sites `error:` — **98** littéraux, **30** modèles, **14** relais — et **459** accents hors commentaires. Un cabinet anglophone lisait « Exercice hors bornes (1990-2100). » au milieu d'un écran anglais, et traduire l'écran n'y changeait rien : le mot naissait dans l'action. |
| Décision | **Un refus est prononcé, pas enregistré : il se dit maintenant, dans la langue de maintenant.** Différence assumée avec la trace d'audit (P195), qui garde le mot de son geste. |
| Livré | `refusAction.ts` : **85 codes** × 2 langues, places `{compte}`, place non fournie laissée **visible**, code inconnu rendu tel quel, langue lue dans le dossier · `actions.ts` : **128** appels `messageRefus(...)`, **0** littéral de refus · `refusBilingues.test.ts` (13 tests). |
| Ce qui reste français | la **trace d'audit** (112 appels, enregistrée), les **notifications** (3, stockées), les **rapports d'import** (compte rendu d'une date), les **relais** d'autres modules (14). Nommé et mesuré : accents hors commentaires 459 → **294**. |
| Gardes | `error: "Dossier manquant."` remis en dur → **2 rouges** · anglais laissé en français → **2 rouges** · place perdue dans la traduction → **3 rouges** · langue du dossier ignorée → **4 rouges** · restauré → 13/13. La garde exige aussi que **chaque code soit prononcé** : un code traduit que personne n'emploie est une promesse vide. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **2014/2014** (189 fichiers) · `npm run verify` vert · build 14,73 s / 2 708,92 kB (gzip 770,84) · `audit:dead` **1048 / 902 / 107 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **113 / 108 / 5**. |
| Reste | 32 fichiers d'écrans (plafond 2 603) · libellés de données restants (types stockés, priorités, catégories) · messages d'erreur des modules frères · dates et montants monolingues · fr/en seulement. |

## P201 — Les modules frères parlent aussi la langue du dossier (PR #216)
| Point | Détail |
|---|---|
| Symptôme | P200 avait retiré les refus d'`actions.ts` ; les **modules de calcul** refusaient toujours en français. Mesure : **30** refus dans `periods` (11), `corbeilleRegles` (7), `registreParCode` (4), `versionsRegle` (4), `delettragePartiel` (3), `thirdParties` (3) — plus **8** phrases d'écran (`phraseOubli`, `phraseEntree`, `phraseGroupe`, `phraseDoublons`, `libelleVersion`) et un mois français dans un écran anglais (« janvier 2026 »). |
| Décision | **Un module de calcul ne compose pas de phrases seul : il rend un code, et le mois se dit dans la langue du refus.** |
| Livré | `refusAction.ts` **85 → 137 codes** (dont `OUBLI_A_PARTIR`, `REGISTRE_EN_VIGUEUR`, `ANOMALIE_*`, `ASSIGNATION_*`, `VERSION_SANS_DATE_LIBELLE` et deux helpers de composition) · `MONTHS_EN`, `monthLabel(iso, langue)`, `describeFiscalYears(years, langue)` · `langueDuDossier()` **déplacée dans `i18n`** et branchée par `store` (`brancherLangueDossier`), parce qu'importer `store` depuis la table fermait le cycle `store → periods → refusAction → store` (`ReferenceError: NOW`, **67** fichiers rouges) · dernier littéral oublié par P200 (`error: "Période clôturée."`) passé à la table · `refusModules.test.ts` (13 tests) · `refusBilingues.test.ts` : plancher à 85 au lieu d'une égalité, « prononcé » élargi aux six modules. |
| Ce qui reste français | `phraseDelettragePartiel` et `phraseOubliTrace` (écrites **au journal**, P195) · `MONTHS` (données) : accents hors commentaires 38 → **8** dans les six modules. |
| Gardes | `monthLabel` ignorant la langue → **1 rouge** · `tiers inconnu du dossier` remis en dur → **1 rouge** · `OUBLI_POSSIBLE` remis en français → **1 rouge** · `langueDuDossier` toujours `fr` → **7 rouges** · restauré → 13/13. Deux gardes de source nouvelles : aucun `error:` littéral dans les six modules, et la table **n'importe pas** `store`. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **2027/2027** (190 fichiers) · `npm run verify` vert · build 13,79 s / 2 715,72 kB (gzip 773,61) · `audit:dead` **1051 / 905 / 107 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **113 / 108 / 5**. |
| Reste | 32 fichiers d'écrans (plafond 2 603) · modules non couverts (`tax.ts`, `import*.ts`, `liasse*.ts`) à mesurer · libellés de données restants · dates et montants monolingues · fr/en seulement. |

## P202 — Les quatre modules d'opérations parlent la langue du dossier (PR #217)
| Point | Détail |
|---|---|
| Symptôme | `Operations.tsx` porte **quatre** entrées de navigation (Banque, Immobilisations, Stocks, Paie) et **128** accents hors commentaires : titres, libellés de champs, en-têtes de tableaux, vides, mais aussi **4** `aria-label` (« Supprimer l'article X ») et **4** `toast` — du français que l'écran ne montre pas. |
| Décision | **Ce qu'un écran montre se dit dans la langue du dossier ; ce qu'il enregistre garde son mot.** |
| Livré | **135** clés `operations.*` × 2 langues · `remplirPlaces` extraite dans `i18n` (place non fournie **visible**, règle P200 partagée avec `refusAction`) · `texteur(langue)(cle, params?)` — même signature d'appel pour les écrans existants · 4 × `const tr = texteur(db.preferences.langue)` · `operationsBilingues.test.ts` (13 tests) · plafond **2 603 → 2 476**. |
| Ce qui reste français | deux **valeurs par défaut** du formulaire d'article (`Fournitures`, `Lomé`) : des données que l'utilisateur peut changer, pas des phrases d'écran. |
| Gardes | titre remis en dur → **2 rouges** · anglais laissé en français → **1 rouge** · place `{n}` perdue → **3 rouges** · `texteur` sans places → **1 rouge** · phrase ajoutée dans un autre écran (plafond) → **2 rouges** · restauré → 13/13. Garde nouvelle : **les deux langues portent les mêmes places**. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **2040/2040** (191 fichiers) · `npm run verify` vert · build 13,10 s / 2 731,15 kB (gzip 776,77) · `audit:dead` **1053 / 907 / 107 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **113 / 108 / 5**. |
| Reste | 28 fichiers d'écran (plafond 2 476) : `Accounting` 443, `Liasse` 375, `Tax` 349, `Financials` 206 · libellés de données restants · dates et montants monolingues · fr/en seulement. |

## P203 — Les obligations parlent la langue du dossier (PR #218)
| Point | Détail |
|---|---|
| Symptôme | `Obligations.tsx` agrège cinq sources sous trois onglets : **97** accents hors commentaires. Deux défauts de fond : la **catégorie** était un libellé (« Fiscal », « Documentaire »…) qui servait aussi de valeur de filtre dans l'URL (`?categorie=Fiscal`) — la traduire cassait un lien partagé ; et les trois phrases du vide venaient de `videObligations.ts`, en français, quel que soit le lecteur. |
| Décision | **Une catégorie est un code ; un statut est une clé ; un mot s'affiche dans la langue du dossier.** |
| Livré | **84** clés `obligations.*` × 2 langues · `category` = la **source** (`fiscal`, `document`, `declaration`, `payment`, `task`) et table `CATEGORIE` (code inconnu affiché tel quel) · `STATUS_META` porte une `cle: Cle` au lieu d'un `label` · `obligationSortValue(o, key, langue)` : le tri suit le libellé traduit · mois du calendrier et en-têtes de mois via `Intl.DateTimeFormat(en-GB/fr-FR)` · `raisonVideObligations(…, langue = "fr")` avec conjonction par langue · `obligationsBilingues.test.ts` (16 tests) · plafond **2 476 → 2 380**. |
| Ce qui reste français | `Aïd el-Fitr` : un nom propre, identique dans les deux langues (nommé dans le test). |
| Gardes | titre remis en dur → **2 rouges** · `videObligations` ignorant la langue → **3 rouges** · catégorie revenue au libellé `"Fiscal"` → **1 rouge** · phrase ajoutée ailleurs (plafond) → **2 rouges** · restauré → 16/16. Deux gardes de source : plus de `label:` en dur dans les statuts, plus de mois recopié dans l'écran. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **2056/2056** (192 fichiers) · `npm run verify` vert · build 12,11 s / 2 741,45 kB (gzip 778,95) · `audit:dead` **1053 / 907 / 107 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **113 / 108 / 5**. |
| Reste | 27 fichiers d'écran (plafond 2 380) : `Accounting` 443, `Liasse` 375, `Tax` 349, `Financials` 206 · libellés de données restants · dates et montants monolingues · fr/en seulement. |

## P204 — La page publique parle la langue du dossier (PR #219)
| Point | Détail |
|---|---|
| Symptôme | `Landing.tsx` est la seule page vue **avant** connexion : **115** accents hors commentaires, et trois structures qui portaient des mots là où il fallait des clés — huit modules (titre + description), quatre plans (période, description, prestations, action) et cinq noms de pays dont un change de graphie en anglais (« Côte d'Ivoire » → « Ivory Coast »). |
| Décision | **Un mot affiché passe par le catalogue ; une donnée garde sa forme.** |
| Livré | **111** clés `landing.*` × 2 langues · `MODULES`, `PLANS`, `COUNTRIES`, `ATOUTS` typés `Cle` (un module sans traduction ne compile pas) · titre animé découpé selon `mots.length` au lieu de `i < 3` · `fcfaShort(n, langue)` : séparateur `fr-FR` / `en-GB` · `landingBilingue.test.ts` (12 tests) · plafond **2 380 → 2 265**. |
| Ce qui reste en dur | le nom du produit (« FIMAAC ») et le sous-titre « Finance · Management · Accounting » : une marque, pas une phrase. |
| Gardes | titre remis en dur → **1 rouge** · « Petits cabinets » recopié en anglais → **1 rouge** · découpage figé du titre → **1 rouge** · phrase ajoutée ailleurs (plafond) → **1 rouge** · restauré → 12/12. La garde de parité a été **renforcée** : un second filtre nomme les mots français sans accent (`petits`, `utilisateurs`, `jours`, `choisir`…). |
| Vérifications | `tsc --noEmit` 0 · `vitest` **2068/2068** (193 fichiers) · `npm run verify` vert · build 12,83 s / 2 753,14 kB (gzip 780,96) · `audit:dead` **1053 / 907 / 107 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **113 / 108 / 5**. |
| Reste | 26 fichiers d'écran (plafond 2 265) : `Accounting` 443, `Liasse` 375, `Tax` 349, `Financials` 206, `Documents` 119 · formats de date et de montant monolingues · fr/en seulement. |

## P205 — Les composants partagés parlent la langue du dossier (PR #220)
| Point | Détail |
|---|---|
| Symptôme | Huit composants traversent **tous** les écrans — en-tête triable, graphiques, coquille, panneau d'erreur, stockage, amorçage, consultation de compte : **48** accents hors commentaires, plus des phrases **sans accent** que le thermomètre ne voyait pas (« Tout marquer lu », « TOTAUX », « Jnl »). |
| Décision | **Un composant partagé ne choisit pas sa langue : il la lit au rendu.** |
| Livré | **46** clés `commun.*` × 2 langues · `SortableTh` (trois infobulles), `charts` (deux vides), `AppLayout` (démo, notifications, « Tout marquer lu »), `ErrorBoundary` (classe : `langueDuDossier()` au rendu, sans hook), `StorageNotice` (bannière + heure `fr-FR`/`en-GB`), `OnboardingCard`, `AccountInquiry` (titre, badges, en-têtes, totaux, aide et **en-tête CSV**) · `communBilingue.test.ts` (12 tests) · plafond **2 265 → 2 217**. |
| Ce qui reste en dur | le `×` d'un compteur de notifications (nommé dans le test) · `storageMessage()` et les étapes de `onboarding.ts` : des bibliothèques, lot suivant. |
| Gardes | (relevé sur la **suite complète**, 2 080 tests ; corrigé en #221, la première rédaction annonçait 1 et 3 d'après une sortie tronquée) texte remis en dur → **2 rouges** (phrase retirée revenue · clé morte) · « Aucune donnée » remis en dur → **6 rouges** (dont 3 plafonds) · heure figée en `fr-FR` → **1 rouge** · anglais recopié du français → **1 rouge** · restauré → 12/12. Gardes nouvelles : les `aria-label` sont des clés (4 assertions), le panneau d'erreur lit la langue au rendu. |
| Vérifications | `tsc --noEmit` 0 · `vitest` **2080/2080** (194 fichiers) · `npm run verify` vert · build 13,09 s / 2 757,97 kB (gzip 782,11) · `audit:dead` **1053 / 907 / 107 / 0 / 0** · `audit:aria` **0** · `audit:tables` **0** · `audit:trace` **113 / 108 / 5**. |
| Reste | **19** fichiers d'écran non convertis (plafond 2 217 ; corrigé en #221 : la première rédaction recopiait « 26 » de P204 sans retirer les sept composants de ce lot) : `Accounting` 443, `Liasse` 375, `Tax` 349, `Financials` 206, `Documents` 119, `Requests` 112, `LiassePrint` 93, `AdminPages` 81, puis onze fichiers de 71 à 12 · bibliothèques de vides (188 accents) · `storageMessage()` et `onboarding.ts` · formats de date et de montant monolingues · fr/en seulement. |


## P206 — Documents bilingues (PR #222)
| Point | Détail |
|---|---|
| Symptôme | `Documents.tsx` portait 119 accents hors commentaires, en plus des textes sans accent ; les diagnostics et demandes dépendaient aussi de bibliothèques françaises. |
| Livré | 107 clés `documents.*` × 2 · vides, dossiers, mois, modales, statuts, diagnostics, éditeur et demande traduits · bilan de confiance bilingue sans changer ses calculs · identifiants et gestes conservés · plafond 2 217 → 2 098. |
| Restes | Les diagnostics OCR connus sont traduits à l’affichage ; les notes inconnues et détails libres peuvent rester en français, conservés et signalés au lecteur anglophone. `DocumentViewer` et les autres écrans restent à traduire. |
| Gardes | Cinq mutants sur la suite complète : libellé accessible figé, langue du bilan retirée, corps de demande figé et statut recopié : **1 rouge chacun** ; traduction OCR désactivée : **2 rouges**. Le troisième a d'abord survécu ; ses assertions ont été renforcées avant de le rejouer. |
| Vérifications | `npm run verify` vert : TypeScript et audits · **2 096 tests** (196 fichiers) · build 2 777,69 kB (gzip 789,38 kB). Voir `PROMPT_P206_DOCUMENTS_BILINGUES.md`. |

## P207 — Demandes bilingues (PR #223)
| Point | Détail |
|---|---|
| Symptôme | `Requests.tsx` portait 112 accents hors commentaires et des phrases sans accent ; ses cinq onglets et leurs vides ne suivaient pas la langue. |
| Livré | 121 clés `demandes.*` × 2 · états vides et filtres bilingues · statuts clients, catégories et noms accessibles traduits sans changer les codes · montant et temps relatif selon la langue · plafond 2 098 → 1 986. |
| Restes | Noms et lignes de modèles stockés, contenus saisis et erreurs des actions peuvent rester en français ; les autres écrans ne sont pas couverts. |
| Gardes | Quatre mutants sur la suite complète : nom accessible français **5 rouges**, langue du statut client retirée **1**, raison de filtre recopiée **1**, langue du montant retirée **1**. |
| Vérifications | `npm run verify` vert : TypeScript, audits, **2 104 tests** (197 fichiers), build 2 793,73 kB (gzip 792,83 kB). Voir `PROMPT_P207_DEMANDES_BILINGUES.md`. |

## P208 — Présentation de la liasse imprimée bilingue (PR #224)
| Point | Détail |
|---|---|
| Symptôme | `LiassePrint.tsx` portait 93 accents hors commentaires ; ses libellés et les textes des moteurs ne suivaient pas la langue choisie. |
| Livré | 90 clés `liassePrint.*` × 2 · 69 textes connus des moteurs traduits à l'affichage, données inchangées · montants selon la langue · noms accessibles et avertissements traduits · plafond 1 986 → 1 893. |
| Restes | Un libellé dynamique inconnu reste tel quel ; la version anglaise est indicative, sans validation réglementaire. Les autres écrans restent distincts. |
| Gardes | Trois mutants (2 109 tests) : nom accessible figé **1 rouge**, avertissement recopié **2**, langue des lignes retirée **1** ; deux mutants moteurs (2 115 tests) : libellé de zone et détail de contrôle non traduits **1 chacun**. |
| Vérifications | `npm run verify` vert : **2 115 tests** (199 fichiers), build 2 809,77 kB (gzip 798,45 kB) ; voir `PROMPT_P208_LIASSE_IMPRIMEE_BILINGUE.md`. |

## P209 — Visionneuse et pièces jointes bilingues (PR #225)
| Point | Détail |
|---|---|
| Livré | 26 clés × 2 ; catégories, libellés et diagnostics OCR connus traduits au rendu ; temps relatif, mois et unité de taille adaptés ; identifiants, actions et valeurs préservés. |
| Restes | Diagnostics et champs inconnus ou libres conservés ; les autres écrans restent à traduire. Correction P211 : le thermomètre global incluait ce composant ; total après P209 1 848. |
| Gardes | Deux mutants sur la suite complète : diagnostic non traduit **1 rouge**, nom accessible figé **2 rouges** ; restaurés. |
| Vérifications | `npm run verify` vert : **2 118 tests** (200 fichiers), build 2 812,78 kB (gzip 799,80 kB). Voir `PROMPT_P209_VISIONNEUSE_BILINGUE.md`. |

## P210 — Impression bilingue des états financiers (PR #226)
| Point | Détail |
|---|---|
| Livré | 12 nouvelles clés × 2, libellés partagés de la liasse, montants et tableaux accessibles localisés, contrôles connus traduits à l'affichage ; données et calculs inchangés. |
| Restes | Diagnostics inconnus conservés ; la traduction anglaise est indicative. L'interface des états financiers et les autres écrans restent à traduire. Correction P211 : le thermomètre global incluait ce composant ; total après P210 1 808. |
| Gardes | Deux mutants sur 2 121 tests : contrôle non traduit **1 rouge**, nom de tableau figé **1 rouge** ; restaurés. |
| Vérifications | `npm run verify` vert : **2 121 tests** (201 fichiers), build 2 815,08 kB (gzip 799,66 kB). Voir `PROMPT_P210_ETATS_IMPRIMES_BILINGUES.md`. |

## P211 — Écran des états financiers bilingue (PR #227)
| Point | Détail |
|---|---|
| Livré | Quatre onglets `Financials`, 61 clés × 2, libellés de liasse partagés, montants, six ratios et prérequis connus localisés ; calculs, codes, statuts, liens et actions inchangés. |
| Restes | Les écrans Éditions et Conformité du même fichier et les autres pages restent à traduire. Comptes libres, erreurs des actions et prérequis inconnus restent inchangés. |
| Mesure corrigée | P209/P210 incluaient bien les composants au thermomètre : total 1 848 puis 1 808, pas 1 893. Financials 206 → 131 ; plafond 1 893 → **1 733**. Voir `PROMPT_P211_ETATS_FINANCIERS_BILINGUES.md`. |
| Gardes | Trois mutants sur 2 125 tests : étape de clôture figée **5 rouges**, ratio manquant **3**, nombre d'exercices omis **1** ; restaurés. |
| Vérifications | `npm run verify` vert : **2 125 tests** (202 fichiers), build 2 821,77 kB (gzip 801,51 kB). |

## P212 — Aperçu, auxiliaire et échéancier bilingues (PR #228)
| Point | Détail |
|---|---|
| Livré | Trois onglets des éditions, navigation, 37 clés × 2, montants et noms accessibles localisés ; codes, valeurs, dates, fonctions d'export et noms de fichiers inchangés. |
| Restes | Balance âgée et écran FEC non traduits, ainsi que Conformité et autres pages ; données libres et en-têtes des exports préservés. |
| Mesure | Plafond d'accents hors commentaires 1 733 → **1 699**, sans couvrir les chaînes dynamiques. |
| Gardes | Deux mutants sur 2 127 tests : nom accessible figé **5 rouges**, retard non traduit **2 rouges**, restaurés. |
| Vérifications | `npm run verify` vert : **2 127 tests** (203 fichiers), build 2 824,98 kB (gzip 802,14 kB). Voir `PROMPT_P212_EDITIONS_BILINGUES.md`. |

## P213 — Balance âgée bilingue (PR #229)
| Point | Détail |
|---|---|
| Livré | 12 clés × 2, tranches, verdicts et motifs connus localisés ; calculs, seuils, données et export CSV inchangés, français par défaut. |
| Restes | Écran FEC, conformité et nombreux autres écrans restent à traduire ; données libres préservées. |
| Mesure | Plafond d'accents hors commentaires 1 699 → **1 681** ; les chaînes dynamiques ne sont pas mesurées. |
| Gardes | Trois mutants sur 2 132 tests : nom accessible figé **5 rouges**, nombre de lignes omis **1**, compte collectif omis **1** ; restaurés. |
| Vérifications | `npm run verify` vert : **2 132 tests** (204 fichiers), build 2 827,54 kB (gzip 803,12 kB). Voir `PROMPT_P213_BALANCE_AGEE_BILINGUE.md`. |

## P214 — Écran FEC bilingue (PR #230)
| Point | Détail |
|---|---|
| Livré | 24 clés × 2 et 11 contrôles connus traduits à l'affichage ; avertissement bloquant, sélection et tableau accessibles préservés ; fichier et calculs inchangés. |
| Restes | Détails inconnus et fragments de la liste des écritures déséquilibrées préservés ; Conformité et de nombreuses autres pages restent à traduire. |
| Mesure | Plafond d'accents hors commentaires 1 681 → **1 653** ; les chaînes dynamiques ne sont pas mesurées. |
| Gardes | Trois mutants sur 2 136 tests : nom accessible figé **5 rouges**, contrôles non traduits **1**, nombre sans trace omis **1** ; restaurés. |
| Vérifications | `npm run verify` vert : **2 136 tests** (205 fichiers), build 2 834,18 kB (gzip 805,46 kB). Voir `PROMPT_P214_FEC_ECRAN_BILINGUE.md`. |

## P215 — Présentation du centre de conformité bilingue (PR #231)
| Point | Détail |
|---|---|
| Livré | 41 clés × 2, scores, tableaux, actions, statuts et diagnostics croisés connus localisés au rendu ; chiffres, niveaux, liens et données inchangés. |
| Restes | Anomalies et recommandations libres, points fiscaux calculés et diagnostics inconnus conservés ; autres écrans de conformité et pages à traduire. |
| Mesure | Plafond d'accents hors commentaires 1 653 → **1 607** ; chaînes dynamiques non mesurées. |
| Gardes | Trois mutants sur 2 140 tests : nom accessible figé **4 rouges**, contrôle non traduit **1**, nombre de transactions omis **1** ; restaurés. |
| Vérifications | `npm run verify` vert : **2 140 tests** (206 fichiers), build 2 841,33 kB (gzip 807,34 kB). Voir `PROMPT_P215_CONFORMITE_CENTRE_BILINGUE.md`. |

## P216 — Vue d'ensemble de l'administration bilingue
| Point | Détail |
|---|---|
| Livré | 21 clés × 2 pour la vue d'ensemble et le sélecteur de logo partagé ; MRR formaté selon la langue, données et actions préservées. |
| Restes | Autres pages d'administration, autres écrans, dates et contenus libres non couverts. |
| Mesure | Plafond d'accents hors commentaires 1 607 → **1 606**, mesure partielle. |
| Gardes | Deux mutants sur la suite complète : nom du champ de logo figé **2 rouges**, titre figé **2 rouges**, restaurés. |
| Vérifications | `npm run verify` vert : **2 142 tests** (207 fichiers), build 2 843,23 kB (gzip 807,93 kB). Voir `PROMPT_P216_ADMIN_VUE_BILINGUE.md`. |

## P217 — Utilisateurs, annonces et données administration bilingues (PR #233)
| Point | Détail |
|---|---|
| Livré | 49 clés × 2, trois écrans administrateur et noms accessibles des filtres et du tableau. |
| Préservation | Valeurs de filtres et audience, publication, calculs et export JSON inchangés ; données libres et dates non traduites. |
| Restes | Autres pages d'administration et autres écrans de la plateforme. |
| Mesure | Plafond d'accents hors commentaires 1 606 → **1 598**, mesure partielle. |
| Gardes | Trois mutants sur la suite complète : nom de tableau, publication et export figés, **2 rouges chacun**, restaurés. |
| Vérifications | `npm run verify` vert : **2 144 tests** (208 fichiers), build 2 847,81 kB (gzip 808,95 kB). Voir `PROMPT_P217_ADMIN_PAGES_BILINGUES.md`. |

## P218 — Cabinets administration bilingues (PR #234)
| Point | Détail |
|---|---|
| Livré | 43 clés × 2 pour liste, recherche, fiche, portefeuille, abonnement, actions et états vides ; langue facultative avec français par défaut dans les aides. |
| Préservation | Données, codes, filtre, calculs et actions inchangés ; dates au format existant. |
| Restes | Autres pages d'administration et autres écrans de la plateforme. |
| Mesure | Plafond d'accents hors commentaires inchangé à **1 598**, mesure partielle. |
| Gardes | Trois mutants sur la suite complète : nom du tableau figé **2 rouges**, titre figé **2**, recherche omise **3**, restaurés. |
| Vérifications | `npm run verify` vert : **2 147 tests** (209 fichiers), build 2 852,66 kB (gzip 809,93 kB). Voir `PROMPT_P218_ADMIN_CABINETS_BILINGUES.md`. |

## P219 — Tarifs et revenus administration bilingues (PR #235)
| Point | Détail |
|---|---|
| Livré | 22 clés × 2, montants et statuts localisés, descriptions de plans connues traduites au rendu. |
| Préservation | Identifiants, prix, calculs, opérations et catalogue inchangés ; libellés inconnus préservés. |
| Restes | Autres pages d'administration et autres écrans de la plateforme. |
| Mesure | Plafond d'accents hors commentaires inchangé à **1 598**, mesure partielle. |
| Gardes | Trois mutants sur la suite complète : nom de champ figé **2 rouges**, bouton figé **2**, traduction incomplète **1**, restaurés. |
| Vérifications | `npm run verify` vert : **2 150 tests** (210 fichiers), build 2 855,65 kB (gzip 810,71 kB). Voir `PROMPT_P219_ADMIN_TARIFS_BILINGUES.md`. |

## P220 — Journal d'audit administration bilingue (PR #236)
| Point | Détail |
|---|---|
| Livré | 16 clés × 2, noms accessibles, limites de sécurité et trois motifs connus de vérification localisés au rendu. |
| Préservation | Moteur, ordre, filtre, codes et données inchangés ; texte libre et motifs inconnus conservés. |
| Restes | Autres pages d'administration et autres écrans de la plateforme. |
| Mesure | Plafond d'accents hors commentaires 1 598 → **1 566**, mesure partielle. |
| Gardes | Trois mutants sur la suite complète : nom figé **3 rouges**, explication erronée **2**, numéro omis **2**, restaurés. |
| Vérifications | `npm run verify` vert : **2 153 tests** (211 fichiers), build 2 857,91 kB (gzip 811,33 kB). Voir `PROMPT_P220_ADMIN_AUDIT_BILINGUE.md`. |
