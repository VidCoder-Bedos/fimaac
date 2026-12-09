/**
 * P106 — Ce qui manque n'est pas ce qui est incertain.
 *
 * Le registre laissait ce reste après la P100 : « la pondération par importance
 * comptable (la date et le montant ne pèsent pas plus que la devise) ». Deux
 * défauts mesurables en découlaient :
 *
 *   · une pièce dont **seul le numéro** a été lu sortait « sur » — « tous les
 *     champs lus le sont sans réserve » — alors que le montant et la date
 *     n'existaient pas : aucun pourcentage ne comble un champ absent ;
 *   · à confiance égale, c'était l'ordre du dictionnaire qui choisissait le
 *     champ nommé, donc une devise à 60 % pouvait masquer un montant à 60 %.
 *
 * Règles verrouillées ici :
 *   · un champ pèse ce que coûte son erreur (décisif 3, important 2, accessoire 1) ;
 *   · la moyenne pondérée est affichée à côté de la moyenne simple ;
 *   · le champ nommé est le plus lourd à confiance égale ;
 *   · une famille décisive absente (montant HT **ou** TTC, date) rend la pièce
 *     `incomplet` — ce n'est plus une question de confiance ;
 *   · la démonstration montre cet état (une pièce dont la ligne du total est coupée).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { bilanConfiance } from "../confiancePiece";
import { seedDatabase } from "../seed";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const champ = (status: string, confidence: number) => ({ status, confidence });
/** Une pièce complète : montant et date présents, tout lisible. */
const complete = (extra: Record<string, { status: string; confidence: number }> = {}, conf = 100) => ({
  date: champ("read", conf),
  ht: champ("read", conf),
  ttc: champ("read", conf),
  numero: champ("read", conf),
  fournisseur: champ("read", conf),
  ...extra,
});

describe("P106 > une confiance pèse ce que coûte le champ", () => {
  it("le défaut d'avant : seul le numéro lu sortait « sur », montant et date absents", () => {
    // Règle de la P100 seule, rejouée : aucune famille décisive n'était exigée.
    const b = bilanConfiance({ numero: champ("read", 100) });
    expect(b.lus).toBe(1);
    // La P106 refuse ce verdict : ce n'est pas « sûr », c'est incomplet.
    expect(b.verdict).toBe("incomplet");
    expect(b.manque).toEqual(["le montant", "la date"]);
    expect(b.phrase).toContain("Il manque le montant et la date");
    expect(b.phrase).toContain("aucun pourcentage ne comble");
  });

  it("HT suffit à couvrir la famille montant — une facture ne porte pas toujours les deux", () => {
    const b = bilanConfiance({ date: champ("read", 100), ht: champ("read", 100) });
    expect(b.manque).toEqual([]);
    expect(b.verdict).toBe("sur");
  });

  it("une date présente mais illisible ne vaut pas une date absente de la lecture", () => {
    const b = bilanConfiance({ ht: champ("read", 100), ttc: champ("read", 100), date: champ("unreadable", 0) });
    expect(b.manque).toEqual(["la date"]);
    expect(b.verdict).toBe("incomplet");
  });

  it("un montant seulement « à confirmer » existe : la pièce est incomplète ? non, à confirmer", () => {
    const b = bilanConfiance({ date: champ("read", 100), ht: champ("uncertain", 40) });
    expect(b.manque).toEqual([]);
    expect(b.verdict).toBe("a_confirmer");
  });

  it("à confiance égale, le champ le plus lourd est nommé (montant avant devise)", () => {
    // La devise vient **en premier** dans l'ordre de lecture : sans départage par
    // poids, c'est elle que l'écran nommerait.
    const b = bilanConfiance({ devise: champ("uncertain", 60), date: champ("read", 100), ht: champ("uncertain", 60), ttc: champ("read", 100) });
    expect(b.plusFaible?.key).toBe("ht"); // 3 (décisif) et non devise (1)
    expect(b.plusFaiblePortee).toBe("decisif");
    expect(b.plusFaiblePoids).toBe(3);
  });

  it("une désignation plus faible reste nommée, mais sa portée dit qu'elle ne coûte qu'un clic", () => {
    const b = bilanConfiance(complete({ designation: champ("uncertain", 50) }));
    expect(b.plusFaible?.key).toBe("designation");
    expect(b.plusFaiblePortee).toBe("accessoire");
    expect(b.phrase).toContain("se corrige d'un clic");
  });

  it("la moyenne pondérée est plus dure qu'une moyenne simple quand le champ faible est décisif", () => {
    const champs = { date: champ("read", 100), ht: champ("uncertain", 40), ttc: champ("read", 100), numero: champ("read", 100), fournisseur: champ("read", 100), designation: champ("read", 100), devise: champ("read", 100) };
    const b = bilanConfiance(champs);
    expect(b.moyenne).toBe(91); // (100×6 + 40) / 7
    expect(b.pondere).toBe(88); // (100×3 + 40×3 + 100×3 + 100×2 + 100×2 + 100 + 100) / 15
    expect(b.pondere!).toBeLessThan(b.moyenne!);
  });

  it("la moyenne pondérée ne s'écarte pas de la moyenne simple quand tous les champs se valent", () => {
    const b = bilanConfiance({ ht: champ("uncertain", 60), ttc: champ("uncertain", 60), date: champ("uncertain", 60) });
    expect(b.pondere).toBe(b.moyenne);
    expect(b.plusFaible?.confidence).toBe(60);
  });

  it("une pièce vide n'a ni pondération ni manque nommé : elle reste `vide`", () => {
    const b = bilanConfiance(undefined);
    expect(b.verdict).toBe("vide");
    expect(b.pondere).toBeNull();
    expect(b.manque).toEqual(["le montant", "la date"]);
    expect(b.phrase).toContain("rien n'est deviné");
  });
});

describe("P106 > la démonstration montre une pièce incomplète", () => {
  const db = seedDatabase();
  const docs = db.documents.filter((d) => d.extraction);

  it("au moins une pièce sort « incomplet », et c'est la ligne du total qui manque", () => {
    const bilans = docs.map((d) => ({ d, b: bilanConfiance(d.extraction!.readability) }));
    const incomplets = bilans.filter(({ b }) => b.verdict === "incomplet");
    expect(incomplets.length).toBeGreaterThan(0);
    const piece = incomplets[0];
    expect(piece.b.manque).toEqual(["le montant"]);
    expect(piece.d.name).toContain("Brico");
    // La date, elle, a bien été lue : le manque est ciblé, pas global.
    expect(piece.b.lus).toBeGreaterThan(0);
    expect(piece.d.extraction!.fields.date).toBeTruthy();
    expect(piece.d.extraction!.fields.ht).toBeUndefined();
  });

  it("aucune pièce de démonstration ne prétend « sur » sans montant ni date", () => {
    for (const d of docs) {
      const b = bilanConfiance(d.extraction!.readability);
      if (b.verdict === "sur") expect(b.manque, d.name).toEqual([]);
    }
  });
});

describe("P106 > l'écran dit ce qui manque", () => {
  const src = lire("src/pages/Documents.tsx");

  it("la carte d'une pièce nomme le manque avant tout pourcentage", () => {
    expect(src).toContain("{bilan.manque.length > 0 && (");
    expect(src).toContain('tr("documents.carte.manque", { champs: bilan.manque.join(langue === "en" ? " and " : " et ") })');
  });

  it("le diagnostic montre la moyenne pondérée quand elle diffère", () => {
    expect(src).toContain("bilanEditor.pondere !== bilanEditor.moyenne");
    expect(src).toContain('tr("documents.editor.pondere", { valeur: bilanEditor.pondere })');
  });

  it("le verdict « incomplet » a sa couleur, distincte de « à confirmer »", () => {
    expect(src).toContain('bilanEditor.verdict === "incomplet" ? "text-rose-700"');
  });
});
