// ============================================================================
// FIMAAC — Extracteur de données de pièces justificatives
// RÈGLE ABSOLUE : ne rien inventer.
//   • On lit ce qui est techniquement lisible dans le navigateur
//     (CSV/TXT, XLSX via ExcelJS, PDF texte non compressé).
//   • L’extracteur structuré ne lit pas les images : la lecture locale du
//     visualiseur reste séparée, consultative et sans transfert de champs :
//     tous les champs passent en "unreadable" — jamais de valeur déduite.
//   • Un champ non déterminé vaut null (jamais 0) — cf. §24 du moteur.
// ============================================================================
import { parseMontant } from "./montant";
import { parseDate, parsePeriode } from "./date";

import { loadXlsxSafe } from "./xlsx-sanitizer";

/** Statut de lecture d'un champ. */
export type OcrFieldStatus =
  | "read"       // valeur lue avec un motif clair
  | "uncertain"  // valeur lue par un motif faible : réelle, mais à confirmer (P93)
  | "manual"     // complété par un humain
  | "unreadable" // zone présente mais non lisible (image scannée, PDF compressé…)
  | "missing";   // aucune zone correspondante trouvée dans le document

/**
 * P93 — Ce qu'on lit à moitié se dit à moitié.
 *
 * Les motifs de l'extracteur ne se valent pas : une date étiquetée vaut 85, une
 * date en lettres nue vaut 50. Jusqu'ici les deux sortaient « Lu », avec le même
 * badge et la même autorité — et la moyenne par pièce noyait le champ faible
 * dans les autres. Un champ repéré par un motif sous ce seuil reste **lu** (sa
 * valeur est réelle, on ne la jette pas) mais il est **à confirmer**.
 */
const SEUIL_CONFIANCE = 70;

/** La seule règle : un motif au-dessus du seuil lit, en dessous il propose. */
export function statutDepuisConfiance(confiance: number): "read" | "uncertain" {
  return confiance >= SEUIL_CONFIANCE ? "read" : "uncertain";
}

interface OcrField {
  /** Clé canonique — compatible avec DocumentItem.extraction.fields. */
  key: string;
  label: string;
  /** null = non déterminé. Jamais 0 par défaut. */
  value: string | null;
  status: OcrFieldStatus;
  /** 0-100. 0 si non lu. */
  confidence: number;
  /** Explication affichable (pourquoi illisible, quel motif a matché…). */
  note?: string;
}

interface ExtractionResult {
  fields: OcrField[];
  /** Moteur effectivement utilisé. */
  engine: "xlsx" | "csv" | "txt" | "pdf-text" | "image" | "binary";
  /** Le document contient-il au moins une donnée lisible ? */
  readable: boolean;
  /** Nb de champs attendus non lisibles. */
  unreadableCount: number;
  /** Nb de champs lus avec un motif sûr. */
  readCount: number;
  /** Nb de champs lus par un motif faible : valeurs réelles, à confirmer. */
  uncertainCount: number;
  /** Avertissements affichables. */
  warnings: string[];
  /** Longueur de texte brut extrait (diagnostic). */
  textLength: number;
}

/** Catalogue des champs extraits (ordre d'affichage). */
export const OCR_FIELD_DEFS: { key: string; label: string }[] = [
  { key: "numero", label: "N° de pièce / facture" },
  { key: "date", label: "Date de la pièce" },
  { key: "fournisseur", label: "Fournisseur (émetteur)" },
  { key: "client", label: "Client (destinataire)" },
  { key: "designation", label: "Article / désignation" },
  { key: "ht", label: "Montant HT" },
  { key: "tva", label: "TVA" },
  { key: "taux_tva", label: "Taux de TVA" },
  { key: "ttc", label: "Montant TTC" },
  { key: "devise", label: "Devise" },
];

const KEYS = OCR_FIELD_DEFS.map((d) => d.key);

/** Crée un champ. */
function field(key: string, value: string | null, status: OcrFieldStatus, confidence = 0, note?: string): OcrField {
  return { key, label: OCR_FIELD_DEFS.find((d) => d.key === key)?.label || key, value, status, confidence, note };
}

/** Tous les champs attendus, marqués selon un même statut. */
function allFields(status: OcrFieldStatus, note: string): OcrField[] {
  return KEYS.map((k) => field(k, null, status, 0, note));
}

/** Nettoie un montant : "1 250 000,00" → "1250000" (format canonique entier). */
export function normalizeAmount(raw: string): string | null {
  // P70 — le bruit OCR (lettres parasites, en-têtes de colonne) est retiré ici,
  // puis le montant est jugé une seule fois, dans `montant.ts` : c'est la même
  // règle que la saisie et que l'import, appliquée à un texte plus sale.
  const nettoye = String(raw ?? "").replace(/[^\d.,()\s\u2212\u2013-]/g, "");
  const n = parseMontant(nettoye);
  if (n === null) return null;
  return String(Math.round(n));
}

/**
 * Motifs de détection par clé (appliqués au texte extrait).
 * Les captures de texte libre n'incluent PAS les sauts de ligne — un libellé
 * ne doit jamais avaler l'étiquette du champ suivant.
 */
const PATTERNS: { key: string; re: RegExp; amount?: boolean; conf: number }[] = [
  { key: "numero",   re: /(?:facture|fac\.?|pièce|piece|doc\.?|invoice)\s*(?:n[o°.]?|num(?:éro|ero)?)?\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-\/]{2,20})/i, conf: 80 },
  { key: "numero",   re: /\bn[o°.]\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-\/]{2,20})/i, conf: 65 },
  { key: "date",     re: /\bdate\s*[:\-]?\s*(?:le[ \t]+)?(\d{1,2}(?:er|ère)?[ \t\-./]+[A-Za-zÀ-ÖØ-öø-ÿ]{3,10}\.?[ \t\-./]+\d{2,4})/i, conf: 85 },
  { key: "date",     re: /\bdate\s*[:\-]?\s*(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})/i, conf: 85 },
  { key: "date",     re: /\b(\d{1,2}[\/\-.](?:0?[1-9]|1[0-2])[\/\-.](?:20\d{2}|\d{2}))\b/, conf: 55 },
  // P86 — une date en lettres sans étiquette (« Lomé, le 15 mars 2026 »). Moins
  // sûre, donc plus basse : la P85 s'applique quand même, une date impossible
  // repérée ici est signalée et non « lue ».
  { key: "date",     re: /(?:^|[ \t])(?:le[ \t]+)?(\d{1,2}(?:er|ère)?[ \t]+[A-Za-zÀ-ÖØ-öø-ÿ]{3,10}\.?[ \t]+\d{4})(?!\d)/i, conf: 50 },
  // P92 — une période au lieu d'une date (« Date : mars 2026 », « Date : 03/2026 »).
  // Le motif ne « lit » rien (confiance 0) : il sert à ce que le champ ne soit pas
  // déclaré **absent** quand le document porte visiblement une date incomplète.
  { key: "date",     re: /\bdate\s*[:\-]?\s*(?:le[ \t]+)?((?:\d{1,2}[\/.\-]\d{4})|(?:\d{4}-\d{1,2})|(?:[A-Za-zÀ-ÖØ-öø-ÿ]{3,10}\.?[ \t]+\d{4}))/i, conf: 0 },
  { key: "fournisseur", re: /(?:fournisseur|émetteur|emetteur|vendor)\s*[:\-]?\s*([A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ0-9 &'.\-]{2,48})/i, conf: 70 },
  { key: "client",   re: /(?:client|destinataire|bill\s*to|à\s*l'attention\s*de)\s*[:\-]?\s*([A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ0-9 &'.\-]{2,48})/i, conf: 70 },
  { key: "designation", re: /(?:désignation|designation|désign\.|objet|libellé|libelle|description|prestation|article)\s*[:\-]?\s*([A-ZÀ-ÖØ-Þ0-9][^\n]{3,80})/i, conf: 60 },
  { key: "ht",       re: /(?:total\s*)?(?:ht|hors\s*taxes?|montant\s*ht)\s*[:\-]?\s*(\d[\d\s\u00a0.,]*\d|\d)(?!\s*%)/i, amount: true, conf: 80 },
  // TVA montant : « TVA 18% : 90 000 » (taux puis montant) ou « TVA : 90 000 ».
  // La lookahead négative exclut le taux lui-même.
  { key: "tva",      re: /(?:tva|vat)\s*\d{1,2}(?:[.,]\d+)?\s*%\s*[:\-]?\s*(\d[\d\s\u00a0.,]*\d|\d)/i, amount: true, conf: 85 },
  { key: "tva",      re: /(?:tva|vat|taxe\s*sur\s*la\s*valeur\s*ajoutée)\s*[:\-]?\s*(\d[\d\s\u00a0.,]*\d|\d)(?!\s*%)/i, amount: true, conf: 70 },
  { key: "taux_tva", re: /(?:tva|vat)\s*(?:au\s*taux\s*de)?\s*[:\-]?\s*(\d{1,2}(?:[.,]\d+)?)\s*%/i, conf: 85 },
  { key: "ttc",      re: /(?:ttc|toutes?\s*taxes?\s*comprises|montant\s*ttc|net\s*à\s*payer|net\s*a\s*payer|total\s*général)\s*[:\-]?\s*(\d[\d\s\u00a0.,]*\d|\d)(?!\s*%)/i, amount: true, conf: 80 },
  { key: "ttc",      re: /\btotal\s*[:\-]?\s*(\d[\d\s\u00a0.,]*\d|\d)(?!\s*%)/i, amount: true, conf: 60 },
  { key: "devise",   re: /\b(XOF|FCFA|XAF|CFA|EUR|USD|€)\b/i, conf: 90 },
];

/**
 * P85 — Ce qu'il faut dire à l'humain quand un champ est présent mais non lu.
 *
 * Aujourd'hui un seul cas : une date repérée puis rejetée (32/13/2026, 32 mars
 * 2026, chiffre mangé par le scan). Le texte brut reste affiché à côté du
 * champ, et l'avertissement dit qu'il faut la saisir — sans quoi la pièce
 * paraîtrait complète.
 */
function avertissementsDeChamps(fields: OcrField[]): string[] {
  const out: string[] = [];
  for (const f of fields) {
    if (f.status === "unreadable" && f.value) {
      out.push(`${f.label} : valeur présente mais non reconnue (« ${f.value} ») — à saisir manuellement.`);
    }
    // P93 — un champ lu par un motif faible n'est pas muet : il est nommé.
    if (f.status === "uncertain") {
      out.push(`${f.label} : lu avec une confiance faible (${f.confidence} %) — à confirmer.`);
    }
  }
  return out;
}

/**
 * P93 — Les compteurs se calculent ici, et nulle part ailleurs.
 *
 * Cinq moteurs recopiaient `fields.filter((f) => f.status === "read")` et
 * comptaient « tout ce qui n'est pas lu » comme illisible — ce qui aurait rangé
 * les champs à confirmer parmi les zones non lisibles.
 */
function compterChamps(fields: OcrField[]): { readCount: number; uncertainCount: number; unreadableCount: number } {
  let readCount = 0;
  let uncertainCount = 0;
  let unreadableCount = 0;
  for (const f of fields) {
    if (f.status === "read" || f.status === "manual") readCount++;
    else if (f.status === "uncertain") uncertainCount++;
    else unreadableCount++;
  }
  return { readCount, uncertainCount, unreadableCount };
}

/** Applique les motifs sur un texte, sans jamais écraser une valeur déjà lue avec une meilleure confiance. */
function extractFromText(text: string, existing: OcrField[] = []): OcrField[] {
  const out = new Map<string, OcrField>(existing.map((f) => [f.key, f]));
  for (const p of PATTERNS) {
    const prev = out.get(p.key);
    // Un champ déjà lu avec une confiance >= n'est pas réévalué
    if (prev && (prev.status === "read" || prev.status === "manual" || prev.status === "uncertain") && prev.confidence >= p.conf) continue;
    const m = p.re.exec(text);
    if (!m) continue;
    const raw = (m[1] ?? "").trim();
    if (!raw) continue;
    // P71 — la date lue sur une pièce prend la forme canonique du dossier, comme
    // partout ailleurs (`date.ts`). P85 — si elle n'est pas lisible, elle n'est
    // **pas** « lue » : le texte brut reste visible, mais le champ passe en
    // `unreadable` et cesse d'être compté comme une donnée acquise. Une date
    // qu'on ne sait pas lire n'est pas une date.
    if (p.key === "date") {
      const canonique = parseDate(raw);
      if (!canonique) {
        // P92 — si c'est une période (mois + année) et non un amas de caractères,
        // le motif est nommé : c'est le quantième qui manque, pas la lecture.
        const periode = parsePeriode(raw);
        out.set("date", field("date", raw.slice(0, 80), "unreadable", 0, periode
          ? `Date incomplète : « ${raw.slice(0, 40)} » donne le mois et l'année (${String(periode.month).padStart(2, "0")}/${periode.year}) mais pas le quantième — à saisir manuellement.`
          : `Date non reconnue : « ${raw.slice(0, 40)} » — à saisir manuellement.`));
        continue;
      }
      out.set(p.key, field(p.key, canonique, statutDepuisConfiance(p.conf), p.conf, `Motif « ${p.re.source.slice(0, 40)}… »`));
      continue;
    }
    const value = p.amount ? normalizeAmount(raw) : raw.slice(0, 80);
    if (!value) continue;
    out.set(p.key, field(p.key, value, statutDepuisConfiance(p.conf), p.conf, `Motif « ${p.re.source.slice(0, 40)}… »`));
  }
  return KEYS.map((k) => out.get(k) || field(k, null, "missing", 0));
}

// ---------------------------------------------------------------------------
// Extracteurs par format
// ---------------------------------------------------------------------------

/** PDF : extraction du texte des flux littéraux non compressés. */
function extractPdfText(buf: ArrayBuffer): { text: string; readable: boolean } {
  const bytes = new Uint8Array(buf);
  let latin = "";
  for (let i = 0; i < bytes.length; i++) latin += String.fromCharCode(bytes[i]);
  // Filtre les opérateurs de contenu textuel PDF (Tj / TJ)
  const chunks: string[] = [];
  const re = /\((?:\\.|[^\\()])*\)\s*(?:Tj|TJ)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(latin)) !== null) {
    const inner = m[0].slice(1, m[0].lastIndexOf(")"));
    chunks.push(inner.replace(/\\([()\\])/g, "$1").replace(/\\n/g, " "));
  }
  const text = chunks.join(" ").trim();
  // Un PDF compressé (FlateDecode) ne livre rien : on ne devine pas.
  return { text, readable: text.length >= 20 };
}

/** XLSX : lecture des cellules, extraction ligne à ligne puis motifs. */
async function extractXlsx(file: File): Promise<{ fields: OcrField[]; textLength: number; warnings: string[] }> {
  const warnings: string[] = [];
  const wb = await loadXlsxSafe(file);
  const lines: string[] = [];
  for (const ws of wb.worksheets) {
    const cap = Math.min(ws.rowCount || 0, 300);
    for (let r = 1; r <= cap; r++) {
      const row = ws.getRow(r);
      const cells: string[] = [];
      row.eachCell({ includeEmpty: false }, (cell) => {
        if (cells.length > 40) return;
        const v = cell.value;
        if (v == null) return;
        if (typeof v === "object") {
          const o = v as { text?: unknown; result?: unknown; formula?: unknown };
          if (typeof o.text === "string") cells.push(o.text);
          else if (o.result !== undefined) cells.push(String(o.result));
          else if (typeof o.formula === "string") cells.push(o.formula);
        } else {
          cells.push(String(v));
        }
      });
      if (cells.length) lines.push(cells.join(" | "));
    }
    if ((ws.rowCount || 0) > 300) warnings.push(`Feuille « ${ws.name} » tronquée à 300 lignes.`);
  }
  const text = lines.join("\n");
  const champs = extractFromText(text);
  warnings.push(...avertissementsDeChamps(champs));
  return { fields: champs, textLength: text.length, warnings };
}

// ---------------------------------------------------------------------------
// Point d'entrée
// ---------------------------------------------------------------------------
const IMG_RE = /\.(png|jpe?g|gif|webp|bmp|tiff?)$/i;

/**
 * Extrait les données d'une pièce justificative.
 * Ne renvoie JAMAIS de valeur déduite : les zones non lisibles sont signalées.
 */
export async function extractFromDocument(file: File): Promise<ExtractionResult> {
  const name = file.name.toLowerCase();
  const warnings: string[] = [];

  // ---- Images : extraction structurée indisponible ; lecture locale séparée ----
  if (IMG_RE.test(name) || file.type.startsWith("image/")) {
    return {
      fields: allFields(
        "unreadable",
        "Image non traitée par l’extracteur de champs. Ouvrez la pièce pour essayer la lecture locale, puis vérifiez et saisissez les valeurs.",
      ),
      engine: "image",
      readable: false,
      unreadableCount: KEYS.length,
      readCount: 0,
      uncertainCount: 0,
      warnings: [
        "Extraction de champs indisponible pour cette image. La lecture locale peut être lancée depuis l’aperçu.",
        "Aucune valeur n'a été déduite : complétez les champs manuellement.",
      ],
      textLength: 0,
    };
  }

  // ---- XLSX ----
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    try {
      const { fields, textLength, warnings: w } = await extractXlsx(file);
      warnings.push(...w);
      warnings.push(...avertissementsDeChamps(fields));
      const { readCount, uncertainCount, unreadableCount } = compterChamps(fields);
      if (readCount + uncertainCount === 0) {
        warnings.push("Classeur lisible mais aucun motif de pièce reconnu (n°, date, TVA, TTC…).");
      }
      return { fields, engine: "xlsx", readable: readCount + uncertainCount > 0, unreadableCount, readCount, uncertainCount, warnings, textLength };
    } catch (e) {
      warnings.push(`Classeur illisible : ${(e as Error).message.split("\n")[0]}`);
      return {
        fields: allFields("unreadable", "Classeur illisible (formules partagées ou fichier protégé)."),
        engine: "binary", readable: false,
        unreadableCount: KEYS.length, readCount: 0, uncertainCount: 0, warnings, textLength: 0,
      };
    }
  }

  // ---- PDF ----
  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const { text, readable } = extractPdfText(await file.arrayBuffer());
    if (!readable) {
      return {
        fields: allFields(
          "unreadable",
          "PDF sans couche texte lisible (scan ou flux compressé). Aucune valeur déduite.",
        ),
        engine: "binary", readable: false,
        unreadableCount: KEYS.length, readCount: 0, uncertainCount: 0,
        warnings: ["Extraction de champs indisponible pour ce PDF. La lecture locale peut être lancée depuis l’aperçu."],
        textLength: text.length,
      };
    }
    const fields = extractFromText(text);
    warnings.push(...avertissementsDeChamps(fields));
    const { readCount, uncertainCount, unreadableCount } = compterChamps(fields);
    if (readCount + uncertainCount === 0) warnings.push("Texte extrait mais aucun motif de pièce reconnu.");
    return {
      fields, engine: "pdf-text", readable: readCount + uncertainCount > 0,
      unreadableCount, readCount, uncertainCount, warnings, textLength: text.length,
    };
  }

  // ---- CSV / TXT ----
  if (name.endsWith(".csv") || name.endsWith(".txt") || file.type.startsWith("text/")) {
    const text = await file.text();
    const fields = extractFromText(text);
    warnings.push(...avertissementsDeChamps(fields));
    const { readCount, uncertainCount, unreadableCount } = compterChamps(fields);
    if (readCount + uncertainCount === 0) warnings.push("Fichier texte lisible mais aucun motif de pièce reconnu.");
    return {
      fields, engine: name.endsWith(".csv") ? "csv" : "txt", readable: readCount + uncertainCount > 0,
      unreadableCount, readCount, uncertainCount, warnings, textLength: text.length,
    };
  }

  // ---- Autre binaire : illisible ----
  return {
    fields: allFields("unreadable", "Format binaire non exploitable dans le navigateur."),
    engine: "binary",
    readable: false,
    unreadableCount: KEYS.length,
    readCount: 0,
    uncertainCount: 0,
    warnings: [`Format « ${file.type || name.split(".").pop() || "inconnu"} » non lu. Complétez manuellement.`],
    textLength: 0,
  };
}


