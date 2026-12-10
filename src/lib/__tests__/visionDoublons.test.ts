import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { putDocumentFile } from "../documentStore";
import { exactDuplicates } from "../vision/doublons";

const document = (id: string, companyId = "a") => ({ id, companyId, name: `${id}.txt` });
const file = (text: string): File => {
  const bytes = new TextEncoder().encode(text);
  return { size: bytes.length, arrayBuffer: async () => bytes.buffer } as File;
};

describe("Comparaison de fichiers identiques en session", () => {
  beforeEach(() => vi.stubGlobal("crypto", webcrypto));
  afterEach(() => vi.unstubAllGlobals());
  it("compare les octets et isole le périmètre de l'entreprise", async () => {
    putDocumentFile("dup-a", file("facture 123"));
    putDocumentFile("dup-b", file("facture 123"));
    putDocumentFile("dup-c", file("facture 456"));
    putDocumentFile("dup-autre", file("facture 123"));
    const result = await exactDuplicates(document("dup-a"), [document("dup-a"), document("dup-b"), document("dup-c"), document("dup-autre", "b"), document("absent")]);
    expect(result.matches.map((d) => d.id)).toEqual(["dup-b"]);
    expect(result.compared).toBe(2);
    expect(result.unavailable).toBe(1);
  });
  it("distingue source absente, trop grande et navigateur incompatible", async () => {
    expect((await exactDuplicates(document("source-manquante"), [])).state).toBe("source_missing");
    putDocumentFile("trop-grand", { size: 21 * 1024 * 1024 } as File);
    expect((await exactDuplicates(document("trop-grand"), [])).state).toBe("source_too_large");
    vi.stubGlobal("crypto", undefined);
    expect((await exactDuplicates(document("trop-grand"), [])).state).toBe("unsupported");
  });
  it("rapporte les erreurs et omissions sans conclure à tort sur l'ensemble du dossier", async () => {
    putDocumentFile("source", file("x"));
    putDocumentFile("erreur", { size: 1, arrayBuffer: async () => { throw new Error("lecture impossible"); } } as unknown as File);
    putDocumentFile("grand", { size: 21 * 1024 * 1024 } as File);
    const result = await exactDuplicates(document("source"), [document("erreur"), document("grand")]);
    expect(result.matches).toEqual([]);
    expect(result.compared).toBe(0);
    expect(result.failed).toBe(1);
    expect(result.ignoredLarge).toBe(1);
  });
});
