/** Modèle vision-langage tiers, en expérimentation locale ; jamais une validation comptable. */
export async function analyserFactureIA(file: File, progress: (message: string) => void): Promise<string> {
  if (!/\.(png|jpe?g|webp|bmp)$/i.test(file.name) || file.size <= 0 || file.size > 12 * 1024 * 1024) throw new Error("Formats acceptés : PNG, JPEG, WebP ou BMP, jusqu'à 12 Mio.");
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (!gpu || !await gpu.requestAdapter()) throw new Error("Cette analyse nécessite un navigateur et un appareil compatibles WebGPU.");
  progress("Chargement du moteur et du modèle ; le premier téléchargement peut être volumineux.");
  const { AutoProcessor, AutoModelForVision2Seq, RawImage, env } = await import("@huggingface/transformers");
  // Les seuls téléchargements distants concernent les poids du modèle, jamais l'image.
  if (!env.backends.onnx.wasm) throw new Error("Moteur WebAssembly indisponible.");
  env.backends.onnx.wasm.wasmPaths = new URL("vision-ia/", document.baseURI).href;
  env.backends.onnx.wasm.numThreads = 1;
  const modelId = "HuggingFaceTB/SmolVLM-256M-Instruct";
  const processor = await AutoProcessor.from_pretrained(modelId);
  const model = await AutoModelForVision2Seq.from_pretrained(modelId, { device: "webgpu", dtype: { embed_tokens: "fp32", vision_encoder: "q4", decoder_model_merged: "q4" } });
  try {
    progress("Analyse locale de l'image en cours…");
    const image = await RawImage.fromBlob(file);
    const messages = [{ role: "user", content: [{ type: "image" }, { type: "text", text: "Inspect this invoice. Report only visible information: supplier, invoice number, date, subtotal, tax amount, total, currency and item descriptions. If unclear or missing say unknown. Do not calculate or infer values. Answer in French." }] }];
    const text = processor.apply_chat_template(messages as unknown as Parameters<typeof processor.apply_chat_template>[0], { add_generation_prompt: true });
    const inputs = await processor(text, [image]);
    const tokens = await model.generate({ ...inputs, max_new_tokens: 300, do_sample: false });
    if (!("slice" in tokens) || typeof tokens.slice !== "function") throw new Error("Réponse du modèle non reconnue.");
    const output = processor.batch_decode(tokens.slice(null, [inputs.input_ids.dims.at(-1), null]), { skip_special_tokens: true })[0]?.trim();
    if (!output) throw new Error("Le modèle n'a produit aucune réponse exploitable.");
    return output;
  } finally { await model.dispose(); }
}
