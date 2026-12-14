import { describe, expect, it } from 'vitest';
import { validerExportConsultatif } from '../../../backend/supabase/client/exportConsultatif';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const modele = () => ({ version: 1, type: 'fimaac-export-consultatif', created_at: '2026-01-01T12:00:00Z', company: { id: id(1), organization_id: id(2), name: 'Entreprise', country_code: 'TG', currency_code: 'XOF' }, journals: [{ id: id(3), code: 'AC', name: 'Achats' }], drafts: [{ id: id(4), journal_id: id(3), entry_date: '2026-01-01', label: 'Facture', created_at: '2026-01-01T12:00:00Z' }], lines: [{ id: id(5), entry_id: id(4), line_number: 1, account_code: '401', direction: 'credit', amount_minor: '9223372036854775807' }], documents: [{ id: id(6), original_name: 'test.pdf', declared_content_type: 'application/pdf', size_bytes: '3', created_at: '2026-01-01T12:00:00Z' }], counts: { journals: 1, drafts: 1, lines: 1, documents: 1 }, limitations: ['originaux absents','autres modules absents','restauration automatique indisponible'] });
describe('Export cloud consultatif', () => {
  it('conserve les montants exacts, sans promettre restauration ou originaux', () => {
    const data = modele(); const contenu = validerExportConsultatif(data, id(1));
    expect(contenu).not.toBeNull(); expect(JSON.parse(contenu!).lines[0].amount_minor).toBe('9223372036854775807');
  });
  it('refuse un autre dossier, un décompte faux ou des champs imprévus', () => {
    const data = modele(); expect(validerExportConsultatif(data, id(9))).toBeNull();
    data.counts.lines = 2; expect(validerExportConsultatif(data, id(1))).toBeNull();
    const supplement = modele(); Object.assign(supplement.documents[0], { storage_key: 'secret' }); expect(validerExportConsultatif(supplement, id(1))).toBeNull();
  });
  it('refuse les incohérences de relations, montants et doublons', () => {
    const a = modele(); a.drafts[0].journal_id = id(9); expect(validerExportConsultatif(a, id(1))).toBeNull();
    const b = modele(); b.lines[0].amount_minor = '9223372036854775808'; expect(validerExportConsultatif(b, id(1))).toBeNull();
    const c = modele(); c.lines.push({ ...c.lines[0], id: id(10) }); c.counts.lines++; expect(validerExportConsultatif(c, id(1))).toBeNull();
    const d = modele(); d.limitations.pop(); expect(validerExportConsultatif(d, id(1))).toBeNull();
  });
});
