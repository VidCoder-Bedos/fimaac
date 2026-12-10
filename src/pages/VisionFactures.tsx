import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FileText, ShieldAlert } from "lucide-react";
import { useDB } from "../lib/store";
import { useAuth } from "../lib/auth";
import { canAccessCompany } from "../lib/scope";
import { hasPermission } from "../lib/permissions";
import { getDocumentFile } from "../lib/documentStore";
import { Page, useCompanyScope } from "../components/Layout";
import { Card, EmptyState, Field, Select } from "../components/ui";
import { LectureIAFacture } from "../components/LectureIAFacture";
import { ESPACE_VISION as t } from "../lib/vision/textes";

/** L'analyse ne change pas les fichiers ni les données comptables. */
export default function VisionFactures() {
  const db = useDB();
  const { user } = useAuth();
  const { id: companyId } = useCompanyScope();
  const [query, setQuery] = useSearchParams();
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const allowed = !!companyId && canAccessCompany(db, user, companyId) && hasPermission(user?.role, "documents.read");
  const documents = allowed ? db.documents.filter((d) => d.companyId === companyId && /\.(png|jpe?g|webp|bmp)$/i.test(d.name)) : [];
  const doc = documents.find((d) => d.id === query.get("document"));
  const file = doc ? getDocumentFile(doc.id) : null;
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const u = URL.createObjectURL(file);
    setPreview({ file, url: u });
    return () => URL.revokeObjectURL(u);
  }, [file]);
  const url = preview?.file === file ? preview.url : null;
  if (!companyId) return <Page><EmptyState icon={<FileText />} title={t.dossierAbsent} /></Page>;
  if (!allowed) return <Page><EmptyState icon={<ShieldAlert />} title={t.droitAbsent} /></Page>;
  return <Page>
    <div className="mb-5"><h2 className="text-xl font-black text-slate-900">{t.titre}</h2><p className="text-sm text-slate-500">{t.sousTitre}</p></div>
    <Card className="p-5">
      <p className="mb-4 text-xs text-amber-800">{t.noter}</p>
      {documents.length ? <Field label={t.choix}><Select aria-label={t.choix} value={doc?.id ?? ""} onChange={(e) => setQuery(e.target.value ? { document: e.target.value } : {})}>
        <option value="">{t.choisir}</option>{documents.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </Select></Field> : <p className="text-sm text-slate-600">{t.aucun}</p>}
      {doc && (!file || !url ? <p className="mt-4 text-sm text-amber-800">{t.sourceAbsente} <Link className="underline" to="/app/documents">Documents</Link></p> : <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div><p className="mb-2 text-sm font-semibold text-slate-700">{t.apercu}</p><img src={url} alt={doc.name} className="max-h-[65vh] w-full rounded-xl border border-slate-200 object-contain" /></div>
        <LectureIAFacture key={doc.id} docId={doc.id} />
      </div>)}
    </Card>
  </Page>;
}
