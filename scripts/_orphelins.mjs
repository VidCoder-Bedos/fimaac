import ts from "typescript";
import { readFileSync, writeFileSync } from "node:fs";
const cibles = JSON.parse(readFileSync(process.argv[2], "utf8"));
const ligneDe = (sf, pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
for (const [fichier, noms] of Object.entries(cibles)) {
  let src = readFileSync(fichier, "utf8");
  const kind = fichier.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  for (const nom of noms) {
    const sf = ts.createSourceFile(fichier, src, ts.ScriptTarget.Latest, true, kind);
    let fait = false;
    if (nom.startsWith("__IMPORT_LIGNE_")) {
      const n = Number(nom.replace("__IMPORT_LIGNE_", ""));
      for (const st of sf.statements) if (ts.isImportDeclaration(st) && ligneDe(sf, st.getStart()) === n) {
        src = src.slice(0, st.getFullStart()) + src.slice(st.getEnd()); fait = true; break;
      }
      if (!fait) console.log(`! ${fichier} : import ligne ${n} non trouvé`);
      continue;
    }
    for (const st of sf.statements) {
      if (!ts.isImportDeclaration(st)) continue;
      const nb = st.importClause?.namedBindings;
      if (!nb || !ts.isNamedImports(nb)) continue;
      const i = nb.elements.findIndex((e) => e.name.text === nom);
      if (i < 0) continue;
      if (nb.elements.length === 1 && !st.importClause.name) src = src.slice(0, st.getFullStart()) + src.slice(st.getEnd());
      else {
        const el = nb.elements[i];
        let debut = el.getStart(), fin = el.getEnd();
        while (src[fin] === " ") fin++;
        if (src[fin] === ",") fin++; else if (src[debut - 1] === ",") debut--;
        src = src.slice(0, debut) + src.slice(fin);
      }
      fait = true; break;
    }
    if (fait) continue;
    for (const st of sf.statements) {
      const estVar = ts.isVariableStatement(st);
      const cible = estVar
        ? st.declarationList.declarations.find((d) => ts.isIdentifier(d.name) && d.name.text === nom)
        : st.name && ts.isIdentifier(st.name) && st.name.text === nom ? st : null;
      if (!cible) continue;
      if (estVar && st.declarationList.declarations.length > 1) {
        let fin = cible.getEnd();
        while (src[fin] === "," || src[fin] === " ") fin++;
        src = src.slice(0, cible.getStart()) + src.slice(fin);
      } else {
        let debut = st.getFullStart();
        const trivia = src.slice(debut, st.getStart());
        const coupure = trivia.lastIndexOf("\n\n");
        if (debut === 0) debut = st.getStart();
        else if (coupure >= 0) debut += coupure + 2;
        src = src.slice(0, debut) + src.slice(st.getEnd());
      }
      fait = true; break;
    }
    if (!fait) console.log(`! ${fichier} : ${nom} non retiré`);
  }
  writeFileSync(fichier, src);
}
