import { mutate, getDB, attendreMutations, storageSnapshot } from "./store";
import { hasPermission } from "./permissions";
import { canAccessCompany } from "./scope";
import { BROUILLON } from "./vision/textes";
import { uid } from "./format";
import { storeCompanyId } from "./companyScope";
import type {
  JournalType, TaxRegime, DeclarationStatus, DBState, DocFolder, DocStatus,
  ClientRequestStatus, PayrollConfig, DocumentRequest, EntryTemplate, JournalEntry, Payslip,
  DocumentItem, AccountingPeriod, FiscalCheckDecision, Task, TaxRuleRef,
} from "./types";
import { computeTax, IS_LABEL_CREDIT } from "./tax";
import { deficitsReportablesAt } from "./fiscalite";
import { estStatutTache, phraseStatutTache } from "./statutTache";
import { phraseParametre, validerParametreRegle } from "./seuilsFiscaux";
import { phraseOubliTrace, verdictOubli, verdictRestauration } from "./corbeilleRegles";
import { langueDepuis } from "./i18n";
import { messageRefus } from "./refusAction";
import { phraseDelettragePartiel, verdictDelettragePartiel } from "./delettragePartiel";
import { idVersion, verdictNouvelleVersion, type ChangementRegle } from "./versionsRegle";
import { regrouperParCode, verdictRetraitVersion } from "./registreParCode";
import { fenetreReportDepuisRegles, optionsFenetre } from "./fenetreDeficit";
import { computeTvaFiscal, fiscalBaseFromMoves, adjustmentsForExercise } from "./fiscalite";
import { calculerBulletin, paieParamsFromConfig, totaliserBulletins, ecrituresPaie } from "./paie";
import { sealLog } from "./auditChain";
import { resumerDelettrage, resumerLettrage } from "./lettrageTrace";
import { bornerProgression, texteRattachement, verifierRattachementTache } from "./rattachementTache";
import { motifRefusSuppression, planifierSuppression } from "./suppressionTiers";
import { movementsByAccount } from "./accounting";
import { hashPassword, verifyPassword } from "./hash";
import { TEMPLATE_BY_ID, scaleTemplate } from "./entryTemplates";
import { extractFromDocument, OCR_FIELD_DEFS } from "./ocr";
import { getDocumentFile, putDocumentFile } from "./documentStore";
import { nextEntryNumber } from "./entryNumbering";
import { resolveAccountingDate, isValidIsoDate, entriesForExercise, entriesDeExercice, exerciceDe, entriesForMonth, entriesForQuarter, quarterOf, verrouEcriture } from "./periods";
import { controlerClotureExercice } from "./clotureExercice";
import { libelleEcart, verifierScellement, type FigureLiasse } from "./scellementLiasse";
import { incoherencesTiers, isThirdPartyAccount, missingThirdPartyLines, motifIncoherenceLigne } from "./thirdParties";
import { politiqueTiersDe } from "./politiqueTiers";
import { MANUAL_NOTE_CODES } from "./notes";
import { normalizeRows, filledRowCount } from "./manualNotes";
import { ventilateVat } from "./tvaVentilation";
import { parseEntriesDelimited, parseEntriesGrid } from "./entryImport";
import { autoliquidationLines, autoliquidationStatus } from "./autoliquidation";
import { normalizePays, paysDe, paysDossierDe, paysLabel, regimeTvaTiers, tiersEtranger, PAYS_DEFAUT } from "./pays";
import { computeMonthlyDueDate, computeQuarterlyDueDate, computeAnnualDueDate } from "./obligations";
import { resolveTaxRule, profileOfCompany, validateCategory } from "./taxRegime";

function audit(s: DBState, userId: string, orgId: string, action: string, entity: string, entityId: string, after: string, before: string | null = null) {
  // P2 — chaque trace est scellée à la suite de la précédente : une altération
  // ultérieure du stockage devient détectable (voir lib/auditChain.ts).
  const previous = s.auditLogs[0];
  const sealed = sealLog({
    id: uid(),
    userId: userId || "system",
    organizationId: orgId,
    action,
    entity,
    entityId,
    before,
    after,
    ip: "127.0.0.1",
    createdAt: new Date().toISOString(),
  }, previous && previous.hash ? { seq: previous.seq ?? -1, hash: previous.hash } : null);
  s.auditLogs.unshift(sealed);
}


/** P64 — une action qui refuse rend toujours son motif : jamais d'échec muet. */
interface ActionIssue {
  ok: boolean;
  error?: string;
}

/**
 * P64 — le verrou de clôture appliqué à une écriture existante.
 *
 * La saisie passait déjà par `resolveAccountingDate` (P9), mais valider,
 * contrepasser ou lettrer une écriture d'une période close ne vérifiait rien :
 * la liasse déposée pouvait encore changer. Ici on refuse, en nommant la
 * période et la sortie (la réouverture).
 */
function verrouDeLEntree(e: { date: string; number: string; companyId: string }, db: DBState): string | null {
  const verrou = verrouEcriture(e.date, db.fiscalYears, db.periods, e.companyId);
  return verrou.bloque ? verrou.message : null;
}

function refus(prefixe: string, message: string): ActionIssue {
  return { ok: false, error: `${prefixe} ${message}`.trim() };
}

/** Notification non bloquante (remplace `alert`, qui gelait l'UI). */
function notify(orgId: string, title: string, body: string, type: "info" | "warning" | "danger" = "warning") {
  mutate((s) => {
    s.notifications.unshift({
      id: uid(), userId: null, organizationId: orgId, title, body, type, read: false,
      createdAt: new Date().toISOString(),
    });
  });
}

function currentOrgId(): string | null {
  const u = getDB().users.find((x) => x.id === getDB().session.userId);
  return u?.organizationId || null;
}

function currentUserId(): string | null {
  return getDB().session.userId;
}

// ---------------- Scope entreprise (sélecteur du shell) ----------------
/** Persiste l'entreprise active du scope cabinet (clé définie dans `companyScope.ts`). */
export function setCurrentCompany(companyId: string): void {
  storeCompanyId(companyId);
}

// P27 — `addCompany` (doublon de `addCompanyWithAccess`, conservé « pour
// compatibilité » et appelé par aucun écran) a été supprimé : la création d'un
// dossier passe par `addCompanyWithAccess`, qui crée aussi l'accès et l'audit.

// ---------------- Journals / Fiscal year ----------------
/**
 * P28 — Cœur commun d'ouverture d'exercice, utilisable **dans** une mutation en
 * cours (création de dossier) comme depuis l'action publique.
 */
function openFiscalYearIn(
  s: ReturnType<typeof getDB>,
  companyId: string,
  year: number,
  startMonth: number,
): { fiscalYearId: string } {
  const fyId = uid();
  const start = new Date(year, startMonth - 1, 1);
  // Fin = dernier jour du 12e mois de l'exercice (et non du mois précédent).
  const end = new Date(year, startMonth - 1 + 12, 0);
  s.fiscalYears.push({
    id: fyId,
    companyId,
    label: `Exercice ${year}`,
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
    status: "open",
  });
  for (let m = 1; m <= 12; m++) {
    const offset = startMonth - 1 + m - 1;
    const realMonth = (offset % 12) + 1;
    const realYear = year + Math.floor(offset / 12);
    const periodStart = new Date(realYear, realMonth - 1, 1);
    const periodEnd = new Date(realYear, realMonth, 0);
    s.periods.push({
      id: uid(),
      fiscalYearId: fyId,
      companyId,
      label: new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(periodStart),
      month: realMonth,
      year: realYear,
      startDate: periodStart.toISOString().slice(0, 10),
      endDate: periodEnd.toISOString().slice(0, 10),
      status: "open",
    });
  }
  return { fiscalYearId: fyId };
}

/**
 * P28 — Ouvre un exercice et ses douze périodes. **Implémentation unique** :
 * la création d'un dossier passait par une copie de ce code, et rien ne
 * permettait d'ouvrir l'exercice suivant — un dossier arrivé au 31 décembre
 * devenait impossible à saisir, sans autre issue que de le recréer.
 *
 * Idempotent : un exercice déjà présent n'est pas dupliqué (aucune écriture
 * d'audit dans ce cas, pour ne pas gonfler le journal à chaque clic).
 */
export function ensureFiscalYear(companyId: string, year: number, startMonth = 1): { ok: boolean; created: boolean; error?: string } {
  if (!companyId) return { ok: false, created: false, error: messageRefus("DOSSIER_MANQUANT") };
  if (!Number.isFinite(year) || year < 1990 || year > 2100) return { ok: false, created: false, error: messageRefus("EXERCICE_HORS_BORNES") };
  if (startMonth < 1 || startMonth > 12) return { ok: false, created: false, error: messageRefus("MOIS_DEBUT_BORNES") };

  const db = getDB();
  const exists = db.fiscalYears.some((f) => f.companyId === companyId && (
    f.label.includes(String(year)) || f.startDate.startsWith(String(year))
  ));
  if (exists) return { ok: true, created: false };

  mutate((s) => {
    const { fiscalYearId } = openFiscalYearIn(s, companyId, year, startMonth);
    audit(s, currentUserId() || "", currentOrgId() || "", "FISCAL_YEAR_OPEN", "FiscalYear", fiscalYearId,
      `Ouverture de l'exercice ${year} (12 périodes, démarrage mois ${startMonth})`);
  });
  return { ok: true, created: true };
}

export function addJournal(companyId: string, code: string, name: string, type: JournalType): void {
  mutate((s) => {
    const id = uid();
    s.journals.push({ id, companyId, code, name, type, createdAt: new Date().toISOString() });
    // P174 — un journal ajouté change la façon dont le dossier écrit : il se trace.
    audit(s, currentUserId() || "", currentOrgId() || "", "CREATE_JOURNAL", "Journal", id, `Journal ${code} — ${name}`);
  });
}

// ---------------- Entries ----------------
export function addEntry(companyId: string, data: { date: string; journalId: string; reference: string; label: string; lines: { accountId: string; label: string; debit: number; credit: number; tierId?: string | null }[]; status: "draft" | "validated"; attachmentDocIds?: string[] }): string {
  const db = getDB();
  // P9 : l'exercice et la période sont ceux qui CONTIENNENT la date. L'ancienne
  // version prenait le premier exercice et, à défaut de période, la première du
  // dossier : une écriture hors exercice atterrissait silencieusement ailleurs.
  const placement = resolveAccountingDate(data.date, db.fiscalYears, db.periods, { companyId });
  if (!placement.ok) {
    notify(currentOrgId() || "", "Saisie refusée", placement.message, "danger");
    return "";
  }
  // P76 — la cohérence tiers/compte est une règle de dossier, pas d'écran :
  // elle est vérifiée ici, et le refus nomme la ligne, le tiers et le compte.
  const incoherences = incoherencesTiers(data.lines, db.tiers);
  if (incoherences.length > 0) {
    notify(currentOrgId() || "", "Écriture refusée", incoherences[0], "danger");
    return "";
  }
  const fy = placement.fiscalYear;
  const period = placement.period;
  const id = uid();
  const journal = db.journals.find((j) => j.id === data.journalId);
  const prefix = journal?.code || "OD";
  // P6 : le numéro reprend après le plus grand existant du journal (et non
  // « nombre d'écritures + 1 », qui recyclait les numéros après suppression).
  const existingNumbers = db.entries.filter((e) => e.companyId === companyId).map((e) => e.number);
  const nextNumber = nextEntryNumber(existingNumbers, prefix);
  const resolvedPeriodId = period?.id || "";
  mutate((s) => {
    // P9 : période mensuelle absente dans un exercice ouvert → on la crée
    // (tracée), au lieu de rattacher l'écriture à une autre période.
    let periodId = resolvedPeriodId;
    if (!periodId && fy) {
      const month = Number(data.date.slice(5, 7));
      const year = Number(data.date.slice(0, 4));
      const created: AccountingPeriod = {
        id: uid(),
        fiscalYearId: fy.id,
        companyId,
        label: new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1)),
        month,
        year,
        startDate: `${year}-${String(month).padStart(2, "0")}-01`,
        endDate: `${year}-${String(month).padStart(2, "0")}-${new Date(year, month, 0).getDate()}`,
        status: "open",
      };
      s.periods.push(created);
      periodId = created.id;
      audit(s, currentUserId() || "", currentOrgId() || "", "CREATE_PERIOD", "AccountingPeriod", created.id, `Période ${created.label} créée à la saisie`);
    }
    s.entries.push({
      id,
      companyId,
      fiscalYearId: fy?.id || "",
      periodId,
      journalId: data.journalId,
      number: nextNumber,
      date: data.date,
      reference: data.reference,
      label: data.label,
      sourceDocumentId: null,
    authorId: currentUserId() || "",
    validatorId: data.status === "validated" ? currentUserId() : null,
    status: data.status,
    validatedAt: data.status === "validated" ? new Date().toISOString() : null,
    attachmentDocIds: data.attachmentDocIds || [],
    lines: data.lines.map((l) => ({ id: uid(), accountId: l.accountId, label: l.label, debit: l.debit, credit: l.credit, taxCode: null, thirdPartyId: l.tierId || null, analytic: null })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    audit(s, currentUserId() || "", currentOrgId() || "", data.status === "validated" ? "VALIDATE_ENTRY" : "CREATE_ENTRY", "JournalEntry", id, `${nextNumber} : ${data.label}`);
  });
  return id;
}

/**
 * P41 — Import d'écritures en lot.
 *
 * Le registre reprochait à la saisie en lot de **ne pas passer par le contrôle
 * d'exercice** ; en réalité, il n'existait aucun import d'écritures. Celui-ci
 * prend le même chemin que la saisie : `resolveAccountingDate` décide du
 * placement, une pièce hors exercice est **refusée et expliquée** (jamais
 * rangée ailleurs), et les pièces importées arrivent en **brouillon** — elles
 * restent à valider par un humain.
 */
export function importEntries(companyId: string, source: string | unknown[][]): {
  ok: boolean;
  imported: number;
  refused: number;
  issues: { row: number; level: "error" | "warning"; message: string }[];
  error?: string;
} {
  const db = getDB();
  const company = db.companies.find((c) => c.id === companyId);
  if (!company) return { ok: false, imported: 0, refused: 0, issues: [], error: messageRefus("DOSSIER_INTROUVABLE") };

  const scopedJournals = db.journals.filter((j) => j.companyId === companyId);
  const parseOpts = { accounts: db.accounts, journals: scopedJournals };
  // P42 — même contrôle pour un texte délimité et pour une feuille de classeur.
  const parsed = typeof source === "string"
    ? parseEntriesDelimited(source, parseOpts)
    : parseEntriesGrid(source, parseOpts);
  const issues = [...parsed.issues];
  if (!parsed.ok) return { ok: false, imported: 0, refused: 0, issues, error: issues.find((i) => i.level === "error")?.message ?? messageRefus("FICHIER_ILLISIBLE") };

  const companiesEntries = db.entries.filter((e) => e.companyId === companyId);
  const accepted: { entry: (typeof parsed.entries)[number]; fiscalYearId: string; periodId: string; journalId: string; number: string }[] = [];
  const numbers = companiesEntries.map((e) => e.number);

  for (const entry of parsed.entries) {
    const placement = resolveAccountingDate(entry.date, db.fiscalYears, db.periods, { companyId });
    if (!placement.ok) {
      issues.push({ row: entry.rows[0], level: "error", message: `Pièce ${entry.piece} (${entry.date}) : ${placement.message}` });
      continue;
    }
    // Résolution du journal : code exact, sinon journal des opérations diverses,
    // sinon le premier du dossier — et on DIT lequel, au lieu de le taire.
    const code = entry.journal.toUpperCase();
    const journal = scopedJournals.find((j) => j.code.toUpperCase() === code)
      ?? scopedJournals.find((j) => j.type === "misc")
      ?? scopedJournals.find((j) => j.code.toUpperCase().startsWith("OD"))
      ?? scopedJournals[0];
    if (!journal) {
      issues.push({ row: entry.rows[0], level: "error", message: `Pièce ${entry.piece} : aucun journal dans ce dossier — créez-en un avant d'importer.` });
      continue;
    }
    if (code && journal.code.toUpperCase() !== code) {
      issues.push({ row: entry.rows[0], level: "warning", message: `Pièce ${entry.piece} : le journal « ${code} » n'existe pas dans le dossier, la pièce est rattachée à « ${journal.code} » (${journal.name}).` });
    }
    const number = nextEntryNumber(numbers, journal.code);
    numbers.push(number);
    accepted.push({ entry, fiscalYearId: placement.fiscalYear!.id, periodId: placement.period?.id ?? "", journalId: journal.id, number });
  }

  if (accepted.length === 0) {
    return { ok: false, imported: 0, refused: parsed.entries.length, issues, error: messageRefus("AUCUNE_PIECE_PLACEE") };
  }

  mutate((s) => {
    for (const a of accepted) {
      const id = uid();
      s.entries.push({
        id,
        companyId,
        fiscalYearId: a.fiscalYearId,
        periodId: a.periodId,
        journalId: a.journalId,
        number: a.number,
        date: a.entry.date,
        reference: a.entry.reference,
        label: a.entry.label,
        sourceDocumentId: null,
        authorId: currentUserId() || "",
        validatorId: null,
        // Import = saisie, pas validation : un humain relit avant de valider.
        status: "draft",
        attachmentDocIds: [],
        lines: a.entry.lines.map((l) => ({
          id: uid(), accountId: l.accountId, label: l.label, debit: l.debit, credit: l.credit,
          taxCode: null, thirdPartyId: null, analytic: null,
        })),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    audit(s, currentUserId() || "", currentOrgId() || "", "IMPORT_ENTRIES", "Company", companyId,
      `${accepted.length} pièce(s) importée(s) en brouillon (${accepted.map((a) => a.entry.piece).slice(0, 5).join(", ")}${accepted.length > 5 ? "…" : ""}) — ${parsed.entries.length - accepted.length} refusée(s)`);
  });

  return { ok: true, imported: accepted.length, refused: parsed.entries.length - accepted.length, issues };
}

export function setEntryStatus(entryId: string, status: "draft" | "in_review" | "validated" | "rejected" | "cancelled"): ActionIssue {
  const db = getDB();
  const courante = db.entries.find((x) => x.id === entryId);
  if (!courante) return { ok: false, error: messageRefus("ECRITURE_INTROUVABLE") };
  // P64 — un statut ne change plus dans une période close : réouvrir d'abord.
  const verrou = verrouDeLEntree(courante, db);
  if (verrou) {
    return refus(
      "Statut inchangé :",
      `${verrou} ${courante.number} reste « ${courante.status} » — réouvrez la période (Comptabilité › Clôture) pour la modifier.`,
    );
  }
  // P79 — la politique du dossier : si elle est demandée, une pièce ne se
  // valide pas avec une ligne de tiers muette. Le refus nomme **les comptes**,
  // pas un compteur : on doit pouvoir aller corriger sans chercher.
  if (status === "validated") {
    // P84 — la politique se **résout** (dossier puis cabinet) au lieu d'être
    // lue dans un seul champ : une règle de cabinet vaut pour ses dossiers.
    const societe = db.companies.find((c) => c.id === courante.companyId);
    const organisation = db.organizations.find((o) => o.id === societe?.organizationId);
    if (politiqueTiersDe(societe, organisation).exige) {
      const muettes = missingThirdPartyLines([courante], courante.companyId);
      if (muettes.length > 0) {
        const comptes = [...new Set(muettes.map((l) => l.accountId))].join(", ");
        return refus(
          "Validation refusée :",
          `${courante.number} porte ${muettes.length} ligne(s) de compte de tiers sans auxiliaire (${comptes}). ` +
            `Ce dossier exige un tiers avant validation — rattachez-les (Comptabilité › Tiers › Tiers manquants) ou détachez le compte.`,
        );
      }
    }
  }
  mutate((s) => {
    const e = s.entries.find((x) => x.id === entryId);
    if (!e) return;
    if (status === "validated") {
      e.validatorId = currentUserId();
      // P62 — la date de validation est celle du geste, pas de la dernière
      // modification ; quitter l'état validé efface la date (elle ne vaut plus).
      e.validatedAt = new Date().toISOString();
    } else {
      e.validatedAt = null;
    }
    e.status = status;
    e.updatedAt = new Date().toISOString();
    audit(s, currentUserId() || "", currentOrgId() || "", "ENTRY_STATUS", "JournalEntry", entryId, `${e.number} → ${status}`);
  });
  return { ok: true };
}

export function counterEntry(entryId: string): ActionIssue {
  const db = getDB();
  const e = db.entries.find((x) => x.id === entryId);
  if (!e) return { ok: false, error: messageRefus("ECRITURE_INTROUVABLE") };
  // P64 — la contrepassation recopiait la date de la source sans passer par le
  // contrôle de clôture : elle pouvait donc naître validée dans un mois clos.
  const verrou = verrouDeLEntree(e, db);
  if (verrou) {
    return refus(
      "Contrepassation refusée :",
      `${verrou} Une contrepassation serait datée du ${e.date} : réouvrez la période, ou passez une écriture datée d'une période ouverte.`,
    );
  }
  mutate((s) => {
    const src = s.entries.find((x) => x.id === entryId);
    if (!src) return;
    const id = uid();
    s.entries.push({
      ...src,
      id,
      number: src.number + "-C",
      reference: src.reference + " (CONTREPASSATION)",
      label: "Contrepassation : " + src.label,
      status: "validated",
      validatorId: currentUserId(),
      validatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lines: src.lines.map((l) => ({ ...l, id: uid(), debit: l.credit, credit: l.debit })),
    });
    audit(s, currentUserId() || "", currentOrgId() || "", "COUNTER_ENTRY", "JournalEntry", id, `Contrepassation de ${src.number}`);
  });
  return { ok: true };
}

// ---------------- Modification d'écriture ----------------
/**
 * Modifie une écriture existante.
 * RÈGLE ABSOLUE : l'écriture résultante doit rester équilibrée (Σ débit = Σ crédit),
 * sauf si elle reste en brouillon. Chaque modification est consignée dans l'audit trail.
 *
 * Pour une écriture validée, la modification est tracée (before/after) — elle ne
 * remplace pas la contrepassation, qui reste la voie recommandée pour corriger
 * une écriture déjà publiée.
 */
export function updateEntry(
  entryId: string,
  data: {
    date: string;
    journalId: string;
    reference: string;
    label: string;
    status: "draft" | "in_review" | "validated";
    lines: { accountId: string; label: string; debit: number; credit: number; tierId?: string | null }[];
  },
): { ok: boolean; error?: string } {
  const db = getDB();
  const e = db.entries.find((x) => x.id === entryId);
  if (!e) return { ok: false, error: messageRefus("ECRITURE_INTROUVABLE") };

  // P9 : même résolution qu'à la création — exercice ET période qui contiennent
  // la date ; un exercice clos ne peut pas recevoir d'écriture, même en édition.
  const placement = resolveAccountingDate(data.date, db.fiscalYears, db.periods, { companyId: e.companyId });
  if (!placement.ok) {
    return { ok: false, error: placement.message };
  }

  // P76 — même règle à la modification : un tiers incompatible se refuse ici.
  const incoherences = incoherencesTiers(data.lines, db.tiers);
  if (incoherences.length > 0) {
    return { ok: false, error: incoherences[0] };
  }

  // Équilibre
  const debit = data.lines.reduce((s, l) => s + Math.max(0, l.debit), 0);
  const credit = data.lines.reduce((s, l) => s + Math.max(0, l.credit), 0);
  if (debit !== credit) {
    return { ok: false, error: messageRefus("ECRITURE_DESEQUILIBREE", { ecart: debit - credit }) };
  }
  if (debit === 0) {
    return { ok: false, error: messageRefus("MONTANT_NUL") };
  }

  // Comptes imputables
  const byCode = new Map(db.accounts.map((a) => [a.code, a]));
  for (const l of data.lines) {
    const acc = byCode.get(l.accountId);
    if (!acc) return { ok: false, error: messageRefus("COMPTE_HORS_PLAN", { compte: l.accountId }) };
    if (acc.postable === false) return { ok: false, error: messageRefus("COMPTE_NON_IMPUTABLE", { code: acc.code, libelle: acc.label }) };
  }

  const before = JSON.stringify({
    date: e.date, journalId: e.journalId, reference: e.reference,
    label: e.label, status: e.status,
    lines: e.lines.map((l) => `${l.accountId} D${l.debit} C${l.credit}`),
  });

  mutate((s) => {
    const entry = s.entries.find((x) => x.id === entryId);
    if (!entry) return;
    entry.date = data.date;
    entry.journalId = data.journalId;
    entry.reference = data.reference;
    entry.label = data.label;
    entry.status = data.status;
    if (data.status === "validated" && !entry.validatorId) entry.validatorId = currentUserId();
    if (data.status === "validated") {
      if (!entry.validatedAt) entry.validatedAt = new Date().toISOString();
    } else {
      entry.validatedAt = null;
    }
    entry.lines = data.lines.map((l) => ({
      id: uid(),
      accountId: l.accountId,
      label: l.label,
      debit: l.debit,
      credit: l.credit,
      taxCode: null,
      thirdPartyId: l.tierId || null,
      analytic: null,
    }));
    entry.updatedAt = new Date().toISOString();
    audit(
      s, currentUserId() || "", currentOrgId() || "", "UPDATE_ENTRY", "JournalEntry", entryId,
      `${entry.number} modifiée — ${before} → ${data.lines.length} ligne(s), ${debit} FCFA`,
    );
  });
  return { ok: true };
}

// ---------------- Documents / OCR ----------------
export function addDocument(companyId: string, file: { name: string; size: number; exercise?: string; month?: number; folder?: DocFolder; uploadSource?: "cabinet" | "client"; file?: File }): string {
  const id = uid();
  // Le contenu binaire vit en mémoire le temps de la session (aperçu + téléchargement)
  if (file.file) putDocumentFile(id, file.file);
  const now = new Date().toISOString();
  const u = getDB().users.find((x) => x.id === getDB().session.userId);
  const exercise = file.exercise || null;
  const month = file.month ?? null;
  const folder = file.folder || null;
  const docStatus: DocStatus = exercise && month != null && folder ? "a_traiter" : "non_classe";
  mutate((s) => {
    s.documents.push({
      id,
      companyId,
      name: file.name,
      category: "invoice",
      status: "processing",
      size: file.size,
      uploadedAt: now,
      uploadedById: currentUserId() || "",
      tags: [],
      extraction: null,
      exercise,
      month,
      folder,
      docStatus,
      uploadSource: file.uploadSource || (u?.userType === "client" ? "client" : "cabinet"),
      uploadedBy: u ? `${u.firstName} ${u.lastName}`.trim() : "Cabinet",
      tierId: null,
      linkedEntryId: null,
    });
    audit(s, currentUserId() || "", currentOrgId() || "", "UPLOAD_DOC", "Document", id, file.name);
  });
  return id;
}

// ---------------- Extraction de données des pièces (OCR) ----------------
/**
 * Extrait les données d'une pièce justificative.
 * ⚠️ RÈGLE ABSOLUE : ne rien inventer. Seules les zones réellement lisibles
 * sont renseignées ; les autres sont marquées « unreadable » ou « missing ».
 * Le champ `ocrSimulated` est conservé à `true` tant qu'aucun service OCR
 * externe n'est branché (backend/README.md §7 — job document.ocr).
 */
export async function runOcr(docId: string): Promise<{ readable: boolean; readCount: number; uncertainCount: number; unreadableCount: number; warnings: string[] }> {
  // Une importation peut encore être dans la file sérialisée des mutations.
  await attendreMutations();
  const db = getDB();
  const d = db.documents.find((x) => x.id === docId);
  if (!d) return { readable: false, readCount: 0, uncertainCount: 0, unreadableCount: 0, warnings: ["Pièce introuvable."] };

  const file = getDocumentFile(docId);
  if (!file) {
    // Session rechargée : le contenu binaire n'est plus disponible.
    mutate((s) => {
      const doc = s.documents.find((x) => x.id === docId);
      if (!doc) return;
      // Une source absente ne doit jamais effacer une extraction ou une correction existante.
      if (doc.extraction) {
        audit(s, currentUserId() || "", currentOrgId() || "", "OCR_DOC", "Document", docId, "Extraction impossible — fichier indisponible ; données existantes conservées");
        return;
      }
      doc.status = "extracted";
      doc.extraction = {
        confidence: 0,
        ocrSimulated: true,
        fields: {},
        readable: false,
        engine: "binary",
        warnings: ["Fichier source indisponible en mémoire (session rechargée). Re-téléversez la pièce pour l'analyser."],
        readability: Object.fromEntries(
          OCR_FIELD_DEFS.map((def) => [def.key, { status: "unreadable" as const, confidence: 0, note: "Fichier source indisponible" }]),
        ),
      };
      audit(s, currentUserId() || "", currentOrgId() || "", "OCR_DOC", "Document", docId, "Extraction impossible — fichier indisponible");
    });
    return { readable: false, readCount: 0, uncertainCount: 0, unreadableCount: OCR_FIELD_DEFS.length, warnings: ["Fichier source indisponible."] };
  }

  const result = await extractFromDocument(file);
  const read = result.fields.filter((f) => f.status === "read");
  // P93 — un champ à confirmer porte une valeur réelle : il compte dans la pièce
  // (et dans la moyenne), mais il est signalé à part.
  const uncertain = result.fields.filter((f) => f.status === "uncertain");
  const porteurs = [...read, ...uncertain];
  const confidence = porteurs.length
    ? Math.round(porteurs.reduce((s, f) => s + f.confidence, 0) / porteurs.length)
    : 0;

  mutate((s) => {
    const doc = s.documents.find((x) => x.id === docId);
    if (!doc) return;
    // Conserver toute valeur déjà enregistrée ; une nouvelle lecture ne peut
    // pas remplacer silencieusement une correction humaine ou une lecture antérieure.
    const previous = doc.extraction;
    const retained = previous ? Object.keys(previous.fields) : [];
    const newFields = Object.fromEntries(porteurs.map((f) => [f.key, f.value as string]));
    const newReadability = Object.fromEntries(result.fields.map((f) => [f.key, { status: f.status, confidence: f.confidence, note: f.note }]));
    const retainedReadability = Object.fromEntries(retained.map((k) => [k, previous?.readability?.[k] ?? { status: "uncertain" as const, confidence: 0, note: "Valeur antérieure sans statut de lecture : à vérifier" }]));
    doc.status = "extracted";
    doc.extraction = {
      confidence,
      ocrSimulated: true,
      // Champ plat — uniquement les valeurs réellement lues (jamais de 0 par défaut)
      fields: { ...newFields, ...(previous?.fields ?? {}) },
      readability: { ...newReadability, ...retainedReadability },
      engine: result.engine,
      readable: result.readable || retained.length > 0,
      uncertainCount: result.uncertainCount,
      warnings: retained.length ? [...result.warnings, "Les données précédemment enregistrées ont été conservées ; vérifiez-les avant toute utilisation."] : result.warnings,
    };
    audit(
      s, currentUserId() || "", currentOrgId() || "", "OCR_DOC", "Document", docId,
      `${read.length} donnée(s) lue(s) · ${uncertain.length} à confirmer · ${result.unreadableCount} zone(s) non lisible(s) — aucune valeur déduite`,
    );
  });
  return {
    readable: result.readable,
    readCount: read.length,
    uncertainCount: uncertain.length,
    unreadableCount: result.unreadableCount,
    warnings: result.warnings,
  };
}

/**
 * Complétion manuelle d'un champ d'extraction par un humain.
 * Le champ passe en statut "manual" (confidence 100) — traçabilité conservée.
 */
export function setExtractionField(docId: string, key: string, value: string): void {
  mutate((s) => {
    const doc = s.documents.find((x) => x.id === docId);
    if (!doc) return;
    const base = doc.extraction ?? {
      confidence: 0, ocrSimulated: true, fields: {},
      readability: {}, readable: false, warnings: [] as string[],
    };
    doc.extraction = {
      ...base,
      fields: { ...base.fields, [key]: value },
      readability: {
        ...base.readability,
        [key]: { status: "manual", confidence: 100, note: "Saisi manuellement" },
      },
      readable: true,
    };
    audit(s, currentUserId() || "", currentOrgId() || "", "OCR_FIELD_MANUAL", "Document", docId, `${key} = ${value} (saisie manuelle)`);
  });
}

/**
 * Rattache une pièce justificative à une écriture (synchronise les deux sens).
 */
export function linkDocumentToEntry(docId: string, entryId: string): void {
  mutate((s) => {
    const doc = s.documents.find((x) => x.id === docId);
    const entry = s.entries.find((x) => x.id === entryId);
    if (!doc || !entry) return;
    doc.linkedEntryId = entryId;
    if (!entry.attachmentDocIds.includes(docId)) entry.attachmentDocIds.push(docId);
    entry.updatedAt = new Date().toISOString();
    audit(s, currentUserId() || "", currentOrgId() || "", "LINK_DOC", "JournalEntry", entryId, `Pièce jointe : ${doc.name}`);
  });
}

/** Détache une pièce justificative d'une écriture. */
export function unlinkDocumentFromEntry(docId: string): void {
  mutate((s) => {
    const doc = s.documents.find((x) => x.id === docId);
    if (!doc) return;
    const prev = doc.linkedEntryId;
    doc.linkedEntryId = null;
    if (prev) {
      const entry = s.entries.find((x) => x.id === prev);
      if (entry) entry.attachmentDocIds = entry.attachmentDocIds.filter((id) => id !== docId);
    }
    audit(s, currentUserId() || "", currentOrgId() || "", "UNLINK_DOC", "Document", docId, "Pièce détachée");
  });
}

/**
 * P29 — Nature de la pièce (facture, reçu, banque…). Une reclassification change
 * la lecture du dossier : elle s'audite, comme tout le reste.
 */
export function setDocCategory(docId: string, category: DocumentItem["category"]): void {
  mutate((s) => {
    const d = s.documents.find((x) => x.id === docId);
    if (!d) return;
    const before = d.category;
    if (before === category) return;
    d.category = category;
    audit(s, currentUserId() || "", currentOrgId() || "", "DOC_CATEGORY", "Document", docId,
      `Nature de la pièce : ${before} → ${category}`);
  });
}

// V0.6 — reclassement & statut documentaire
export function reclassifyDocument(docId: string, exercise: string, month: number, folder: DocFolder): void {
  mutate((s) => {
    const d = s.documents.find((x) => x.id === docId);
    if (!d) return;
    const avant = `${d.exercise} · mois ${d.month} · ${d.folder}`;
    d.exercise = exercise;
    d.month = month;
    d.folder = folder;
    if (d.docStatus === "non_classe") d.docStatus = "a_traiter";
    // P174 — déplacer une pièce la sort d'un dossier clos et la range ailleurs.
    audit(s, currentUserId() || "", currentOrgId() || "", "DOC_RECLASSIFY", "Document", docId,
      `${d.name} : ${avant} → ${exercise} · mois ${month} · ${folder}`);
  });
}

/**
 * P29 — Statut documentaire (à traiter, traité, comptabilisé, archivé).
 * Le statut décide de ce qui reste à faire : il est tracé, jamais silencieux.
 */
export function setDocStatus(docId: string, status: DocStatus): void {
  mutate((s) => {
    const d = s.documents.find((x) => x.id === docId);
    if (!d) return;
    const before = d.docStatus;
    if (before === status) return;
    d.docStatus = status;
    audit(s, currentUserId() || "", currentOrgId() || "", "DOC_STATUS", "Document", docId,
      `Statut documentaire : ${before} → ${status}`);
  });
}

/** Brouillon explicite : tous les choix viennent du comptable, jamais d'une supposition. */
export interface BrouillonPieceInput {
  docId: string; companyId: string; nature: "achat" | "vente"; date: string; journalId: string; reference: string;
  libelle: string; ht: number; tva: number; ttc: number; compteCharge: string;
  compteTva: string; compteTiers: string; tierId: string;
}

/**
 * Mutation locale sérialisée : contrôles et création dans la même mutation.
 * Ce garde-fou navigateur ne remplace pas une transaction ni des droits serveur.
 */
export async function creerBrouillonPiece(data: BrouillonPieceInput): Promise<{ ok: boolean; error?: string; entryId?: string; warning?: string }> {
  let result: { ok: boolean; error?: string; entryId?: string; warning?: string } = { ok: false, error: BROUILLON.erreurCreation };
  mutate((s) => {
    const fail = (error: string) => { result = { ok: false, error }; };
    const user = s.users.find((u) => u.id === s.session.userId);
    if (!user?.active || !hasPermission(user.role, "accounting.create") || !canAccessCompany(s, user, data.companyId)) return fail("Accès ou droit de création insuffisant pour ce dossier.");
    const company = s.companies.find((c) => c.id === data.companyId);
    if (!company || company.currency !== "XOF") return fail("Ce parcours ne prend en charge que les montants en XOF.");
    const doc = s.documents.find((d) => d.id === data.docId && d.companyId === data.companyId);
    if ((data.nature !== "achat" && data.nature !== "vente") || !doc || doc.folder !== data.nature) return fail("Pièce introuvable ou classement différent de la nature confirmée.");
    const vente = data.nature === "vente";
    if (doc.linkedEntryId || doc.docStatus === "comptabilise" || doc.docStatus === "archive" || doc.status === "archived" || s.entries.some((e) => e.sourceDocumentId === doc.id || e.attachmentDocIds.includes(doc.id))) return fail("Cette pièce est déjà liée à une écriture.");
    const journal = s.journals.find((j) => j.id === data.journalId && j.companyId === data.companyId && j.type === (vente ? "sales" : "purchases"));
    if (!journal) return fail("Sélectionnez un journal compatible avec la nature de la facture dans ce dossier.");
    const years = s.fiscalYears.filter((fy) => fy.companyId === data.companyId && fy.startDate <= data.date && data.date <= fy.endDate);
    if (years.length !== 1) return fail("La date doit appartenir à un seul exercice du dossier.");
    const matchingPeriods = s.periods.filter((p) => p.companyId === data.companyId && p.fiscalYearId === years[0].id && p.startDate <= data.date && data.date <= p.endDate);
    if (matchingPeriods.length !== 1 || matchingPeriods[0].status !== "open") return fail("La date doit appartenir à une seule période ouverte du dossier.");
    const placement = resolveAccountingDate(data.date, s.fiscalYears, s.periods, { companyId: data.companyId });
    if (!placement.ok || !placement.fiscalYear || !placement.period || placement.period.fiscalYearId !== placement.fiscalYear.id || data.date < placement.period.startDate || data.date > placement.period.endDate) return fail("Date, exercice ou période non valide ou fermé ; une période ouverte doit être configurée.");
    const reference = data.reference.trim();
    const label = data.libelle.trim();
    if (!reference || !label) return fail("Indiquez la référence et le libellé de l'opération.");
    if (s.entries.some((e) => e.companyId === data.companyId && e.reference.trim().toLocaleUpperCase() === reference.toLocaleUpperCase() && e.status !== "cancelled" && e.status !== "rejected")) return fail("Cette référence existe déjà dans le dossier : vérifiez le risque de doublon.");
    if (![data.ht, data.tva, data.ttc].every(Number.isSafeInteger) || data.ht <= 0 || data.tva < 0 || data.ttc <= 0 || data.ht + data.tva !== data.ttc || !Number.isSafeInteger(data.ht + data.tva)) return fail("Saisissez des montants entiers valides : HT + TVA doit être égal au TTC, sans arrondi automatique.");
    const account = (code: string) => s.accounts.find((a) => a.code === code && a.postable);
    if (!(vente ? /^7/ : /^[268]/).test(data.compteCharge) || !account(data.compteCharge) || !account(data.compteTiers) || (data.tva > 0 && (!data.compteTva.startsWith("4") || !account(data.compteTva)))) return fail("Choisissez des comptes imputables existants adaptés à la saisie proposée.");
    const codes = [data.compteCharge, data.compteTiers, ...(data.tva > 0 ? [data.compteTva] : [])];
    if (new Set(codes).size !== codes.length) return fail("Les comptes de charge, TVA et tiers doivent être distincts.");
    const tier = s.tiers.find((t) => t.id === data.tierId && t.companyId === data.companyId && t.type === (vente ? "customer" : "supplier"));
    if (!tier || incoherencesTiers([{ accountId: data.compteTiers, tierId: tier.id }], s.tiers).length > 0 || !data.compteTiers.startsWith(vente ? "41" : "40")) return fail("Sélectionnez un tiers du dossier compatible avec son compte collectif.");
    const id = uid();
    const number = nextEntryNumber(s.entries.filter((e) => e.companyId === data.companyId).map((e) => e.number), journal.code);
    const now = new Date().toISOString();
    const line = (accountId: string, debit: number, credit: number, thirdPartyId: string | null) => ({ id: uid(), accountId, label, debit, credit, taxCode: null, thirdPartyId, analytic: null });
    const lines = vente
      ? [line(data.compteTiers, data.ttc, 0, tier.id), line(data.compteCharge, 0, data.ht, null), ...(data.tva > 0 ? [line(data.compteTva, 0, data.tva, null)] : [])]
      : [line(data.compteCharge, data.ht, 0, null), ...(data.tva > 0 ? [line(data.compteTva, data.tva, 0, null)] : []), line(data.compteTiers, 0, data.ttc, tier.id)];
    s.entries.push({ id, companyId: data.companyId, fiscalYearId: placement.fiscalYear.id, periodId: placement.period.id, journalId: journal.id, number, date: data.date, reference, label, sourceDocumentId: doc.id, authorId: user.id, validatorId: null, status: "draft", lines, attachmentDocIds: [doc.id], createdAt: now, updatedAt: now });
    doc.linkedEntryId = id;
    audit(s, user.id, user.organizationId || "", "DOC_POST", "Document", doc.id, `${doc.name} → brouillon ${number} ; choix et montants confirmés par l'utilisateur`);
    result = { ok: true, entryId: id };
  });
  await attendreMutations();
  if (result.ok && storageSnapshot().persistError) result.warning = "Le brouillon est en mémoire mais sa sauvegarde locale a échoué. Exportez vos données et corrigez le stockage.";
  return result;
}

// ---------------- Bank ----------------
export function addBankTransaction(bankAccountId: string, companyId: string, date: string, label: string, amount: number): void {
  mutate((s) => {
    s.bankTransactions.push({ id: uid(), bankAccountId, companyId, date, label, amount, reconciled: false, matchedEntryId: null });
    audit(s, currentUserId() || "", currentOrgId() || "", "BANK_TX", "BankTransaction", "", `Transaction ${label}`);
  });
}

export function toggleReconcile(txId: string): void {
  mutate((s) => {
    const t = s.bankTransactions.find((x) => x.id === txId);
    if (t) {
      t.reconciled = !t.reconciled;
      audit(s, currentUserId() || "", currentOrgId() || "", "RECONCILE", "BankTransaction", txId, t.reconciled ? "Rapproché" : "Annulé");
    }
  });
}

// ---------------- Fixed assets ----------------
export function addFixedAsset(companyId: string, data: { name: string; accountCode: string; cost: number; usefulLifeYears: number; residualValue: number; acquisitionDate: string }): void {
  mutate((s) => {
    const id = uid();
    s.fixedAssets.push({ id, companyId, name: data.name, category: "Immobilisation", accountCode: data.accountCode, acquisitionDate: data.acquisitionDate, cost: data.cost, residualValue: data.residualValue, usefulLifeYears: data.usefulLifeYears, method: "linear", status: "active" });
    // P174 — une immobilisation décide des amortissements de plusieurs exercices.
    audit(s, currentUserId() || "", currentOrgId() || "", "CREATE_FIXED_ASSET", "FixedAsset", id,
      `${data.name} · ${data.cost} FCFA · ${data.usefulLifeYears} ans · acquise le ${data.acquisitionDate}`);
  });
}

export function depreciationSchedule(cost: number, residual: number, years: number): { year: number; annuity: number; cumulative: number; netBookValue: number }[] {
  const base = cost - residual;
  const annuity = base / years;
  const rows = [];
  let cumul = 0;
  for (let y = 1; y <= years; y++) {
    cumul += annuity;
    rows.push({ year: y, annuity, cumulative: cumul, netBookValue: cost - cumul });
  }
  return rows;
}

// ---------------- Tax ----------------

/** « 2026-07-01 » ou « aucune (toute période) » — la même phrase que la P177. */
function direDate(v: string | null | undefined): string {
  return v ?? "aucune (toute période)";
}

/**
 * P186 — retirer **un montant** d'un lettrage, au lieu de tout le code.
 *
 * La P150 savait lettrer un montant partiel ; le geste inverse n'existait pas :
 * ramener un règlement de 60 000 à 40 000 obligeait à délettrer tout le code puis
 * à relettrer, et le journal perdait la nuance. Ici on retire un montant, on dit
 * ce qui reste, et la ligne redevient ouverte quand le retrait emporte tout.
 */
export function unletterMontant(entryId: string, lineId: string, montant: number, motif: string): ActionIssue {
  const texte = String(motif ?? "").trim();
  if (texte.length < 3) return { ok: false, error: messageRefus("RETRAIT_MOTIF") };
  const db = getDB();
  const entree = db.entries.find((e) => e.id === entryId);
  const ligne = entree?.lines.find((l) => l.id === lineId);
  if (!entree || !ligne) return { ok: false, error: messageRefus("RETRAIT_LIGNE_INTROUVABLE") };
  const verrou = verrouLettrage([{ entryId, lineId }], db);
  if (verrou) return refus("Retrait refusé : période clôturée pour", verrou);
  const verdict = verdictDelettragePartiel(ligne, montant);
  if (!verdict.ok) return { ok: false, error: verdict.error! };
  const code = String(ligne.letter);

  mutate((s) => {
    const e = s.entries.find((x) => x.id === entryId);
    const l = e?.lines.find((x) => x.id === lineId);
    if (!l) return;
    const retire = Math.round(montant);
    if (verdict.retireTout) {
      l.letter = null;
      l.letteredAmount = null;
    } else {
      l.letteredAmount = verdict.restant && verdict.restant > 0 ? verdict.restant : null;
    }
    audit(s, currentUserId() || "", currentOrgId() || "", "UNLETTER", "JournalEntryLine", code,
      `${phraseDelettragePartiel(code, retire, verdict.restant ?? 0)} — motif : ${texte}` + ` · lignes: ${entryId}:${lineId}`);
  });
  return { ok: true };
}

/**
 * P185 — retirer une version du registre, en disant pourquoi.
 *
 * La P184 signale deux versions datées du même jour sans offrir de geste : un
 * écart nommé doit pouvoir se résoudre là où il est nommé. Le retrait exige un
 * motif, laisse au moins une version du code, et laisse une trace — sans quoi un
 * registre se viderait en silence.
 */
export function retirerVersionRegle(id: string, motif: string): ActionIssue {
  const db = getDB();
  const rule = db.taxRules.find((r) => r.id === id);
  if (!rule) return { ok: false, error: messageRefus("REGLE_FISCALE_INCONNUE", { id }) };
  const groupes = regrouperParCode(db.taxRules, new Date().toISOString().slice(0, 10));
  const verdict = verdictRetraitVersion(groupes, rule.code, id, motif);
  if (!verdict.ok) return { ok: false, error: verdict.error! };
  const texte = String(motif ?? "").trim();
  mutate((s) => {
    const i = s.taxRules.findIndex((r) => r.id === id);
    if (i < 0) return;
    const [retiree] = s.taxRules.splice(i, 1);
    // P189 — la version retirée se range : le registre la perd, la corbeille la garde.
    s.taxRuleTrash.push({ regle: retiree, retireeLe: new Date().toISOString(), motif: texte });
    const quand = retiree.effectiveFrom ?? "sans date";
    audit(s, currentUserId() || "", currentOrgId() || "", "TAX_RULE_DELETE", "TaxRule", id,
      `${rule.code} — version du ${quand} (${retiree.rate} %) retirée — motif : ${texte}`);
  });
  return { ok: true };
}

/**
 * P189 — ce qui a été retiré se restaure là où il a été retiré.
 *
 * La corbeille garde la version **intacte** (id, taux, base, date, paramètres) ;
 * la restauration la remet telle quelle, exige son motif, refuse de recréer un
 * chevauchement de dates, et laisse une trace. Rien n'est recalculé : les
 * déclarations déjà générées ne changent pas.
 */
export function restaurerVersionRegle(id: string, motif: string): ActionIssue {
  const db = getDB();
  const verdict = verdictRestauration(db.taxRuleTrash, db.taxRules, id, motif);
  if (!verdict.ok) return { ok: false, error: verdict.error! };
  const texte = String(motif ?? "").trim();
  mutate((s) => {
    const i = s.taxRuleTrash.findIndex((e) => e.regle.id === id);
    if (i < 0) return;
    const [entree] = s.taxRuleTrash.splice(i, 1);
    s.taxRules.push(entree.regle);
    const quand = entree.regle.effectiveFrom ?? "sans date";
    audit(s, currentUserId() || "", currentOrgId() || "", "TAX_RULE_RESTORE", "TaxRule", id,
      `${entree.regle.code} — version du ${quand} (${entree.regle.rate} %) restaurée — motif : ${texte}`);
  });
  return { ok: true };
}

/**
 * P194 — la langue de l'interface se choisit, et se garde.
 *
 * Ce n'est pas un fait de dossier : aucune trace d'audit, et le journal n'a rien
 * à en dire (une exemption motivée le déclare à la garde `audit:trace`). Une
 * valeur inconnue retombe sur le français au lieu d'être écrite.
 */
export function setLangue(langue: string): ActionIssue {
  const propre = langueDepuis(langue);
  const avant = getDB().preferences.langue;
  if (avant === propre) return { ok: true };
  mutate((s) => {
    s.preferences = { ...s.preferences, langue: propre };
  });
  return { ok: true };
}

/**
 * P193 — une version retirée peut être **oubliée**, pas effacée en silence.
 *
 * La P189 a rangé les versions retirées : le registre les perd, la corbeille les
 * garde. Sans borne, « oublié » redevenait impossible. Ici l'oubli existe — après
 * un trimestre de corbeille, avec son motif, et le journal garde la description
 * complète de ce qui disparaît (code, date d'effet, taux, motif du retrait).
 */
export function oublierVersionRegle(id: string, motif: string): ActionIssue {
  const db = getDB();
  const verdict = verdictOubli(db.taxRuleTrash, id, motif, new Date().toISOString().slice(0, 10));
  if (!verdict.ok) return { ok: false, error: verdict.error! };
  const entree = verdict.entree!;
  mutate((s) => {
    const i = s.taxRuleTrash.findIndex((e) => e.regle.id === id);
    if (i < 0) return;
    s.taxRuleTrash.splice(i, 1);
    audit(s, currentUserId() || "", currentOrgId() || "", "TAX_RULE_FORGET", "TaxRule", id,
      phraseOubliTrace(entree, motif));
  });
  return { ok: true };
}

/**
 * P179 — un changement de taux est un fait daté : il **crée une version**.
 *
 * Avant, changer le taux réécrivait toutes les reprises du code et décaler la
 * date écrasait la précédente : la version remplacée n'existait plus que dans
 * le journal, et deux règles du même code pouvaient prendre effet le même jour
 * sans que rien ne le dise. Ici la devancière reste **intacte**, la date déjà
 * prise est refusée, et il n'y a qu'un geste — donc qu'une trace.
 */
export function enregistrerVersionRegle(id: string, changement: ChangementRegle): ActionIssue {
  const db = getDB();
  const rule = db.taxRules.find((r) => r.id === id);
  if (!rule) return { ok: false, error: messageRefus("REGLE_FISCALE_INCONNUE", { id }) };
  const verdict = verdictNouvelleVersion(db.taxRules, rule, changement);
  if (!verdict.ok) return { ok: false, error: verdict.error };

  if (verdict.mode === "rien") return { ok: true };
  const date = changement.dateEffet === null || changement.dateEffet === "" ? null : changement.dateEffet;
  const taux = changement.taux;

  mutate((s) => {
    const r = s.taxRules.find((x) => x.id === id);
    if (!r) return;
    if (verdict.mode === "maj") {
      const avant = `${r.rate} %${r.verified ? " · vérifiée" : ""}`;
      r.rate = taux;
      r.verified = changement.verifie;
      const apres = `${taux} %${changement.verifie ? " · vérifiée" : ""}`;
      audit(s, currentUserId() || "", currentOrgId() || "", "TAX_RULE_EDIT", "TaxRule", id,
        `${r.code} — ${avant} → ${apres}`);
      return;
    }
    if (verdict.mode === "date") {
      const avant = r.effectiveFrom ?? null;
      r.effectiveFrom = date ?? undefined;
      r.verified = changement.verifie;
      audit(s, currentUserId() || "", currentOrgId() || "", "TAX_RULE_DATE", "TaxRule", id,
        `${r.code} — date d'effet : ${direDate(avant)} → ${direDate(date)}`);
      return;
    }
    // Nouvelle version : la devancière n'est pas touchée, pas même son badge.
    const copie: TaxRuleRef = {
      ...r,
      id: idVersion(r, date),
      rate: taux,
      verified: changement.verifie,
      note: r.note,
      effectiveFrom: date ?? undefined,
    };
    s.taxRules.push(copie);
    audit(s, currentUserId() || "", currentOrgId() || "", "TAX_RULE_VERSION", "TaxRule", copie.id,
      `${r.code} — nouvelle version ${date ? `au ${date}` : "sans date"} : ${r.rate} % → ${taux} %`);
  });
  return { ok: true };
}

/**
 * P178 — les deux seuils fiscaux que le code portait en dur se règlent ici.
 *
 * Le seuil de la trimestrialité de TVA (27 bis) et la durée de report des
 * déficits (27 ter) sont des **données** : ils changent par la loi. Ils
 * s'attachent donc à la règle qui les porte — et non à une livraison — se
 * règlent à l'écran, se tracent, et retombent sur le défaut quand on les retire.
 */
export function parametrerRegle(
  id: string,
  parametre: "seuilTvaTrimestrielle" | "reportDeficitAnnees",
  valeur: number | null,
): ActionIssue {
  const db = getDB();
  const regle = db.taxRules.find((r) => r.id === id);
  if (!regle) return { ok: false, error: messageRefus("REGLE_FISCALE_INCONNUE", { id }) };
  const verdict = validerParametreRegle(parametre, regle.code, valeur);
  if (!verdict.ok) return { ok: false, error: verdict.error! };
  const avant = regle[parametre] ?? null;
  const apres = verdict.valeur ?? null;
  if (avant === apres) return { ok: true };
  mutate((s) => {
    const r = s.taxRules.find((x) => x.id === id);
    if (!r) return;
    if (apres === null) delete r[parametre];
    else r[parametre] = apres;
    audit(s, currentUserId() || "", currentOrgId() || "", "TAX_RULE_PARAM", "TaxRule", id,
      `${r.code} — ${phraseParametre(parametre, avant, apres)}`);
  });
  return { ok: true };
}

/** Libellé de période TVA (« novembre 2026 ») — même format que l'écran. */
export function tvaPeriodLabel(year: number, month: number): string {
  return new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(new Date(year, month, 1));
}

/** Mois précédant un couple (année, mois 0-indexé). */
export function previousMonth(year: number, month: number): { year: number; month: number } {
  return month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 };
}

/*
 * P91 — `tvaCreditReporte` vivait ici : il refaisait à la main ce que la
 * génération d'une déclaration fait par libellé (`tvaCreditDePeriode` avec le
 * libellé résolu), et supposait « mois précédent » — faux pour un trimestriel.
 * Le chemin vivant est la lecture par libellé ; l'enveloppe est partie.
 */

/**
 * P48 — crédit porté par la déclaration d'une période nommée.
 * Le libellé est la clé : « juin 2026 » comme « T1 2026 ». La lecture reste la
 * même (champ structuré P39, à défaut la ligne ad hoc du breakdown).
 */
export function tvaCreditDePeriode(companyId: string, label: string): number {
  const decl = getDB().taxDeclarations
    .filter((d) => d.companyId === companyId && d.taxCode === "TVA" && d.periodLabel === label)
    .at(-1);
  if (!decl) return 0;
  if (typeof decl.creditReporte === "number") return Math.max(0, decl.creditReporte);
  return Math.max(0, decl.breakdown.find((b) => b.label === "Crédit de TVA à reporter")?.amount ?? 0);
}

/** P48 — périodicité déclarative de la TVA. */
export type TvaPeriodicite = "mensuelle" | "trimestrielle";

/** P48 — période demandée : un mois (0-indexé) ou un trimestre. */
interface TvaPeriode {
  year: number;
  month?: number;
  quarter?: 1 | 2 | 3 | 4;
}

interface TvaPeriodeResolue {
  periodicite: TvaPeriodicite;
  label: string;
  /** Libellé de la période précédente, pour relire son crédit. */
  previousLabel: string | null;
  dueDate: string;
  year: number;
  months: number[];
  quarter: 1 | 2 | 3 | 4;
}

/** Libellé d'un trimestre (« T1 2026 »). */
export function tvaQuarterLabel(year: number, quarter: 1 | 2 | 3 | 4): string {
  return `T${quarter} ${year}`;
}

/**
 * P48 — résout la période déclarée selon la périodicité du dossier.
 * Mensuelle : un mois. Trimestrielle : trois mois consécutifs, avec l'échéance
 * du 15 du mois suivant le trimestre. Le mois fourni sert à déduire le trimestre
 * quand l'appelant n'en donne pas : jamais de période inventée hors exercice.
 */
export function resolveTvaPeriode(
  periodicite: TvaPeriodicite,
  periode: TvaPeriode,
  holidays: Record<string, string> = {},
): TvaPeriodeResolue {
  const year = Math.round(periode.year);
  const monthFromQuarter = periode.quarter ? (periode.quarter - 1) * 3 : undefined;
  const month = Number.isFinite(periode.month as number) ? (periode.month as number) : monthFromQuarter;
  const quarter: 1 | 2 | 3 | 4 = periode.quarter ?? quarterOf(Math.max(0, Math.min(11, month ?? 0)));

  if (periodicite === "trimestrielle") {
    const previous = quarter === 1
      ? { year: year - 1, quarter: 4 as const }
      : { year, quarter: (quarter - 1) as 1 | 2 | 3 };
    return {
      periodicite,
      label: tvaQuarterLabel(year, quarter),
      previousLabel: tvaQuarterLabel(previous.year, previous.quarter),
      dueDate: computeQuarterlyDueDate(year, quarter, holidays),
      year,
      months: [(quarter - 1) * 3, (quarter - 1) * 3 + 1, (quarter - 1) * 3 + 2],
      quarter,
    };
  }

  const m = Math.max(0, Math.min(11, month ?? 0));
  const prev = previousMonth(year, m);
  return {
    periodicite: "mensuelle",
    label: tvaPeriodLabel(year, m),
    previousLabel: tvaPeriodLabel(prev.year, prev.month),
    dueDate: computeMonthlyDueDate(year, m, holidays),
    year,
    months: [m],
    quarter: quarterOf(m),
  };
}

/**
 * P48 — la périodicité TVA est une donnée du dossier, pas une convention
 * implicite : la changer change le découpage de toutes les déclarations à venir.
 */
export function setCompanyTvaPeriodicite(
  companyId: string,
  periodicite: TvaPeriodicite,
): { ok: boolean; error?: string } {
  if (periodicite !== "mensuelle" && periodicite !== "trimestrielle") {
    return { ok: false, error: messageRefus("PERIODICITE_INCONNUE") };
  }
  const db = getDB();
  const company = db.companies.find((c) => c.id === companyId);
  if (!company) return { ok: false, error: messageRefus("DOSSIER_INTROUVABLE") };
  const avant = company.tvaPeriodicity ?? "mensuelle";
  if (avant === periodicite) return { ok: true };
  mutate((s) => {
    const c = s.companies.find((x) => x.id === companyId);
    if (!c) return;
    c.tvaPeriodicity = periodicite;
    audit(s, currentUserId() || "", c.organizationId, "COMPANY_TVA_PERIODICITE", "Company", companyId,
      `Périodicité TVA du dossier ${c.name} : ${avant} → ${periodicite}`);
  });
  return { ok: true };
}

/**
 * P40 — le pays du dossier décide de ce qui est « national » : un fournisseur
 * togolais pour un dossier sénégalais est un fournisseur **étranger**, donc un
 * achat à autoliquider. Changer ce pays change la lecture fiscale de tout le
 * portefeuille de tiers : la modification est tracée.
 */
export function setCompanyCountry(companyId: string, country: string): { ok: boolean; error?: string } {
  const next = normalizePays(country);
  if (!next) return { ok: false, error: messageRefus("PAYS_INCONNU") };
  const db = getDB();
  const company = db.companies.find((c) => c.id === companyId);
  if (!company) return { ok: false, error: messageRefus("DOSSIER_INTROUVABLE") };
  const before = paysDossierDe(company);
  if (before === next) return { ok: true };
  const etrangers = db.tiers.filter((t) => t.companyId === companyId && tiersEtranger(t, next)).length;
  mutate((s) => {
    const c = s.companies.find((x) => x.id === companyId);
    if (!c) return;
    c.country = next;
    audit(s, currentUserId() || "", c.organizationId, "COMPANY_PAYS", "Company", companyId,
      `Pays du dossier ${c.name} : ${paysLabel(before)} → ${paysLabel(next)} · ${etrangers} tiers désormais étrangers`);
  });
  return { ok: true };
}

export function generateTvaDeclaration(
  companyId: string,
  period?: TvaPeriode,
): { ok: boolean; error?: string } {
  const db = getDB();
  const entries = db.entries.filter((e) => e.companyId === companyId);
  // P21 : le régime déclaré décide. On ne dépose pas la déclaration d'un autre
  // contribuable, et on n'en dépose pas du tout si le dossier est exonéré.
  const company = db.companies.find((c) => c.id === companyId);
  if (!company) return { ok: false, error: messageRefus("DOSSIER_INTROUVABLE") };
  // P39 — le crédit de la période précédente s'impute ici, une seule fois.
  // P47 — la déclaration porte sur SA période (jamais l'exercice entier).
  // P48 — la périodicité du dossier décide du découpage : mois ou trimestre.
  const periodicite: TvaPeriodicite = company.tvaPeriodicity ?? "mensuelle";
  const fallback: TvaPeriode = { year: new Date().getFullYear(), month: new Date().getMonth() };
  const when = period ?? fallback;
  const resolved = resolveTvaPeriode(periodicite, when, holidayMonthMap());
  const periodEntries = periodicite === "trimestrielle"
    ? entriesForQuarter(entries, resolved.year, resolved.quarter)
    : entriesForMonth(entries, resolved.year, resolved.months[0]);
  const creditAnterieur = resolved.previousLabel ? tvaCreditDePeriode(companyId, resolved.previousLabel) : 0;
  // P154 — la déclaration calcule avec la règle **annoncée** au dossier : portée
  // du régime, catégorie, et version applicable à l'exercice de la période.
  // P172 — la règle retenue est celle **en vigueur à la fin de la période**
  // déclarée : une règle qui prend effet au 1er juillet ne calcule pas juin.
  const finDePeriode = new Date(Date.UTC(resolved.year, resolved.months[resolved.months.length - 1] + 1, 0)).toISOString().slice(0, 10);
  const scope = resolveTaxRule(db.taxRules, "TVA", profileOfCompany(company), resolved.year, finDePeriode);
  if (!scope.shouldCompute || !scope.rule) return { ok: false, error: scope.message };
  const rule = scope.rule;
  const res = computeTax("TVA", periodEntries, db.taxRules, { creditAnterieur, rule });
  if (!res) return { ok: false, error: messageRefus("TVA_NON_CALCULABLE") };

  // P11 : la déclaration reprend la ventilation par taux de l'écran (18 / 9 /
  // exonéré), et non un décompte à un seul taux.
  const vent = ventilateVat(periodEntries, db.accounts, {
    tiers: db.tiers.filter((t) => t.companyId === companyId),
    paysDossier: paysDossierDe(company),
  });
  const ventilation = vent.bands.flatMap((b) => [
    { label: `Base HT ${b.label}`, amount: b.base },
    { label: `TVA ${b.label}`, amount: b.vat },
  ]);

  // P54 — une déclaration trimestrielle doit dire ses trois mois : une TVA
  // trimestrielle agrégée ne se défend pas devant l'administration, et le
  // client ne peut pas expliquer d'où vient le chiffre. Les mois sont calculés
  // par `computeTax` (même moteur), sans crédit — le crédit s'impute au
  // trimestre — puis contrôlés : la somme des nets mensuels est le net du
  // trimestre, au franc près.
  const detailMois = periodicite === "trimestrielle"
    ? resolved.months.map((m) => {
      const monthEntries = entriesForMonth(entries, resolved.year, m);
      const r = computeTax("TVA", monthEntries, db.taxRules, { rule });
      return {
        label: tvaPeriodLabel(resolved.year, m),
        base: r?.base ?? 0,
        net: r?.tva?.net ?? 0,
        ecritures: monthEntries.length,
      };
    })
    : [];
  const sommeNetsMois = detailMois.reduce((s, m) => s + m.net, 0);
  const netTrimestre = res.tva?.net ?? 0;
  const lignesMois = detailMois.flatMap((m) => [
    { label: `Base HT — ${m.label}`, amount: m.base },
    { label: `TVA nette — ${m.label}`, amount: m.net },
  ]);
  const ligneControle = detailMois.length > 0
    ? [{
      label: "Contrôle trimestre : Σ TVA nette des mois − TVA nette du trimestre",
      amount: sommeNetsMois - netTrimestre,
    }]
    : [];

  const due = resolved.dueDate;
  const label = resolved.label;
  const creditReporte = res.tva?.creditReporte ?? 0;
  const breakdown = [
    ...lignesMois,
    ...ligneControle,
    ...ventilation,
    ...res.breakdown,
    // P47 — un mois sans écriture est une déclaration « néant », dite comme telle.
    ...(periodEntries.length === 0
      ? [{ label: `Aucune écriture comptabilisée sur ${label}`, amount: 0 }]
      : []),
  ].map((b) => ({ label: b.label, amount: b.amount, rule: rule.code, source: rule.source }));

  mutate((s) => {
    s.taxDeclarations.push({
      id: uid(),
      companyId,
      taxCode: "TVA",
      periodLabel: label,
      base: res.base,
      amount: res.montant,
      breakdown,
      status: "ready",
      dueDate: due,
      createdAt: new Date().toISOString(),
      creditAnterieur,
      creditReporte,
    });
    audit(s, currentUserId() || "", currentOrgId() || "", "GEN_TVA", "TaxDeclaration", companyId,
      `TVA ${label} (${periodicite}) générée : ${res.montant} FCFA · ${periodEntries.length} écriture(s) de la période · échéance ${due} · crédit antérieur imputé ${creditAnterieur} · crédit reportable ${creditReporte}`);
  });
  return { ok: true };
}

/**
 * P11 — Déclaration IS de l'exercice.
 * Le résultat fiscal vient de `computeTax` (donc des réintégrations et
 * déductions saisies), l'échéance de la règle de report au jour ouvré, et
 * l'impôt dû du maximum entre IS calculé et minimum de perception.
 */
export function generateIsDeclaration(companyId: string, exercise: string): { ok: boolean; error?: string } {
  const db = getDB();
  const entries = db.entries.filter((e) => e.companyId === companyId);
  const company = db.companies.find((c) => c.id === companyId);
  if (!company) return { ok: false, error: messageRefus("DOSSIER_INTROUVABLE") };
  // P154 — la déclaration porte la règle du régime **et** la version de
  // l'exercice déclaré : une règle versionnée pour un exercice futur ne calcule pas.
  // P172 — l'IS d'un exercice se calcule avec la règle en vigueur au 31 décembre.
  const scope = resolveTaxRule(db.taxRules, "IS", profileOfCompany(company), Number(exercise), `${exercise}-12-31`);
  if (!scope.shouldCompute || !scope.rule) return { ok: false, error: scope.message };
  const rule = scope.rule;

  const adjustments = fiscalAdjustmentsFor(companyId, exercise);
  // P36 — chaîne du crédit d'impôt : le crédit constaté sur la déclaration de
  // l'exercice précédent s'impute ici, une seule fois.
  const previous = db.taxDeclarations
    .filter((d) => d.companyId === companyId && d.taxCode === "IS" && d.periodLabel === `Exercice ${Number(exercise) - 1}`)
    .at(-1);
  const creditAnterieur = previous
    ? Math.max(0, previous.creditReporte ?? previous.breakdown.find((b) => b.label === IS_LABEL_CREDIT)?.amount ?? 0)
    : 0;
  // P46 — le déficit des exercices antérieurs n'est plus perdu : `base` étant
  // bornée à zéro, il fallait un champ signé pour le transporter.
  // P178/P180 — la fenêtre de report vient de la règle IS en vigueur (27 ter), et
  // se lit **ici** comme dans les contrôles et la liasse : un seul lieu, une
  // seule valeur, donc une seule vérité sur ce qui est encore imputable.
  const deficitsReportables = deficitsReportablesAt(
    db.taxDeclarations.filter((d) => d.companyId === companyId && d.taxCode === "IS"),
    exercise,
    optionsFenetre(fenetreReportDepuisRegles(db.taxRules, exercise)),
  );
  // P55 — la déclaration porte sur **son** exercice. Elle était calculée sur
  // toutes les écritures du dossier : une déclaration 2025 aurait repris le
  // chiffre d'affaires de 2026. Un exercice vide est refusé, jamais complété
  // par le forfait du minimum de perception sur un CA inexistant.
  // P58 — et quand l'exercice est **décalé** (1er juillet → 30 juin), il est
  // borné par ses dates : le préfixe d'année ne suffit plus.
  const fiscalYear = exerciceDe(db.fiscalYears, companyId, exercise);
  const entriesExercice = fiscalYear
    ? entriesDeExercice(entries, fiscalYear)
    : entriesForExercise(entries, exercise);
  if (entriesExercice.length === 0) {
    return {
      ok: false,
      error: messageRefus("AUCUNE_ECRITURE_EXERCICE", { exercice: exercise, detail: fiscalYear ? ` (${fiscalYear.startDate} → ${fiscalYear.endDate})` : "" }),
    };
  }
  const res = computeTax("IS", entriesExercice, db.taxRules, { adjustments, creditAnterieur, deficitsReportables, rule });
  if (!res || !res.is) return { ok: false, error: messageRefus("IS_NON_CALCULABLE") };

  const year = Number.parseInt(exercise, 10);
  if (!Number.isFinite(year)) return { ok: false, error: messageRefus("EXERCICE_FORMAT") };
  const due = computeAnnualDueDate("IMPOT_BENEFICE", year, holidayMonthMap());
  const is = res.is;

  mutate((s) => {
    s.taxDeclarations.push({
      id: uid(),
      companyId,
      taxCode: "IS",
      periodLabel: `Exercice ${exercise}`,
      base: Math.max(0, is.resultatFiscalArrondi),
      // P36 — une déclaration dit ce qui reste à payer, pas ce qui a déjà été payé.
      amount: is.resteAPayer,
      breakdown: res.breakdown.map((b) => ({ label: b.label, amount: b.amount, rule: rule.code, source: rule.source })),
      status: "ready",
      dueDate: due,
      createdAt: new Date().toISOString(),
      creditAnterieur: is.creditAnterieur,
      creditReporte: is.creditReporte,
      resultatFiscal: is.resultatFiscalArrondi,
      deficitImpute: is.deficitImpute,
      deficitsReportables: is.deficitRestant,
    });
    audit(s, currentUserId() || "", currentOrgId() || "", "GEN_IS", "TaxDeclaration", companyId,
      `IS ${exercise} généré sur ${entriesExercice.length} écriture(s) de l'exercice${fiscalYear ? ` (${fiscalYear.startDate} → ${fiscalYear.endDate})` : ""} : dû ${is.impotDu}, acomptes ${is.acomptes}, reste à payer ${is.resteAPayer}, crédit reportable ${is.creditReporte} (résultat fiscal ${is.resultatFiscalArrondi}, minimum ${is.minimumPerception}, déficit imputé ${is.deficitImpute}, déficit restant ${is.deficitRestant}) · échéance ${due}`);
  });
  return { ok: true };
}

export function setDeadlineStatus(id: string, status: DeclarationStatus): void {
  mutate((s) => {
    const d = s.taxDeadlines.find((x) => x.id === id);
    if (!d) return;
    const avant = d.status;
    d.status = status;
    // P174 — une échéance fiscale passée à « déposée » se trace, et seulement
    // si elle change d'état.
    if (avant !== status) audit(s, currentUserId() || "", currentOrgId() || "", "TAX_DEADLINE_STATUS", "TaxDeadline", id, `${d.label} (${d.taxCode}) : ${avant} → ${status}`);
  });
}

// ---------------- Missions / tasks ----------------
export function addMission(companyId: string, title: string, type: string, dueDate: string): void {
  const orgId = currentOrgId() || "";
  mutate((s) => {
    const id = uid();
    s.missions.push({ id, organizationId: orgId, companyId, title, type, status: "todo", assigneeId: currentUserId(), dueDate, progress: 0 });
    // P174 — une mission engage le cabinet sur un dossier et une échéance.
    audit(s, currentUserId() || "", orgId, "CREATE_MISSION", "Mission", id, `Mission « ${title} » (${type}) · échéance ${dueDate}`);
  });
}

/** P127 — une tâche peut se rattacher à une mission du **même** dossier. */
export function addTask(companyId: string | null, title: string, priority: "low" | "medium" | "high", dueDate: string, missionId: string | null = null): void {
  const orgId = currentOrgId() || "";
  mutate((s) => {
    const id = uid();
    s.tasks.push({ id, companyId, organizationId: orgId, missionId, title, status: "todo", priority, dueDate, assigneeId: currentUserId() });
    // P174 — la tâche suit les mêmes règles que son statut : elle se trace.
    audit(s, currentUserId() || "", orgId, "CREATE_TASK", "Task", id, `Tâche « ${title} » · échéance ${dueDate}`);
  });
}

/**
 * P167 — rattacher (ou détacher) une tâche à une mission, même après coup.
 *
 * Refus nommés, jamais silencieux : une tâche de cabinet n'a pas de mission de
 * dossier, une mission d'un autre dossier ne se prend pas, et une mission
 * inconnue ne s'invente pas. Le geste est tracé, et ne trace **rien** quand il
 * ne change rien.
 */
export function setTaskMission(taskId: string, missionId: string | null): { ok: boolean; error?: string } {
  const s = getDB();
  const tache = s.tasks.find((t) => t.id === taskId);
  if (!tache) return { ok: false, error: messageRefus("TACHE_INCONNUE", { id: taskId }) };
  const verdict = verifierRattachementTache(tache, s.missions, missionId);
  if (!verdict.ok) return verdict;
  if ((tache.missionId ?? null) === verdict.missionId) return { ok: true };
  mutate((etat) => {
    const t = etat.tasks.find((x) => x.id === taskId);
    if (!t) return;
    t.missionId = verdict.missionId;
    const mission = verdict.missionId ? etat.missions.find((m) => m.id === verdict.missionId) ?? null : null;
    audit(etat, currentUserId() || "", currentOrgId() || "", "AFFECT_TASK_MISSION", "Task", taskId, texteRattachement(mission));
  });
  return { ok: true };
}

/**
 * P170 — la progression d'une mission se change d'un geste, et ce geste est
 * borné.
 *
 * La P169 constatait l'écart entre la progression déclarée et les tâches faites
 * sans offrir de quoi le résoudre : aucune action n'écrivait `progress`. Ici la
 * valeur est bornée à 0–100, l'écriture est tracée (`MISSION_PROGRESS`, avec
 * l'avant et l'après), et un geste qui ne change rien ne trace rien.
 */
export function setMissionProgress(missionId: string, valeur: number): { ok: boolean; error?: string } {
  const s = getDB();
  const mission = s.missions.find((m) => m.id === missionId);
  if (!mission) return { ok: false, error: messageRefus("MISSION_INCONNUE", { id: missionId }) };
  const bornee = bornerProgression(valeur);
  if (bornee === null) return { ok: false, error: messageRefus("PROGRESSION_ILLISIBLE", { valeur: String(valeur) }) };
  if (mission.progress === bornee) return { ok: true };
  mutate((etat) => {
    const m = etat.missions.find((x) => x.id === missionId);
    if (!m) return;
    const avant = m.progress;
    m.progress = bornee;
    audit(etat, currentUserId() || "", currentOrgId() || "", "MISSION_PROGRESS", "Mission", missionId, `Progression ${avant} % → ${bornee} %`);
  });
  return { ok: true };
}

/**
 * P173 — terminer (ou rouvrir) une tâche, et le dire au journal.
 *
 * Le geste existait sans trace : le journal chaînait tous les autres, pas
 * celui-là, et une tâche inconnue était avalée en silence. Ici :
 *   - tâche inconnue ou statut inconnu → refus nommé, rien n'est écrit ;
 *   - statut identique → rien à écrire, donc rien à tracer (geste nul) ;
 *   - statut changé → `TASK_STATUS` sur `Task`, avec l'avant et l'après.
 */
export function setTaskStatus(id: string, status: Task["status"]): ActionIssue {
  const s = getDB();
  const tache = s.tasks.find((t) => t.id === id);
  if (!tache) return { ok: false, error: messageRefus("TACHE_INCONNUE", { id }) };
  if (!estStatutTache(status)) return { ok: false, error: messageRefus("STATUT_INCONNU", { statut: String(status) }) };
  if (tache.status === status) return { ok: true };
  mutate((etat) => {
    const t = etat.tasks.find((x) => x.id === id);
    if (!t) return;
    const avant = t.status;
    t.status = status;
    audit(etat, currentUserId() || "", currentOrgId() || "", "TASK_STATUS", "Task", id, phraseStatutTache(t.title, avant, status));
  });
  return { ok: true };
}

// ---------------- Notifications ----------------
export function markNotificationRead(id: string): void {
  mutate((s) => {
    const n = s.notifications.find((x) => x.id === id);
    if (n) n.read = true;
  });
}

export function markAllNotificationsRead(orgId: string): void {
  mutate((s) => {
    s.notifications.forEach((n) => {
      if (n.organizationId === orgId) n.read = true;
    });
  });
}

// ---------------- Compliance ----------------
export function resolveCompliance(id: string): void {
  mutate((s) => {
    const c = s.complianceIssues.find((x) => x.id === id);
    if (!c || c.resolved) return;
    c.resolved = true;
    // P175 — clore un contrôle de conformité est une décision, pas un clic muet.
    audit(s, currentUserId() || "", currentOrgId() || "", "COMPLIANCE_RESOLVED", "ComplianceIssue", id,
      `${c.title} (${c.severity})`);
  });
}

// ---------------- Client requests (centre de demandes) ----------------
function nextClientReqNumber(s: DBState): string {
  // Numéro unique : prend le max des numéros existants (+1) pour éviter tout doublon après suppressions
  let max = 0;
  for (const r of s.clientRequests) {
    const m = /DEM-(\d+)/.exec(r.number || "");
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return "DEM-" + String(max + 1).padStart(4, "0");
}

/**
 * Crée une demande émise par l'entreprise vers SON cabinet.
 * Correction isolation : la notification et le `organizationId` de la demande
 * pointent désormais vers le CABINET rattaché (cabinetOrganizationId) — avant,
 * l'appel du portail passait l'org de l'entreprise elle-même, donc le cabinet
 * n'était jamais notifié et la demande lui était invisible.
 */
export function createClientRequest(companyId: string, _orgId: string, acte: { id: string; family: string; label: string }, fields: Record<string, string>, dueDate?: string): void {
  const now = new Date().toISOString();
  const db = getDB();
  const company = db.companies.find((c) => c.id === companyId);
  if (!company) return;
  const cabinetOrgId = company.cabinetOrganizationId;
  if (!cabinetOrgId) return; // pas de cabinet rattaché → pas de destinataire
  mutate((s) => {
    const number = nextClientReqNumber(s);
    s.clientRequests.push({
      id: uid(),
      number,
      organizationId: cabinetOrgId,
      companyId,
      direction: "client_to_cabinet",
      category: acte.family,
      acteType: acte.id,
      title: acte.label,
      status: "soumise",
      fields,
      dueDate: dueDate || null,
      attachments: [],
      messages: [],
      history: [{ id: uid(), at: now, label: "Demande soumise par le client", by: "client" }],
      createdAt: now,
      updatedAt: now,
    });
    // Notification au CABINET rattaché (lui seul traite les demandes)
    s.notifications.push({ id: uid(), userId: null, organizationId: cabinetOrgId, title: `Nouvelle demande client ${number}`, body: acte.label, type: "info", read: false, createdAt: now });
    audit(s, currentUserId() || "", cabinetOrgId, "CLIENT_REQUEST", "ClientRequest", number, `${acte.label}`);
  });
}

export function setClientRequestStatus(id: string, status: ClientRequestStatus, by: "client" | "cabinet"): void {
  const now = new Date().toISOString();
  const labels: Record<string, string> = { soumise: "Re-soumise", prise_en_charge: "Prise en charge", en_traitement: "En traitement", livree: "Livrée", archivee: "Archivée", rejetee: "Rejetée" };
  mutate((s) => {
    const r = s.clientRequests.find((x) => x.id === id);
    if (!r) return;
    r.status = status;
    r.updatedAt = now;
    r.history.push({ id: uid(), at: now, label: labels[status] || status, by });
    // Correction isolation : notifier l'AUTRE partie (celle qui n'a pas agi).
    // Le cabinet agit → notifier l'entreprise ; le client agit → notifier le cabinet.
    const company = s.companies.find((x) => x.id === r.companyId);
    const targetOrg = by === "cabinet" ? (company?.organizationId || r.organizationId) : (company?.cabinetOrganizationId || r.organizationId);
    s.notifications.push({ id: uid(), userId: null, organizationId: targetOrg, title: `Demande ${r.number} → ${labels[status] || status}`, body: r.title, type: status === "livree" ? "success" : status === "rejetee" ? "danger" : "info", read: false, createdAt: now });
    audit(s, currentUserId() || "", r.organizationId, "CLIENT_REQ_STATUS", "ClientRequest", r.number, labels[status] || status);
  });
}

export function addRequestMessage(id: string, text: string, by: "client" | "cabinet", authorId: string): void {
  const now = new Date().toISOString();
  mutate((s) => {
    const r = s.clientRequests.find((x) => x.id === id);
    if (!r) return;
    r.messages.push({ id: uid(), author: by, authorId, text, createdAt: now });
    r.updatedAt = now;
    // P175 — un message échangé sur une demande engage le dossier.
    audit(s, currentUserId() || "", r.organizationId, "CLIENT_REQ_MESSAGE", "ClientRequest", id,
      `${r.number} · message ${by} : ${text.slice(0, 120)}`);
    s.notifications.push({ id: uid(), userId: null, organizationId: r.organizationId, title: `Message sur ${r.number}`, body: text.slice(0, 80), type: "info", read: false, createdAt: now });
  });
}

export function addRequestAttachment(id: string, name: string, by: "client" | "cabinet"): void {
  const now = new Date().toISOString();
  mutate((s) => {
    const r = s.clientRequests.find((x) => x.id === id);
    if (!r) return;
    r.attachments.push({ id: uid(), name, createdAt: now });
    r.updatedAt = now;
    r.history.push({ id: uid(), at: now, label: `Pièce ajoutée : ${name}`, by });
    audit(s, currentUserId() || "", r.organizationId, "CLIENT_REQ_ATTACHMENT", "ClientRequest", id,
      `${r.number} · pièce « ${name} » (${by})`);
  });
}

// Upload d'une pièce répondant à une demande documentaire du cabinet (côté client)
export function respondToDocRequest(docRequestId: string, companyId: string, fileName: string): void {
  if (fileName && companyId) {
    const id = addDocument(companyId, { name: fileName, size: 0 });
    runOcrSim(id || getDocumentByName(companyId, fileName));
  }
  mutate((s) => {
    const r = s.documentRequests.find((x) => x.id === docRequestId);
    if (!r) return;
    r.status = "received";
    // Correction liaison : prévenir le CABINET que l'entreprise a répondu
    const company = s.companies.find((x) => x.id === r.companyId);
    const targetOrg = company?.cabinetOrganizationId || r.organizationId;
    if (targetOrg) {
      s.notifications.unshift({ id: uid(), userId: null, organizationId: targetOrg, title: `Pièce reçue — ${r.docType}`, body: `${fileName} · période ${r.periodLabel}`, type: "success", read: false, createdAt: new Date().toISOString() });
    }
    audit(s, currentUserId() || "", targetOrg || currentOrgId() || "", "DOC_RESPONDED", "DocumentRequest", docRequestId, `${r.docType} : ${fileName}`);
  });
}

function getDocumentByName(companyId: string, name: string): string {
  return getDB().documents.find((d) => d.companyId === companyId && d.name === name)?.id || "";
}

function runOcrSim(docId: string): void {
  if (!docId) return;
  setTimeout(() => {
    // m5 — promesse capturée : un échec (classeur corrompu) ne reste plus en
    // « unhandled promise rejection » silencieux.
    runOcr(docId).catch((err) => console.error("[FIMAAC] lecture de la pièce échouée :", err));
  }, 1500);
}

// P27 — `addClientRequest`, `createServiceRequest` et `setServiceRequestStatus`
// n'étaient que des alias de `createClientRequest` / `setClientRequestStatus`
// (aucun écran ne les appelait). Supprimés : les appelants utilisent la fonction
// réelle, dont le nom dit ce qu'elle fait.

// ---------------- Subscriptions / payments (SIMULATED) ----------------
const PLAN_PRICES: Record<string, number> = { trial: 0, starter: 35_000, pro: 75_000, enterprise: 250_000 };

export function changePlan(orgId: string, plan: "trial" | "starter" | "pro" | "enterprise"): void {
  mutate((s) => {
    const sub = s.subscriptions.find((x) => x.organizationId === orgId);
    const price = PLAN_PRICES[plan];
    if (sub) {
      sub.plan = plan;
      sub.monthlyAmount = price;
      sub.status = plan === "trial" ? "trialing" : "active";
      sub.renewsAt = new Date(Date.now() + 30 * 86400000).toISOString();
    } else {
      s.subscriptions.push({ id: uid(), organizationId: orgId, plan, status: plan === "trial" ? "trialing" : "active", seats: 5, startedAt: new Date().toISOString(), renewsAt: new Date(Date.now() + 30 * 86400000).toISOString(), monthlyAmount: price });
    }
    const org = s.organizations.find((o) => o.id === orgId);
    if (org) org.plan = plan;
    s.invoices.push({ id: uid(), organizationId: orgId, number: `FAC-${new Date().getFullYear()}-${String(s.invoices.length + 1).padStart(4, "0")}`, amount: price, status: plan === "trial" ? "draft" : "paid", issuedAt: new Date().toISOString(), dueAt: new Date().toISOString(), plan: `Plan ${plan}` });
    audit(s, currentUserId() || "", orgId, "PLAN_CHANGE", "Subscription", orgId, `Plan changé → ${plan} (${price} FCFA/mois). PAIEMENT SIMULÉ.`);
  });
}

export function payInvoice(invoiceId: string): void {
  mutate((s) => {
    const inv = s.invoices.find((x) => x.id === invoiceId);
    if (inv) inv.status = "paid";
    audit(s, currentUserId() || "", currentOrgId() || "", "PAY_INVOICE", "Invoice", invoiceId, "Paiement SIMULÉ effectué");
  });
}

// ---------------- Document requests (cabinet -> client) ----------------
export function createDocumentRequest(data: { companyId: string; category: string; docType: string; periodLabel: string; dueDate: string; recurring: string; message: string; journalId?: string | null; accountCode?: string | null }): void {
  const orgId = currentOrgId() || "";
  mutate((s) => {
    s.documentRequests.push({ id: uid(), organizationId: orgId, companyId: data.companyId, category: data.category, docType: data.docType, periodLabel: data.periodLabel, journalId: data.journalId || null, accountCode: data.accountCode || null, dueDate: data.dueDate, status: "sent", recurring: data.recurring as DocumentRequest["recurring"], message: data.message, createdAt: new Date().toISOString() });
    audit(s, currentUserId() || "", orgId, "DOC_REQUEST", "DocumentRequest", data.companyId, `Demande : ${data.docType} (${data.periodLabel})`);
  });
}

/**
 * P29 — Statut d'une demande de pièce. Côté cabinet, c'est ce qui distingue une
 * demande envoyée d'une pièce reçue : la transition s'audite.
 */
export function setDocumentRequestStatus(id: string, status: DocumentRequest["status"]): void {
  mutate((s) => {
    const r = s.documentRequests.find((x) => x.id === id);
    if (!r) return;
    const before = r.status;
    if (before === status) return;
    r.status = status;
    audit(s, currentUserId() || "", currentOrgId() || "", "DOC_REQUEST_STATUS", "DocumentRequest", id,
      `Demande ${r.docType} (${r.periodLabel}) : ${before} → ${status}`);
  });
}

export function deleteDocumentRequest(id: string): void {
  mutate((s) => {
    const r = s.documentRequests.find((x) => x.id === id);
    s.documentRequests = s.documentRequests.filter((x) => x.id !== id);
    // P175 — une demande de pièce supprimée emporte la relance qu'elle portait.
    if (r) audit(s, currentUserId() || "", r.organizationId, "DOC_REQUEST_DELETE", "DocumentRequest", id,
      `${r.docType} · ${r.category} — ${r.periodLabel}`);
  });
}

// ---------------- Tax payment requests (cabinet -> client) ----------------
export function createTaxPaymentRequest(data: { companyId: string; taxCode: string; label: string; base: number; amount: number; dueDate: string; method: string }): void {
  const orgId = currentOrgId() || "";
  mutate((s) => {
    s.taxPaymentRequests.push({ id: uid(), organizationId: orgId, companyId: data.companyId, taxCode: data.taxCode, label: data.label, base: data.base, amount: data.amount, dueDate: data.dueDate, method: data.method, declarationId: null, status: "to_pay", createdAt: new Date().toISOString() });
    audit(s, currentUserId() || "", orgId, "TAX_PAYMENT_REQ", "TaxPaymentRequest", data.companyId, `${data.label} : ${data.amount} FCFA`);
  });
}

export function markTaxPaymentPaid(id: string): void {
  mutate((s) => {
    const r = s.taxPaymentRequests.find((x) => x.id === id);
    if (r) r.status = "paid";
    audit(s, currentUserId() || "", currentOrgId() || "", "TAX_PAID", "TaxPaymentRequest", id, "Paiement fiscal confirmé");
  });
}

// ---------------- Entry templates & recurring ----------------
export function createEntryTemplate(data: { companyId: string | null; name: string; journalId: string | null; recurring: string; lines: { accountId: string; label: string; debit: number; credit: number }[] }): void {
  const orgId = currentOrgId() || "";
  mutate((s) => {
    s.entryTemplates.push({ id: uid(), organizationId: orgId, companyId: data.companyId, name: data.name, journalId: data.journalId, recurring: data.recurring as EntryTemplate["recurring"], lines: data.lines, lastRun: null, createdAt: new Date().toISOString() });
    audit(s, currentUserId() || "", orgId, "CREATE_TEMPLATE", "EntryTemplate", "", `Modèle : ${data.name}`);
  });
}

export function runEntryTemplate(templateId: string): void {
  const db = getDB();
  const t = db.entryTemplates.find((x) => x.id === templateId);
  if (!t || !t.companyId || !t.journalId) return;
  addEntry(t.companyId, { date: new Date().toISOString().slice(0, 10), journalId: t.journalId, reference: "MODELE-" + t.name, label: t.name + " (modèle)", status: "draft", lines: t.lines });
  mutate((s) => {
    const tt = s.entryTemplates.find((x) => x.id === templateId);
    if (tt) tt.lastRun = new Date().toISOString();
  });
}

export function deleteEntryTemplate(id: string): void {
  mutate((s) => {
    const t = s.entryTemplates.find((x) => x.id === id);
    s.entryTemplates = s.entryTemplates.filter((x) => x.id !== id);
    if (t) audit(s, currentUserId() || "", currentOrgId() || "", "DELETE_TEMPLATE", "EntryTemplate", id, `Modèle supprimé : ${t.name}`);
  });
}

// ---------------- Lettrage (tiers) ----------------
/**
 * P64 — le lettrage d'une période close est refusé : il change le FEC déjà
 * déposé (EcritureLet / DateLet) sans changer un solde, donc sans que personne
 * ne le remarque.
 */
function verrouLettrage(targets: { entryId: string; lineId: string }[], db: DBState): string | null {
  const bloques: string[] = [];
  for (const t of targets) {
    const e = db.entries.find((x) => x.id === t.entryId);
    if (!e) continue;
    const verrou = verrouDeLEntree(e, db);
    if (verrou) bloques.push(`${e.number} (${e.date})`);
  }
  if (bloques.length === 0) return null;
  const liste = [...new Set(bloques)];
  return `${liste.slice(0, 3).join(", ")}${liste.length > 3 ? ` et ${liste.length - 3} autre(s)` : ""} — réouvrez la période (Comptabilité › Clôture) pour lettrer.`;
}

export function letterLines(targets: { entryId: string; lineId: string; montant?: number }[], letter: string): ActionIssue {
  const verrou = verrouLettrage(targets, getDB());
  if (verrou) return refus("Lettrage refusé : période clôturée pour", verrou);
  mutate((s) => {
    for (const t of targets) {
      const e = s.entries.find((x) => x.id === t.entryId);
      const l = e?.lines.find((x) => x.id === t.lineId);
      if (!l) continue;
      l.letter = letter;
      /**
       * P150 — un montant déclaré et **inférieur** à la ligne fait un lettrage
       * partiel : la ligne reste ouverte de son reste. Un montant égal (ou absent)
       * laisse un lettrage entier — et efface tout partiel précédent.
       */
      const total = Math.abs((l.debit || 0) - (l.credit || 0));
      l.letteredAmount = t.montant !== undefined && t.montant > 0 && t.montant < total ? t.montant : null;
    }
    // P138 — la trace nomme les lignes qu'elle a touchées : un code réutilisé
    // ne rend plus la date indevinable, et l'audit dit *quoi*, pas seulement *combien*.
    audit(s, currentUserId() || "", currentOrgId() || "", "LETTER", "JournalEntryLine", letter, resumerLettrage(letter, targets));
  });
  return { ok: true };
}

/**
 * P176 — le délettrage dit **pourquoi**, et il ne fait rien quand il n'y a rien
 * à retirer.
 *
 * Le geste inverse retirait un état comptable sans motif, et deux gestes nuls
 * passaient pour des succès (viser une ligne jamais lettrée, ou une liste vide :
 * `ok: true`, aucune trace, aucun changement). Ici :
 *   - le motif est obligatoire (trois caractères au moins après nettoyage) ;
 *   - un lot sans aucune ligne lettrée est refusé nommément ;
 *   - la trace porte le motif et ce qui existait **avant** (`before`).
 */
export function unletterLines(targets: { entryId: string; lineId: string }[], motif: string): ActionIssue {
  const texteMotif = String(motif ?? "").trim();
  if (texteMotif.length < 3) return { ok: false, error: messageRefus("DELETTRAGE_MOTIF") };
  const verrou = verrouLettrage(targets, getDB());
  if (verrou) return refus("Délettrage refusé : période clôturée pour", verrou);
  const db = getDB();
  const lettrees = targets.filter((t) => {
    const e = db.entries.find((x) => x.id === t.entryId);
    return Boolean(e?.lines.find((x) => x.id === t.lineId)?.letter);
  });
  if (lettrees.length === 0) return { ok: false, error: messageRefus("DELETTRAGE_RIEN_A_FAIRE") };
  mutate((s) => {
    // P138 — un délettrage retire un EcritureLet du FEC : il laisse donc une
    // trace, par code, avec les lignes concernées.
    const parCode = new Map<string, { entryId: string; lineId: string }[]>();
    for (const t of targets) {
      const e = s.entries.find((x) => x.id === t.entryId);
      const l = e?.lines.find((x) => x.id === t.lineId);
      if (!l || !l.letter) continue;
      const code = l.letter;
      l.letter = null;
      // P150 — délettrer rend la ligne ouverte **en entier** : le montant partiel
      // n'a plus de sens sans le code qui le portait.
      l.letteredAmount = null;
      parCode.set(code, [...(parCode.get(code) ?? []), { entryId: t.entryId, lineId: t.lineId }]);
    }
    for (const [code, refs] of parCode) {
      audit(s, currentUserId() || "", currentOrgId() || "", "UNLETTER", "JournalEntryLine", code, resumerDelettrage(code, refs, texteMotif), resumerLettrage(code, refs));
    }
  });
  return { ok: true };
}

/** Lettrage automatique : apparie débit/crédit de même montant sur un compte de tiers.
 *  Chaque paire reçoit un code de lettrage UNIQUE (A, B, C… puis AA, AB…), évitant tout conflit. */
export function autoLetter(companyId: string, accountCode: string): { lettered: number; ignores: number } {
  const db = getDB();
  const debits: { entryId: string; lineId: string; amount: number }[] = [];
  const credits: { entryId: string; lineId: string; amount: number }[] = [];
  // codes de lettrage déjà utilisés sur ce compte (pour ne pas réutiliser)
  const used = new Set<string>();
  // P64 — le lettrage automatique n'écrit que dans l'ouvert : les lignes des
  // périodes closes sont écartées (et comptées), pas la cause d'un refus global.
  let ignores = 0;
  for (const e of db.entries) {
    if (e.companyId !== companyId || e.status !== "validated") continue;
    const verrouille = verrouDeLEntree(e, db) !== null;
    for (const l of e.lines) {
      if (l.accountId !== accountCode) continue;
      if (verrouille && !l.letter) { ignores += 1; continue; }
      if (l.letter) used.add(l.letter);
      else if (l.debit > 0) debits.push({ entryId: e.id, lineId: l.id, amount: l.debit });
      else if (l.credit > 0) credits.push({ entryId: e.id, lineId: l.id, amount: l.credit });
    }
  }
  const gen = (n: number): string => {
    // 0->A, 25->Z, 26->AA, 27->AB ...
    let s = "";
    let x = n;
    do { s = String.fromCharCode(65 + (x % 26)) + s; x = Math.floor(x / 26) - 1; } while (x >= 0);
    return s;
  };
  let n = 0;
  const nextCode = (): string => { let c = gen(n++); while (used.has(c)) c = gen(n++); return c; };
  let lettered = 0;
  for (const d of debits) {
    const ci = credits.findIndex((c) => c.amount === d.amount);
    if (ci >= 0) {
      const c = credits.splice(ci, 1)[0];
      const code = nextCode();
      letterLines([{ entryId: d.entryId, lineId: d.lineId }, { entryId: c.entryId, lineId: c.lineId }], code);
      used.add(code);
      lettered += 2;
    }
  }
  return { lettered, ignores };
}

// ---------------- Payroll ----------------
export function updatePayrollConfig(patch: Partial<PayrollConfig>): void {
  const cles = Object.keys(patch) as (keyof PayrollConfig)[];
  if (cles.length === 0) return;
  mutate((s) => {
    const avant = s.payrollConfig;
    const texte = cles.map((k) => `${k} : ${String(avant[k])} → ${String(patch[k])}`).join(" · ");
    s.payrollConfig = { ...s.payrollConfig, ...patch };
    // P175 — un taux de paie change tous les bulletins suivants : il se trace.
    audit(s, currentUserId() || "", currentOrgId() || "", "PAYROLL_CONFIG", "PayrollConfig", "", texte);
  });
}

export function runPayroll(companyId: string, periodLabel: string): { ok: boolean; slips: number; entryCreated: boolean; error?: string; alertes?: string[] } {
  const db = getDB();
  // P0-3 : plus aucun calcul de paie ici — tout passe par lib/paie.ts.
  const params = paieParamsFromConfig(db.payrollConfig, db.taxBrackets);
  const emps = db.employees.filter((e) => e.companyId === companyId);
  if (!emps.length) return { ok: false, slips: 0, entryCreated: false, error: messageRefus("AUCUN_EMPLOYE") };
  const wagesJournal = db.journals.find((j) => j.companyId === companyId && j.type === "wages");

  const bulletins = emps.map((emp) => calculerBulletin(emp.grossSalary, params));
  const totaux = totaliserBulletins(bulletins);
  const alertes = [...new Set(bulletins.flatMap((b) => b.alertes))];

  const slipRows: Payslip[] = emps.map((emp, i) => {
    const b = bulletins[i];
    return {
      id: uid(), companyId, periodLabel, employeeId: emp.id,
      gross: b.gross,
      cnssEmployee: b.cnssEmployee,
      cnssEmployer: b.cnssEmployer,
      withholding: b.irpp,
      net: b.net,
      amuEmployee: b.amuEmployee,
      amuEmployer: b.amuEmployer,
      irpp: b.irpp,
      modeIRPP: b.modeIRPP,
      assietteIRPP: b.assietteIRPP,
      totalRetenues: b.totalRetenues,
      coutEmployeur: b.coutEmployeur,
      createdAt: new Date().toISOString(),
    };
  });

  mutate((s) => {
    s.payslips.push(...slipRows);
    audit(s, currentUserId() || "", currentOrgId() || "", "RUN_PAYROLL", "Payslip", companyId,
      `Paie ${periodLabel} : ${emps.length} bulletin(s), retenues ${totaux.retenues}, net ${totaux.net}`);
  });

  let entryCreated = false;
  if (wagesJournal) {
    const ecriture = ecrituresPaie(totaux);
    addEntry(companyId, {
      date: new Date().toISOString().slice(0, 10),
      journalId: wagesJournal.id,
      reference: "PAYE-" + periodLabel,
      label: `Paie ${periodLabel}`,
      status: "draft",
      lines: ecriture.lines.map((l) => ({ accountId: l.accountId, label: l.label, debit: l.debit, credit: l.credit })),
    });
    entryCreated = true;
  }
  return {
    ok: true,
    slips: emps.length,
    entryCreated,
    error: wagesJournal ? undefined : messageRefus("BULLETINS_SANS_JOURNAL"),
    alertes: alertes.length ? alertes : undefined,
  };
}

// ---------------- Stocks ----------------
export function addStockItem(companyId: string, data: { name: string; category: string; qty: number; unitPrice: number; warehouse: string }): void {
  mutate((s) => {
    const id = uid();
    s.stockItems.push({ id, companyId, name: data.name, category: data.category, qty: data.qty, unitPrice: data.unitPrice, warehouse: data.warehouse, updatedAt: new Date().toISOString() });
    audit(s, currentUserId() || "", currentOrgId() || "", "CREATE_STOCK_ITEM", "StockItem", id,
      `${data.name} · ${data.qty} × ${data.unitPrice} FCFA · ${data.warehouse}`);
  });
}

export function adjustStock(id: string, delta: number): void {
  mutate((s) => {
    const it = s.stockItems.find((x) => x.id === id);
    if (!it) return;
    const avant = it.qty;
    it.qty = Math.max(0, it.qty + delta);
    it.updatedAt = new Date().toISOString();
    // P174 — un stock qui bouge est un fait de dossier : il dit l'avant et l'après.
    if (it.qty !== avant) audit(s, currentUserId() || "", currentOrgId() || "", "ADJUST_STOCK", "StockItem", id, `${it.name} : ${avant} → ${it.qty} (${delta > 0 ? "+" : ""}${delta})`);
  });
}

export function deleteStockItem(id: string): void {
  mutate((s) => {
    const it = s.stockItems.find((x) => x.id === id);
    s.stockItems = s.stockItems.filter((x) => x.id !== id);
    if (it) audit(s, currentUserId() || "", currentOrgId() || "", "DELETE_STOCK_ITEM", "StockItem", id, `${it.name} · ${it.qty} × ${it.unitPrice} FCFA`);
  });
}

// ---------------- Fixed assets: auto depreciation entry ----------------
export function generateDepreciationEntry(companyId: string, assetId: string): void {
  const db = getDB();
  const asset = db.fixedAssets.find((a) => a.id === assetId);
  if (!asset) return;
  const annuity = Math.round((asset.cost - asset.residualValue) / asset.usefulLifeYears);
  // Amortissement : 281x incorporel, 283x bâtiments, 284x matériel ; dotation 6813 (corporel)
  const ac = asset.accountCode;
  const amortCode = ac.startsWith("21") ? "2813" : ac.startsWith("23") ? "2831" : "2844";
  const journal = db.journals.find((j) => j.companyId === companyId && j.type === "fixed_assets") || db.journals.find((j) => j.companyId === companyId && j.type === "misc");
  if (!journal) return;
  addEntry(companyId, { date: new Date().toISOString().slice(0, 10), journalId: journal.id, reference: "AMORT-" + asset.name, label: `Dotation aux amortissements — ${asset.name}`, status: "draft", lines: [{ accountId: "6813", label: "Dotation " + asset.name, debit: annuity, credit: 0 }, { accountId: amortCode, label: "Amortissement " + asset.name, debit: 0, credit: annuity }] });
}

// ---------------- Bank reconciliation rules + auto ----------------
export function addReconRule(data: { label: string; pattern: string; accountId: string }): void {
  const orgId = currentOrgId() || "";
  mutate((s) => {
    const id = uid();
    s.reconRules.push({ id, organizationId: orgId, label: data.label, pattern: data.pattern.toLowerCase(), accountId: data.accountId, amount: 0 });
    audit(s, currentUserId() || "", orgId, "CREATE_RECON_RULE", "ReconRule", id, `Règle « ${data.label} » → compte ${data.accountId} (motif « ${data.pattern} »)`);
  });
}

export function deleteReconRule(id: string): void {
  mutate((s) => {
    const r = s.reconRules.find((x) => x.id === id);
    s.reconRules = s.reconRules.filter((x) => x.id !== id);
    if (r) audit(s, currentUserId() || "", currentOrgId() || "", "DELETE_RECON_RULE", "ReconRule", id, `Règle supprimée : « ${r.label} » → compte ${r.accountId}`);
  });
}

export function autoReconcile(companyId: string): { matched: number } {
  const db = getDB();
  const txs = db.bankTransactions.filter((t) => t.companyId === companyId && !t.reconciled);
  let matched = 0;
  const updates: { txId: string; entryId: string }[] = [];
  for (const t of txs) {
    const abs = Math.abs(t.amount);
    const e = db.entries.find((en) => en.companyId === companyId && en.status === "validated" && en.lines.some((l) => (t.amount > 0 ? l.credit : l.debit) === abs));
    if (e) { updates.push({ txId: t.id, entryId: e.id }); matched++; }
  }
  mutate((s) => {
    for (const u of updates) {
      const t = s.bankTransactions.find((x) => x.id === u.txId);
      if (t) { t.reconciled = true; t.matchedEntryId = u.entryId; }
    }
    if (matched) audit(s, currentUserId() || "", currentOrgId() || "", "AUTO_RECONCILE", "BankTransaction", companyId, `${matched} rapprochements automatiques`);
  });
  return { matched };
}

// ---------------- Dossier permanent ----------------
export function addPermanentDoc(companyId: string, data: { name: string; category: string; date: string; note: string }): void {
  mutate((s) => {
    const id = uid();
    s.permanentDocs.push({ id, companyId, name: data.name, category: data.category, date: data.date, note: data.note });
    // P175 — une pièce permanente (statuts, bail, registre) fonde le dossier.
    audit(s, currentUserId() || "", currentOrgId() || "", "CREATE_PERMANENT_DOC", "PermanentDoc", id,
      `${data.name} · ${data.category} · ${data.date}`);
  });
}

export function deletePermanentDoc(id: string): void {
  mutate((s) => {
    const d = s.permanentDocs.find((x) => x.id === id);
    s.permanentDocs = s.permanentDocs.filter((x) => x.id !== id);
    if (d) audit(s, currentUserId() || "", currentOrgId() || "", "DELETE_PERMANENT_DOC", "PermanentDoc", id,
      `${d.name} · ${d.category} · ${d.date}`);
  });
}

// ---------------- TVA grid ----------------
export function tvaGrid(companyId: string, entries: JournalEntry[]): { rate: number; baseHT: number; tvaCollectee: number; tvaRecuperable: number; creditReporte: number } {
  // P0-2 : plus aucun calcul local — même source de vérité que la page Fiscalité.
  const validated = entries.filter((e) => e.companyId === companyId && e.status === "validated");
  const base = fiscalBaseFromMoves(movementsByAccount(validated));
  const rate = getDB().taxRules.find((r) => r.code === "TVA")?.rate ?? 18;
  const t = computeTvaFiscal(base, { rate });
  return { rate, baseHT: t.baseHT, tvaCollectee: t.collectee, tvaRecuperable: t.deductible, creditReporte: t.creditReporte };
}

// ---------------- Tiers (plan tiers : clients / fournisseurs) ----------------
export function addThirdParty(companyId: string, data: Partial<{ code: string; collective: string; type: "customer" | "supplier"; name: string; address: string; city: string; nif: string; contact: string; phone: string; country: string; paymentTerms: string; creditLimit: number }>): void {
  const orgId = currentOrgId() || "";
  mutate((s) => {
    const country = normalizePays(data.country) || PAYS_DEFAUT;
    s.tiers.push({ id: uid(), organizationId: orgId, companyId, code: data.code || "TIER", collective: data.collective || (data.type === "supplier" ? "4011" : "4111"), type: data.type || "customer", name: data.name || "Nouveau tiers", address: data.address, city: data.city, nif: data.nif, contact: data.contact, phone: data.phone, country, paymentTerms: data.paymentTerms, creditLimit: data.creditLimit, createdAt: new Date().toISOString() });
    audit(s, currentUserId() || "", orgId, "CREATE_TIER", "ThirdParty", data.name || "", `Création du tiers ${data.name} (${paysLabel(country)}, ${regimeTvaTiers({ country })})`);
  });
}

/**
 * P14 — Rattachement d'un tiers à une ligne d'écriture.
 *
 * Le FEC signale les lignes de comptes 40x/41x sans auxiliaire ; encore
 * fallait-il pouvoir les compléter. L'affectation est un acte comptable : elle
 * est horodatée, attribuée, et **jamais silencieuse** (le tiers doit appartenir
 * à la même société que l'écriture).
 */
/**
 * P17 — Enregistre la saisie d'une note annexe manuelle.
 *
 * Ce n'est pas un calcul : la valeur est fournie par un humain, et la trace dit
 * qui, quand. Une ligne laissée vide reste vide (`null`) — la compléter par 0
 * serait une affirmation que personne n'a faite.
 */
/**
 * P18 — Déclare un jour férié exceptionnel (fête musulmane, prorogation).
 *
 * La date n'est pas calculée : elle est annoncée par l'administration puis
 * saisie ici. Une fois déclarée, elle décale toutes les échéances qui tombent
 * ce jour-là — et le motif du report est affiché, jamais silencieux.
 */
export function addHoliday(date: string, label: string, reference?: string): { ok: boolean; error?: string } {
  const iso = String(date || "").slice(0, 10);
  if (!isValidIsoDate(iso)) return { ok: false, error: messageRefus("DATE_FORMAT") };
  const name = String(label || "").trim();
  if (!name) return { ok: false, error: messageRefus("JOUR_FERIE_LIBELLE") };
  const db = getDB();
  if (db.holidays.some((h) => h.date === iso && h.label.toLowerCase() === name.toLowerCase())) {
    return { ok: false, error: messageRefus("JOUR_FERIE_DEJA_DECLARE") };
  }
  mutate((s) => {
    s.holidays.push({
      id: uid(), date: iso, label: name, reference: reference?.trim() || undefined,
      country: "TG", authorId: currentUserId() || "", createdAt: new Date().toISOString(),
    });
    s.holidays.sort((a, b) => a.date.localeCompare(b.date));
    audit(s, currentUserId() || "", currentOrgId() || "", "ADD_HOLIDAY", "Holiday", iso,
      `Jour férié déclaré : ${name} (${iso})${reference ? ` — ${reference}` : ""} ; les échéances de ce jour sont reportées`);
  });
  return { ok: true };
}

/** Retire un jour férié déclaré : les échéances reprennent leur date légale. */
export function removeHoliday(id: string): { ok: boolean } {
  if (!getDB().holidays.some((h) => h.id === id)) return { ok: false };
  mutate((s) => {
    const target = s.holidays.find((h) => h.id === id);
    s.holidays = s.holidays.filter((h) => h.id !== id);
    audit(s, currentUserId() || "", currentOrgId() || "", "REMOVE_HOLIDAY", "Holiday", target?.date || id,
      `Jour férié retiré : ${target?.label || id}`);
  });
  return { ok: true };
}

/** Carte date → libellé, telle que l'attendent les moteurs d'échéances. */
export function holidayMonthMap(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const h of getDB().holidays) out[h.date] = h.label;
  return out;
}

export function saveManualNote(
  companyId: string,
  exercise: string,
  code: string,
  rows: { label: string; n: string | number | null; n1: string | number | null }[],
): { ok: boolean; error?: string; filled?: number } {
  const db = getDB();
  if (!/^\d{4}$/.test(exercise)) return { ok: false, error: messageRefus("EXERCICE_FORMAT") };
  if (!MANUAL_NOTE_CODES.has(code)) return { ok: false, error: messageRefus("NOTE_NON_MANUELLE", { code }) };
  if (!db.companies.some((c) => c.id === companyId)) return { ok: false, error: messageRefus("SOCIETE_INTROUVABLE") };

  const normalized = normalizeRows(rows);
  if (normalized.length === 0) return { ok: false, error: messageRefus("AUCUNE_LIGNE") };
  const filled = filledRowCount(normalized);
  if (filled === 0) return { ok: false, error: messageRefus("NOTE_VIDE") };

  const now = new Date().toISOString();
  mutate((s) => {
    const existing = s.manualNotes.find((n) => n.companyId === companyId && n.exercise === exercise && n.code === code);
    if (existing) {
      existing.rows = normalized;
      existing.updatedAt = now;
    } else {
      s.manualNotes.push({
        id: uid(), companyId, exercise, code, rows: normalized,
        authorId: currentUserId() || "", createdAt: now, updatedAt: now,
      });
    }
    audit(s, currentUserId() || "", currentOrgId() || "", "SAISIE_NOTE", "ManualNote", `${code}/${exercise}`,
      `Note ${code} (exercice ${exercise}) : ${filled} ligne(s) renseignée(s), ${normalized.length - filled} laissée(s) vide(s)`);
  });
  return { ok: true, filled };
}

/** Supprime une saisie : la note redevient « à compléter », sans valeur inventée. */
export function clearManualNote(companyId: string, exercise: string, code: string): { ok: boolean } {
  const db = getDB();
  if (!db.manualNotes.some((n) => n.companyId === companyId && n.exercise === exercise && n.code === code)) {
    return { ok: false };
  }
  mutate((s) => {
    s.manualNotes = s.manualNotes.filter((n) => !(n.companyId === companyId && n.exercise === exercise && n.code === code));
    audit(s, currentUserId() || "", currentOrgId() || "", "SUPPR_NOTE", "ManualNote", `${code}/${exercise}`,
      `Saisie de la note ${code} (exercice ${exercise}) supprimée`);
  });
  return { ok: true };
}

/**
 * P35 — Comptabiliser l'autoliquidation d'un achat intracommunautaire.
 *
 * L'écriture ne porte que le HT chez le fournisseur : la TVA, c'est nous qui la
 * devons **et** qui la déduisons. On n'ajoute donc jamais une seule ligne — la
 * dette (4456) et la déduction (4452) entrent ensemble, du même montant, pour
 * que l'écriture reste équilibrée et que la déclaration porte les deux.
 *
 * Refus explicites : rien à autoliquider, ou déjà comptabilisée — on
 * n'ajoute pas un second 4456 sur une écriture qui le porte déjà.
 */
export function bookAutoliquidation(entryId: string): { ok: boolean; montant?: number; error?: string } {
  const db = getDB();
  const entry = db.entries.find((e) => e.id === entryId);
  if (!entry) return { ok: false, error: messageRefus("ECRITURE_INTROUVABLE") };
  if (entry.status === "cancelled") return { ok: false, error: messageRefus("ECRITURE_ANNULEE_AUTOLIQ") };
  const status = autoliquidationStatus(entry);
  if (!status.required) return { ok: false, error: messageRefus("AUCUNE_LIGNE_AUTOLIQ") };
  if (status.missing <= 0.5) return { ok: false, error: messageRefus("AUTOLIQ_DEJA_COMPTABILISEE") };

  const montant = status.missing;
  mutate((s) => {
    const target = s.entries.find((e) => e.id === entryId);
    if (!target) return;
    for (const l of autoliquidationLines(montant)) {
      target.lines.push({
        id: uid(),
        accountId: l.accountId,
        label: l.label,
        debit: l.debit,
        credit: l.credit,
        taxCode: null,
        thirdPartyId: null,
        analytic: null,
      });
    }
    target.updatedAt = new Date().toISOString();
    audit(s, currentUserId() || "", currentOrgId() || "", "AUTOLIQ", "JournalEntry", entry.number,
      `TVA autoliquidée ${montant} FCFA : 4456 (due) et 4452 (déductible), net nul`);
  });
  return { ok: true, montant };
}

export function assignThirdPartyToLine(entryId: string, lineIndex: number, thirdPartyId: string): { ok: boolean; error?: string } {
  const db = getDB();
  const entry = db.entries.find((e) => e.id === entryId);
  if (!entry) return { ok: false, error: messageRefus("ECRITURE_INTROUVABLE") };
  const line = entry.lines[lineIndex];
  if (!line) return { ok: false, error: messageRefus("LIGNE_ECRITURE_INTROUVABLE") };
  if (!isThirdPartyAccount(line.accountId)) return { ok: false, error: messageRefus("COMPTE_PAS_TIERS", { compte: line.accountId }) };
  const tier = db.tiers.find((t) => t.id === thirdPartyId);
  if (!tier) return { ok: false, error: messageRefus("TIERS_INTROUVABLE") };
  if (tier.companyId !== entry.companyId) return { ok: false, error: messageRefus("TIERS_AUTRE_SOCIETE") };

  mutate((s) => {
    const target = s.entries.find((e) => e.id === entryId);
    if (!target) return;
    target.lines[lineIndex].thirdPartyId = thirdPartyId;
    audit(s, currentUserId() || "", currentOrgId() || "", "AFFECT_TIER", "JournalEntry", entry.number,
      `Tiers ${tier.code} affecté à la ligne ${lineIndex + 1} (compte ${line.accountId}, ${line.debit || line.credit} FCFA)`);
  });
  return { ok: true };
}

/**
 * P84 — La politique du cabinet, pour tous ses dossiers qui n'ont pas dit non.
 *
 * Même exigence que la P79, mais à l'échelle du cabinet : activer la règle est
 * **refusé** si un dossier héritier porte déjà des pièces validées sans
 * auxiliaire. Le refus nomme les dossiers et compte les pièces — une règle qui
 * ne s'applique qu'aux pièces suivantes est une règle fausse.
 */
export function setExigerTiersCabinet(orgId: string, valeur: boolean): { ok: boolean; error?: string } {
  const db = getDB();
  const organisation = db.organizations.find((o) => o.id === orgId);
  if (!organisation) return { ok: false, error: messageRefus("ORGANISATION_INTROUVABLE") };
  if (valeur && !organisation.exigerTiersALaValidation) {
    const heritiers = db.companies.filter(
      (c) => c.organizationId === orgId && typeof c.exigerTiersALaValidation !== "boolean",
    );
    const fautifs: { nom: string; pieces: number }[] = [];
    for (const societe of heritiers) {
      const validees = db.entries.filter((e) => e.companyId === societe.id && e.status === "validated");
      const pieces = validees.filter((e) => missingThirdPartyLines([e], societe.id).length > 0).length;
      if (pieces > 0) fautifs.push({ nom: societe.name, pieces });
    }
    if (fautifs.length > 0) {
      const detail = fautifs.slice(0, 3).map((f) => `${f.nom} (${f.pieces})`).join(", ");
      return {
        ok: false,
        error: messageRefus("REGLAGE_REFUSE_HERITIERS", { n: fautifs.length, detail, suite: fautifs.length > 3 ? "…" : "" }),
      };
    }
  }
  mutate((s) => {
    const o = s.organizations.find((x) => x.id === orgId);
    if (!o) return;
    o.exigerTiersALaValidation = valeur;
    audit(s, currentUserId() || "", currentOrgId() || "", "POLITIQUE_TIERS_CABINET", "Organization", orgId,
      valeur ? "Le cabinet exige un tiers avant validation (dossiers héritiers)" : "Le cabinet n'exige plus de tiers avant validation");
  });
  return { ok: true };
}

/**
 * P79 — La politique de tiers d'un dossier, changée **en le disant**.
 *
 * La P75 signalait sans bloquer : c'était juste pour les écritures anciennes,
 * insuffisant pour un dossier qui veut un auxiliaire sur chaque mouvement de
 * tiers. Le réglage est donc **par dossier**, explicite, et tracé ; le passage
 * à `true` est refusé s'il rendrait des pièces validées invalides — une règle
 * qui ne s'applique qu'aux suivantes se retourne contre le dossier.
 */
export function setExigerTiers(companyId: string, valeur: boolean | null): { ok: boolean; error?: string } {
  const db = getDB();
  const societe = db.companies.find((c) => c.id === companyId);
  if (!societe) return { ok: false, error: messageRefus("ENTREPRISE_INTROUVABLE") };
  // P84 — `null` = revenir au réglage du cabinet (surcharge effacée).
  if (valeur === null) {
    mutate((s) => {
      const c = s.companies.find((x) => x.id === companyId);
      if (!c) return;
      delete c.exigerTiersALaValidation;
      audit(s, currentUserId() || "", currentOrgId() || "", "POLITIQUE_TIERS", "Company", companyId,
        "Réglage de tiers du dossier effacé : il hérite de nouveau du cabinet");
    });
    return { ok: true };
  }
  if (valeur && !societe.exigerTiersALaValidation) {
    const validees = db.entries.filter((e) => e.companyId === companyId && e.status === "validated");
    const fautives = validees.filter((e) => missingThirdPartyLines([e], companyId).length > 0);
    if (fautives.length > 0) {
      const exemples = fautives.slice(0, 3).map((e) => e.number).join(", ");
      return {
        ok: false,
        error: messageRefus("REGLAGE_REFUSE_PIECES", { n: fautives.length, exemples, suite: fautives.length > 3 ? "…" : "" }),
      };
    }
  }
  mutate((s) => {
    const c = s.companies.find((x) => x.id === companyId);
    if (!c) return;
    c.exigerTiersALaValidation = valeur;
    audit(s, currentUserId() || "", currentOrgId() || "", "POLITIQUE_TIERS", "Company", companyId,
      valeur ? "Exiger un tiers avant validation des pièces" : "Ne plus exiger de tiers avant validation");
  });
  return { ok: true };
}

/**
 * P78 — Réparer une ligne incohérente **sans en créer une autre**.
 *
 * Le balayage nomme les lignes déjà fausses. La réparation ne pouvait pas se
 * faire avec `assignThirdPartyToLine`, qui accepte n'importe quel tiers (la
 * permissivité voulue en P76 pour les dossiers repris) : elle remplacerait une
 * incohérence par une autre. Ici la règle de la P76 est appliquée — la même
 * fonction, pas une copie — donc corriger, c'est forcément rendre cohérent.
 */
export function corrigerTiersLigne(entryId: string, lineIndex: number, thirdPartyId: string): { ok: boolean; error?: string } {
  const db = getDB();
  const entry = db.entries.find((e) => e.id === entryId);
  if (!entry) return { ok: false, error: messageRefus("ECRITURE_INTROUVABLE") };
  const line = entry.lines[lineIndex];
  if (!line) return { ok: false, error: messageRefus("LIGNE_ECRITURE_INTROUVABLE") };
  if (!isThirdPartyAccount(line.accountId)) {
    return { ok: false, error: messageRefus("COMPTE_PAS_TIERS_DETACHER", { compte: line.accountId }) };
  }
  const tier = db.tiers.find((t) => t.id === thirdPartyId);
  if (!tier) return { ok: false, error: messageRefus("TIERS_INTROUVABLE") };
  if (tier.companyId !== entry.companyId) return { ok: false, error: messageRefus("TIERS_AUTRE_SOCIETE") };
  const motifs = incoherencesTiers([{ accountId: line.accountId, tierId: thirdPartyId }], db.tiers);
  if (motifs.length > 0) {
    return { ok: false, error: messageRefus("RATTACHEMENT_REFUSE", { motif: motifs[0].replace(/^Ligne 1 : /, "") }) };
  }

  mutate((s) => {
    const target = s.entries.find((e) => e.id === entryId);
    const l = target?.lines[lineIndex];
    if (!target || !l) return;
    const ancien = db.tiers.find((t) => t.id === l.thirdPartyId);
    l.thirdPartyId = thirdPartyId;
    audit(s, currentUserId() || "", currentOrgId() || "", "CORRIGE_TIER", "JournalEntry", entry.number,
      `Tiers de la ligne ${lineIndex + 1} (compte ${line.accountId}) : ${ancien?.code || "aucun"} → ${tier.code}`);
  });
  return { ok: true };
}

/**
 * P78 — Détacher un tiers faux quand aucun tiers ne peut convenir
 * (tiers inconnu du dossier, tiers posé sur un compte qui n'est pas un compte
 * de tiers). La ligne retombe alors dans « Tiers manquants », où elle se
 * rattache proprement — on ne laisse pas une ligne muette.
 */
export function detacherTiersLigne(entryId: string, lineIndex: number): { ok: boolean; error?: string } {
  const db = getDB();
  const entry = db.entries.find((e) => e.id === entryId);
  if (!entry) return { ok: false, error: messageRefus("ECRITURE_INTROUVABLE") };
  const line = entry.lines[lineIndex];
  if (!line) return { ok: false, error: messageRefus("LIGNE_ECRITURE_INTROUVABLE") };
  if (!line.thirdPartyId) return { ok: false, error: messageRefus("LIGNE_SANS_TIERS") };

  mutate((s) => {
    const target = s.entries.find((e) => e.id === entryId);
    const l = target?.lines[lineIndex];
    if (!target || !l) return;
    const ancien = db.tiers.find((t) => t.id === l.thirdPartyId);
    l.thirdPartyId = null;
    audit(s, currentUserId() || "", currentOrgId() || "", "DETACHE_TIER", "JournalEntry", entry.number,
      `Tiers ${ancien?.code || "?"} détaché de la ligne ${lineIndex + 1} (compte ${line.accountId})`);
  });
  return { ok: true };
}

/**
 * P80 — Réparer **tout un compte** d'un coup.
 *
 * Le balayage de la P78 réparait ligne par ligne. Sur un dossier repris, un
 * compte fautif en porte des dizaines : la correction à la main est une
 * punition, donc elle n'est pas faite, donc la faute reste. Ici on répare le
 * compte : soit un tiers conforme pour toutes ses lignes incohérentes, soit le
 * détachement de toutes (`thirdPartyId = null`).
 *
 * Ce qui n'est **jamais** touché : une ligne cohérente. Le décompte est établi
 * avant la mutation (la file de `mutate` rendrait 0 sinon — leçon de P14).
 */
export function reparerTiersDuCompte(
  companyId: string,
  accountId: string,
  thirdPartyId: string | null,
): { ok: boolean; count: number; error?: string } {
  const db = getDB();
  const societe = db.companies.find((c) => c.id === companyId);
  if (!societe) return { ok: false, count: 0, error: messageRefus("ENTREPRISE_INTROUVABLE") };

  let tier = null as (typeof db.tiers)[number] | null;
  if (thirdPartyId) {
    tier = db.tiers.find((t) => t.id === thirdPartyId) ?? null;
    if (!tier) return { ok: false, count: 0, error: messageRefus("TIERS_INTROUVABLE") };
    if (tier.companyId !== companyId) return { ok: false, count: 0, error: messageRefus("TIERS_AUTRE_SOCIETE") };
    // La règle de la P76 : réparer ne peut pas créer une autre faute.
    const motifs = incoherencesTiers([{ accountId, tierId: thirdPartyId }], db.tiers);
    if (motifs.length > 0) {
      return { ok: false, count: 0, error: messageRefus("RATTACHEMENT_REFUSE", { motif: motifs[0].replace(/^Ligne 1 : /, "") }) };
    }
  }

  const targets: { entryId: string; lineIndex: number }[] = [];
  for (const entry of db.entries) {
    if (entry.companyId !== companyId) continue;
    entry.lines.forEach((line, lineIndex) => {
      if (line.accountId !== accountId) return;
      if (!motifIncoherenceLigne(line.accountId, line.thirdPartyId, db.tiers)) return;
      targets.push({ entryId: entry.id, lineIndex });
    });
  }
  const count = targets.length;
  if (count === 0) {
    return { ok: false, count: 0, error: messageRefus("AUCUNE_LIGNE_INCOHERENTE_COMPTE", { compte: accountId }) };
  }

  mutate((s) => {
    for (const t of targets) {
      const target = s.entries.find((e) => e.id === t.entryId);
      const line = target?.lines[t.lineIndex];
      if (line) line.thirdPartyId = thirdPartyId;
    }
    audit(
      s,
      currentUserId() || "",
      currentOrgId() || "",
      "REPARE_TIERS_MASSE",
      "Account",
      accountId,
      thirdPartyId
        ? `${count} ligne(s) incohérente(s) du compte ${accountId} rattachées à ${tier!.code} — ${tier!.name}`
        : `${count} ligne(s) incohérente(s) du compte ${accountId} : tiers détachés`,
    );
  });
  return { ok: true, count };
}

/**
 * P81 — Un compte fautif ne se répare pas toujours d'un seul tiers.
 *
 * La P80 réparait tout un compte d'un geste et l'avait écrit : c'est faux dès
 * qu'un compte collectif porte **plusieurs** auxiliaires (4011 avec deux
 * fournisseurs, par exemple). Or la faute, elle, est groupée : c'est **un**
 * mauvais tiers qu'on a posé sur **un** compte, sur plusieurs pièces. L'unité
 * de réparation est donc le couple (compte, tiers fautif) — remplacer CLI001
 * partout où il a été posé sur 4011, sans toucher aux lignes qui portent déjà
 * l'autre fournisseur.
 */
export function reparerGroupeTiers(
  companyId: string,
  accountId: string,
  depuisTierId: string,
  versTierId: string | null,
): { ok: boolean; count: number; error?: string } {
  const db = getDB();
  if (!db.companies.some((c) => c.id === companyId)) return { ok: false, count: 0, error: messageRefus("ENTREPRISE_INTROUVABLE") };
  if (!depuisTierId) return { ok: false, count: 0, error: messageRefus("AUCUN_TIERS_FAUTIF") };

  let vers = null as (typeof db.tiers)[number] | null;
  if (versTierId) {
    vers = db.tiers.find((t) => t.id === versTierId) ?? null;
    if (!vers) return { ok: false, count: 0, error: messageRefus("TIERS_INTROUVABLE") };
    if (vers.companyId !== companyId) return { ok: false, count: 0, error: messageRefus("TIERS_AUTRE_SOCIETE") };
    const motifs = incoherencesTiers([{ accountId, tierId: versTierId }], db.tiers);
    if (motifs.length > 0) {
      return { ok: false, count: 0, error: messageRefus("RATTACHEMENT_REFUSE", { motif: motifs[0].replace(/^Ligne 1 : /, "") }) };
    }
  }

  const targets: { entryId: string; lineIndex: number }[] = [];
  for (const entry of db.entries) {
    if (entry.companyId !== companyId) continue;
    entry.lines.forEach((line, lineIndex) => {
      if (line.accountId !== accountId) return;
      if ((line.thirdPartyId ?? "") !== depuisTierId) return;
      if (!motifIncoherenceLigne(line.accountId, line.thirdPartyId, db.tiers)) return;
      targets.push({ entryId: entry.id, lineIndex });
    });
  }
  const count = targets.length;
  if (count === 0) {
    return { ok: false, count: 0, error: messageRefus("AUCUNE_LIGNE_INCOHERENTE_TIERS", { compte: accountId }) };
  }

  mutate((s) => {
    for (const t of targets) {
      const target = s.entries.find((e) => e.id === t.entryId);
      const line = target?.lines[t.lineIndex];
      if (line) line.thirdPartyId = versTierId;
    }
    const depuis = db.tiers.find((t) => t.id === depuisTierId);
    audit(
      s,
      currentUserId() || "",
      currentOrgId() || "",
      "REPARE_TIERS_GROUPE",
      "Account",
      accountId,
      vers
        ? `${count} ligne(s) (compte ${accountId}) : ${depuis?.code || "?"} → ${vers.code} — ${vers.name}`
        : `${count} ligne(s) (compte ${accountId}) : tiers ${depuis?.code || "?"} détaché`,
    );
  });
  return { ok: true, count };
}

/**
 * Affectation en masse : toutes les lignes **encore sans tiers** d'un compte.
 * Les lignes déjà rattachées ne sont jamais écrasées — une réaffectation
 * silencieuse changerait la balance âgée sans que personne ne l'ait demandé.
 */
export function assignThirdPartyToAccount(companyId: string, accountId: string, thirdPartyId: string): { ok: boolean; count: number; error?: string } {
  const db = getDB();
  const tier = db.tiers.find((t) => t.id === thirdPartyId);
  if (!tier) return { ok: false, count: 0, error: messageRefus("TIERS_INTROUVABLE") };
  if (tier.companyId !== companyId) return { ok: false, count: 0, error: messageRefus("TIERS_AUTRE_SOCIETE") };
  if (!isThirdPartyAccount(accountId)) return { ok: false, count: 0, error: messageRefus("COMPTE_PAS_TIERS", { compte: accountId }) };

  // Le décompte est établi AVANT la mutation : `mutate` est mis en file, donc un
  // compteur incrémenté dans son callback vaudrait 0 au retour de la fonction.
  const targets: { entryId: string; lineIndex: number }[] = [];
  for (const entry of db.entries) {
    if (entry.companyId !== companyId) continue;
    entry.lines.forEach((line, lineIndex) => {
      if (line.accountId !== accountId || line.thirdPartyId) return;
      if (!line.debit && !line.credit) return;
      targets.push({ entryId: entry.id, lineIndex });
    });
  }
  const count = targets.length;

  mutate((s) => {
    for (const t of targets) {
      const target = s.entries.find((e) => e.id === t.entryId);
      if (target?.lines[t.lineIndex]) target.lines[t.lineIndex].thirdPartyId = thirdPartyId;
    }
    audit(s, currentUserId() || "", currentOrgId() || "", "AFFECT_TIER_MASSE", "Account", accountId,
      count > 0
        ? `${count} ligne(s) du compte ${accountId} rattachées à ${tier.code} — ${tier.name}`
        : `Aucune ligne à rattacher sur le compte ${accountId}`);
  });
  return { ok: true, count };
}

/**
 * P38 — le pays d'un tiers change son régime de TVA : le changement est
 * **tracé** (ancien pays, nouveau pays, régime déduit), jamais silencieux.
 */
export function updateThirdParty(id: string, patch: Partial<{ code: string; collective: string; type: "customer" | "supplier"; name: string; address: string; city: string; nif: string; contact: string; phone: string; country: string; paymentTerms: string; creditLimit: number }>): void {
  mutate((s) => {
    const t = s.tiers.find((x) => x.id === id);
    if (!t) return;
    const before = paysDe(t);
    const next = patch.country === undefined ? null : normalizePays(patch.country) || PAYS_DEFAUT;
    if (next && next !== before) {
      audit(s, currentUserId() || "", t.organizationId, "TIER_PAYS", "ThirdParty", t.name,
        `Pays du tiers ${t.name} : ${paysLabel(before)} → ${paysLabel(next)} · régime TVA ${regimeTvaTiers({ country: before })} → ${regimeTvaTiers({ country: next })}`);
    }
    Object.assign(t, patch);
    if (next) t.country = next;
  });
}
/**
 * P139 — une fiche qui porte des écritures refuse la suppression, en nommant
 * ses pièces : l'effacer laissait dix lignes pointant vers un tiers inexistant,
 * sans une ligne de journal.
 */
export function deleteThirdParty(id: string): ActionIssue {
  const db = getDB();
  const motif = motifRefusSuppression(db.entries, db.tiers, id);
  if (motif) return refus("Suppression impossible :", motif);
  const fiche = db.tiers.find((t) => t.id === id);
  mutate((s) => {
    s.tiers = s.tiers.filter((x) => x.id !== id);
    audit(s, currentUserId() || "", currentOrgId() || "", "DELETE_THIRD_PARTY", "ThirdParty", id, `${fiche?.code ?? id} — ${fiche?.name ?? ""}`);
  });
  return { ok: true };
}

/**
 * P139 — le lot : chaque fiche est jugée **avant** d'être retirée, une trace par
 * fiche, et les refus sont rendus nommés (jamais un compteur muet).
 */
export function deleteThirdParties(ids: string[]): { supprimes: number; retires: string[]; refus: { code: string; name: string; motif: string }[] } {
  const db = getDB();
  const plan = planifierSuppression(db.tiers, db.entries, ids);
  if (plan.supprimables.length === 0) return { supprimes: 0, retires: [], refus: plan.refus };
  const set = new Set(plan.supprimables);
  mutate((s) => {
    for (const id of plan.supprimables) {
      const fiche = s.tiers.find((t) => t.id === id);
      audit(s, currentUserId() || "", currentOrgId() || "", "DELETE_THIRD_PARTY", "ThirdParty", id, `${fiche?.code ?? id} — ${fiche?.name ?? ""}`);
    }
    s.tiers = s.tiers.filter((x) => !set.has(x.id));
  });
  return { supprimes: plan.supprimables.length, retires: plan.supprimables, refus: plan.refus };
}

// ---------------- Atelier d'états financiers (sessions cabinet, découplées) ----------------
export function createFSSession(companyId: string, exercise: string, label: string): string {
  const orgId = currentOrgId() || "";
  const now = new Date().toISOString();
  const id = uid();
  mutate((s) => {
    s.fsSessions.push({ id, organizationId: orgId, companyId, exercise, label, status: "a_demarrer", balanceN: [], balanceN1: [], auditSummary: null, patchResult: null, coherenceScore: null, history: [{ id: uid(), at: now, label: "Session créée" }], createdAt: now, updatedAt: now });
    audit(s, currentUserId() || "", orgId, "FS_SESSION", "FSSession", id, `Session ${label}`);
  });
  return id;
}

function updateFSSession(id: string, patch: Partial<DBState["fsSessions"][number]>, historyLabel?: string): void {
  const now = new Date().toISOString();
  mutate((s) => {
    const sess = s.fsSessions.find((x) => x.id === id);
    if (!sess) return;
    Object.assign(sess, patch);
    sess.updatedAt = now;
    if (historyLabel) sess.history.push({ id: uid(), at: now, label: historyLabel });
  });
}

export function setFSBalances(id: string, n: DBState["fsSessions"][number]["balanceN"], n1: DBState["fsSessions"][number]["balanceN1"]): void {
  updateFSSession(id, { balanceN: n, balanceN1: n1, status: "balances_importees", coherenceScore: null }, `Balances importées (N: ${n.length}, N-1: ${n1.length})`);
}

export function setFSAudit(id: string, auditSummary: { fileName: string; sheets: number; formulas: number; matchedKeySheets: string[] }): void {
  updateFSSession(id, { auditSummary, status: "modele_analyse" }, `Modèle analysé : ${auditSummary.fileName} (${auditSummary.sheets} feuilles)`);
}

export function setFSPatch(id: string, patch: { patched: number; preserved: number; errors: string[] }): void {
  updateFSSession(id, { patchResult: patch, status: "etat_edite" }, `État édité : ${patch.patched} entrée(s), ${patch.preserved} formule(s) préservée(s)`);
}

export function setFSCoherence(id: string, score: number): void {
  updateFSSession(id, { coherenceScore: score, status: "controle" }, `Contrôles de cohérence : ${score}%`);
}

export function setFSExported(id: string): void {
  updateFSSession(id, { status: "exporte" }, "État exporté");
}

export function deleteFSSession(id: string): void {
  mutate((s) => {
    const session = s.fsSessions.find((x) => x.id === id);
    s.fsSessions = s.fsSessions.filter((x) => x.id !== id);
    // P175 — un jeu d'états financiers supprimé, c'est un exercice qui perd sa photo.
    if (session) audit(s, currentUserId() || "", session.organizationId, "DELETE_FS_SESSION", "FSSession", id,
      `${session.label} · exercice ${session.exercise}`);
  });
}

// ---------------- Saisie guidée de règlement (encaissement / règlement) ----------------
export function guidedSettlement(companyId: string, data: { kind: "receipt" | "payment"; tierId: string; amount: number; date: string; journalId: string; reference: string }): { ok: boolean; error?: string } {
  const db = getDB();
  const tier = db.tiers.find((t) => t.id === data.tierId);
  if (!tier) return { ok: false, error: messageRefus("TIERS_INTROUVABLE") };
  const collective = tier.collective;
  const bank = "5211";
  const lines: { accountId: string; label: string; debit: number; credit: number; tierId: string | null }[] = data.kind === "receipt"
    ? [{ accountId: bank, label: "Banque", debit: data.amount, credit: 0, tierId: null }, { accountId: collective, label: `Encaissement ${tier.name}`, debit: 0, credit: data.amount, tierId: tier.id }]
    : [{ accountId: collective, label: `Règlement ${tier.name}`, debit: data.amount, credit: 0, tierId: tier.id }, { accountId: bank, label: "Banque", debit: 0, credit: data.amount, tierId: null }];
  const id = addEntry(companyId, { date: data.date, journalId: data.journalId, reference: data.reference, label: data.kind === "receipt" ? `Encaissement client ${tier.name}` : `Règlement fournisseur ${tier.name}`, status: "draft", lines });
  if (!id) return { ok: false, error: messageRefus("PERIODE_CLOTUREE") };
  autoLetter(companyId, collective); // lettrage immédiat
  return { ok: true };
}

// ---------------- Clôture / réouverture de période ----------------
/**
 * P64 — on ne clôture pas sur des brouillons.
 *
 * Clôturer un mois dont une écriture reste à valider gelait cette écriture
 * (une fois la P64 en place) ou la laissait modifiable (avant) : dans les deux
 * cas, la clôture ne voulait rien dire. Le refus nomme les pièces ; l'utilisateur
 * valide ou rejette explicitement, puis clôture.
 */
export function closePeriod(periodId: string): ActionIssue {
  const db = getDB();
  const p = db.periods.find((x) => x.id === periodId);
  if (!p) return { ok: false, error: messageRefus("PERIODE_INTROUVABLE") };
  if (p.status === "closed") return { ok: false, error: messageRefus("PERIODE_DEJA_CLOTUREE", { periode: p.label }) };
  const brouillons = db.entries.filter(
    (e) => e.companyId === p.companyId && e.date >= p.startDate && e.date <= p.endDate && e.status !== "validated",
  );
  if (brouillons.length > 0) {
    const numeros = brouillons.slice(0, 5).map((e) => `${e.number} (${e.status})`);
    return {
      ok: false,
      error: messageRefus("CLOTURE_BROUILLONS", { periode: p.label, n: brouillons.length, numeros: numeros.join(", "), suite: brouillons.length > 5 ? "…" : "" }),
    };
  }
  mutate((s) => {
    const per = s.periods.find((x) => x.id === periodId);
    if (!per) return;
    per.status = "closed";
    audit(s, currentUserId() || "", currentOrgId() || "", "CLOSE_PERIOD", "AccountingPeriod", periodId, `Période ${per.label} clôturée — ${db.entries.filter((e) => e.companyId === p.companyId && e.date >= p.startDate && e.date <= p.endDate).length} écriture(s) validée(s)`);
  });
  return { ok: true };
}
/**
 * P65 — clore un **exercice**.
 *
 * Douze périodes closes ne valent pas un exercice clos : le contrôle
 * (`controlerClotureExercice`) exige des périodes closes, aucune écriture en
 * brouillon, et pose des avertissements quand la liasse ne sera rapprochée de
 * rien. Les périodes ne sont **pas** touchées : rouvrir un exercice ne
 * déverrouille pas douze mois.
 */
export function closeFiscalYear(fiscalYearId: string): ActionIssue & { avertissements?: string[] } {
  const db = getDB();
  const fy = db.fiscalYears.find((x) => x.id === fiscalYearId);
  if (!fy) return { ok: false, error: messageRefus("EXERCICE_INTROUVABLE") };
  if (fy.status === "closed") return { ok: false, error: messageRefus("EXERCICE_DEJA_CLOS", { exercice: fy.label }) };

  const controle = controlerClotureExercice({
    exercice: fy,
    periodes: db.periods,
    entries: db.entries,
    declarations: db.taxDeclarations,
  });
  if (!controle.ok) {
    return {
      ok: false,
      error: `${controle.blocages.join(" ")}${controle.avertissements.length ? ` ${controle.avertissements.join(" ")}` : ""}`,
      avertissements: controle.avertissements,
    };
  }

  mutate((s) => {
    const exercice = s.fiscalYears.find((x) => x.id === fiscalYearId);
    if (!exercice) return;
    exercice.status = "closed";
    audit(
      s, currentUserId() || "", currentOrgId() || "", "CLOSE_FISCAL_YEAR", "FiscalYear", fiscalYearId,
      `Exercice ${exercice.label} clos — ${controle.ecritures} écriture(s) validée(s), ${controle.periodesOuvertes.length} période(s) ouverte(s), ${controle.declarations} déclaration(s) IS`,
    );
  });
  return { ok: true, avertissements: controle.avertissements };
}

/**
 * P66 — sceller la liasse d'un exercice.
 *
 * - pas encore scellée → on scelle, une trace d'audit porte l'empreinte ;
 * - scellée à l'identique → **idempotent**, rien n'est écrit ;
 * - scellée et **modifiée** → refus, avec la liste des postes qui ont bougé ;
 *   re-sceller exige un **motif** (le livrable change, mais pas en silence).
 */
export function sealLiasse(input: {
  companyId: string;
  fiscalYearId?: string | null;
  exercise: string;
  figures: FigureLiasse[];
  motif?: string;
}): ActionIssue & { etat?: "absent" | "intact" | "modifie"; empreinte?: string } {
  const db = getDB();
  const figures = (input.figures ?? []).filter((f) => f && f.code);
  if (figures.length === 0) {
    return { ok: false, error: messageRefus("RIEN_A_SCELLER") };
  }
  const exercice = String(input.exercise ?? "").trim();
  if (!exercice) return { ok: false, error: messageRefus("EXERCICE_MANQUANT_SCELLEMENT") };

  const existant = db.liasseSeals.find((x) => x.companyId === input.companyId && x.exercise === exercice);
  const verdict = verifierScellement(existant, figures);

  if (verdict.etat === "intact") {
    return { ok: true, etat: "intact", empreinte: verdict.empreinteScellee ?? verdict.empreinteActuelle };
  }

  if (verdict.etat === "modifie") {
    const motif = String(input.motif ?? "").trim();
    if (motif.length < 5) {
      return {
        ok: false,
        error: messageRefus("LIASSE_MODIFIEE", { date: existant!.createdAt.slice(0, 10), ecarts: verdict.ecarts.slice(0, 4).map(libelleEcart).join(" ; "), suite: verdict.ecarts.length > 4 ? ` et ${verdict.ecarts.length - 4} autre(s)` : "" }),
      };
    }
    mutate((s) => {
      const seal = s.liasseSeals.find((x) => x.companyId === input.companyId && x.exercise === exercice);
      if (!seal) return;
      const avant = seal.empreinte;
      seal.empreinte = verdict.empreinteActuelle;
      seal.figures = figures.map((f) => ({ code: f.code, label: f.label, montant: f.montant }));
      seal.createdAt = new Date().toISOString();
      seal.userId = currentUserId() || seal.userId;
      seal.motif = motif;
      if (input.fiscalYearId) seal.fiscalYearId = input.fiscalYearId;
      audit(s, currentUserId() || "", currentOrgId() || "", "RESEAL_LIASSE", "LiasseSeal", seal.id,
        `Liasse ${exercice} re-scellée (${avant.slice(0, 12)} → ${verdict.empreinteActuelle.slice(0, 12)}) — motif : ${motif}. Écarts : ${verdict.ecarts.map(libelleEcart).join(" ; ")}`);
    });
    return { ok: true, etat: "modifie", empreinte: verdict.empreinteActuelle };
  }

  const id = uid();
  mutate((s) => {
    s.liasseSeals.push({
      id,
      companyId: input.companyId,
      fiscalYearId: input.fiscalYearId ?? null,
      exercise: exercice,
      empreinte: verdict.empreinteActuelle,
      figures: figures.map((f) => ({ code: f.code, label: f.label, montant: f.montant })),
      createdAt: new Date().toISOString(),
      userId: currentUserId() || "system",
      motif: null,
    });
    audit(s, currentUserId() || "", currentOrgId() || "", "SEAL_LIASSE", "LiasseSeal", id,
      `Liasse ${exercice} scellée — empreinte ${verdict.empreinteActuelle.slice(0, 12)} sur ${figures.length} figure(s)`);
  });
  return { ok: true, etat: "absent", empreinte: verdict.empreinteActuelle };
}

/** P65 — rouvrir un exercice : les périodes restent dans leur état. */
export function reopenFiscalYear(fiscalYearId: string): ActionIssue {
  const db = getDB();
  const fy = db.fiscalYears.find((x) => x.id === fiscalYearId);
  if (!fy) return { ok: false, error: messageRefus("EXERCICE_INTROUVABLE") };
  if (fy.status !== "closed") return { ok: false, error: messageRefus("EXERCICE_NON_CLOS", { exercice: fy.label }) };
  mutate((s) => {
    const exercice = s.fiscalYears.find((x) => x.id === fiscalYearId);
    if (!exercice) return;
    exercice.status = "open";
    audit(s, currentUserId() || "", currentOrgId() || "", "REOPEN_FISCAL_YEAR", "FiscalYear", fiscalYearId,
      `Exercice ${exercice.label} rouvert — les périodes conservent leur statut`);
  });
  return { ok: true };
}

export function reopenPeriod(periodId: string): void { mutate((s) => { const p = s.periods.find((x) => x.id === periodId); if (p) p.status = "open"; audit(s, currentUserId() || "", currentOrgId() || "", "REOPEN_PERIOD", "AccountingPeriod", periodId, "Période rouverte"); }); }

// ---------------- Pointage bancaire par lot ----------------
export function pointAll(companyId: string): number {
  let n = 0;
  mutate((s) => { for (const t of s.bankTransactions) { if (t.companyId === companyId && !t.reconciled) { t.reconciled = true; n++; } } if (n) audit(s, currentUserId() || "", currentOrgId() || "", "POINT_ALL", "BankTransaction", companyId, `${n} transaction(s) pointées`); });
  return n;
}

// ---------------- Génération automatique d'écritures ----------------
/**
 * P29 — Exécute **tous les modèles d'écriture** du dossier (loyers, abonnements,
 * échéances récurrentes). Nommée `runAllSubscriptions` à l'origine, alors qu'elle
 * ne touchait ni aux abonnements ni à la facturation : un nom qui ment finit par
 * faire coder à côté de ce qu'il décrit.
 */
export function runAllEntryTemplates(companyId: string): number {
  const db = getDB();
  const tpls = db.entryTemplates.filter((t) => t.companyId === companyId && t.journalId);
  let n = 0;
  for (const t of tpls) { runEntryTemplate(t.id); n++; }
  return n;
}

export function postRegularisation(companyId: string, data: { type: "CCA" | "PCA" | "CAP" | "PAR"; account: string; amount: number; label: string; date: string }): { ok: boolean; error?: string } {
  const db = getDB();
  const journal = db.journals.find((j) => j.companyId === companyId && j.type === "misc") || db.journals.find((j) => j.companyId === companyId);
  if (!journal) return { ok: false, error: messageRefus("JOURNAL_MANQUANT") };
  let lines: { accountId: string; label: string; debit: number; credit: number }[];
  const lbl = data.label || "Régularisation";
  switch (data.type) {
    case "CCA": lines = [{ accountId: "476", label: lbl, debit: data.amount, credit: 0 }, { accountId: data.account, label: lbl, debit: 0, credit: data.amount }]; break;
    case "PCA": lines = [{ accountId: data.account, label: lbl, debit: data.amount, credit: 0 }, { accountId: "477", label: lbl, debit: 0, credit: data.amount }]; break;
    case "CAP": lines = [{ accountId: data.account, label: lbl, debit: data.amount, credit: 0 }, { accountId: "408", label: lbl, debit: 0, credit: data.amount }]; break;
    case "PAR": lines = [{ accountId: "418", label: lbl, debit: data.amount, credit: 0 }, { accountId: data.account, label: lbl, debit: 0, credit: data.amount }]; break;
    default: return { ok: false, error: messageRefus("TYPE_INCONNU") };
  }
  const id = addEntry(companyId, { date: data.date, journalId: journal.id, reference: "REGUL", label: `Régularisation ${data.type} — ${lbl}`, status: "draft", lines });
  return { ok: !!id, error: id ? undefined : messageRefus("PERIODE_CLOTUREE") };
}

// ---------------- Retraitements fiscaux (réintégrations / déductions) ----------------
/**
 * P10 — Une réintégration ou une déduction fiscale se saisit, ne se devine pas.
 * Chaque ligne est attribuée, datée et scellée dans le journal d'audit : un
 * retraitement fiscal sans trace écrite est indéfendable en vérification.
 */
/**
 * P21 — Déclaration du régime et de la catégorie d'entreprise.
 * Le régime est un fait du dossier : il se saisit et s'audite, il ne se devine pas.
 */
export function setCompanyTaxProfile(
  companyId: string,
  input: { taxRegime?: string; taxCategory?: string },
): { ok: boolean; error?: string } {
  const db = getDB();
  const company = db.companies.find((c) => c.id === companyId);
  if (!company) return { ok: false, error: messageRefus("DOSSIER_INTROUVABLE") };
  const regime = (input.taxRegime ?? company.taxRegime ?? "").trim();
  if (!["ri", "rs", "rsmi", "rnc", "exempt"].includes(regime)) return { ok: false, error: messageRefus("REGIME_INCONNU") };
  const cat = validateCategory(input.taxCategory ?? company.taxCategory ?? "");
  if (!cat.ok) return { ok: false, error: cat.error };
  if (regime === company.taxRegime && (cat.value || undefined) === (company.taxCategory || undefined)) {
    return { ok: true };
  }
  mutate((s) => {
    const target = s.companies.find((c) => c.id === companyId)!;
    const before = `${target.taxRegime}/${target.taxCategory || "—"}`;
    target.taxRegime = regime as typeof target.taxRegime;
    target.taxCategory = cat.value;
    audit(s, currentUserId() || "", currentOrgId() || "", "COMPANY_TAX_PROFILE_UPDATE", "Company", companyId,
      `Profil fiscal ${before} → ${regime}/${cat.value || "—"}`);
  });
  return { ok: true };
}

export function addTaxAdjustment(
  companyId: string,
  data: { exercise: string; type: "reintegration" | "deduction"; label: string; amount: number; reference?: string; suggestionId?: string },
): { ok: boolean; error?: string; id?: string } {
  const label = (data.label || "").trim();
  if (!label) return { ok: false, error: messageRefus("RETRAITEMENT_LIBELLE") };
  if (!Number.isFinite(data.amount) || data.amount <= 0) return { ok: false, error: messageRefus("MONTANT_POSITIF") };
  if (!/^\d{4}$/.test(data.exercise)) return { ok: false, error: messageRefus("EXERCICE_FORMAT") };
  const id = uid();
  mutate((s) => {
    s.taxAdjustments.push({
      id,
      companyId,
      exercise: data.exercise,
      type: data.type,
      label,
      amount: Math.round(data.amount),
      reference: data.reference?.trim() || undefined,
      suggestionId: data.suggestionId,
      authorId: currentUserId() || "system",
      createdAt: new Date().toISOString(),
    });
    audit(s, currentUserId() || "", currentOrgId() || "", "TAX_ADJUSTMENT_CREATE", "TaxAdjustment", id,
      `${data.type === "reintegration" ? "Réintégration" : "Déduction"} ${data.exercise} — ${label} : ${Math.round(data.amount)}`
      + (data.suggestionId ? ` (proposition ${data.suggestionId} reprise)` : ""));
  });
  return { ok: true, id };
}

export function deleteTaxAdjustment(id: string): void {
  mutate((s) => {
    const item = s.taxAdjustments.find((a) => a.id === id);
    s.taxAdjustments = s.taxAdjustments.filter((a) => a.id !== id);
    if (item) {
      audit(s, currentUserId() || "", currentOrgId() || "", "TAX_ADJUSTMENT_DELETE", "TaxAdjustment", id,
        `Suppression ${item.type} ${item.exercise} — ${item.label} : ${item.amount}`);
    }
  });
}

/** Retraitements d'un dossier pour un exercice, prêts pour `computeIsFiscal`. */
function fiscalAdjustmentsFor(companyId: string, exercise: string): { reintegrations: number; deductions: number } {
  // P45 — même lecture que la liasse : `adjustmentsForExercise` filtre l'exercice.
  const list = getDB().taxAdjustments.filter((a) => a.companyId === companyId);
  return adjustmentsForExercise(list, exercise);
}

// ============================================================================
// LOT 2 — Création d'entreprise avec IDENTIFIANTS PORTAIL GÉNÉRÉS
// Le cabinet saisit l'e-mail de contact ; la plateforme génère un mot de passe
// temporaire (affiché UNE SEULE fois), crée l'organisation cliente, le compte
// utilisateur, l'exercice et les périodes. L'entreprise devra changer son mot de
// passe à la première connexion (mustChangePassword).
// Invariant I5 : le mot de passe en clair n'est JAMAIS stocké dans l'état —
// uniquement le hash (hashPassword). Il est renvoyé à l'appelant pour affichage.
// ============================================================================

/** Alphabet sans caractères ambigus (0/O, 1/l/I, guillemets). */
const PWD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*+-=?";
const PWD_LENGTH = 14;

/** Génère un mot de passe temporaire fort : longueur fixe + complexité garantie
 *  (au moins une majuscule, une minuscule, un chiffre et un symbole). */
function generateTemporaryPassword(): string {
  const bytes = new Uint32Array(PWD_LENGTH);
  crypto.getRandomValues(bytes);
  let pwd = Array.from(bytes, (b) => PWD_ALPHABET[b % PWD_ALPHABET.length]).join("");
  // Garantit la complexité : remplace les 4 premiers caractères si une classe manque.
  const has = (re: RegExp) => re.test(pwd);
  if (!has(/[A-Z]/)) pwd = "K" + pwd.slice(1);
  if (!has(/[a-z]/)) pwd = pwd.slice(0, 1) + "k" + pwd.slice(2);
  if (!has(/\d/)) pwd = pwd.slice(0, 2) + "7" + pwd.slice(3);
  if (!has(/[!@#$%&*+\-=?]/)) pwd = pwd.slice(0, 3) + "@" + pwd.slice(4);
  return pwd;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface CompanyAccessInput {
  name: string;
  tradeName?: string;
  legalForm?: string;
  nif?: string;
  sector?: string;
  activity?: string;
  city?: string;
  capital?: number;
  taxRegime?: TaxRegime;
  vatPayer?: boolean;
  riskLevel?: "low" | "medium" | "high";
  /** E-mail de contact de l'entreprise — devient son identifiant de connexion. */
  email: string;
  phone?: string;
  exercise?: string;
}

interface CompanyAccessResult {
  ok: boolean;
  error?: string;
  companyId?: string;
  userId?: string;
  email?: string;
  /** Mot de passe temporaire en clair — affiché UNE SEULE fois par l'UI, jamais persisté. */
  tempPassword?: string;
}

/**
 * Crée une entreprise gérée par le cabinet courant + son accès portail.
 * Remplace `addCompany` (conservée pour compatibilité, cf. Q-Rattrapage LOT 3).
 */
export function addCompanyWithAccess(data: CompanyAccessInput): CompanyAccessResult {
  const orgId = currentOrgId();
  if (!orgId) return { ok: false, error: messageRefus("SESSION_CABINET_INTROUVABLE") };
  const email = (data.email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: messageRefus("ADRESSE_INVALIDE_IDENTIFIANT") };
  const db = getDB();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    return { ok: false, error: messageRefus("ADRESSE_DEJA_PRISE") };
  }
  const companyName = data.name?.trim();
  if (!companyName) return { ok: false, error: messageRefus("RAISON_SOCIALE_OBLIGATOIRE") };

  const companyId = uid();
  const orgClientId = uid();
  const userId = uid();
  const tempPassword = generateTemporaryPassword();
  const passwordHash = hashPassword(tempPassword);
  const exercise = data.exercise || String(new Date().getFullYear());
  const now = new Date().toISOString();

  mutate((s) => {
    // Organisation cliente (proprio des données du point de vue du portail)
    s.organizations.push({
      id: orgClientId,
      name: companyName,
      type: "company_client",
      legalForm: data.legalForm || "SARL",
      nif: data.nif || "",
      email,
      phone: data.phone,
      city: data.city || "Lomé",
      country: "TG",
      logoColor: "#f59e0b",
      plan: "trial",
      createdAt: now,
    });
    // Entreprise — rattachée au cabinet courant
    s.companies.push({
      id: companyId,
      organizationId: orgClientId,
      name: companyName,
      tradeName: data.tradeName || data.name || "",
      legalForm: data.legalForm || "SARL",
      nif: data.nif || "",
      sector: data.sector || "",
      activity: data.activity || "",
      city: data.city || "Lomé",
      capital: data.capital || 0,
      taxRegime: data.taxRegime || "ri",
      vatPayer: data.vatPayer ?? true,
      currency: "XOF",
      fiscalYearStartMonth: 1,
      riskLevel: data.riskLevel || "low",
      cabinetOrganizationId: orgId,
      createdAt: now,
    });
    // Profil fiscal
    s.taxProfiles.push({ id: uid(), companyId, regime: data.taxRegime || "ri", vatPayer: data.vatPayer ?? true, tfeLiable: true, obligations: data.vatPayer ? ["TVA mensuelle"] : [] });
    // Exercice + 12 périodes — P28 : même code que `ensureFiscalYear`, appelé ici
    // plutôt que recopié (la copie se terminait au 28 de chaque mois).
    openFiscalYearIn(s, companyId, parseInt(exercise, 10) || new Date().getFullYear(), 1);
    // Compte utilisateur de l'entreprise — hash uniquement (invariant I5)
    s.users.push({
      id: userId,
      email,
      passwordHash,
      firstName: data.tradeName || companyName,
      lastName: "(Entreprise cliente)",
      role: "client_admin",
      userType: "client",
      organizationId: orgClientId,
      companyId,
      avatarColor: "#f59e0b",
      twoFactorEnabled: false,
      mustChangePassword: true,
      active: true,
      createdAt: now,
      lastLoginAt: null,
    });
    // Notification pour le cabinet (traçabilité visible)
    s.notifications.unshift({
      id: uid(),
      userId: null,
      organizationId: orgId,
      title: `Accès portail créé — ${companyName}`,
      body: `Identifiants générés pour ${email}. À transmettre de façon sécurisée.`,
      type: "success",
      read: false,
      createdAt: now,
    });
    audit(
      s, currentUserId() || "", orgId, "CREATE_COMPANY_WITH_ACCESS", "Company", companyId,
      `Entreprise ${companyName} créée · accès portail ${email} · mot de passe temporaire à changer à la première connexion`,
    );
  });

  return { ok: true, companyId, userId, email, tempPassword };
}

// ============================================================================
// LOT 3 — GESTION DES ACCÈS PORTAIL (côté cabinet)
// « Les coordonnées peuvent être changées par après » : régénération du mot de
// passe, modification de l'e-mail, création d'accès pour une entreprise qui
// n'en a pas encore. Invariant I5 : jamais de mot de passe en clair dans l'état.
// ============================================================================

/** Trouve le compte utilisateur lié à une entreprise cliente. */
function findCompanyUser(s: DBState, companyId: string) {
  return s.users.find((u) => u.companyId === companyId && u.userType === "client");
}

function notifyOrg(s: DBState, orgId: string, title: string, body: string, type: "info" | "success" | "warning" | "danger" = "info") {
  s.notifications.unshift({ id: uid(), userId: null, organizationId: orgId, title, body, type, read: false, createdAt: new Date().toISOString() });
}

interface AccessResult { ok: boolean; error?: string; email?: string; tempPassword?: string }

/** Réinitialise l'accès : un nouveau mot de passe temporaire est généré
 *  (affiché une seule fois par l'UI) et le changement est exigé à la connexion. */
export function regenerateCompanyAccess(companyId: string): AccessResult {
  const db = getDB();
  const company = db.companies.find((c) => c.id === companyId);
  const target = db.users.find((u) => u.companyId === companyId && u.userType === "client");
  if (!company) return { ok: false, error: messageRefus("ENTREPRISE_INTROUVABLE") };
  if (!target) return { ok: false, error: messageRefus("AUCUN_ACCES_PORTAIL") };
  const tempPassword = generateTemporaryPassword();
  const passwordHash = hashPassword(tempPassword);
  mutate((s) => {
    const u = s.users.find((x) => x.id === target.id);
    if (!u) return;
    u.passwordHash = passwordHash;
    u.mustChangePassword = true;
    notifyOrg(s, u.organizationId || "", `Mot de passe régénéré — ${company.name}`, "Nouveau mot de passe temporaire à transmettre de façon sécurisée.", "warning");
    audit(s, currentUserId() || "", currentOrgId() || "", "REGENERATE_ACCESS", "User", target.id, `Mot de passe temporaire régénéré pour ${u.email} — changement exigé à la prochaine connexion`);
  });
  return { ok: true, email: target.email, tempPassword };
}

/** Crée un accès portail pour une entreprise existante qui n'en a pas (rattrapage). */
export function createCompanyAccess(companyId: string, email: string): AccessResult {
  const db = getDB();
  const company = db.companies.find((c) => c.id === companyId);
  if (!company) return { ok: false, error: messageRefus("ENTREPRISE_INTROUVABLE") };
  const mail = email.trim().toLowerCase();
  if (!EMAIL_RE.test(mail)) return { ok: false, error: messageRefus("ADRESSE_INVALIDE") };
  if (db.users.some((u) => u.email.toLowerCase() === mail)) return { ok: false, error: messageRefus("ADRESSE_DEJA_PRISE") };
  if (findCompanyUser(db, companyId)) return { ok: false, error: messageRefus("ACCES_PORTAIL_EXISTANT") };
  const tempPassword = generateTemporaryPassword();
  const userId = uid();
  const now = new Date().toISOString();
  mutate((s) => {
    s.users.push({
      id: userId,
      email: mail,
      passwordHash: hashPassword(tempPassword),
      firstName: company.tradeName || company.name,
      lastName: "(Entreprise cliente)",
      role: "client_admin",
      userType: "client",
      organizationId: company.organizationId,
      companyId,
      avatarColor: "#f59e0b",
      twoFactorEnabled: false,
      mustChangePassword: true,
      active: true,
      createdAt: now,
      lastLoginAt: null,
    });
    notifyOrg(s, company.cabinetOrganizationId || currentOrgId() || "", `Accès portail créé — ${company.name}`, `Identifiants générés pour ${mail}.`, "success");
    audit(s, currentUserId() || "", currentOrgId() || "", "CREATE_ACCESS", "User", userId, `Accès portail créé pour ${company.name} (${mail})`);
  });
  return { ok: true, email: mail, tempPassword };
}

/** Change l'e-mail de connexion de l'entreprise (unicité vérifiée). */
export function updateCompanyEmail(companyId: string, newEmail: string): { ok: boolean; error?: string } {
  const db = getDB();
  const mail = newEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(mail)) return { ok: false, error: messageRefus("ADRESSE_INVALIDE") };
  if (db.users.some((u) => u.email.toLowerCase() === mail && u.companyId !== companyId)) {
    return { ok: false, error: messageRefus("ADRESSE_DEJA_PRISE_AUTRE") };
  }
  const company = db.companies.find((c) => c.id === companyId);
  if (!company) return { ok: false, error: messageRefus("ENTREPRISE_INTROUVABLE") };
  mutate((s) => {
    const u = findCompanyUser(s, companyId);
    if (u) u.email = mail;
    const org = s.organizations.find((o) => o.id === company.organizationId);
    if (org) org.email = mail;
    audit(s, currentUserId() || "", currentOrgId() || "", "UPDATE_ACCESS_EMAIL", "Company", companyId, `E-mail de connexion changé → ${mail}`);
  });
  return { ok: true };
}

/** LOT 5 — L'entreprise change son propre mot de passe (vérification de l'ancien). */
export function changeOwnPassword(oldPassword: string, newPassword: string): { ok: boolean; error?: string } {
  const db = getDB();
  const u = db.users.find((x) => x.id === db.session.userId);
  if (!u) return { ok: false, error: messageRefus("SESSION_INTROUVABLE") };
  if (!verifyPassword(oldPassword, u.passwordHash)) return { ok: false, error: messageRefus("ANCIEN_MDP_INCORRECT") };
  if (newPassword.length < 8) return { ok: false, error: messageRefus("NOUVEAU_MDP_TROP_COURT") };
  if (newPassword === oldPassword) return { ok: false, error: messageRefus("NOUVEAU_MDP_IDENTIQUE") };
  mutate((s) => {
    const target = s.users.find((x) => x.id === u.id);
    if (!target) return;
    target.passwordHash = hashPassword(newPassword);
    target.mustChangePassword = false;
    audit(s, target.id, target.organizationId || "", "CHANGE_PASSWORD", "User", target.id, "Mot de passe modifié par l'utilisateur");
  });
  return { ok: true };
}

/** LOT 5 — L'entreprise change son propre e-mail de connexion. */
export function changeOwnEmail(newEmail: string, password: string): { ok: boolean; error?: string } {
  const db = getDB();
  const u = db.users.find((x) => x.id === db.session.userId);
  if (!u) return { ok: false, error: messageRefus("SESSION_INTROUVABLE") };
  if (!verifyPassword(password, u.passwordHash)) return { ok: false, error: messageRefus("MDP_INCORRECT") };
  const mail = newEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(mail)) return { ok: false, error: messageRefus("ADRESSE_INVALIDE") };
  if (db.users.some((x) => x.email.toLowerCase() === mail && x.id !== u.id)) return { ok: false, error: messageRefus("ADRESSE_DEJA_PRISE_AUTRE") };
  mutate((s) => {
    const target = s.users.find((x) => x.id === u.id);
    if (!target) return;
    target.email = mail;
    const org = s.organizations.find((o) => o.id === target.organizationId);
    if (org) org.email = mail;
    audit(s, target.id, target.organizationId || "", "CHANGE_EMAIL", "User", target.id, `E-mail de connexion changé → ${mail}`);
  });
  return { ok: true };
}

// ============================================================================
// LOT 11 — BIBLIOTHÈQUE DE MODÈLES D'ÉCRITURES
// Les 49 modèles du catalogue (entryTemplates.ts) sont seedés : 30 standards
// rattachés au premier cabinet, 19 en bibliothèque partagée (companyId: null).
// Ces actions les rendent utilisables par CHAQUE entreprise.
// ============================================================================

/** Active un modèle du catalogue pour une entreprise (copie liée à l'exercice). */
export function activateTemplate(templateId: string, companyId: string): { ok: boolean; error?: string } {
  const db = getDB();
  const t = db.entryTemplates.find((x) => x.id === templateId);
  const company = db.companies.find((c) => c.id === companyId);
  if (!t) return { ok: false, error: messageRefus("MODELE_INTROUVABLE") };
  if (!company) return { ok: false, error: messageRefus("ENTREPRISE_INTROUVABLE") };
  const id = uid();
  mutate((s) => {
    s.entryTemplates.push({
      id,
      organizationId: company.cabinetOrganizationId || company.organizationId,
      companyId,
      name: t.name,
      journalId: t.journalId,
      recurring: t.recurring,
      lines: t.lines.map((l) => ({ accountId: l.accountId, label: l.label, debit: l.debit, credit: l.credit })),
      lastRun: null,
      createdAt: new Date().toISOString(),
    });
    audit(s, currentUserId() || "", currentOrgId() || "", "ACTIVATE_TEMPLATE", "EntryTemplate", id, `Modèle « ${t.name} » activé pour ${company.name}`);
  });
  return { ok: true };
}

/** Exécute un modèle avec un montant de base et une date (saisie guidée). */
export function runTemplateWithAmount(templateId: string, baseAmount: number, date: string, reference: string): { ok: boolean; error?: string } {
  const db = getDB();
  const t = db.entryTemplates.find((x) => x.id === templateId);
  if (!t) return { ok: false, error: messageRefus("MODELE_INTROUVABLE") };
  if (!t.companyId || !t.journalId) return { ok: false, error: messageRefus("MODELE_NON_LIE") };
  // Équilibre automatique : la dernière ligne reçoit l'écart.
  // Mise à l'échelle via TEMPLATE_BY_ID (qui connaît les lignes `variable`).
  const def = TEMPLATE_BY_ID.get(templateId);
  const scaled = def ? scaleTemplate(def, baseAmount) : t.lines.map((l) => ({ accountId: l.accountId, label: l.label, debit: l.debit, credit: l.credit }));
  const d = scaled.reduce((a, l) => a + l.debit, 0), c = scaled.reduce((a, l) => a + l.credit, 0);
  const diff = d - c;
  if (diff !== 0 && scaled.length) {
    const last = scaled[scaled.length - 1];
    if (last.debit > 0 || last.credit === 0) last.debit += -diff;
    else last.credit += diff;
  }
  const id = addEntry(t.companyId, { date, journalId: t.journalId, reference: reference || "MODELE-" + t.name, label: t.name, status: "draft", lines: scaled });
  if (!id) return { ok: false, error: messageRefus("PERIODE_CLOTUREE_NON_GENEREE") };
  mutate((s) => {
    const tt = s.entryTemplates.find((x) => x.id === templateId);
    if (tt) tt.lastRun = new Date().toISOString();
  });
  return { ok: true };
}

/** Modèles disponibles pour une entreprise : les siens + la bibliothèque partagée. */
export function availableTemplates(db: DBState, companyId: string) {
  return db.entryTemplates.filter((t) => t.companyId === companyId || t.companyId === null);
}


// ============================================================================
// LOT 12 — ADMINISTRATION PLATEFORME
// Séparation admin ↔ utilisateurs : les organisations de type "cabinet" ne sont
// plus des "utilisateurs" mais des clients de la plateforme (tenants).
// ============================================================================

/** Tarifs de la plateforme — modifiables par l'admin (source de vérité pour la facturation). */
export interface PlatformPlan {
  id: "trial" | "starter" | "pro" | "enterprise";
  name: string;
  monthlyPrice: number;
  maxCompanies: number | null;   // null = illimité
  maxUsers: number | null;
  features: string[];
  active: boolean;
}

export const DEFAULT_PLANS: PlatformPlan[] = [
  { id: "trial", name: "Essai", monthlyPrice: 0, maxCompanies: 3, maxUsers: 3, features: ["1 cabinet", "3 utilisateurs", "Tous les modules", "14 jours"], active: true },
  { id: "starter", name: "Starter", monthlyPrice: 35000, maxCompanies: 50, maxUsers: 5, features: ["50 entreprises clientes", "5 utilisateurs", "Comptabilité + Fiscalité", "Documents & OCR"], active: true },
  { id: "pro", name: "Pro", monthlyPrice: 75000, maxCompanies: null, maxUsers: 15, features: ["Entreprises illimitées", "15 utilisateurs", "États financiers + IA", "Conformité & rapports", "Portail client"], active: true },
  { id: "enterprise", name: "Enterprise", monthlyPrice: 250000, maxCompanies: null, maxUsers: null, features: ["Tout illimité", "Multi-pays OHADA", "API & intégrations", "Support dédié"], active: true },
];

/** Met à jour le tarif d'un plan. */
export function updatePlanPrice(planId: PlatformPlan["id"], monthlyPrice: number): void {
  mutate((s) => {
    const org = s.organizations.find((o) => o.id === "org-platform");
    const sub = s.subscriptions.find((x) => x.plan === planId);
    const avant = sub ? `${sub.monthlyAmount} FCFA/mois` : null;
    if (sub) sub.monthlyAmount = monthlyPrice;
    // P175 — cette trace était écrite **à la main** : ni `seq`, ni `hash`, donc
    // invisible à la vérification de chaîne (P14). Elle passe désormais par
    // `audit()`, qui la scelle, et porte l'ancien tarif.
    if (org) {
      audit(s, currentUserId() || "system", org.id, "PLAN_PRICE_UPDATE", "PlatformPlan", planId,
        `Tarif ${planId} → ${monthlyPrice} FCFA/mois`, avant);
    }
  });
}

/** Active/désactive un plan (plus vendable aux nouveaux cabinets). */
// P29 — `togglePlanActive` a été supprimée : elle n'écrivait qu'une ligne
// d'audit (« plan activé/désactivé ») sans modifier aucun état. Un journal qui
// annonce un changement qui n'a pas eu lieu est pire que pas de journal.

/** Suspend ou réactive un cabinet. */
export function toggleCabinetSuspension(cabinetId: string): { ok: boolean; error?: string; suspended?: boolean } {
  const db = getDB();
  const org = db.organizations.find((o) => o.id === cabinetId);
  if (!org || org.type !== "cabinet") return { ok: false, error: messageRefus("CABINET_INTROUVABLE") };
  const sub = db.subscriptions.find((x) => x.organizationId === cabinetId);
  const nowSuspended = sub?.status === "past_due";
  mutate((s) => {
    const target = s.subscriptions.find((x) => x.organizationId === cabinetId);
    if (target) target.status = nowSuspended ? "active" : "past_due";
    notifyOrg(s, cabinetId, nowSuspended ? "Compte réactivé" : "Compte suspendu", nowSuspended ? "Votre accès est restauré." : "Contactez la plateforme pour régulariser.", nowSuspended ? "success" : "danger");
    audit(s, currentUserId() || "", "org-platform", nowSuspended ? "CABINET_REACTIVATE" : "CABINET_SUSPEND", "Organization", cabinetId, `${org.name} → ${nowSuspended ? "réactivé" : "suspendu"}`);
  });
  return { ok: true, suspended: !nowSuspended };
}

/** Logo de la plateforme (data URL) — stocké dans l'organisation platform. */
export function setPlatformLogo(dataUrl: string): void {
  mutate((s) => {
    const org = s.organizations.find((o) => o.id === "org-platform");
    if (org) {
      (org as unknown as { logoDataUrl?: string }).logoDataUrl = dataUrl;
      audit(s, currentUserId() || "", org.id, "PLATFORM_LOGO", "Organization", org.id, "Logo de la plateforme mis à jour");
    }
  });
}

/** Logo du cabinet (data URL). */
export function setCabinetLogo(cabinetId: string, dataUrl: string): void {
  mutate((s) => {
    const org = s.organizations.find((o) => o.id === cabinetId);
    if (org) {
      (org as unknown as { logoDataUrl?: string }).logoDataUrl = dataUrl;
      audit(s, currentUserId() || "", cabinetId, "CABINET_LOGO", "Organization", cabinetId, `Logo mis à jour — ${org.name}`);
    }
  });
}

/**
 * Crée/modifie une annonce affichée aux cabinets et entreprises.
 *
 * P87 — l'interface `PlatformAnnouncement` qui précédait cette fonction n'était
 * référencée nulle part : l'audit des exports la croyait « interne » parce que
 * son **nom** apparaît dans la trace d'audit ci-dessous, sous forme de chaîne.
 * Le compilateur a tranché (TS6196), la déclaration est partie ; la trace garde
 * son libellé, qui est une donnée et non un type.
 */
export function publishAnnouncement(title: string, body: string, audience: "all" | "cabinets" | "clients"): void {
  const now = new Date().toISOString();
  mutate((s) => {
    // Stocke dans notifications ciblées
    const targets = s.organizations.filter((o) => audience === "all" ? o.type !== "platform" : audience === "cabinets" ? o.type === "cabinet" : o.type === "company_client");
    for (const o of targets) {
      s.notifications.unshift({ id: uid(), userId: null, organizationId: o.id, title, body, type: "info", read: false, createdAt: now });
    }
    audit(s, currentUserId() || "", "org-platform", "ANNOUNCEMENT", "PlatformAnnouncement", title, `Annonce publiée à ${targets.length} organisation(s) — audience : ${audience}`);
  });
}

// ---------------- Contrôles fiscaux : suivi des écarts (P52) ----------------
/**
 * P52 — une décision humaine sur un contrôle fiscal : « justifié » ou
 * « corrigé », avec une note obligatoire. Le montant constaté n'est jamais
 * modifié : seule la décision est enregistrée, horodatée et auditée.
 */
export function decideFiscalCheck(
  companyId: string,
  checkId: string,
  exercise: string,
  decision: { status: "justifie" | "corrige"; note: string },
): { ok: boolean; error?: string } {
  const note = decision.note.trim();
  if (note.length < 5) return { ok: false, error: messageRefus("NOTE_OBLIGATOIRE") };
  const now = new Date().toISOString();
  const authorId = currentUserId() || "";
  mutate((s) => {
    const existing = s.fiscalCheckDecisions.find(
      (d) => d.companyId === companyId && d.checkId === checkId && d.exercise === exercise,
    );
    if (existing) {
      existing.status = decision.status;
      existing.note = note;
      existing.authorId = authorId;
      existing.updatedAt = now;
    } else {
      s.fiscalCheckDecisions.push({
        id: uid(), companyId, checkId, exercise,
        status: decision.status, note, authorId, updatedAt: now,
      });
    }
    audit(
      s, authorId, currentOrgId() || "", "FISCAL_CHECK_DECISION", "FiscalCheck", `${checkId}@${exercise}`,
      `${decision.status === "justifie" ? "Justifié" : "Corrigé"} — ${note}`,
    );
  });
  return { ok: true };
}

/** Retire une décision : le constat redevient un écart à traiter. */
export function resetFiscalCheckDecision(companyId: string, checkId: string, exercise: string): void {
  mutate((s) => {
    const before = s.fiscalCheckDecisions.length;
    s.fiscalCheckDecisions = s.fiscalCheckDecisions.filter(
      (d) => !(d.companyId === companyId && d.checkId === checkId && d.exercise === exercise),
    );
    if (s.fiscalCheckDecisions.length !== before) {
      audit(s, currentUserId() || "", currentOrgId() || "", "FISCAL_CHECK_DECISION_RESET", "FiscalCheck", `${checkId}@${exercise}`, "Décision annulée — écart de nouveau à traiter");
    }
  });
}

/**
 * P91 — décisions de contrôle fiscal d'un dossier pour un exercice donné.
 *
 * Sélecteur **pur** : la liste est passée en premier paramètre, comme pour
 * `tvaGrid`. Les écrans `Financials` et `Tax` refiltraient le même tableau à la
 * main — cette fonction était la troisième copie, utilisée seulement par les
 * tests. Une seule lecture, et la réactivité de `useDB()` reste celle de
 * l'appelant.
 */
export function fiscalCheckDecisionsFor(
  decisions: FiscalCheckDecision[],
  companyId: string,
  exercise: string,
): FiscalCheckDecision[] {
  return decisions.filter((d) => d.companyId === companyId && d.exercise === exercise);
}
