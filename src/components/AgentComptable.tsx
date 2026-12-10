import { JournalAdvice } from "./JournalAdvice";
import { hasPermission } from "../lib/permissions";
import { Link } from "react-router-dom";
import type { DBState, User } from "../lib/types";
import { etapesAgentComptable, texteAgentComptable as t } from "../lib/agentComptable";

export function AgentComptable({ db, user, companyId }: { db: DBState; user: User | null | undefined; companyId: string }) {
  const etapes = etapesAgentComptable(db, user, companyId);
  return <section className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50 p-4" aria-label={t.titre}>
    <h3 className="font-bold text-indigo-950">{t.titre}</h3>
    <p className="mt-1 text-sm text-indigo-900">{t.aide}</p>
    <p className="mt-1 text-xs text-indigo-900">{t.limites}</p>
    {etapes.length === 0 ? <p className="mt-3 text-sm">{t.aucun}</p> : <ul className="mt-4 grid gap-3 md:grid-cols-2">{etapes.map((etape) => <li key={etape.id} className="rounded-lg border border-indigo-100 bg-white p-3">
      <h4 className="font-semibold text-slate-900">{etape.titre} <span className="text-indigo-700">({etape.nombre})</span></h4>
      <p className="mt-1 text-xs text-slate-600">{etape.detail}</p>
      <Link to={etape.lien} className="mt-2 inline-block text-sm font-semibold text-indigo-700 underline">{etape.action}</Link>
    </li>)}</ul>}
    {hasPermission(user?.role, "accounting.read") && etapes.some((e) => e.id === "ecritures") && <JournalAdvice key={companyId} companyId={companyId} />}
  </section>;
}
