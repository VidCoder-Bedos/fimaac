/**
 * P114 — Un compte a une adresse.
 *
 * Défaut mesuré avant ce lot : `LedgerView` ouvrait sur `accounts[0]?.code`,
 * c'est-à-dire `1011` sur la démonstration — un compte **sans mouvement** — et
 * affichait « Aucun mouvement », phrase qui ne distingue pas « ce compte est
 * calme » de « vous n'avez rien choisi ». Le compte vivait dans un `useState` :
 * aucun lien n'ouvrait le grand livre d'un compte précis.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { compteParDefaut, videGrandLivre } from "../grandLivreAdresse";
import { mouvementsDuCompte } from "../grandLivreOrdre";
import { seedDatabase } from "../seed";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const demo = () => {
  const db = seedDatabase();
  const codes = db.accounts.filter((a) => a.postable).map((a) => a.code);
  const mouvementes = new Set<string>();
  for (const e of db.entries) {
    if (e.status !== "validated") continue;
    for (const l of e.lines) mouvementes.add(l.accountId);
  }
  return { db, codes, mouvementes };
};

describe("P114 > le compte d'arrivée n'est pas vide", () => {
  it("le défaut d'avant : le premier compte du plan n'a aucun mouvement", () => {
    const { db, codes } = demo();
    expect(codes[0]).toBe("1011");
    expect(mouvementsDuCompte(db.entries, codes[0])).toHaveLength(0);
  });

  it("on ouvre sur le premier compte réellement mouvementé", () => {
    const { db, codes, mouvementes } = demo();
    const defaut = compteParDefaut(codes, mouvementes);
    expect(defaut).toBe("1013");
    expect(mouvementsDuCompte(db.entries, defaut).length).toBeGreaterThan(0);
  });

  it("sans mouvement du tout, on retombe sur le premier compte du plan", () => {
    expect(compteParDefaut(["1011", "1013"], [])).toBe("1011");
    expect(compteParDefaut([], [])).toBe("");
  });

  it("l'ordre du plan est respecté, pas celui des mouvementés", () => {
    expect(compteParDefaut(["1011", "401", "601"], new Set(["601", "401"]))).toBe("401");
  });
});

describe("P114 > le vide dit ce qu'il manque", () => {
  it("rien de choisi : le geste est nommé, pas le constat", () => {
    const v = videGrandLivre("", 0, 990)!;
    expect(v.titre).toBe("Aucun compte choisi");
    expect(v.description).toContain("?compte=401");
    expect(v.description).not.toContain("Aucun mouvement");
  });

  it("plan vide : la cause est le plan, pas l'absence de choix", () => {
    const v = videGrandLivre("", 0, 0)!;
    expect(v.description).toContain("plan de comptes");
  });

  it("un compte choisi mais calme est nommé, et les brouillons sont écartés", () => {
    const v = videGrandLivre("1011", 0, 990)!;
    expect(v.titre).toBe("Le compte 1011 n'a aucun mouvement");
    expect(v.description).toContain("brouillon");
  });

  it("des lignes ne produisent aucune raison", () => {
    expect(videGrandLivre("401", 3, 990)).toBeNull();
  });

  it("sur la démo : le compte 1011 est bien le cas « choisi mais calme »", () => {
    const { db } = demo();
    const lignes = mouvementsDuCompte(db.entries, "1011").length;
    expect(lignes).toBe(0);
    expect(videGrandLivre("1011", lignes, 990)!.titre).toContain("1011");
  });
});

describe("P114 > l'écran passe par ces fonctions (garde de source)", () => {
  const source = lire("src/pages/Accounting.tsx");

  it("le compte vient de l'adresse, plus d'un état local", () => {
    expect(source).toContain('useFiltreUrl("compte"');
    expect(source).not.toContain("useState(accounts[0]?.code");
  });

  it("l'arrivée se fait sur le compte mouvementé", () => {
    expect(source).toContain("const defaut = compteParDefaut(codes, mouvementes);");
  });

  it("le vide du grand livre est piloté par la raison", () => {
    expect(source).toContain("const vide = videGrandLivre(acc, lines.length, codes.length);");
    expect(source).toContain("title={vide?.titre");
    expect(source).toContain("description={vide?.description}");
  });

  it("l'adresse du compte est dite à l'écran", () => {
    expect(source).toContain("adresse ?compte=${acc}");
  });
});
