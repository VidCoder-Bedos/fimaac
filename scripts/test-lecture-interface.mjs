// Parcours complet du build sur des pièces synthétiques ; aucune donnée utilisateur.
import { preview } from "vite";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";

const executablePath = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(existsSync);
if (!executablePath) throw new Error("Navigateur Chromium introuvable. Définir CHROME_PATH.");
const png = await readFile("src/lib/__tests__/fixtures/lecture-facture-synthetique.png");
const pdf = await PDFDocument.create();
const image = await pdf.embedPng(png);
pdf.addPage([image.width, image.height]).drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
const word = new JSZip();
word.file("word/document.xml", '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>FACTURE TEST 295000</w:t></w:r></w:p></w:body></w:document>');
const fixtures = [
  { name: "facture-synthetique-ui.txt", mimeType: "text/plain", buffer: Buffer.from("FACTURE TEST 295000", "utf8") },
  { name: "facture-synthetique-ui.png", mimeType: "image/png", buffer: png },
  { name: "facture-synthetique-ui.pdf", mimeType: "application/pdf", buffer: Buffer.from(await pdf.save()) },
  { name: "facture-synthetique-ui.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: await word.generateAsync({ type: "nodebuffer" }) },
];
const server = await preview({ preview: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
let browser;
try {
  const address = server.httpServer.address();
  if (!address || typeof address === "string") throw new Error("Port de test indisponible");
  const origin = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ executablePath, args: ["--no-sandbox"], headless: true });
  const context = await browser.newContext();
  const externalDuringReading = [];
  let reading = false;
  await context.route("**/*", (route) => {
    const url = route.request().url();
    // Le visualiseur PDF intégré de Chrome charge ses ressources internes :
    // ce ne sont pas des requêtes réseau vers un service externe.
    if (url.startsWith("chrome://") || url.startsWith("chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/")) return route.continue();
    if (url.startsWith(`${origin}/`) || url.startsWith("blob:") || url.startsWith("data:")) return route.continue();
    if (reading) externalDuringReading.push(url);
    return route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${origin}/#/login`);
  await page.locator('input[type="email"]').fill("compta@cabinet.demo");
  await page.locator('input[type="password"]').fill("Cabinet@2026");
  await page.getByRole("button", { name: "Se connecter" }).click();
  // La mutation de session passe par Web Locks et peut ne pas être persistée
  // au retour du clic ; naviguer trop tôt peut rouvrir la page de connexion.
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("fimaac_db_v1") || "null")?.session?.userId != null);
  await page.goto(`${origin}/#/app/documents`);
  assert.equal(await page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }))), false, "Pas d'avertissement sans original en mémoire");
  for (const fixture of fixtures) {
    await page.getByRole("button", { name: "Téléverser", exact: true }).click();
    await page.getByText(/les fichiers originaux restent uniquement en mémoire/i).waitFor();
    await page.locator('input[type="file"][multiple]').setInputFiles(fixture);
    await page.getByRole("button", { name: "Téléverser & lire" }).click();
    const name = page.getByText(fixture.name, { exact: true });
    await name.waitFor();
    const card = page.locator("div").filter({ has: name }).filter({ has: page.getByRole("button", { name: "Voir", exact: true }) }).last();
    await card.getByRole("button", { name: "Voir", exact: true }).click();
    reading = true;
    await page.getByRole("button", { name: "Lancer la lecture locale" }).click();
    const section = page.getByRole("region", { name: "Lire le document localement" });
    await section.getByText(/FACTURE TEST/i).waitFor({ timeout: 120_000 });
    const text = await section.innerText();
    assert.match(text, /295\s*000/, `${fixture.name} : montant synthétique absent`);
    assert.doesNotMatch(text, /Page non lue|Lecture impossible/);
    reading = false;
    await page.keyboard.press("Escape");
    await section.waitFor({ state: "detached" });
    console.log(`${fixture.name} : téléversement, aperçu et lecture réussis.`);
  }
  // Archive de secours : seuls les originaux encore en mémoire sont inclus.
  reading = true;
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exporter les originaux disponibles" }).click();
  const download = await downloadPromise;
  const archive = await JSZip.loadAsync(await readFile(await download.path()));
  const inventory = JSON.parse(await archive.file("inventaire.json").async("string"));
  const inclus = inventory.documents.filter((d) => d.statut === "inclus");
  assert.equal(inclus.length, fixtures.length, "Seuls les quatre originaux synthétiques de la session sont inclus");
  for (const fixture of fixtures) {
    const item = inclus.find((d) => d.nomDeclare === fixture.name);
    assert(item, `Original absent : ${fixture.name}`);
    assert.deepEqual(Buffer.from(await archive.file(item.chemin).async("uint8array")), fixture.buffer);
  }
  await page.getByRole("status").getByText(/4 original\(aux\) inclus/).waitFor();
  reading = false;
  assert.equal(await page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }))), true, "L'export ne désactive pas l'avertissement de perte");
  let avertissements = 0;
  page.once("dialog", async (dialog) => {
    assert.equal(dialog.type(), "beforeunload");
    avertissements += 1;
    await dialog.accept();
  });
  await page.reload();
  assert.equal(avertissements, 1, "Un avertissement natif doit précéder le rechargement");
  assert.equal(await page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }))), false, "Après rechargement, aucun original n'est présent en mémoire");
  reading = true;
  await page.getByRole("button", { name: "Exporter les originaux disponibles" }).click();
  await page.getByRole("status").getByText(/aucun original disponible dans cette session/i).waitFor();
  // La réassociation est explicite, locale, et ne remplace jamais un original présent.
  await page.getByLabel("Choisir une archive de secours ZIP").setInputFiles(await download.path());
  await page.getByText(/4 original\(aux\) vérifié\(s\)/i).waitFor();
  await page.getByRole("button", { name: "Réassocier ces originaux pour cette session" }).click();
  await page.getByRole("status").getByText(/4 original\(aux\) réassocié\(s\) en mémoire/i).waitFor();
  assert.equal(await page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", {cancelable:true}))), true);
  const secondeArchive = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exporter les originaux disponibles" }).click();
  const zipRestaure = await JSZip.loadAsync(await readFile(await (await secondeArchive).path()));
  const inventaireRestaure = JSON.parse(await zipRestaure.file("inventaire.json").async("string"));
  for (const fixture of fixtures) {
    const item = inventaireRestaure.documents.find(d => d.nomDeclare === fixture.name);
    assert(item && item.statut === "inclus");
    assert.deepEqual(Buffer.from(await zipRestaure.file(item.chemin).async("uint8array")), fixture.buffer);
  }
  await page.getByLabel("Choisir une archive de secours ZIP").setInputFiles(await download.path());
  await page.getByText(/4 original\(aux\) vérifié\(s\)/i).waitFor();
  await page.getByRole("button", { name: "Réassocier ces originaux pour cette session" }).click();
  await page.getByRole("status").getByText(/original déjà présent/i).waitFor();
  // Un autre onglet change la base : conserver les originaux et les rendre
  // exportables depuis l'écran de protection, sans réassocier à la nouvelle base.
  const nomDossier = await page.evaluate(id => JSON.parse(localStorage.getItem("fimaac_db_v1")).companies.find(c => c.id === id)?.name, inventory.companyId);
  assert(nomDossier);
  reading = false; // L'ouverture d'une page charge ses propres ressources d'interface.
  const autreOnglet = await context.newPage();
  await autreOnglet.goto(`${origin}/#/login`);
  reading = true; // Les opérations de secours restent surveillées séparément.
  const sourceExterne = await autreOnglet.evaluate(() => {
    const db=JSON.parse(localStorage.getItem("fimaac_db_v1"));
    db.companies[0].name="Modification extérieure synthétique";
    const raw=JSON.stringify(db);localStorage.setItem("fimaac_db_v1",raw);return raw;
  });
  await page.getByRole("heading", {name:/Stockage local protégé/}).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem("fimaac_db_v1")),sourceExterne);
  const secours = page.getByRole("region", {name:/Secours des originaux/});
  const recup = page.waitForEvent("download");
  await secours.getByRole("heading", {name:nomDossier, exact:true}).locator("..").getByRole("button", {name:"Exporter les originaux disponibles"}).click();
  const archiveSecours=await JSZip.loadAsync(await readFile(await (await recup).path()));
  const inventaireSecours=JSON.parse(await archiveSecours.file("inventaire.json").async("string"));
  for (const fixture of fixtures) {
    const item=inventaireSecours.documents.find(d=>d.nomDeclare===fixture.name);
    assert(item && item.statut==="inclus");
    assert.deepEqual(Buffer.from(await archiveSecours.file(item.chemin).async("uint8array")),fixture.buffer);
  }
  await autreOnglet.close();
  reading = false;
  assert.deepEqual(externalDuringReading, [], "La lecture et l’export ne doivent appeler aucun service externe");
  assert.deepEqual(errors, [], "Aucune erreur JavaScript n'est attendue");
} finally {
  await browser?.close();
  await new Promise((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()));
}
