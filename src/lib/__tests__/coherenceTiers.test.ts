/**
 * P76 — Un tiers et un compte doivent s'accorder.
 *
 * La P75 avait retiré le client de la liste d'un compte fournisseur **à
 * l'écran** ; l'action acceptait encore n'importe quel tiers sur n'importe quel
 * compte. Une règle d'interface n'est pas une règle de dossier : ici elle est
 * vérifiée là où l'écriture naît, et le refus nomme la ligne, le tiers et le
 * compte.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { incoherencesTiers } from "../thirdParties";
import { addEntry, updateEntry } from "../actions";
import { getDB, resetDB } from "../store";
import type { ThirdParty } from "../types";

const tier = (o: Partial<ThirdParty>): ThirdParty => ({
  id: "t", organizationId: "o", companyId: "c", code: "X", collective: "4011", type: "supplier",
  name: "T", createdAt: "", ...o,
} as ThirdParty);

const fournisseur = tier({ id: "f1", code: "F1", collective: "4011", type: "supplier" });
const client = tier({ id: "c1", code: "C1", collective: "4111", type: "customer" });

describe("P76 — cohérence tiers/compte", () => {
  it("accepte ce qui s'accorde, refuse ce qui ne s'accorde pas", () => {
    expect(incoherencesTiers([{ accountId: "4011", tierId: "f1" }], [fournisseur, client])).toEqual([]);
    expect(incoherencesTiers([{ accountId: "4111", tierId: "c1" }], [fournisseur, client])).toEqual([]);
    // Ligne de tiers sans tiers : permis (écritures anciennes, P75).
    expect(incoherencesTiers([{ accountId: "4011", tierId: null }], [fournisseur])).toEqual([]);

    const croise = incoherencesTiers([{ accountId: "4111", tierId: "f1" }], [fournisseur, client]);
    expect(croise).toHaveLength(1);
    expect(croise[0]).toContain("Ligne 1");
    expect(croise[0]).toContain("F1");
    expect(croise[0]).toContain("4111");
    expect(croise[0]).toContain("client");

    const horsCompte = incoherencesTiers([{ accountId: "6051", tierId: "f1" }], [fournisseur]);
    expect(horsCompte[0]).toContain("n'est pas un compte de tiers");

    const inconnu = incoherencesTiers([{ accountId: "4011", tierId: "nope" }], [fournisseur]);
    expect(inconnu[0]).toContain("tiers inconnu");
  });

  it("nomme la ligne fautive quand il y en a plusieurs", () => {
    const motifs = incoherencesTiers(
      [
        { accountId: "4011", tierId: "f1" },
        { accountId: "4111", tierId: "f1" },
        { accountId: "6051", tierId: "c1" },
      ],
      [fournisseur, client],
    );
    expect(motifs).toHaveLength(2);
    expect(motifs[0].startsWith("Ligne 2")).toBe(true);
    expect(motifs[1].startsWith("Ligne 3")).toBe(true);
  });
});

describe("P76 — l'action refuse, pas seulement l'écran", () => {
  beforeEach(() => {
    resetDB();
  });

  const ligne = (accountId: string, tierId: string | null, debit: number, credit: number) => ({
    accountId, label: "—", debit, credit, tierId,
  });

  it("addEntry refuse un client sur un compte fournisseur, sans rien créer", () => {
    const db = getDB();
    const cid = db.companies[0].id;
    const before = getDB().entries.length;
    const id = addEntry(cid, {
      date: "2026-06-15",
      journalId: db.journals[0].id,
      reference: "T1",
      label: "Achat avec le mauvais tiers",
      status: "draft",
      lines: [ligne("4011", "tier-client-1", 100000, 0), ligne("5211", null, 0, 100000)],
    });
    expect(id).toBe("");
    expect(getDB().entries.length).toBe(before);
  });

  it("addEntry accepte le tiers du bon collectif", () => {
    const db = getDB();
    const cid = db.companies[0].id;
    const id = addEntry(cid, {
      date: "2026-06-15",
      journalId: db.journals[0].id,
      reference: "T2",
      label: "Achat avec le bon tiers",
      status: "draft",
      lines: [ligne("4011", "tier-fourn-1", 100000, 0), ligne("5211", null, 0, 100000)],
    });
    expect(id).not.toBe("");
  });

  it("updateEntry refuse aussi, et dit pourquoi", () => {
    const db = getDB();
    const entry = db.entries.find((e) => e.status === "draft") ?? db.entries[0];
    const res = updateEntry(entry.id, {
      date: entry.date,
      journalId: entry.journalId,
      reference: entry.reference,
      label: entry.label,
      status: "draft",
      lines: [ligne("4011", "tier-client-1", 100000, 0), ligne("5211", null, 0, 100000)],
    });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/^Ligne 1/);
    expect(res.error).toContain("CLI001");
    expect(res.error).toContain("client");
  });

  it("les deux actions appellent la même règle", () => {
    const src = readFileSync(join(process.cwd(), "src/lib/actions.ts"), "utf8");
    expect(src.match(/incoherencesTiers\(/g)?.length).toBeGreaterThanOrEqual(2);
    // La règle est dans le module des tiers, pas recopiée dans l'action.
    expect(src).not.toContain("tierCompatibleAvecCompte");
  });
});
