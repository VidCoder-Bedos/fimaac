import { describe, expect, it } from "vitest";
import { verifierOriginal } from "../../../backend/supabase/server/verifierOriginal";

const id = "11111111-1111-4111-8111-111111111111";
const attendu = { objectId: id, version: "v1", size: 3 };
const source = (chunks: Uint8Array[], overrides: Partial<{ objectId: string; version: string }> = {}) => ({
  objectId: id, version: "v1", ...overrides,
  stream: new ReadableStream<Uint8Array>({ start(controller) { for (const c of chunks) controller.enqueue(c); controller.close(); } }),
});

describe("Calcul d'empreinte serveur préparatoire", () => {
  it("lit intégralement le flux et calcule le SHA-256 des octets exacts", async () => {
    const result = await verifierOriginal(attendu, source([new Uint8Array([97]), new Uint8Array([98, 99])]));
    expect(result.size).toBe(3); expect(result.version).toBe("v1");
    expect(Buffer.from(result.sha256).toString("hex")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("rejette une autre identité, une autre version ou une taille invalide", async () => {
    await expect(verifierOriginal(attendu, source([], { objectId: "22222222-2222-4222-8222-222222222222" }))).rejects.toThrow("Identité");
    await expect(verifierOriginal(attendu, source([], { version: "v2" }))).rejects.toThrow("version");
    await expect(verifierOriginal({ ...attendu, size: 50 * 1024 * 1024 + 1 }, source([]))).rejects.toThrow("taille");
  });
  it("refuse flux incomplets, trop longs ou rompus et ne produit aucune empreinte", async () => {
    await expect(verifierOriginal(attendu, source([new Uint8Array([1, 2])]))).rejects.toThrow("incomplet");
    await expect(verifierOriginal(attendu, source([new Uint8Array([1, 2, 3, 4])]))).rejects.toThrow("trop long");
    const broken = new ReadableStream<Uint8Array>({ pull(controller) { controller.error(new Error("lecture impossible")); } });
    await expect(verifierOriginal(attendu, { objectId: id, version: "v1", stream: broken })).rejects.toThrow("lecture impossible");
  });
  it("borne le temps d'une source bloquée et propage une annulation", async () => {
    let cancelled = false;
    const stalled = () => new ReadableStream<Uint8Array>({ pull() { return new Promise(() => {}); }, cancel() { cancelled = true; } });
    await expect(verifierOriginal(attendu, { objectId: id, version: "v1", stream: stalled() }, { delaiMs: 10 })).rejects.toThrow("Délai");
    expect(cancelled).toBe(true);
    const controle = new AbortController();
    const pending = verifierOriginal(attendu, { objectId: id, version: "v1", stream: stalled() }, { signal: controle.signal });
    controle.abort(); await expect(pending).rejects.toThrow("annulée");
    await expect(verifierOriginal(attendu, source([]), { delaiMs: 0 })).rejects.toThrow("Délai");
  });
  it("annule une source qui émet plus d'octets qu'attendu", async () => {
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({ pull(controller) { controller.enqueue(new Uint8Array([1, 2, 3, 4])); }, cancel() { cancelled = true; } });
    await expect(verifierOriginal(attendu, { objectId: id, version: "v1", stream })).rejects.toThrow("trop long");
    expect(cancelled).toBe(true);
  });
});
