# P77 — Un onglet se partage, donc il se met dans l'URL

> Prompt archivé avant exécution, 28/11/2026. Lot P77.

## Le constat

La P68 avait laissé sa limite écrite dans `RESTE_A_FAIRE.md`, point 13 :
« le sous-niveau coûte un clic, **l'onglet actif n'est pas dans l'URL**, ARIA
partiel ». Conséquence concrète : un comptable qui veut montrer « Contrôles de
base » de la Liasse ne peut pas envoyer de lien — son collègue arrive sur
« Génération (mode A) » et doit retrouver le chemin. Pire, un rechargement
(ou le retour arrière du navigateur) jette l'onglet courant : après un import
de balance, un F5 ramène à l'import, pas au résultat. Et les onglets, bien
qu'ayant l'apparence de tels, n'étaient pas des onglets pour un lecteur
d'écran ni pour le clavier (pas de `role="tab"`, flèches inertes).

## La décision

**Un onglet se partage, donc il se met dans l'URL.** Une règle unique et
testable, dans `src/lib/ongletUrl.ts` :

| Fonction | Rôle |
|---|---|
| `lireOnglet(recherche, valides, defaut)` | lit `?onglet=`, **valide** contre la liste des onglets connus ; inconnu ou absent → défaut |
| `ecrireOnglet(onglet, valides, defaut, recherche)` | pose `?onglet=`, **conserve les autres paramètres**, **retire** le paramètre quand c'est le défaut (pas d'URL bruitée), rend `""` quand il n'y a plus rien à écrire |
| `urlAvecOnglet(chemin, recherche, hash, …)` | l'URL complète, chemin et ancre compris, pour un lien copiable |

Les deux écrans à onglets groupés (`Accounting.tsx`, `Liasse.tsx`) passent par
`useSearchParams` + `choisirOnglet(id)` : le clic met à jour l'état **et** le
paramètre d'URL en `replace` (l'historique ne se remplit pas d'un onglet par
clic ; le bouton Retour revient à l'écran précédent, pas à l'onglet précédent).
Les groupes d'onglets sont sortis au niveau module (`GROUPES_ONGLETS`,
`ONGLETS_IDS`, `ONGLET_DEFAUT`) : la liste qui sert à **afficher** est celle qui
sert à **valider l'URL** — une seule source. Le changement d'onglet automatique
après un import (`setTab("coherence")`) passe par `choisirOnglet` : plus aucun
`setTab` nu hors du hook.

Côté accessibilité, `Tabs` devient un vrai jeu d'onglets : `role="tablist"`,
`role="tab"`, `aria-selected`, `tabIndex` roving, flèches gauche/droite,
Début/Fin, et le focus qui **suit** la sélection (sinon le clavier reste sur
l'onglet quitté) ; `GroupedTabs` expose le groupe actif en `role="tabpanel"`
avec son `aria-labelledby`.

## Le garde-fou

`src/lib/__tests__/ongletUrl.test.ts` (6 tests) : lecture valide, onglet
inconnu → défaut, écriture qui conserve `dossier=c1`, défaut **non** écrit et
paramètre retiré au retour au défaut, aller-retour stable sur les quatre
identifiants, URL complète avec ancre. Deux tests de source verrouillent la
migration : les deux pages appellent `lireOnglet`/`ecrireOnglet`/`choisirOnglet`
et déclarent `ONGLETS_IDS`, et `ui.tsx` porte `role="tablist"`, `role="tab"`,
`role="tabpanel"`, `ArrowRight`, `Home`.

Le garde-fou P68 (`densiteEcrans.test.ts`) a joué son rôle : la première
version de P77 avait laissé le tableau d'onglets **en double** (module + JSX) et
le test a immédiatement vu `[4, 3, 3, 4, 3, 3]` au lieu de `[4, 3, 3]`.

## Ce qui n'est pas fait

- `Tabs` non groupé (écrans hors Liasse/Comptabilité) garde son
  `layoutId="tab-bg"` global et n'est pas encore dans l'URL — décision
  identique à appliquer si un écran le demande.
- Pas de DOM de test : le clavier et les rôles sont vérifiés par lecture du
  source, pas par un rendu.
- L'onglet n'est pas conservé quand on quitte l'écran et qu'on y revient : le
  lien profond le fait, pas la navigation interne (assumé — c'est le rôle de
  l'URL, pas d'un état global).
