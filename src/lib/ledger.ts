import type { JournalEntry, Account, ThirdParty, AuditLog } from "./types";
import { accountSituation } from "./accounting";
import { echeanceDuTiers, joursDeRetard, libellesTranches, trancheAge, SEUILS_AGE, type SeuilsAge } from "./ageBalance";
import { compenserOuverts } from "./compensationOuverts";
import { buildFec, fecFileName, type FecScope } from "./fec";

function dl(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const fc = (n: number) => new Intl.NumberFormat("fr-FR").format(n || 0);

/** Grand livre auxiliaire : situation de chaque tiers. */
export function auxiliaryLedger(entries: JournalEntry[], journals: { id: string; code: string; type: string }[], tiers: ThirdParty[]) {
  return tiers.map((t) => ({ tier: t, ...accountSituation(entries, t.collective, journals, t.id) }));
}

/**
 * Balance âgée : lignes ouvertes (non lettrées) par tranches **de retard**.
 * P132 — l'échéance vient des conditions du tiers, et la première tranche est
 * « non échu » : un encours récent n'est pas un encours en retard de zéro jour.
 */
interface AgedRow { tier: ThirdParty; total: number; tranches: number[]; open: { date: string; due: string; solde: number; days: number }[] }

export function agedBalance(entries: JournalEntry[], tiers: ThirdParty[], now = new Date(), seuils: SeuilsAge = SEUILS_AGE): AgedRow[] {
  return tiers.map((t) => {
    const open: { date: string; due: string; solde: number; days: number }[] = [];
    for (const e of entries) {
      if (e.status !== "validated") continue;
      for (const l of e.lines) {
        if (l.accountId === t.collective && l.thirdPartyId === t.id && !l.letter && (l.debit || l.credit)) {
          const due = echeanceDuTiers(e.date, t.paymentTerms);
          open.push({ date: e.date, due, solde: l.debit - l.credit, days: joursDeRetard(due, now) });
        }
      }
    }
    // P133 — règlements et factures se compensent (FIFO par échéance) : seul ce
    // qui reste vraiment ouvert vieillit, à l'échéance de sa propre pièce.
    const restes = compenserOuverts(open.map((o) => ({ date: o.date, due: o.due, montant: o.solde })))
      .map((r) => ({ date: r.date, due: r.due, solde: r.montant, days: joursDeRetard(r.due, now) }));
    const tranches = libellesTranches(seuils).map(() => 0);
    for (const o of restes) tranches[trancheAge(o.days, seuils)] += o.solde;
    return { tier: t, total: restes.reduce((s, o) => s + o.solde, 0), tranches, open: restes };
  }).filter((r) => r.total !== 0);
}

/**
 * Échéancier : factures ouvertes (à payer / à recevoir) avec leur échéance.
 * P134 — mêmes règles que la balance âgée : les lignes non lettrées se
 * compensent par tiers (P133), et l'échéance vient des conditions du tiers (P132).
 * Une facture réglée ne figure donc plus dans l'échéancier, et une facture
 * partiellement réglée n'y figure que pour son reste.
 */
interface Echeance { type: string; tier: string; date: string; due: string; number: string; label: string; amount: number; days: number; overdue: boolean }

export function echeancier(entries: JournalEntry[], tiers: ThirdParty[], now = new Date()): Echeance[] {
  const out: Echeance[] = [];
  for (const t of tiers) {
    const pieces: { ouvert: { date: string; due: string; montant: number; ref: string }; number: string; label: string }[] = [];
    for (const e of entries) {
      if (e.status !== "validated") continue;
      for (const l of e.lines) {
        if (l.letter || l.thirdPartyId !== t.id || l.accountId !== t.collective) continue;
        const montant = l.debit - l.credit;
        if (!montant) continue;
        pieces.push({
          ouvert: { date: e.date, due: echeanceDuTiers(e.date, t.paymentTerms), montant, ref: `${e.id}:${l.id}` },
          number: e.number,
          label: l.label,
        });
      }
    }
    for (const reste of compenserOuverts(pieces.map((p) => p.ouvert))) {
      const piece = pieces.find((p) => p.ouvert.ref === reste.ref);
      if (!piece) continue;
      // `days` reste exprimé en jours **restants** (positif = à venir), comme l'écran l'affiche.
      const days = -joursDeRetard(reste.due, now);
      out.push({ type: t.type, tier: t.name, date: reste.date, due: reste.due, number: piece.number, label: piece.label, amount: reste.montant, days, overdue: days < 0 });
    }
  }
  return out.sort((a, b) => +new Date(a.due) - +new Date(b.due));
}

/**
 * Export FEC — délègue entièrement à `lib/fec.ts` (18 colonnes, point décimal,
 * devise renseignée, contrôles associés). Conservé comme point d'entrée pour
 * ne pas casser les appelants existants.
 */
export function exportFEC(
  entries: JournalEntry[],
  journals: { id: string; code: string; type: string }[],
  accounts: Account[],
  companyName: string,
  tiers: ThirdParty[] = [],
  scope: FecScope | null = null,
  /** P62 — sans journal d'audit, les dates de validation et de lettrage restent vides. */
  auditLogs: AuditLog[] = [],
) {
  const report = buildFec(entries, journals, accounts, tiers, scope, auditLogs);
  dl(fecFileName(companyName, new Date(), scope?.label), report.content, "text/plain;charset=utf-8");
  return report;
}

/**
 * P143 — le contenu CSV de la balance âgée, séparé du téléchargement : l'en-tête
 * doit dire **la grille réellement utilisée**, pas un libellé figé.
 */
export function csvAged(rows: AgedRow[], seuils: SeuilsAge = SEUILS_AGE): string {
  const header = ["Tiers", "Type", ...libellesTranches(seuils), "Total"];
  // Défaut mesuré de l'export : **chaque** cellule passait par `fc(Number(c))`,
  // donc le nom du tiers et l'en-tête sortaient en « 0 ». Le nom reste du texte,
  // les colonnes de montants sont formatées.
  const texte = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const headerCsv = header.map(texte).join(";");
  const body = rows.map((r) => {
    const nom = texte(r.tier.name);
    const type = texte(r.tier.type === "customer" ? "Client" : "Fournisseur");
    const montants = [...r.tranches, r.total].map((n) => `"${fc(n)}"`).join(";");
    return `${nom};${type};${montants}`;
  });
  return [headerCsv, ...body].join("\n");
}

export function exportAgedCSV(rows: AgedRow[], name: string, seuils: SeuilsAge = SEUILS_AGE) {
  dl(name, "\uFEFF" + csvAged(rows, seuils), "text/csv;charset=utf-8");
}


export function exportEcheancierCSV(rows: Echeance[], name: string) {
  const header = ["Type", "Tiers", "Pièce", "Libellé", "Date", "Échéance", "Montant", "Retard"];
  const body = rows.map((r) => [r.type === "customer" ? "À recevoir" : "À payer", r.tier, r.number, r.label, r.date, r.due, r.amount, r.overdue ? "Oui" : "Non"]);
  const csv = [header, ...body].map((r) => r.map((c) => `"${c}"`).join(";")).join("\n");
  dl(name, "\uFEFF" + csv, "text/csv;charset=utf-8");
}
