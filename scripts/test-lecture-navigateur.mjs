// Essai de bout en bout sur une facture synthétique : aucun document utilisateur.
import { createServer } from "vite";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";

const path = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
if (!path) throw new Error("Navigateur Chromium introuvable. Définir CHROME_PATH pour ce test.");
const png = await readFile("src/lib/__tests__/fixtures/lecture-facture-synthetique.png");
const pdf = await PDFDocument.create();
const image = await pdf.embedPng(png);
const pagePdf = pdf.addPage([image.width, image.height]);
pagePdf.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
const word = new JSZip();
word.file("word/document.xml", '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>FACTURE TEST 295000</w:t></w:r></w:p></w:body></w:document>');
const fixtures = [
  { name: "facture-synthetique.png", type: "image/png", methode: "ocr", data: png.toString("base64") },
  { name: "facture-synthetique.pdf", type: "application/pdf", methode: "ocr", data: Buffer.from(await pdf.save()).toString("base64") },
  { name: "facture-synthetique.docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", methode: "word", data: (await word.generateAsync({ type: "nodebuffer" })).toString("base64") },
];
const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
let browser;
try {
  await server.listen();
  const address = server.httpServer.address();
  if (!address || typeof address === "string") throw new Error("Port de test indisponible");
  const origin = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ executablePath: path, args: ["--no-sandbox"], headless: true });
  const context = await browser.newContext();
  const external = [];
  await context.route("**/*", (route) => {
    const url = route.request().url();
    // Une page vide isole le test de lecture de la police externe de l'interface.
    if (url === `${origin}/`) return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Lecture locale</title>" });
    if (url.startsWith(`${origin}/`) || url.startsWith("blob:") || url.startsWith("data:")) return route.continue();
    external.push(url);
    return route.abort();
  });
  const page = await context.newPage();
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  for (const fixture of fixtures) {
    const result = await page.evaluate(async ({ name, type, data }) => {
      const module = await import("/src/lib/lectureLocale.ts");
      const raw = atob(data);
      const bytes = Uint8Array.from(raw, (character) => character.charCodeAt(0));
      return module.lireDocumentLocal(new File([bytes], name, { type }), () => {});
    }, fixture);
    assert.equal(result.pages.length, 1, `${fixture.name}: une page attendue`);
    assert.equal(result.pages[0].methode, fixture.methode, `${fixture.name}: méthode inattendue`);
    assert.match(result.pages[0].texte.toUpperCase(), /FACTURE/, `${fixture.name}: texte attendu absent`);
    assert.match(result.pages[0].texte, /295\s*000/, `${fixture.name}: montant synthétique attendu absent`);
    console.log(`${fixture.name} : lecture synthétique réussie.`);
  }
  assert.deepEqual(external, [], "Le test ne doit appeler aucun service externe");
} finally {
  await browser?.close();
  await server.close();
}
