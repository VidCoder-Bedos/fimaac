/**
 * P30 — Tri des tableaux : accessible, stable, prévisible.
 *
 * Avant : aucune table du produit ne se triait au clavier ni n'exposait son état
 * de tri (`aria-sort`). Sur une balance de plusieurs centaines de lignes, il
 * fallait trier « à l'œil » — ou exporter dans un tableur.
 */
import { describe, it, expect } from "vitest";
import { sortRows, toggleSort, ariaSort, compareValues, compareCodes } from "../tableSort";

const rows = [
  { code: "4111", label: "Clients", amount: "15 167 298" },
  { code: "601", label: "Achats", amount: "9 000 000" },
  { code: "", label: "Sans compte", amount: "" },
  { code: "4011", label: "fournisseurs", amount: "11 157 286" },
  { code: "445", label: "État, TVA", amount: "2 473 332" },
];

const byCode = (r: { code: string }) => r.code;
const valueOf = (row: (typeof rows)[number], key: string) => (row as unknown as Record<string, unknown>)[key];

describe("Bascule de tri", () => {
  it("croissant → décroissant → ordre d'origine", () => {
    const first = toggleSort(null, "amount");
    expect(first).toEqual({ key: "amount", direction: "asc" });
    const second = toggleSort(first, "amount");
    expect(second).toEqual({ key: "amount", direction: "desc" });
    expect(toggleSort(second, "amount")).toBeNull();
  });

  it("changer de colonne repart en croissant", () => {
    expect(toggleSort({ key: "amount", direction: "desc" }, "label")).toEqual({ key: "label", direction: "asc" });
  });

  it("l'état exposé aux lecteurs d'écran correspond au tri réel", () => {
    const state = { key: "code", direction: "asc" as const };
    expect(ariaSort(state, "code")).toBe("ascending");
    expect(ariaSort({ ...state, direction: "desc" }, "code")).toBe("descending");
    expect(ariaSort(state, "label")).toBe("none");
    expect(ariaSort(null, "code")).toBe("none");
  });
});

describe("Comparaison", () => {
  it("les textes se comparent comme un humain français les lit (accents, casse)", () => {
    expect(compareValues("Écritures", "etat")).toBeLessThan(0);
    expect(compareValues("fournisseurs", "Fournisseurs")).toBe(0);
    expect(compareValues("compte 10", "compte 9")).toBeGreaterThan(0);
  });

  it("les montants saisis en texte se comparent comme des nombres", () => {
    expect(compareValues("15 167 298", "9 000 000")).toBeGreaterThan(0);
    expect(compareValues("1 234,5", "1 234,05")).toBeGreaterThan(0);
  });

  it("une valeur vide est plus petite que tout, mais traitée à part", () => {
    expect(compareValues("", "a")).toBe(1);
    expect(compareValues("a", "")).toBe(-1);
    expect(compareValues("", "")).toBe(0);
  });
});

describe("Tri des lignes", () => {
  it("aucun état de tri = ordre d'origine, sans copie partagée", () => {
    const out = sortRows(rows, null, valueOf);
    expect(out).toEqual(rows);
    expect(out).not.toBe(rows);
  });

  it("croissant sur les montants, vides en fin", () => {
    const out = sortRows(rows, { key: "amount", direction: "asc" }, valueOf);
    expect(out.map(byCode)).toEqual(["445", "601", "4011", "4111", ""]);
  });

  it("décroissant sur les montants, vides toujours en fin", () => {
    const out = sortRows(rows, { key: "amount", direction: "desc" }, valueOf);
    expect(out.map(byCode)).toEqual(["4111", "4011", "601", "445", ""]);
  });

  it("tri alphabétique insensible à la casse, accents compris", () => {
    const out = sortRows(rows, { key: "label", direction: "asc" }, valueOf);
    expect(out.map((r) => r.label)).toEqual(["Achats", "Clients", "État, TVA", "fournisseurs", "Sans compte"]);
  });

  it("le tri est stable : les ex æquo gardent leur ordre d'origine", () => {
    const ties = [
      { id: 1, group: "A" }, { id: 2, group: "B" }, { id: 3, group: "A" }, { id: 4, group: "B" },
    ];
    const out = sortRows(ties, { key: "group", direction: "asc" }, (r, k) => (r as unknown as Record<string, unknown>)[k]);
    expect(out.map((r) => r.id)).toEqual([1, 3, 2, 4]);
  });

  it("ne modifie jamais le tableau d'entrée", () => {
    const original = rows.map(byCode);
    sortRows(rows, { key: "amount", direction: "desc" }, valueOf);
    expect(rows.map(byCode)).toEqual(original);
  });
});

/**
 * P33 — Le tri s'étend à la balance et aux échéances.
 *
 * L'extension a révélé un besoin que P30 ne pouvait pas voir : une colonne de
 * **codes** ne se compare pas comme une colonne de montants. `compareValues`
 * lit les chiffres comme des nombres, donc « 601 » avant « 4011 » — l'inverse de
 * l'ordre de lecture d'un plan comptable. D'où un comparateur par colonne.
 */
describe("P33 — codes, montants et échéances", () => {
  const balance = [
    { code: "601", label: "Achats", debit: 4_200, credit: 0 },
    { code: "4011", label: "Fournisseurs", debit: 0, credit: 9_800 },
    { code: "401", label: "Fournisseurs divers", debit: 1_500, credit: 0 },
    { code: "4472", label: "État, impôts", debit: 0, credit: 640 },
    { code: "4111", label: "Clients", debit: 12_000, credit: 0 },
  ];
  const cell = (row: (typeof balance)[number], key: string) => (row as unknown as Record<string, unknown>)[key];
  const order = (state: Parameters<typeof sortRows>[1]) =>
    sortRows(balance, state, cell, { code: compareCodes }).map((r) => r.code);

  it("un code se compare comme un code, pas comme un nombre", () => {
    // La comparaison par défaut se trompe : elle range 601 avant 4011.
    expect(compareValues("601", "4011")).toBeLessThan(0);
    expect(compareCodes("601", "4011")).toBeGreaterThan(0);
    expect(compareCodes("401", "4011")).toBeLessThan(0);
    expect(compareCodes("4011", "4111")).toBeLessThan(0);
  });

  it("la balance triée sur les codes suit l'ordre du plan comptable", () => {
    expect(order({ key: "code", direction: "asc" })).toEqual(["401", "4011", "4111", "4472", "601"]);
    expect(order({ key: "code", direction: "desc" })).toEqual(["601", "4472", "4111", "4011", "401"]);
  });

  it("la balance triée sur un montant classe les plus gros débits d'abord", () => {
    expect(order({ key: "debit", direction: "desc" })).toEqual(["4111", "601", "401", "4011", "4472"]);
  });

  it("le comparateur d'une colonne ne contamine pas les autres : les libellés restent à la française", () => {
    const labels = sortRows(balance, { key: "label", direction: "asc" }, cell, { code: compareCodes }).map((r) => r.label);
    // Accents et casse ignorés (`Intl.Collator` fr) : « État » se range après « Clients ».
    expect(labels).toEqual(["Achats", "Clients", "État, impôts", "Fournisseurs", "Fournisseurs divers"]);
  });

  it("les échéances triées sur les jours placent le retard le plus ancien en tête", () => {
    const echeances = [
      { id: "a", days: 3 }, { id: "b", days: -12 }, { id: "c", days: 0 }, { id: "d", days: -2 },
    ];
    const out = sortRows(echeances, { key: "days", direction: "asc" }, (r, k) => (r as unknown as Record<string, unknown>)[k]);
    expect(out.map((e) => e.id)).toEqual(["b", "d", "c", "a"]);
  });

  it("un zéro n'est pas un vide : il se trie, et le vide reste en fin même en décroissant", () => {
    const montants = [{ id: "zero", k: 0 }, { id: "vide", k: undefined }, { id: "gros", k: 5_000 }];
    const out = sortRows(montants, { key: "k", direction: "desc" }, (r, k) => (r as unknown as Record<string, unknown>)[k]);
    expect(out.map((m) => m.id)).toEqual(["gros", "zero", "vide"]);
  });
});
