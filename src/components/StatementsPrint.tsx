// ============================================================================
// FIMAAC — Document imprimable des états financiers (P1)
//
// Montants issus EXCLUSIVEMENT de `buildStatements` (source unique P0-1) :
// ce que le client reçoit sur papier est exactement ce que le moteur calcule,
// poste par poste, avec le contrôle d'équilibre affiché.
// ============================================================================
import { fcfa, formatDate } from "../lib/format";
import type { LiasseStatements } from "../lib/liasse";
import type { Company } from "../lib/types";
import { texteur, type Langue } from "../lib/i18n";
import { texteLiasseImprimee } from "../lib/liassePrintTexte";

interface Props {
  company: Company;
  stmt: LiasseStatements;
  checks?: { ok: boolean; label: string }[];
  langue?: Langue;
}

export function PrintLine({ label, value, bold, langue = "fr" }: { label: string; value: number; bold?: boolean; langue?: "fr" | "en" }) {
  if (!value && !bold) return null;
  return (
    <tr className={bold ? "font-bold" : undefined}>
      <td className="border-b border-slate-200 py-1 pr-3">{label}</td>
      <td className="border-b border-slate-200 py-1 text-right tabular-nums">
        {value < 0 ? `(${fcfa(Math.abs(value), langue)})` : fcfa(value, langue)}
      </td>
    </tr>
  );
}

export default function StatementsPrint({ company, stmt, checks = [], langue = "fr" }: Props) {
  const tr = texteur(langue);
  const b = stmt.bilan;
  const ecart = b.actifTotal - b.passifTotal;
  const exercice = new Date().getFullYear();

  return (
    <div className="mx-auto max-w-[820px] bg-white p-8 text-[12px] leading-snug text-black">
      {/* En-tête du document */}
      <div className="mb-4 border-b-2 border-black pb-3">
        <h1 className="text-[18px] font-black uppercase">{tr("statementsPrint.titre", { exercice })}</h1>
        <p className="mt-1 text-[13px] font-semibold">{company.tradeName || company.name}</p>
        <p className="text-[11px] text-slate-700">
          {company.legalForm} · NIF {company.nif || "—"} · RCCM {company.rccm || "—"} · {company.city || "—"}
        </p>
        <p className="text-[11px] text-slate-700">{tr("statementsPrint.referentiel")}</p>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* ACTIF */}
        <div>
          <h2 className="mb-2 border-b border-black pb-1 text-[13px] font-black uppercase">{tr("statementsPrint.actif")}</h2>
          <table className="w-full" aria-label={tr("liassePrint.actif")}>
            <thead><tr><th scope="col" className="sr-only">{tr("liassePrint.poste")}</th><th scope="col" className="sr-only">{tr("liassePrint.montant")}</th></tr></thead>
            <tbody>
              <PrintLine langue={langue} label={tr("liassePrint.immoBrut")} value={b.immoBrut} />
              <PrintLine langue={langue} label={tr("liassePrint.amort")} value={-b.amort} />
              <PrintLine langue={langue} label={tr("liassePrint.immoNet")} value={b.immoNet} bold />
              <PrintLine langue={langue} label={tr("liassePrint.stocksBrut")} value={b.stocksBrut} />
              <PrintLine langue={langue} label={tr("liassePrint.deprecStocks")} value={-b.deprecStocks} />
              <PrintLine langue={langue} label={tr("liassePrint.creancesClients")} value={b.creancesClients} />
              <PrintLine langue={langue} label={tr("liassePrint.creancesEtat")} value={b.creancesEtat} />
              <PrintLine langue={langue} label={tr("liassePrint.creancesSociales")} value={b.creancesFiscalesSociales} />
              <PrintLine langue={langue} label={tr("liassePrint.deprecTiers")} value={-b.deprecTiers} />
              <PrintLine langue={langue} label={tr("liassePrint.tresorerie")} value={b.tresorerie} />
              <PrintLine langue={langue} label={tr("liassePrint.totalActif")} value={b.actifTotal} bold />
            </tbody>
          </table>
        </div>

        {/* PASSIF */}
        <div>
          <h2 className="mb-2 border-b border-black pb-1 text-[13px] font-black uppercase">{tr("statementsPrint.passif")}</h2>
          <table className="w-full" aria-label={tr("liassePrint.passif")}>
            <thead><tr><th scope="col" className="sr-only">{tr("liassePrint.poste")}</th><th scope="col" className="sr-only">{tr("liassePrint.montant")}</th></tr></thead>
            <tbody>
              <PrintLine langue={langue} label={tr("statementsPrint.capitaux")} value={b.capitauxHorsReport} />
              <PrintLine langue={langue} label={tr("liassePrint.report")} value={b.reportANouveau} />
              <PrintLine langue={langue} label={tr("liassePrint.resultat")} value={b.resultat} />
              <PrintLine langue={langue} label={tr("liassePrint.dettesFin")} value={b.dettesFin} />
              <PrintLine langue={langue} label={tr("liassePrint.dettesFourn")} value={b.dettesFourn} />
              <PrintLine langue={langue} label={tr("liassePrint.dettesSociales")} value={b.dettesFiscalesSociales} />
              <PrintLine langue={langue} label={tr("liassePrint.autresDettes")} value={b.autresDettes} />
              <PrintLine langue={langue} label={tr("liassePrint.tresoPassif")} value={b.tresoPassif} />
              <PrintLine langue={langue} label={tr("liassePrint.totalPassif")} value={b.passifTotal} bold />
            </tbody>
          </table>
        </div>
      </div>

      {/* Compte de résultat */}
      <div className="mt-6">
        <h2 className="mb-2 border-b border-black pb-1 text-[13px] font-black uppercase">{tr("liassePrint.compteResultat")}</h2>
        <table className="w-full" aria-label={tr("liassePrint.compteResultat")}>
          <thead><tr><th scope="col" className="sr-only">{tr("liassePrint.poste")}</th><th scope="col" className="sr-only">{tr("liassePrint.montant")}</th></tr></thead>
          <tbody>
            <PrintLine langue={langue} label={tr("liassePrint.produitsExploitation")} value={stmt.result.produits - stmt.result.produitsHAO} />
            <PrintLine langue={langue} label={tr("liassePrint.produitsHao")} value={stmt.result.produitsHAO} />
            <PrintLine langue={langue} label={tr("liassePrint.totalProduits")} value={stmt.result.produits} bold />
            <PrintLine langue={langue} label={tr("liassePrint.chargesExploitation")} value={-(stmt.result.charges - stmt.result.chargesHAO)} />
            <PrintLine langue={langue} label={tr("liassePrint.chargesHao")} value={-stmt.result.chargesHAO} />
            <PrintLine langue={langue} label={tr("liassePrint.totalCharges")} value={-stmt.result.charges} bold />
            <PrintLine langue={langue} label={tr("liassePrint.resultatTotal")} value={stmt.result.resultat} bold />
          </tbody>
        </table>
      </div>

      {/* Contrôles et mentions */}
      <div className="mt-6 border-t border-slate-300 pt-3 text-[10px] text-slate-700">
        <p>
          <strong>{tr("statementsPrint.equilibre")}</strong>{" "}
          {ecart === 0 ? tr("statementsPrint.equilibreOk") : tr("statementsPrint.equilibreNon", { montant: fcfa(ecart, langue) })}
        </p>
        <p>
          <strong>{tr("statementsPrint.balance")}</strong> {tr("statementsPrint.balanceSommes", { debit: fcfa(stmt.totals.debit, langue), credit: fcfa(stmt.totals.credit, langue) })}
          {" · "}{stmt.nonMappes.length === 0 ? tr("liassePrint.comptesOk") : tr("statementsPrint.comptesNon", { nombre: stmt.nonMappes.length })}
        </p>
        {checks.length > 0 && (
          <p>
            <strong>{tr("liassePrint.controlesTitre")}</strong> {checks.map((c) => `${c.ok ? "✓" : "✗"} ${texteLiasseImprimee(c.label, langue)}`).join(" · ")}
          </p>
        )}
        <p className="mt-2">
          {tr("statementsPrint.edite", { date: formatDate(new Date().toISOString()) })}
        </p>
        {langue === "en" && <p>{tr("liassePrint.traduction")}</p>}
      </div>
    </div>
  );
}
