import { useEffect, useMemo, useState } from "react";
import { Plus, Scale, Trash2 } from "lucide-react";
import { Modal, Button, Badge, Field, Input, Select } from "./ui";
import { addEntry, updateEntry } from "../lib/actions";
import { resolveAccountingDate, describeFiscalYears } from "../lib/periods";
import { useDB } from "../lib/store";
import { isEntryValidatable } from "../lib/accounting";
import { avertissementsLignes, erreursEcriture, erreursLignes, type ChampEcriture, type ChampLigne, type ErreurChamp, type ErreurLigne } from "../lib/erreursChamps";
import { isThirdPartyAccount, tiersEligibles } from "../lib/thirdParties";
import { fcfa, parseFcfa } from "../lib/format";
import type { Account, Journal, JournalEntry, ThirdParty } from "../lib/types";

interface EditorLine { accountId: string; label: string; debit: string; credit: string; tierId: string }
const blankLine = (): EditorLine => ({ accountId: "", label: "", debit: "", credit: "", tierId: "" });
const STATUSES: { id: JournalEntry["status"]; label: string }[] = [
  { id: "draft", label: "Brouillon" },
  { id: "in_review", label: "En revue" },
  { id: "validated", label: "Validée" },
];

/**
 * Éditeur d'écriture comptable — création ET modification.
 * En mode modification, l'écriture existante est pré-chargée et le numéro
 * affiché (non modifiable) ; la validation contrôle l'équilibre et les
 * comptes imputables. La modification est tracée dans l'audit trail.
 */
export function EntryEditor({
  open, onClose, companyId, journals, accounts, tiers, entry,
}: {
  open: boolean;
  onClose: () => void;
  companyId: string;
  journals: Journal[];
  accounts: Account[];
  tiers: ThirdParty[];
  /** Présent = mode modification. */
  entry?: JournalEntry | null;
}) {
  const editing = Boolean(entry);
  const db = useDB();
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [journalId, setJournalId] = useState("");
  const [reference, setReference] = useState("");
  const [label, setLabel] = useState("");
  const [status, setStatus] = useState<JournalEntry["status"]>("draft");
  const [lines, setLines] = useState<EditorLine[]>([blankLine(), blankLine()]);
  const [error, setError] = useState<string | null>(null);
  // P73 — les erreurs de champ vivent à côté du champ ; le bandeau ne garde que
  // les refus du moteur (période close, exercice, backend), qui ne désignent
  // aucun champ.
  const [erreursChamps, setErreursChamps] = useState<ErreurChamp[]>([]);
  // P74 — une ligne fautive se signale **sur sa ligne**, pas par un compteur.
  const [tentative, setTentative] = useState(false);
  const erreurDe = (champ: ChampEcriture): string | undefined =>
    erreursChamps.find((e) => e.champ === champ)?.message;
  const oublierErreur = (champ: ChampEcriture) =>
    setErreursChamps((prev) => prev.filter((e) => e.champ !== champ));

  const lignesBrutes = useMemo(
    () => lines.map((l) => ({
      accountId: l.accountId,
      tierId: l.tierId,
      debitTexte: l.debit,
      creditTexte: l.credit,
      debit: parseFcfa(l.debit),
      credit: parseFcfa(l.credit),
    })),
    [lines],
  );
  // Les erreurs de ligne n'apparaissent qu'après une tentative d'enregistrement :
  // accueillir une ligne vide par « un compte sans montant » serait du bruit.
  const erreursDesLignes: ErreurLigne[] = useMemo(
    () => (tentative ? erreursLignes(lignesBrutes) : []),
    [tentative, lignesBrutes],
  );
  const erreurLigne = (numero: number, champ: ChampLigne): ErreurLigne | undefined =>
    erreursDesLignes.find((e) => e.ligne === numero && e.champ === champ);
  // P75 — un avertissement de ligne se voit sans bloquer : la saisie d'une ligne
  // 4011 sans tiers reste possible (les écritures anciennes doivent rester
  // modifiables), mais l'écran dit ce que le FEC reprochera.
  const avertissementsDesLignes: ErreurLigne[] = useMemo(() => avertissementsLignes(lignesBrutes), [lignesBrutes]);
  const avertissementLigne = (numero: number, champ: ChampLigne): ErreurLigne | undefined =>
    avertissementsDesLignes.find((e) => e.ligne === numero && e.champ === champ);

  // Pré-chargement en mode modification
  useEffect(() => {
    if (!open) return;
    if (entry) {
      setDate(entry.date);
      setJournalId(entry.journalId);
      setReference(entry.reference);
      setLabel(entry.label);
      setStatus(entry.status === "validated" || entry.status === "in_review" ? entry.status : "draft");
      setLines(entry.lines.map((l) => ({
        accountId: l.accountId,
        label: l.label,
        debit: l.debit ? String(l.debit) : "",
        credit: l.credit ? String(l.credit) : "",
        tierId: l.thirdPartyId || "",
      })));
    } else {
      setDate(today);
      setJournalId(journals[0]?.id || "");
      setReference("");
      setLabel("");
      setStatus("draft");
      setLines([blankLine(), blankLine()]);
    }
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, entry?.id]);

  const totals = lines.reduce(
    (s, l) => ({ debit: s.debit + parseFcfa(l.debit), credit: s.credit + parseFcfa(l.credit) }),
    { debit: 0, credit: 0 },
  );
  const diff = totals.debit - totals.credit;
  const balanced = diff === 0 && totals.debit > 0;

  const setLine = (i: number, patch: Partial<EditorLine>) =>
    setLines((p) => p.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const onAccount = (i: number, code: string) => {
    const a = accounts.find((x) => x.code === code);
    setLine(i, {
      accountId: code,
      label: a && !lines[i].label ? a.label : lines[i].label,
      tierId: code === "411" || code === "401" ? lines[i].tierId : "",
    });
  };

  /** Équilibre automatiquement la dernière ligne. */
  const equilibrate = () =>
    setLines((prev) => {
      if (prev.length < 2) return prev;
      const without = prev.slice(0, -1);
      const d = without.reduce((s, l) => s + parseFcfa(l.debit), 0);
      const c = without.reduce((s, l) => s + parseFcfa(l.credit), 0);
      const last = { ...prev[prev.length - 1] };
      if (d > c) { last.debit = String(d - c); last.credit = ""; }
      else if (c > d) { last.credit = String(c - d); last.debit = ""; }
      return [...prev.slice(0, -1), last];
    });

  /**
   * P73 — deux validations, deux endroits.
   *
   * `champsInvalides` : ce qui manque **dans** un champ (date, journal, libellé,
   * lignes) — affiché sous le champ, annoncé, et le premier reçoit le focus.
   * `raisonSemantique` : ce que le moteur refuse et qui ne désigne aucun champ
   * (compte non imputable, TVA incohérente, exercice clos) — bandeau.
   */
  const champsInvalides = (): ErreurChamp[] =>
    erreursEcriture({
      date,
      journalId,
      label,
      lignes: lines.map((l) => ({ accountId: l.accountId, debit: parseFcfa(l.debit), credit: parseFcfa(l.credit) })),
    });

  const raisonSemantique = (): string | null => {
    const clean = lines.filter((l) => l.accountId && (parseFcfa(l.debit) > 0 || parseFcfa(l.credit) > 0));
    const temp = {
      lines: clean.map((l) => ({
        id: "x", accountId: l.accountId, label: l.label || "—",
        debit: parseFcfa(l.debit), credit: parseFcfa(l.credit),
        taxCode: null, thirdPartyId: l.tierId || null, analytic: null,
      })),
    } as JournalEntry;
    const v = isEntryValidatable(temp, accounts);
    return v.ok ? null : (v.reason ?? null);
  };

  const save = () => {
    setError(null);
    setTentative(true);
    // 1) Les lignes d'abord : une ligne fautive est plus précise qu'un compteur,
    //    et c'est elle qu'il faut corriger.
    const lignesFautives = erreursLignes(lignesBrutes);
    if (lignesFautives.length > 0) {
      const premiere = lignesFautives[0];
      setErreursChamps([]);
      document
        .querySelector<HTMLElement>(`[data-ligne="${premiere.ligne}-${premiere.champ}"]`)
        ?.focus();
      return;
    }
    // 2) Puis les champs : brouillon comme écriture validée, une écriture sans
    //    journal ni lignes n'est pas une écriture.
    const champs = champsInvalides();
    setErreursChamps(champs);
    if (champs.length > 0) {
      document.querySelector<HTMLElement>(`[data-champ="${champs[0].champ}"]`)?.focus();
      return;
    }
    // 3) P9 : refus explicite plutôt que rattachement silencieux à un autre exercice.
    const placement = resolveAccountingDate(date, db.fiscalYears, db.periods, { companyId });
    if (!placement.ok) { setError(placement.message); return; }
    // 4) Le moteur, si l'écriture est validée (mêmes règles que le backend).
    if (status === "validated") {
      const raison = raisonSemantique();
      if (raison) { setError(raison); return; }
    }
    const clean = lines.filter((l) => l.accountId && (parseFcfa(l.debit) > 0 || parseFcfa(l.credit) > 0));
    const payload = {
      date, journalId, reference, label,
      status: status as "draft" | "in_review" | "validated",
      lines: clean.map((l) => ({
        accountId: l.accountId, label: l.label || "—",
        debit: parseFcfa(l.debit), credit: parseFcfa(l.credit), tierId: l.tierId || null,
      })),
    };
    if (editing && entry) {
      const res = updateEntry(entry.id, payload);
      if (!res.ok) { setError(res.error || "Erreur"); return; }
    } else {
      // En création, une écriture non équilibrée ne peut être enregistrée qu'en brouillon
      const effective = balanced ? status : "draft";
      const created = addEntry(companyId, { ...payload, status: effective as "draft" | "validated", attachmentDocIds: [] });
      // addEntry refuse (date hors exercice, période clôturée…) : on garde la
      // saisie ouverte et on affiche le motif, au lieu de fermer en silence.
      if (!created) { setError("Écriture non enregistrée — voir le motif ci-dessous."); return; }
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={editing ? `Modifier l'écriture ${entry?.number}` : "Saisie d'écriture comptable"}
    >
      <div className="space-y-4">
        {editing && (
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700">
            <Scale size={14} className="mt-0.5 shrink-0" />
            <span>
              Modification tracée dans l'audit trail. Pour corriger une écriture déjà publiée,
              la contrepassation reste la voie recommandée (une écriture d'annulation est générée).
            </span>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Date" error={erreurDe("date")}>
            <Input type="date" value={date} data-champ="date" aria-label="Date de l'écriture"
              onChange={(e) => { setDate(e.target.value); oublierErreur("date"); }} />
            <p className="mt-1 text-[11px] text-slate-500">
              Exercices du dossier : {describeFiscalYears(db.fiscalYears.filter((f) => f.companyId === companyId))}
            </p>
          </Field>
          <Field label="Journal" error={erreurDe("journal")}>
            <Select value={journalId} data-champ="journal" aria-label="Journal"
              onChange={(e) => { setJournalId(e.target.value); oublierErreur("journal"); }}>
              <option value="">—</option>
              {journals.map((j) => <option key={j.id} value={j.id}>{j.code} — {j.name}</option>)}
            </Select>
          </Field>
          <Field label="Référence"><Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="FAC-001" /></Field>
          <Field label="Statut">
            <Select value={status} onChange={(e) => setStatus(e.target.value as JournalEntry["status"])}>
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Libellé" error={erreurDe("label")}>
          <Input value={label} data-champ="label" aria-label="Libellé de l'écriture"
            onChange={(e) => { setLabel(e.target.value); oublierErreur("label"); }}
            placeholder="Libellé de l'écriture" />
        </Field>
        <div className="overflow-hidden rounded-xl border border-slate-200" data-champ="lignes" tabIndex={-1}
          aria-describedby={erreurDe("lignes") ? "erreur-lignes" : undefined}>
          <table className="w-full text-sm" aria-label="Lignes de l'écriture en cours de saisie">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <th scope="col" className="px-2 py-2 text-left">Compte / Tiers</th>
                <th scope="col" className="px-2 py-2 text-left">Libellé ligne</th>
                <th scope="col" className="px-2 py-2 text-right min-w-[150px]">Débit</th>
                <th scope="col" className="px-2 py-2 text-right min-w-[150px]">Crédit</th>
                <th scope="col" className="w-10"></th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => {
                // P75 : 4011/4111/401x/41x sont des comptes de tiers — l'égalité
                // stricte à « 401 » ou « 411 » ne matchait jamais le plan réel.
                const isTier = isThirdPartyAccount(l.accountId);
                const tiersDisponibles = isTier ? tiersEligibles(tiers, l.accountId, companyId) : [];
                const avertissementTiers = avertissementLigne(i + 1, "tiers");
                return (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="px-2 py-1.5">
                      <Select aria-label={`Compte de la ligne ${i + 1}`} value={l.accountId} data-ligne={`${i + 1}-compte`}
                        aria-invalid={erreurLigne(i + 1, "compte") ? true : undefined}
                        onChange={(e) => onAccount(i, e.target.value)} className="h-9">
                        <option value="">—</option>
                        {accounts.map((a) => <option key={a.code} value={a.code}>{a.code} · {a.label}</option>)}
                      </Select>
                      {erreurLigne(i + 1, "compte") && (
                        <p role="alert" className="mt-1 text-[11px] font-medium text-rose-700">{erreurLigne(i + 1, "compte")!.message}</p>
                      )}
                      {isTier && (
                        <Select value={l.tierId} data-ligne={`${i + 1}-tiers`}
                          aria-label={`Tiers de la ligne ${i + 1}`}
                          aria-invalid={avertissementTiers ? true : undefined}
                          onChange={(e) => setLine(i, { tierId: e.target.value })} className="mt-1 h-8 text-xs">
                          <option value="">— Tiers —</option>
                          {tiersDisponibles.map((t) => (
                            <option key={t.id} value={t.id}>{t.code} · {t.name}</option>
                          ))}
                        </Select>
                      )}
                      {isTier && tiersDisponibles.length === 0 && (
                        <p className="mt-1 text-[11px] text-slate-500">
                          Aucun tiers au collectif {l.accountId} dans ce dossier.
                        </p>
                      )}
                      {avertissementTiers && (
                        <p role="status" className="mt-1 text-[11px] font-medium text-amber-700">{avertissementTiers.message}</p>
                      )}
                    </td>
                    <td className="px-2 py-1.5"><Input aria-label={`Libellé de la ligne ${i + 1}`} value={l.label} onChange={(e) => setLine(i, { label: e.target.value })} placeholder="—" className="h-9" /></td>
                    <td className="px-2 py-1.5">
                      <Input aria-label={`Débit de la ligne ${i + 1}`} value={l.debit} data-ligne={`${i + 1}-montant`}
                        aria-invalid={erreurLigne(i + 1, "montant") ? true : undefined}
                        onChange={(e) => setLine(i, { debit: e.target.value, credit: "" })} inputMode="numeric" className="h-9 text-right" />
                      {erreurLigne(i + 1, "montant") && (
                        <p role="alert" className="mt-1 text-[11px] font-medium text-rose-700">{erreurLigne(i + 1, "montant")!.message}</p>
                      )}
                    </td>
                    <td className="px-2 py-1.5">
                      <Input aria-label={`Crédit de la ligne ${i + 1}`} value={l.credit} data-ligne={`${i + 1}-montant-credit`}
                        aria-invalid={erreurLigne(i + 1, "montant") ? true : undefined}
                        onChange={(e) => setLine(i, { credit: e.target.value, debit: "" })} inputMode="numeric" className="h-9 text-right" />
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      <button onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))} aria-label={`Supprimer la ligne ${i + 1}`} className="text-slate-500 hover:text-rose-700"><Trash2 size={15} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold">
                <td colSpan={2} className="px-2 py-2 text-right text-slate-600">TOTAUX</td>
                <td className="px-2 py-2 text-right tabular-nums whitespace-nowrap text-slate-800">{fcfa(totals.debit)}</td>
                <td className="px-2 py-2 text-right tabular-nums whitespace-nowrap text-slate-800">{fcfa(totals.credit)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
        {erreurDe("lignes") && (
          <p id="erreur-lignes" role="alert" className="text-xs font-medium text-rose-700">{erreurDe("lignes")}</p>
        )}
        {error && <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</div>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Badge tone={balanced ? "emerald" : diff === 0 ? "slate" : "rose"}>
              {balanced ? "✓ Équilibrée" : diff === 0 ? "Saisir des montants" : `Écart : ${fcfa(Math.abs(diff))}`}
            </Badge>
            <button onClick={() => setLines((p) => [...p, blankLine()])} className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"><Plus size={15} /> Ligne</button>
            <button onClick={equilibrate} className="inline-flex items-center gap-1 text-sm font-semibold text-violet-600 hover:text-violet-700"><Scale size={15} /> Équilibrer</button>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Annuler</Button>
            <Button variant={balanced ? "success" : "primary"} onClick={save}>
              {editing ? "Enregistrer les modifications" : "Enregistrer"}
            </Button>
          </div>
        </div>
        {!balanced && diff !== 0 && !editing && (
          <p className="text-xs font-medium text-amber-700">
            Écriture déséquilibrée : elle ne pourra être enregistrée qu'en brouillon.
          </p>
        )}
      </div>
    </Modal>
  );
}
