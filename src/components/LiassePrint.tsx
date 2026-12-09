// ============================================================================
// FIMAAC — Liasse fiscale imprimable (modèle GUDEF, P1)
//
// Le classeur XLSX existait déjà ; il manquait le document qu'un cabinet
// remet signé à son client. Ce composant produit la liasse sur papier :
// page de garde, bilan actif/passif, compte de résultat, contrôles de
// cohérence. Tous les montants viennent de `buildStatements` (source unique).
// ============================================================================
import { Fragment } from "react";
import { fcfa, formatDate } from "../lib/format";
import { PrintLine } from "./StatementsPrint";
import { useDB } from "../lib/store";
import { texteur, type Langue } from "../lib/i18n";
import { texteLiasseImprimee } from "../lib/liassePrintTexte";
import type { CoherenceCheck, LiasseStatements } from "../lib/liasse";
import type { Tafire } from "../lib/tafire";
import type { NotesAnnex } from "../lib/notesAnnex";
import type { Company } from "../lib/types";

interface Props {
  company: Company;
  stmt: LiasseStatements;
  checks: CoherenceCheck[];
  exercise: string;
  /** TAFIRE calculé depuis les balances N-1 et N (null = non calculé). */
  tafire?: Tafire | null;
  /** Notes annexes calculées depuis la balance (null = non calculé). */
  annex?: NotesAnnex | null;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5 break-inside-avoid">
      <h2 className="mb-2 border-b-2 border-black pb-1 text-[12.5px] font-black uppercase tracking-wide">{title}</h2>
      {children}
    </div>
  );
}

function CheckBadge({ status, langue }: { status: CoherenceCheck["status"]; langue: Langue }) {
  const tr = texteur(langue);
  const label = status === "ok" ? tr("liassePrint.conforme") : status === "warning" ? tr("liassePrint.avertissement") : tr("liassePrint.bloquant");
  return <span className="border border-black px-1.5 py-[1px] text-[9px] font-bold uppercase">{label}</span>;
}

export default function LiassePrint({ company, stmt, checks, exercise, tafire, annex }: Props) {
  const langue = useDB().preferences.langue;
  const tr = texteur(langue);
  const b = stmt.bilan;
  const blocking = checks.filter((c) => c.status === "blocking").length;
  const warnings = checks.filter((c) => c.status === "warning").length;
  const ecart = b.actifTotal - b.passifTotal;

  return (
    <div className="mx-auto max-w-[820px] bg-white p-8 text-[11.5px] leading-snug text-black">
      {/* ---------- Page de garde ---------- */}
      <div className="mb-6 border-2 border-black p-5">
        <p className="text-[10px] uppercase tracking-widest">{tr("liassePrint.republique")}</p>
        <h1 className="mt-2 text-[19px] font-black uppercase leading-tight">
          {tr("liassePrint.titre", { exercice: exercise })}
        </h1>
        <p className="mt-1 text-[12px] font-semibold">{tr("liassePrint.referentiel")}</p>

        <table className="mt-4 w-full text-[11px]" aria-label={tr("liassePrint.balanceImprimee")}>
          <thead><tr><th scope="col" className="sr-only">{tr("liassePrint.info") }</th><th scope="col" className="sr-only">{tr("liassePrint.valeur") }</th></tr></thead>
          <tbody>
            <tr><td className="w-1/3 py-0.5 font-semibold">{tr("liassePrint.raisonSociale") }</td><td className="py-0.5">{company.name}</td></tr>
            <tr><td className="py-0.5 font-semibold">{tr("liassePrint.nomCommercial") }</td><td className="py-0.5">{company.tradeName || "—"}</td></tr>
            <tr><td className="py-0.5 font-semibold">{tr("liassePrint.forme") }</td><td className="py-0.5">{company.legalForm}</td></tr>
            <tr><td className="py-0.5 font-semibold">NIF</td><td className="py-0.5">{company.nif || "—"}</td></tr>
            <tr><td className="py-0.5 font-semibold">RCCM</td><td className="py-0.5">{company.rccm || "—"}</td></tr>
            <tr><td className="py-0.5 font-semibold">{tr("liassePrint.siege") }</td><td className="py-0.5">{company.address || "—"}{company.city ? ` · ${company.city}` : ""}</td></tr>
            <tr><td className="py-0.5 font-semibold">{tr("liassePrint.regime") }</td><td className="py-0.5">{company.taxRegime} · TVA {company.vatPayer ? tr("liassePrint.assujetti") : tr("liassePrint.nonAssujetti")}</td></tr>
            <tr><td className="py-0.5 font-semibold">{tr("liassePrint.devise") }</td><td className="py-0.5">Franc CFA (XOF)</td></tr>
          </tbody>
        </table>
      </div>

      {/* ---------- Bilan ---------- */}
      <Section title={tr("liassePrint.actif")}>
        <table className="w-full" aria-label={tr("liassePrint.actif")}>
          <thead><tr><th scope="col" className="sr-only">{tr("liassePrint.poste") }</th><th scope="col" className="sr-only">{tr("liassePrint.montant") }</th></tr></thead>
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
      </Section>

      <Section title={tr("liassePrint.passif")}>
        <table className="w-full" aria-label={tr("liassePrint.passif")}>
          <thead><tr><th scope="col" className="sr-only">{tr("liassePrint.poste") }</th><th scope="col" className="sr-only">{tr("liassePrint.montant") }</th></tr></thead>
          <tbody>
            <PrintLine langue={langue} label={tr("liassePrint.capitaux")} value={b.capitauxHorsReport} />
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
      </Section>

      {/* ---------- Compte de résultat ---------- */}
      <Section title={tr("liassePrint.compteResultat")}>
        <table className="w-full" aria-label={tr("liassePrint.compteResultat")}>
          <thead><tr><th scope="col" className="sr-only">{tr("liassePrint.poste") }</th><th scope="col" className="sr-only">{tr("liassePrint.montant") }</th></tr></thead>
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
      </Section>

      {/* ---------- TAFIRE ---------- */}
      {tafire && (
        <Section title={tr("liassePrint.tafire")}>
          {!tafire.available ? (
            <div className="border border-black p-3">
              <p className="font-bold">{tr("liassePrint.tafireIndisponible") }</p>
              <p className="mt-1 text-[10.5px]">{texteLiasseImprimee(tafire.reason || "", langue)}</p>
              <p className="mt-2">{tr("liassePrint.tresorerieConstatee")} <strong>{fcfa(tafire.tresorerieCloture, langue)}</strong></p>
            </div>
          ) : (
            <>
              <table className="w-full text-[10.5px]" aria-label={tr("liassePrint.tafire")}>
                <thead><tr><th scope="col" className="sr-only">{tr("liassePrint.flux") }</th><th scope="col" className="sr-only">{tr("liassePrint.montant") }</th></tr></thead>
                <tbody>
                  <PrintLine langue={langue} label={tr("liassePrint.ouverture")} value={tafire.tresorerieOuverture} bold />
                  {tafire.zones.map((z) => (
                    <Fragment key={z.id}>
                      <tr key={z.id} className="border-b border-black">
                        <td colSpan={2} className="pt-2 pb-0.5 font-black uppercase tracking-wide">{texteLiasseImprimee(z.label, langue)}</td>
                      </tr>
                      {z.fluxes.map((f) => (
                        <tr key={f.label}>
                          <td className="pl-3 pr-2 py-[2px]">{texteLiasseImprimee(f.label, langue)}</td>
                          <td className="py-[2px] text-right tabular-nums">{fcfa(f.amount, langue)}</td>
                        </tr>
                      ))}
                      <tr key={`${z.id}-total`} className="border-t border-slate-400">
                        <td className="pl-3 pr-2 py-[2px] font-bold">{tr("liassePrint.zone") }</td>
                        <td className="py-[2px] text-right font-bold tabular-nums">{fcfa(z.total, langue)}</td>
                      </tr>
                    </Fragment>
                  ))}
                  <PrintLine langue={langue} label={tr("liassePrint.clotureCalculee")} value={tafire.tresorerieCalculee} bold />
                  <PrintLine langue={langue} label={tr("liassePrint.clotureBalance")} value={tafire.tresorerieCloture} />
                  {tafire.ecart !== 0 && <PrintLine langue={langue} label={tr("liassePrint.ecartBouclage")} value={tafire.ecart} bold />}
                </tbody>
              </table>
              <p className="mt-2 text-[9.5px] text-slate-700">
                {tafire.ecart === 0
                  ? tr("liassePrint.bouclageOk")
                  : tr("liassePrint.bouclageEcart", { ecart: fcfa(tafire.ecart, langue) })}
                {" "}{tr("liassePrint.bouclageSuite", { cafg: fcfa(tafire.cafg, langue), bfr: fcfa(tafire.variationBfr, langue) })}
              </p>
            </>
          )}
        </Section>
      )}

      {/* ---------- Notes annexes ---------- */}
      {annex && (
        <Section title={tr("liassePrint.annexes")}>
          <table className="w-full text-[10px]" aria-label={tr("liassePrint.annexesAria")}>
            <thead>
              <tr className="border-b border-black text-left">
                <th scope="col" className="py-1 pr-1">{tr("liassePrint.ref") }</th>
                <th scope="col" className="py-1 pr-1">{tr("liassePrint.intitule") }</th>
                <th scope="col" className="py-1 pr-1 text-right">N</th>
                <th scope="col" className="py-1 pr-1 text-right">N-1</th>
                <th scope="col" className="py-1 pr-1 text-right">{tr("liassePrint.variation") }</th>
                <th scope="col" className="py-1">{tr("liassePrint.statut") }</th>
              </tr>
            </thead>
            <tbody>
              {annex.notes.map((n) => (
                <tr key={n.code} className="border-b border-slate-200">
                  <td className="py-[2px] pr-1 font-mono">{n.code.replace("NOTE_", "")}</td>
                  <td className="py-[2px] pr-1">{texteLiasseImprimee(n.title, langue)}</td>
                  <td className="py-[2px] pr-1 text-right tabular-nums">{n.totalN === null ? "—" : fcfa(n.totalN, langue)}</td>
                  <td className="py-[2px] pr-1 text-right tabular-nums">{n.totalN1 === null ? "—" : fcfa(n.totalN1, langue)}</td>
                  <td className="py-[2px] pr-1 text-right tabular-nums">{n.variation === null ? "—" : fcfa(n.variation, langue)}</td>
                  <td className="py-[2px]">{n.status === "calculated" ? tr("liassePrint.calculee") : tr("liassePrint.confirmer")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {annex.manualNotes.length > 0 && (
            <p className="mt-2 text-[9.5px]">
              <strong>{tr("liassePrint.notesManuelles", { nombre: annex.manualNotes.length })}</strong>{" "}
              {annex.manualNotes.map((n) => n.code.replace("NOTE_", "")).join(", ")}. {tr("liassePrint.notesAucune")}
            </p>
          )}
          <p className="mt-1 text-[9.5px] text-slate-700">
            {tr("liassePrint.notesResume", { calcul: annex.computedCount, total: annex.registryCount, indetermine: annex.undeterminedCells })}
          </p>
        </Section>
      )}

      {/* ---------- Contrôles ---------- */}
      <Section title={tr("liassePrint.controles")}>
        <table className="w-full text-[10.5px]" aria-label={tr("liassePrint.controlesAria")}>
          <thead>
            <tr className="border-b border-black text-left">
              <th scope="col" className="py-1 pr-2">{tr("liassePrint.controle") }</th>
              <th scope="col" className="py-1 pr-2">{tr("liassePrint.feuille") }</th>
              <th scope="col" className="py-1 pr-2 text-right">{tr("liassePrint.attendu") }</th>
              <th scope="col" className="py-1 pr-2 text-right">{tr("liassePrint.constate") }</th>
              <th scope="col" className="py-1 pr-2 text-right">{tr("liassePrint.ecart") }</th>
              <th scope="col" className="py-1">{tr("liassePrint.statut") }</th>
            </tr>
          </thead>
          <tbody>
            {checks.map((c) => (
              <tr key={c.id} className="border-b border-slate-200 align-top">
                <td className="py-1 pr-2">
                  <p className="font-semibold">{texteLiasseImprimee(c.title, langue)}</p>
                  <p className="text-[9.5px] text-slate-600">{texteLiasseImprimee(c.detail, langue)}</p>
                </td>
                <td className="py-1 pr-2">{texteLiasseImprimee(c.sheet, langue)}</td>
                <td className="py-1 pr-2 text-right tabular-nums">{fcfa(c.expected, langue)}</td>
                <td className="py-1 pr-2 text-right tabular-nums">{fcfa(c.actual, langue)}</td>
                <td className="py-1 pr-2 text-right tabular-nums">{fcfa(c.diff, langue)}</td>
                <td className="py-1"><CheckBadge status={c.status} langue={langue} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      {/* ---------- Mentions ---------- */}
      <div className="mt-6 border-t border-slate-400 pt-3 text-[10px] text-slate-700">
        <p>
          <strong>{tr("liassePrint.equilibre")}</strong>{" "}
          {ecart === 0
            ? tr("liassePrint.equilibreOk", { montant: fcfa(b.actifTotal, langue) })
            : tr("liassePrint.equilibreNon", { montant: fcfa(ecart, langue) })}
        </p>
        <p>
          <strong>{tr("liassePrint.controlesTitre")}</strong> {tr("liassePrint.controlesResume", { total: checks.length, bloquant: blocking, avertissement: warnings })}{" "}
          {stmt.nonMappes.length === 0 ? tr("liassePrint.comptesOk") : tr("liassePrint.comptesNon", { nombre: stmt.nonMappes.length, codes: stmt.nonMappes.map((n) => n.code).join(", ") })}
        </p>
        <p>
          <strong>{tr("liassePrint.balanceTitre")}</strong> {tr("liassePrint.balanceResume", { debit: fcfa(stmt.totals.debit, langue), credit: fcfa(stmt.totals.credit, langue) })}
        </p>
        <p className="mt-2">
          {tr("liassePrint.edite", { date: formatDate(new Date().toISOString()) })}
        </p>
        {langue === "en" && <p className="mt-1">{tr("liassePrint.traduction")}</p>}
      </div>
    </div>
  );
}
