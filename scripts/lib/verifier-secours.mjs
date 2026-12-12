import { createHash } from 'node:crypto';

// Lecteur volontairement limité au ZIP STORE produit par l'export FIMAAC.
// Il ne décompresse, n'extrait et n'écrit jamais les fichiers de l'archive.
const MAX_ARCHIVE = 110 * 1024 * 1024;
const MAX_OCTETS = 100 * 1024 * 1024;
const MAX_INVENTAIRE = 2 * 1024 * 1024;
const decoder = new TextDecoder('utf-8', { fatal: true });
const invalide = () => { throw new Error('Archive invalide, non prise en charge ou corrompue.'); };
function crc32(data) {
  let crc = 0xffffffff;
  for (const b of data) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function verifierSecours(data) {
  if (!Buffer.isBuffer(data) || data.length < 22 || data.length > MAX_ARCHIVE) invalide();
  const u16 = (i) => { if (i < 0 || i + 2 > data.length) invalide(); return data.readUInt16LE(i); };
  const u32 = (i) => { if (i < 0 || i + 4 > data.length) invalide(); return data.readUInt32LE(i); };
  const texte = (start, length) => { if (start < 0 || start + length > data.length) invalide(); try { return decoder.decode(data.subarray(start, start + length)); } catch { return invalide(); } };
  // Pas de commentaire ni données additionnelles après EOCD, comme l'exporteur.
  const fin = data.length - 22;
  if (u32(fin) !== 0x06054b50 || u16(fin + 4) || u16(fin + 6) || u16(fin + 20)) invalide();
  const count = u16(fin + 10), centralSize = u32(fin + 12), centralStart = u32(fin + 16);
  if (count !== u16(fin + 8) || count < 1 || count > 1002 || centralStart + centralSize !== fin) invalide();
  const fichiers = new Map(); const intervals = []; let pos = centralStart;
  for (let i = 0; i < count; i++) {
    if (u32(pos) !== 0x02014b50 || pos + 46 > fin) invalide();
    const flags = u16(pos + 8), method = u16(pos + 10), crc = u32(pos + 16), compressed = u32(pos + 20), size = u32(pos + 24);
    const nameLen = u16(pos + 28), extraLen = u16(pos + 30), commentLen = u16(pos + 32), offset = u32(pos + 42);
    if ((flags & ~0x800) || method !== 0 || compressed !== size || size > MAX_OCTETS || u16(pos + 34) || !nameLen || pos + 46 + nameLen + extraLen + commentLen > fin) invalide();
    const name = texte(pos + 46, nameLen);
    if (!/^(inventaire\.json|originaux\/|originaux\/[0-9]{6})$/.test(name) || fichiers.has(name)) invalide();
    if (u32(offset) !== 0x04034b50 || offset + 30 > centralStart || u16(offset + 6) !== flags || u16(offset + 8) !== method || u32(offset + 14) !== crc || u32(offset + 18) !== size || u32(offset + 22) !== size) invalide();
    const localNameLen = u16(offset + 26), localExtraLen = u16(offset + 28);
    if (texte(offset + 30, localNameLen) !== name) invalide();
    const start = offset + 30 + localNameLen + localExtraLen, end = start + size;
    if (end > centralStart || start > end) invalide();
    const contenu = data.subarray(start, end);
    if (crc32(contenu) !== crc) invalide();
    intervals.push([offset, end]); fichiers.set(name, contenu);
    pos += 46 + nameLen + extraLen + commentLen;
  }
  if (pos !== fin) invalide();
  intervals.sort((a, b) => a[0] - b[0]);
  // Évite les enregistrements cachés ou qui se chevauchent.
  let next = 0;
  for (const [start, end] of intervals) { if (start !== next) invalide(); next = end; }
  if (next !== centralStart || !fichiers.has('inventaire.json') || fichiers.get('inventaire.json').length > MAX_INVENTAIRE || (fichiers.has('originaux/') && fichiers.get('originaux/').length !== 0)) invalide();
  let inventaire;
  try { inventaire = JSON.parse(decoder.decode(fichiers.get('inventaire.json'))); } catch { invalide(); }
  if (!inventaire || inventaire.version !== 1 || typeof inventaire.companyId !== 'string' || !inventaire.companyId || !Array.isArray(inventaire.documents) || inventaire.documents.length > 1000) invalide();
  const ids = new Set(), chemins = new Set(); let inclus = 0, absents = 0, total = 0;
  for (const doc of inventaire.documents) {
    if (!doc || typeof doc.documentId !== 'string' || !doc.documentId || ids.has(doc.documentId) || typeof doc.nomDeclare !== 'string' || typeof doc.tailleDeclaree !== 'number' || !Number.isFinite(doc.tailleDeclaree)) invalide();
    ids.add(doc.documentId);
    if (doc.statut === 'absent') { absents++; continue; }
    if (doc.statut !== 'inclus' || typeof doc.chemin !== 'string' || !/^originaux\/[0-9]{6}$/.test(doc.chemin) || chemins.has(doc.chemin) || !Number.isSafeInteger(doc.tailleOctets) || doc.tailleOctets < 0 || !/^[a-f0-9]{64}$/.test(doc.sha256)) invalide();
    const bytes = fichiers.get(doc.chemin);
    if (!bytes || bytes.length !== doc.tailleOctets || createHash('sha256').update(bytes).digest('hex') !== doc.sha256) invalide();
    total += bytes.length; if (total > MAX_OCTETS) invalide();
    chemins.add(doc.chemin); inclus++;
  }
  if (!inclus || [...fichiers.keys()].some((key) => key !== 'inventaire.json' && key !== 'originaux/' && !chemins.has(key))) invalide();
  return { inclus, absents, octets: total };
}
