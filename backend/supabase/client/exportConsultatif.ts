/** Valide strictement le format limité, sans prétendre restaurer les données. */
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const texte = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
const objet = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const exact = (v: Record<string, unknown>, keys: string[]) => Object.keys(v).length === keys.length && keys.every(k => Object.prototype.hasOwnProperty.call(v, k));
const date = (v: unknown): v is string => texte(v, 40) && Number.isFinite(Date.parse(v));
const entier = (v: unknown): v is string => typeof v === 'string' && /^[1-9][0-9]{0,18}$/.test(v) && BigInt(v) <= 9223372036854775807n;

export function validerExportConsultatif(data: unknown, companyId: string): string | null {
  if (!objet(data) || !exact(data, ['version','type','created_at','company','journals','drafts','lines','documents','counts','limitations']) || data.version !== 1 || data.type !== 'fimaac-export-consultatif' || !date(data.created_at) || !objet(data.company) || !objet(data.counts) || !Array.isArray(data.limitations)) return null;
  const c = data.company;
  if (!exact(c, ['id','organization_id','name','country_code','currency_code']) || !uuid(c.id) || c.id.toLowerCase() !== companyId.toLowerCase() || !uuid(c.organization_id) || !texte(c.name, 200) || typeof c.country_code !== 'string' || !/^[A-Z]{2}$/.test(c.country_code) || typeof c.currency_code !== 'string' || !/^[A-Z]{3}$/.test(c.currency_code)) return null;
  if (!Array.isArray(data.journals) || data.journals.length > 500 || !Array.isArray(data.drafts) || data.drafts.length > 1000 || !Array.isArray(data.lines) || data.lines.length > 10000 || !Array.isArray(data.documents) || data.documents.length > 1000) return null;
  if (!exact(data.counts, ['journals','drafts','lines','documents']) || data.counts.journals !== data.journals.length || data.counts.drafts !== data.drafts.length || data.counts.lines !== data.lines.length || data.counts.documents !== data.documents.length || JSON.stringify(data.limitations) !== JSON.stringify(['originaux absents','autres modules absents','restauration automatique indisponible'])) return null;
  const journaux = new Set<string>(); const brouillons = new Set<string>(); const lignes = new Set<string>(); const positions = new Set<string>(); const documents = new Set<string>();
  for (const j of data.journals) {
    if (!objet(j) || !exact(j, ['id','code','name']) || !uuid(j.id) || journaux.has(j.id) || !texte(j.code, 20) || !texte(j.name, 200)) return null;
    journaux.add(j.id);
  }
  for (const d of data.drafts) {
    if (!objet(d) || !exact(d, ['id','journal_id','entry_date','label','created_at']) || !uuid(d.id) || brouillons.has(d.id) || !uuid(d.journal_id) || !journaux.has(d.journal_id) || !texte(d.entry_date, 10) || !/^\d{4}-\d{2}-\d{2}$/.test(d.entry_date) || !texte(d.label, 500) || !date(d.created_at)) return null;
    brouillons.add(d.id);
  }
  for (const l of data.lines) {
    if (!objet(l) || !exact(l, ['id','entry_id','line_number','account_code','direction','amount_minor']) || !uuid(l.id) || lignes.has(l.id) || !uuid(l.entry_id) || !brouillons.has(l.entry_id) || !Number.isInteger(l.line_number) || (l.line_number as number) < 1 || (l.line_number as number) > 2147483647 || !texte(l.account_code, 30) || (l.direction !== 'debit' && l.direction !== 'credit') || !entier(l.amount_minor)) return null;
    const position = `${l.entry_id}:${l.line_number}`; if (positions.has(position)) return null;
    positions.add(position); lignes.add(l.id);
  }
  for (const d of data.documents) {
    if (!objet(d) || !exact(d, ['id','original_name','declared_content_type','size_bytes','created_at']) || !uuid(d.id) || documents.has(d.id) || !texte(d.original_name, 255) || !texte(d.declared_content_type, 255) || !entier(d.size_bytes) || BigInt(d.size_bytes) > 52428800n || !date(d.created_at)) return null;
    documents.add(d.id);
  }
  try { const resultat = JSON.stringify(data, null, 2); return resultat.length <= 5 * 1024 * 1024 ? resultat : null; } catch { return null; }
}
