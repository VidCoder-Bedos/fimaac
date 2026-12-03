#!/usr/bin/env node
// ============================================================================
// FIMAAC — Un contrôle sans nom ne dit rien à personne (P88).
//
// Le registre annonçait « ~199 champs sans `aria-label` ». Mesure faite : le
// chiffre était faux, et de deux façons opposées :
//
//   · la plupart des champs sont nommés **implicitement** — `<Field>` rend un
//     `<label>` qui enveloppe le contrôle (association valide), et les
//     `<label>` des imports de fichiers portent leur texte visible ;
//   · mais un contrôle **hors** de ces deux enveloppes n'a aucun nom : ni pour
//     un lecteur d'écran, ni pour la commande vocale ; un bouton réduit à une
//     icône non plus.
//
// La lecture se fait sur l'**arbre syntaxique** (`typescript`), pas au balayage
// de texte : `onClick={() => …}` contient un `>` qui coupe une balise en deux,
// et un balayage par paires de `<button>` blanchit précisément les boutons
// d'icônes qu'on cherche (constaté sur `EntryEditor`, corbeille de ligne).
//
// Deux exceptions, nommées :
//   · `src/components/ui.tsx` — les primitives elles-mêmes, nommées par le
//     `<Field>` appelant ;
//   · `type="hidden"` — absent de l'arbre d'accessibilité.
//
// Usage : node scripts/audit-aria.mjs [--json]
// ============================================================================
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import ts from "typescript";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith(".tsx")) out.push(p);
  }
  return out;
}

/** Les primitives de formulaire : nommées par le `<Field>` qui les enveloppe. */
const PRIMITIVES = "src/components/ui.tsx";

const CONTROLES = new Set(["input", "select", "textarea", "Input", "Select", "Textarea"]);

// P94 — Ce qui se clique à la souris se clique au clavier.
//
// Un élément **rendu en DOM** qui porte un `onClick` sans `role`, `tabIndex` et
// `onKeyDown` n'existe pas au clavier. Les fonds de modale en sont dispensés
// (`aria-hidden` : ils sont décoratifs, la fermeture passe par Échap), et un
// `onClick` qui ne fait que `stopPropagation` n'active rien.
const ACTIVABLES_NATIFS = new Set(["button", "Button", "a", "input", "select", "textarea", "label", "summary", "option"]);
const RENDUS_EN_DOM = new Set(["div", "td", "tr", "th", "span", "li", "p", "Card"]);
const renduEnDom = (tag) => RENDUS_EN_DOM.has(tag) || tag.startsWith("motion.");

/** Un `onClick` qui n'active rien (stopPropagation/preventDefault seuls). */
const neFaitQueStopper = (valeur) => /^\{?\s*\(?\s*\w+\s*\)?\s*=>\s*\w+\.(stopPropagation|preventDefault)\(\)\s*;?\s*\}?$/.test(valeur || "");

/** `touchesClavier(…)` étalé : rôle, tabulation et clavier viennent de la règle. */
function etaleLaRegleClavier(node) {
  const liste = ts.isJsxElement(node) ? node.openingElement.attributes : node.attributes;
  return liste.properties.some(
    (a) => ts.isJsxSpreadAttribute(a) && a.expression.getText().includes("touchesClavier"),
  );
}
const ENVELOPPES = new Set(["label", "Field"]);

const nomDuTag = (node) => {
  if (node.kind === ts.SyntaxKind.JsxElement) return node.openingElement.tagName?.getText() ?? "";
  if (node.kind === ts.SyntaxKind.JsxSelfClosingElement) return node.tagName?.getText() ?? "";
  return "";
};

const attributs = (node) => {
  const liste = ts.isJsxElement(node) ? node.openingElement.attributes : node.attributes;
  const map = new Map();
  for (const a of liste.properties) {
    if (!ts.isJsxAttribute(a) || !a.name) continue;
    const nom = a.name.getText();
    const valeur = a.initializer ? a.initializer.getText().replace(/^["'{]|["'}]$/g, "") : "true";
    map.set(nom, valeur);
  }
  return map;
};

const nommeParAttribut = (attrs) => attrs.has("aria-label") || attrs.has("aria-labelledby") || attrs.has("title");

/**
 * Le bouton porte-t-il un mot visible (texte, ou valeur interpolée) ?
 *
 * La recherche descend dans les enfants : `<button><span>{c.label}</span></button>`
 * est nommé par son texte, même si le texte est enveloppé.
 */
function boutonNommeParSonContenu(node) {
  if (!ts.isJsxElement(node)) return false;
  // On ne descend que dans les éléments : les attributs d'une icône
  // (`<Trash2 size={14} />`) contiennent des expressions qui n'affichent rien.
  const inspecte = (enfant) => {
    if (ts.isJsxText(enfant)) return /[A-Za-zÀ-ÖØ-öø-ÿ]{2}/.test(enfant.text);
    if (ts.isJsxExpression(enfant)) return Boolean(enfant.expression);
    if (ts.isJsxElement(enfant)) return enfant.children.some(inspecte);
    return false; // élément auto-fermant : une icône, pas un mot
  };
  return node.children.some(inspecte);
}

export function auditerNomsAccessibles(racine = ROOT) {
  const anomalies = [];
  const compte = { controles: 0, boutons: 0, images: 0, cliquables: 0 };

  for (const fichier of walk(join(racine, "src"))) {
    const rel = relative(racine, fichier).replace(/\\/g, "/");
    const src = readFileSync(fichier, "utf8");
    const sf = ts.createSourceFile(fichier, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    // Les `id` reliés par un `htmlFor` du même fichier : le `<label>` nomme alors
    // le contrôle à distance (cas des imports de fichiers, input masqué).
    const ciblesHtmlFor = new Set(
      [...src.matchAll(/htmlFor=["']([^"']+)["']/g)].map((m) => m[1]).concat(
        [...src.matchAll(/htmlFor=\{\s*["']([^"']+)["']\s*\}/g)].map((m) => m[1]),
      ),
    );
    const ligneDe = (node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const pousser = (type, node, extrait) => anomalies.push({ fichier: rel, ligne: ligneDe(node), type, extrait: extrait.replace(/\s+/g, " ").slice(0, 120) });

    const visiter = (node, enveloppes) => {
      const tag = nomDuTag(node);

      if (tag && CONTROLES.has(tag)) {
        compte.controles++;
        const attrs = attributs(node);
        const primitiveDuDepot = rel === PRIMITIVES;
        const cache = attrs.get("type") === "hidden";
        const enveloppe = enveloppes.some((e) => ENVELOPPES.has(e));
        const idRelie = ciblesHtmlFor.has(attrs.get("id") ?? "\u0000");
        if (!primitiveDuDepot && !cache && !enveloppe && !idRelie && !nommeParAttribut(attrs)) {
          pousser("controle", node, node.getText(sf));
        }
      }

      if (tag === "button" || tag === "Button") {
        compte.boutons++;
        if (ts.isJsxElement(node) && !nommeParAttribut(attributs(node)) && !boutonNommeParSonContenu(node)) {
          pousser("bouton", node.openingElement, node.openingElement.getText(sf));
        }
      }

      if (tag === "img") {
        compte.images++;
        if (!attributs(node).has("alt")) pousser("image", node, node.getText(sf));
      }

      // P94 — une activation ne s'offre pas qu'à la souris.
      if (tag && renduEnDom(tag) && !ACTIVABLES_NATIFS.has(tag)) {
        const attrs = attributs(node);
        const onClick = attrs.get("onClick");
        if (onClick !== undefined) {
          compte.cliquables++;
          const decore = attrs.has("aria-hidden");
          const clavier = attrs.has("role") && attrs.has("tabIndex") && attrs.has("onKeyDown");
          if (!decore && !clavier && !neFaitQueStopper(onClick) && !etaleLaRegleClavier(node)) {
            pousser("clavier", ts.isJsxElement(node) ? node.openingElement : node, (ts.isJsxElement(node) ? node.openingElement : node).getText(sf));
          }
        }
      }

      const suivantes = tag && ENVELOPPES.has(tag) ? [...enveloppes, tag] : enveloppes;
      ts.forEachChild(node, (enfant) => visiter(enfant, suivantes));
    };
    visiter(sf, []);
  }

  return { anomalies, compte };
}

export function rapportTexte({ anomalies, compte }) {
  const lignes = [];
  lignes.push(
    `Contrôles examinés : ${compte.controles} · boutons : ${compte.boutons} · images : ${compte.images} · éléments cliquables rendus en DOM : ${compte.cliquables}`,
  );
  lignes.push(`Anomalies (contrôle sans nom, bouton sans nom, élément cliquable hors clavier) : ${anomalies.length}`);
  for (const a of anomalies) lignes.push(`  · ${a.fichier}:${a.ligne} [${a.type}] ${a.extrait}`);
  return lignes.join("\n");
}

/** P155 — `--dir` : auditer un dépôt fabriqué (la sortie en échec se prouve). */
const dossierAudite = () => {
  const i = process.argv.indexOf("--dir");
  return i >= 0 ? resolve(process.argv[i + 1]) : undefined;
};

const direct = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (direct) {
  const audit = auditerNomsAccessibles(dossierAudite());
  if (process.argv.includes("--json")) console.log(JSON.stringify(audit, null, 2));
  else console.log(rapportTexte(audit));
  // P155 — un audit qui ne peut pas échouer n'audite rien : il sort en échec
  // dès la première anomalie, pour que `npm run verify` s'arrête là.
  if (audit.anomalies.length > 0) {
    console.error(`audit:aria — ${audit.anomalies.length} anomalie(s) : nommer ce qui se lit, sinon l'écran est muet.`);
    process.exit(1);
  }
}
