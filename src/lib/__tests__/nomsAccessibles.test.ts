/**
 * P88 — Un contrôle sans nom ne dit rien à personne.
 *
 * Le registre annonçait « ~199 champs sans `aria-label` ». Mesure faite avec un
 * balayage de texte : **faux dans les deux sens**. La plupart des champs sont
 * nommés implicitement (`<Field>` rend un `<label>` qui enveloppe le contrôle,
 * `<label>` des imports de fichiers porte son texte), et un balayage naïf les
 * comptait comme muets ; à l'inverse, un `onClick={() => …}` contient un `>`
 * qui coupe la balise, et une paire `<button>…</button>` mal appariée
 * blanchissait précisément les boutons-icônes cherchés.
 *
 * L'audit lit donc l'**arbre syntaxique**, et le dépôt doit rester à **zéro**
 * anomalie. Les deux exceptions sont nommées dans le script : les primitives de
 * `ui.tsx` (nommées par `Field`) et les contrôles `type="hidden"`.
 */
import { afterAll, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { auditerNomsAccessibles } from "../../../scripts/audit-aria.mjs";

describe("P88 — aucun contrôle muet dans le dépôt", () => {
  const audit = auditerNomsAccessibles(process.cwd());

  it("le balayage voit bien l'application entière", () => {
    // Contrôle négatif : un audit qui ne lirait rien serait vert pour rien.
    expect(audit.compte.controles).toBeGreaterThan(200);
    expect(audit.compte.boutons).toBeGreaterThan(200);
    expect(audit.compte.images).toBeGreaterThan(0);
  });

  it("chaque contrôle et chaque bouton a un nom accessible", () => {
    const liste = audit.anomalies.map((a) => `${a.fichier}:${a.ligne} [${a.type}] ${a.extrait}`);
    expect(liste, `contrôles sans nom (nommer par aria-label, ou envelopper dans <Field>) :\n${liste.join("\n")}`).toEqual([]);
  });
});

describe("P88 — la règle elle-même est vérifiée sur un cas fabriqué", () => {
  const racine = mkdtempSync(join(tmpdir(), "fimaac-aria-"));
  mkdirSync(join(racine, "src", "components"), { recursive: true });

  // Les primitives : exemptées (leur nom vient du `<Field>` appelant).
  // Fichier de primitives : le contenu importe peu, seule la position compte.
  writeFileSync(join(racine, "src", "components", "ui.tsx"), "const Input = () => <input />;\n");

  // Trois façons valides de nommer un contrôle, et un bouton avec du texte.
  writeFileSync(
    join(racine, "src", "Nomme.tsx"),
    `<div>
  <Field label="Montant"><Input value="" /></Field>
  <label>Rechercher<input /></label>
  <label htmlFor="periode">Période</label>
  <select id="periode"><option>2026</option></select>
  <select aria-label="Filtrer par statut"><option>Tout</option></select>
  <button onClick={() => {}}><Icon /> Supprimer</button>
  <button onClick={() => {}} aria-label="Fermer"><X /></button>
</div>
`,
  );

  // Deux oublis réels : un champ nu, un bouton réduit à une icône.
  writeFileSync(
    join(racine, "src", "SansNom.tsx"),
    `<div>
  <input value="" />
  <button onClick={() => {}}><Trash2 size={14} /></button>
</div>
`,
  );

  afterAll(() => rmSync(racine, { recursive: true, force: true }));

  it("ne signale que les vrais oublis", () => {
    const { anomalies } = auditerNomsAccessibles(racine);
    const fiches = anomalies.map((a) => `${a.fichier}:${a.type}`);
    expect(fiches).toEqual(["src/SansNom.tsx:controle", "src/SansNom.tsx:bouton"]);
  });
});
