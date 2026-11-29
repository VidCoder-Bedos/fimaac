# P82 — L'onglet se partage partout

> Prompt archivé avant exécution, 28/11/2026. Lot P82.

## Le constat

La P77 a mis l'onglet dans l'URL de **deux** écrans (Comptabilité, Liasse) et
laissé sa limite écrite : « `Tabs` non groupé (hors Liasse/Comptabilité) hors
URL et `layoutId` global ». Mesure faite avant d'écrire : **huit** écrans
gardent encore leur onglet dans un `useState` — Conformité (3 onglets),
États financiers (4), Rapports (5), Obligations (3), Portail (3), Demandes (5),
Paramètres (4), Atelier des états (4), Fiscalité (5, seul écran à lire déjà
`?onglet=controles` par un cas particulier codé en dur). Sur ces écrans, un
lien vers un onglet précis est impossible et un rechargement ramène au premier.

## La décision

**La mécanique est écrite une fois : `useOngletUrl(valides, defaut)`.**

| Élément | Rôle |
|---|---|
| `src/lib/useOngletUrl.ts` | lit `?onglet=` (validé contre `valides`, défaut sinon), le réécrit en `replace` sans détruire les autres paramètres |
| pages | déclarent `const ONGLETS: string[] = [...]` et `ONGLETS_DEFAUT` au niveau module, puis `const [tab, choisirOnglet] = useOngletUrl(ONGLETS, ONGLETS_DEFAUT)` |
| gestes programmés | `setTab("x")` devient `choisirOnglet("x")` (Portail ×2, Rapports ×2, Atelier des états ×3) : l'URL suit le code, pas seulement le clic |
| Liasse / Comptabilité | migrés sur le même hook : la copie de la P77 disparaît |
| `Tabs` | `layoutId` de la pilule animée devient **par instance** (`useId`) : elle ne glisse plus d'une barre d'onglets à l'autre |

Fiscalité conserve son comportement : `?onglet=controles` ouvre toujours les
contrôles fiscaux (P56), mais les quatre autres onglets deviennent partageables
au lieu d'un cas particulier codé en dur.

## Le garde-fou

`src/lib/__tests__/ongletPartout.test.ts` (5 tests) :

- les **dix** écrans contiennent `useOngletUrl(`, aucun ne garde
  `onChange={setTab}` ni un identifiant `setTab` ;
- la mécanique n'existe qu'une fois : le hook porte `lireOnglet`,
  `ecrireOnglet` et `{ replace: true }`, et **aucun** écran n'appelle
  `setParams(` ;
- **la liste qui affiche est celle qui valide** : tout identifiant rendu par un
  `tabs={[…]}` / `tabs: […]` est déclaré dans une constante `ONGLETS…`, et le
  défaut de chaque constante existe bien dans sa liste (vérifié sur les huit
  écrans simples) ;
- l'écriture conserve les autres paramètres (`ecrireOnglet(id, valides, defaut,
  recherche)` puis `q.slice(1)`) ;
- `ui.tsx` utilise `useId()` et `layoutId={idPilule}`, et **plus**
  `layoutId="tab-bg"`.

Le garde-fou de la P77 (`ongletUrl.test.ts`) a été **mis à jour**, pas
affaibli : il exige désormais le hook sur la Liasse et la Comptabilité, puisque
les deux fonctions y sont remplacées par un seul appel.

## Ce qui n'est pas fait

- Les onglets internes d'une même page qui ne sont pas des `Tabs` (filtres,
  sous-vues conditionnelles) restent hors URL : c'est une autre décision ;
- pas de DOM de test : le hook n'est vérifié qu'indirectement (ses deux
  fonctions pures sont testées depuis P77, son usage par les écrans ici) ;
- l'URL n'est pas mise à jour par `replaceState` brut mais via
  `useSearchParams`, donc elle passe par le routeur : c'est voulu, mais cela
  interdit un lien profond sans le `#/` du routeur (comportement inchangé).
