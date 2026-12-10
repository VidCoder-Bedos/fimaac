/**
 * P100 — La confiance d'une pièce, c'est son champ le plus faible.
 *
 * La P93 a appris à dire « lu à moitié » (statut `uncertain`, avec son
 * pourcentage). Mais l'écran ne montrait qu'une **moyenne** : neuf champs sûrs
 * et une date à 50 % affichaient « 94 % ». La moyenne excuse exactement le champ
 * qui fait prendre un risque — et dans la liste des pièces, un dossier dont
 * tous les champs étaient seulement « à confirmer » tombait dans la branche
 * « Aucune donnée lisible », alors que ses valeurs étaient bel et bien là.
 *
 * Règles vérifiées ici :
 *   · le verdict d'une pièce est celui de son pire champ, pas sa moyenne ;
 *   · la moyenne reste affichée, mais jamais seule ;
 *   · le champ le plus faible est nommé, avec son pourcentage ;
 *   · illisibles et absents sont comptés à part — ils ne tirent pas la moyenne.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { bilanConfiance } from "../confiancePiece";

const ROOT = resolve(__dirname, "../../..");
const lire = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

const champ = (status: string, confidence: number) => ({ status, confidence });

describe("P100 > le bilan d'une pièce", () => {
  it("une seule lecture faible suffit à dire « à confirmer », malgré 94 % de moyenne", () => {
    const b = bilanConfiance({
      numero: champ("read", 100),
      date: champ("uncertain", 50),
      fournisseur: champ("read", 100),
      client: champ("read", 100),
      designation: champ("read", 100),
      ht: champ("read", 100),
      tva: champ("read", 100),
      taux_tva: champ("read", 100),
      ttc: champ("read", 100),
      devise: champ("read", 100),
    });
    expect(b.verdict).toBe("a_confirmer");
    expect(b.aConfirmer).toBe(1);
    expect(b.moyenne).toBe(95);
    expect(b.plusFaible).toEqual({ key: "date", label: "Date de la pièce", confidence: 50 });
    expect(b.phrase).toContain("Date de la pièce (50 %)");
    expect(b.phrase).toContain("ne rachète pas");
  });

  it("tous les champs sûrs : verdict « sur », plus faible nommé quand même", () => {
    // P106 : le montant fait partie des familles décisives — sans lui la pièce
    // n'est pas « sûre », elle est incomplète. Le cas « sur » porte donc un montant.
    const b = bilanConfiance({ numero: champ("read", 92), date: champ("read", 85), ht: champ("read", 100) });
    expect(b.verdict).toBe("sur");
    expect(b.plusFaible).toEqual({ key: "date", label: "Date de la pièce", confidence: 85 });
    expect(b.phrase).toContain("sans réserve");
  });

  it("illisibles et absents ne tirent pas la moyenne", () => {
    const b = bilanConfiance({
      numero: champ("read", 80),
      date: champ("unreadable", 0),
      ttc: champ("missing", 0),
    });
    expect(b.moyenne).toBe(80);
    expect(b.illisibles).toBe(1);
    expect(b.absents).toBe(1);
    expect(b.lus).toBe(1);
  });

  it("rien de lisible : le verdict le dit, et la moyenne est nulle", () => {
    const b = bilanConfiance({ numero: champ("unreadable", 0), date: champ("unreadable", 0) });
    expect(b.verdict).toBe("illisible");
    expect(b.moyenne).toBeNull();
    expect(b.phrase).toContain("vérifiez l’original");
    expect(bilanConfiance(undefined).verdict).toBe("vide");
  });

  it("un champ complété à la main compte comme lu, et il est tracé", () => {
    const b = bilanConfiance({ numero: champ("manual", 100), date: champ("uncertain", 60), ht: champ("read", 100) });
    expect(b.manuels).toBe(1);
    expect(b.lus).toBe(3); // numéro saisi + date à confirmer + montant lu (P106)
    expect(b.verdict).toBe("a_confirmer");
    // Le plus faible est la date, pas la saisie manuelle.
    expect(b.plusFaible?.key).toBe("date");
  });

  it("accepte des libellés fournis par l'appelant", () => {
    const b = bilanConfiance({ ht: champ("uncertain", 40), date: champ("read", 100) }, { ht: "Montant HT" });
    expect(b.plusFaible?.label).toBe("Montant HT");
    expect(b.phrase).toContain("Montant HT (40 %)");
  });
});

describe("P100 > l'écran ne montre plus la moyenne seule", () => {
  const src = lire("src/pages/Documents.tsx");

  it("la carte d'une pièce nomme le champ le plus faible", () => {
    expect(src).toContain("bilanConfiance(ex?.readability, undefined, langue)");
    expect(src).toContain('tr("documents.carte.faibleConfirmer", { nombre: bilan.aConfirmer, champ: bilan.plusFaible?.label');
    expect(src).toContain('tr("documents.carte.faible", { champ: bilan.plusFaible?.label');
  });

  it("une pièce dont tous les champs sont à confirmer n'est plus dite « illisible »", () => {
    // La branche « aucune donnée lisible » compare désormais au nombre de champs
    // **lus** (à confirmer compris), plus aux seuls champs sûrs.
    expect(src).toContain("{bilan.lus === 0 ? (");
    expect(src).not.toContain("const read = readFields.filter");
  });

  it("le diagnostic de l'extraction affiche moyenne ET plus faible, avec la phrase", () => {
    expect(src).toContain('tr("documents.editor.faible", { champ: bilanEditor.plusFaible.label');
    expect(src).toContain("{bilanEditor.phrase}");
  });
});

describe("P206 > les bilans de confiance sont bilingues", () => {
  it("conserve les verdicts et les calculs dans les deux langues", () => {
    const cas: (Record<string, { status: string; confidence: number }> | undefined)[] = [
      undefined,
      { date: champ("unreadable", 0) },
      { numero: champ("read", 90) },
      { date: champ("read", 90), ht: champ("uncertain", 40) },
      { date: champ("read", 90), ht: champ("read", 80) },
    ];
    expect(cas.map((c) => bilanConfiance(c, undefined, "en").verdict)).toEqual([
      "vide", "illisible", "incomplet", "a_confirmer", "sur",
    ]);
    for (const lecture of cas) {
      const fr = bilanConfiance(lecture);
      const en = bilanConfiance(lecture, undefined, "en");
      expect([en.verdict, en.lus, en.moyenne, en.pondere, en.plusFaible?.key]).toEqual([
        fr.verdict, fr.lus, fr.moyenne, fr.pondere, fr.plusFaible?.key,
      ]);
      expect(en.phrase).not.toBe(fr.phrase);
    }
  });

  it("nomme les manques et le champ le plus faible en anglais", () => {
    const manque = bilanConfiance({ numero: champ("read", 90) }, undefined, "en");
    expect(manque.manque).toEqual(["the amount", "the date"]);
    expect(manque.phrase).toContain("Missing the amount and the date");
    const faible = bilanConfiance({ date: champ("read", 90), ht: champ("uncertain", 40) }, undefined, "en");
    expect(faible.plusFaible?.label).toBe("Amount before tax");
    expect(faible.phrase).toContain("Amount before tax (40 %)");
    expect(faible.phrase).toContain("critical field");
    expect(bilanConfiance({ date: champ("read", 90), ht: champ("read", 80) }, { ht: "Custom" }, "en").plusFaible?.label).toBe("Custom");
  });
});
