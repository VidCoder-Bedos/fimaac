import { beforeEach, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { attendreMutations, getDB, mutate, resetDB } from "../store";

const dossier = join(process.cwd(), "src/lib/__tests__");
const fichiersDeTest = () => readdirSync(dossier).filter((f) => f.endsWith(".test.ts"));
const lire = (f: string) => readFileSync(join(dossier, f), "utf8");

/**
 * P190 — un test n'attend pas au hasard : il attend la file.
 *
 * Mesure d'avant ce lot : **67** attentes dans les tests — `await new Promise((r)
 * => setTimeout(r, 150))`, `sleep(120)`, `flush()` à 80 ms — pour laisser la file
 * de mutations se vider. Un pari : sur un runner plus lent, la P189 a fait
 * échouer `verify` en CI puis est passée à la relance. Un test qui échoue au
 * hasard n'apprend rien, et un test qui attend 150 ms pour être sûr paie 67 fois.
 *
 * Décision : `attendreMutations()` rend la file observable ; les tests l'attendent
 * au lieu de dormir, et une garde refuse le retour du pari.
 */
describe("P190 — attendre la file, pas un délai", () => {
  beforeEach(() => {
    resetDB();
  });

  it("une mutation est appliquée quand la file rend la main", async () => {
    const avant = getDB().companies[0]!.name;
    mutate((s) => {
      s.companies[0]!.name = "Dossier renommé (P190)";
    });
    // Sans attendre, l'état n'est pas encore écrit : c'est tout le défaut.
    expect(getDB().companies[0]!.name).toBe(avant);
    await attendreMutations();
    expect(getDB().companies[0]!.name).toBe("Dossier renommé (P190)");
  });

  it("deux mutations mises en file sont toutes deux appliquées après un seul await", async () => {
    mutate((s) => {
      s.companies[0]!.name = "Première";
    });
    mutate((s) => {
      s.companies[1]!.name = "Seconde";
    });
    await attendreMutations();
    expect(getDB().companies[0]!.name).toBe("Première");
    expect(getDB().companies[1]!.name).toBe("Seconde");
  });

  it("une mutation qui échoue ne bloque pas la file", async () => {
    // `mutate` journalise l'échec : le bruit est attendu, on le tait ici.
    const bruit = vi.spyOn(console, "error").mockImplementation(() => {});
    mutate(() => {
      throw new Error("mutation fautive (P190)");
    });
    mutate((s) => {
      s.companies[0]!.name = "Après l'échec";
    });
    await attendreMutations();
    expect(getDB().companies[0]!.name).toBe("Après l'échec");
    expect(bruit).toHaveBeenCalled();
    bruit.mockRestore();
  });

  it("aucun test ne dort plus pour attendre la file", () => {
    const fautifs = fichiersDeTest()
      .filter((f) => f !== "attenteFile.test.ts")
      .filter((f) => lire(f).includes("set" + "Timeout"))
      .sort();
    expect(
      fautifs,
      `ces tests parient encore sur un délai : attendre la file (attendreMutations)\n${fautifs.join("\n")}`,
    ).toEqual([]);
  });

  it("les attentes nommées passent toutes par la file", () => {
    const dormeurs = fichiersDeTest()
      .filter((f) => f !== "attenteFile.test.ts")
      .filter((f) => /const (sleep|flush|pause|vider) = \(\) => attendreMutations\(\);/.test(lire(f)) === false)
      .filter((f) => /await (sleep|flush|pause|vider)\(/.test(lire(f)))
      .sort();
    expect(
      dormeurs,
      `ces tests attendent une fonction qui n'attend pas la file\n${dormeurs.join("\n")}`,
    ).toEqual([]);
  });

  it("le nombre d'attentes par délai est retombé à zéro", () => {
    const restantes = fichiersDeTest()
      .filter((f) => f !== "attenteFile.test.ts")
      .reduce((n, f) => n + (lire(f).match(new RegExp("set" + "Timeout", "g"))?.length ?? 0), 0);
    expect(restantes).toBe(0);
  });
});
