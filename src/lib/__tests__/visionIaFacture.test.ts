import { afterEach, describe, expect, it, vi } from "vitest";
import { analyserFactureIA } from "../vision/iaFacture";

const modelMocks = vi.hoisted(() => {
  const processor = Object.assign(vi.fn(async () => ({ input_ids: { dims: [1, 4] } })), { apply_chat_template: vi.fn(() => "prompt"), batch_decode: vi.fn(() => ["Fournisseur : inconnu"]) });
  const model = { generate: vi.fn(async () => ({ slice: () => "tokens" })), dispose: vi.fn(async () => []) };
  return { processor, model, image: vi.fn(async () => "image"), env: { backends: { onnx: { wasm: {} } } } };
});
vi.mock("@huggingface/transformers", () => ({
  AutoProcessor: { from_pretrained: vi.fn(async () => modelMocks.processor) },
  AutoModelForVision2Seq: { from_pretrained: vi.fn(async () => modelMocks.model) },
  RawImage: { fromBlob: modelMocks.image }, env: modelMocks.env,
}));

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
describe("Adaptateur IA locale de facture", () => {
  it("refuse sans WebGPU avant de charger un modèle", async () => {
    vi.stubGlobal("navigator", {});
    await expect(analyserFactureIA({ name: "facture.png", size: 5 } as File, () => {})).rejects.toThrow("WebGPU");
    expect(modelMocks.image).not.toHaveBeenCalled();
  });
  it("analyse l'image locale, rend une proposition et libère le modèle", async () => {
    vi.stubGlobal("navigator", { gpu: { requestAdapter: async () => ({}) } });
    vi.stubGlobal("document", { baseURI: "https://example.com/" });
    const file = { name: "facture.png", size: 123 } as File;
    const result = await analyserFactureIA(file, () => {});
    expect(modelMocks.image).toHaveBeenCalledWith(file);
    expect(modelMocks.model.generate).toHaveBeenCalledOnce();
    expect(modelMocks.model.dispose).toHaveBeenCalledOnce();
    expect(result).toBe("Fournisseur : inconnu");
  });
  it("libère le modèle si l'inférence échoue", async () => {
    vi.stubGlobal("navigator", { gpu: { requestAdapter: async () => ({}) } });
    vi.stubGlobal("document", { baseURI: "https://example.com/" });
    modelMocks.model.generate.mockRejectedValueOnce(new Error("échec modèle"));
    await expect(analyserFactureIA({ name: "facture.png", size: 1 } as File, () => {})).rejects.toThrow("échec modèle");
    expect(modelMocks.model.dispose).toHaveBeenCalledOnce();
  });
});
