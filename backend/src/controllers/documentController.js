import { Document } from '../models/Document.js';
import { DocumentType } from '../models/DocumentType.js';
import { Member } from '../models/Member.js';
import { Family } from '../models/Family.js';
import { ReminderLog } from '../models/ReminderLog.js';
import { HttpError } from '../utils/httpError.js';
import { encryptText, decryptText } from '../utils/crypto.js';
import { parseDate } from '../utils/dates.js';
import { canViewDocument, canEditDocument, assertCanManageMember } from '../utils/access.js';
import { visibleDocuments, decorate, countByStatus } from '../services/summary.js';
import { saveFile, readFile, deleteFile } from '../services/storage.js';
import { logActivity } from '../services/activity.js';
import { env } from '../config/env.js';

/** Load a document + its member and check the user may see it */
async function loadDoc(req, { edit = false, withNumber = false } = {}) {
  const q = Document.findOne({ _id: req.params.id, family: req.user.family });
  if (withNumber) q.select('+numberEnc');
  const doc = await q;
  if (!doc) throw new HttpError(404, 'Document not found');
  const member = await Member.findById(doc.member);
  if (!canViewDocument(req.user, doc, member)) throw new HttpError(404, 'Document not found'); // hide that it exists
  if (edit && !canEditDocument(req.user, doc, member)) throw new HttpError(403, 'You can view this document but not change it');
  return { doc, member };
}

const docLabel = (doc, type) => doc.title || type?.name?.en || doc.type;

/** Validate and copy the editable fields from the request body onto a document */
async function applyFields(doc, body) {
  if (body.type !== undefined) doc.type = String(body.type).toLowerCase();
  const type = await DocumentType.findOne({ key: doc.type, active: true });
  if (!type && doc.type !== 'custom') throw new HttpError(400, 'Unknown document type');
  if (doc.type === 'custom' && !String(body.title ?? doc.title ?? '').trim()) throw new HttpError(400, 'Give the document a name');

  for (const k of ['title', 'issuer', 'notes']) if (body[k] !== undefined) doc[k] = String(body[k] || '').trim();
  for (const k of ['issueDate', 'expiryDate']) {
    const d = parseDate(body[k]);
    if (d === 'invalid') throw new HttpError(400, `${k === 'issueDate' ? 'Issue' : 'Expiry'} date is not valid`);
    if (d !== undefined) doc[k] = d || undefined;
  }
  if (doc.issueDate && doc.expiryDate && doc.expiryDate < doc.issueDate) throw new HttpError(400, 'Expiry date is before the issue date');
  if (body.visibility !== undefined) doc.visibility = body.visibility === 'private' ? 'private' : 'shared';
  if (Array.isArray(body.reminderDays)) {
    doc.reminderDays = [...new Set(body.reminderDays.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 365))].sort((a, b) => b - a);
  } else if (doc.isNew && type) doc.reminderDays = type.defaultReminderDays;
  if (Array.isArray(body.checklist)) doc.checklist = body.checklist.map(Boolean);

  if (body.number !== undefined) {
    const raw = String(body.number || '').replace(/\s+/g, '').toUpperCase();
    if (raw.length > 40) throw new HttpError(400, 'Document number is too long');
    if (type?.maskOnly) {
      // Aadhaar: keep ONLY the last 4 digits — the full number is never stored
      doc.numberEnc = undefined;
      doc.numberLast4 = raw.slice(-4);
    } else {
      doc.numberEnc = raw ? encryptText(raw) : undefined;
      doc.numberLast4 = raw.slice(-4);
    }
  }
  return type;
}

// GET /api/documents?member=&status=&type=&q=
export async function listDocuments(req, res) {
  const filter = {};
  if (req.query.member) filter.member = req.query.member;
  if (req.query.type) filter.type = req.query.type;
  let docs = await visibleDocuments(req.user, filter);
  if (req.query.status) docs = docs.filter((d) => d.status === req.query.status);
  if (req.query.q) {
    const q = String(req.query.q).toLowerCase();
    docs = docs.filter((d) => [d.title, d.type, d.memberName, d.issuer, d.numberLast4].some((v) => String(v || '').toLowerCase().includes(q)));
  }
  res.json({ success: true, data: docs, counts: countByStatus(docs) });
}

// GET /api/documents/dashboard — the home screen
export async function dashboard(req, res) {
  const docs = await visibleDocuments(req.user);
  const withExpiry = docs.filter((d) => d.daysLeft !== null);
  res.json({
    success: true,
    data: {
      counts: countByStatus(docs),
      attention: withExpiry.filter((d) => d.daysLeft <= 30).sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 10), // expired + next 30 days
      upcoming: withExpiry.filter((d) => d.daysLeft > 30).sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 10),
      recent: [...docs].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5),
    },
  });
}

// GET /api/documents/calendar?year=2027 — expiry dates grouped by month
export async function calendar(req, res) {
  const year = Number(req.query.year) || new Date().getFullYear();
  const from = new Date(Date.UTC(year, 0, 1));
  const to = new Date(Date.UTC(year + 1, 0, 1));
  const docs = await visibleDocuments(req.user, { expiryDate: { $gte: from, $lt: to } });
  const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, documents: [] }));
  for (const d of docs) months[new Date(d.expiryDate).getUTCMonth()].documents.push(d);
  res.json({ success: true, data: { year, months, total: docs.length } });
}

// POST /api/documents { member, type, title?, number?, issueDate?, expiryDate?, issuer?, notes?, visibility?, reminderDays? }
export async function createDocument(req, res) {
  const member = await Member.findById(req.body.member);
  assertCanManageMember(req.user, member);
  const doc = new Document({ family: req.user.family, member: member._id, createdBy: req.user._id });
  const type = await applyFields(doc, req.body);
  await doc.save();
  await logActivity({ user: req.user, action: 'document.create', document: doc._id, member: member._id, summary: `${req.user.name} added ${member.name}'s ${docLabel(doc, type)}` });
  res.status(201).json({ success: true, message: 'Document added', data: decorate(doc.toJSON(), member) });
}

// GET /api/documents/:id — details + the renewal checklist for its type
export async function getDocument(req, res) {
  const { doc, member } = await loadDoc(req);
  const type = await DocumentType.findOne({ key: doc.type });
  const data = decorate(doc.toJSON(), member);
  data.canEdit = canEditDocument(req.user, doc, member);
  data.typeInfo = type;
  data.checklist = (type?.steps || []).map((_, i) => Boolean(doc.checklist[i]));
  res.json({ success: true, data });
}

// POST /api/documents/:id/reveal — decrypt the full number (logged, because it's sensitive)
export async function revealNumber(req, res) {
  const { doc, member } = await loadDoc(req, { withNumber: true });
  const type = await DocumentType.findOne({ key: doc.type });
  if (type?.maskOnly) return res.json({ success: true, data: { number: `XXXX XXXX ${doc.numberLast4}`, masked: true } });
  const number = decryptText(doc.numberEnc);
  await logActivity({ user: req.user, action: 'document.reveal', document: doc._id, member: member._id, summary: `${req.user.name} viewed the number of ${member.name}'s ${docLabel(doc, type)}` });
  res.json({ success: true, data: { number, masked: false } });
}

// PATCH /api/documents/:id
export async function updateDocument(req, res) {
  const { doc, member } = await loadDoc(req, { edit: true, withNumber: true });
  const oldExpiry = doc.expiryDate?.getTime();
  const type = await applyFields(doc, req.body);
  await doc.save();
  // Renewed (new expiry date) → reminders start again for the new date
  if (doc.expiryDate?.getTime() !== oldExpiry) await ReminderLog.deleteMany({ document: doc._id });
  await logActivity({ user: req.user, action: 'document.update', document: doc._id, member: member._id, summary: `${req.user.name} updated ${member.name}'s ${docLabel(doc, type)}` });
  res.json({ success: true, message: 'Document updated', data: decorate(doc.toJSON(), member) });
}

// PATCH /api/documents/:id/checklist { index, done } — tick one renewal step (anyone who can see the document)
export async function tickChecklist(req, res) {
  const { doc } = await loadDoc(req);
  const i = Number(req.body.index);
  if (!Number.isInteger(i) || i < 0 || i > 50) throw new HttpError(400, 'Invalid step');
  const list = [...doc.checklist];
  while (list.length <= i) list.push(false);
  list[i] = Boolean(req.body.done);
  doc.checklist = list;
  await doc.save();
  res.json({ success: true, data: doc.checklist });
}

// DELETE /api/documents/:id
export async function deleteDocument(req, res) {
  const { doc, member } = await loadDoc(req, { edit: true });
  const type = await DocumentType.findOne({ key: doc.type });
  const bytes = doc.files.reduce((s, f) => s + (f.size || 0), 0);
  for (const f of doc.files) await deleteFile(f.fileId);
  await ReminderLog.deleteMany({ document: doc._id });
  await doc.deleteOne();
  if (bytes) await Family.updateOne({ _id: req.user.family }, { $inc: { storageBytes: -bytes } });
  await logActivity({ user: req.user, action: 'document.delete', member: member._id, summary: `${req.user.name} deleted ${member.name}'s ${docLabel(doc, type)}` });
  res.json({ success: true, message: 'Document deleted' });
}

/* ───────────── Files (scans / photos / PDFs) ───────────── */

// POST /api/documents/:id/files  (multipart/form-data, field "files")
export async function uploadDocumentFiles(req, res) {
  const { doc, member } = await loadDoc(req, { edit: true });
  if (!req.files?.length) throw new HttpError(400, 'Choose at least one file');
  if (doc.files.length + req.files.length > 6) throw new HttpError(400, 'A document can have up to 6 files');

  const family = await Family.findById(req.user.family);
  const incoming = req.files.reduce((s, f) => s + f.size, 0);
  if (family.storageBytes + incoming > env.familyStorageMb * 1024 * 1024) throw new HttpError(400, `Your family has used its ${env.familyStorageMb} MB of storage`);

  for (const f of req.files) {
    const { fileId } = await saveFile({ buffer: f.buffer, name: f.originalname, mime: f.mimetype, familyId: req.user.family });
    doc.files.push({ fileId, name: f.originalname, mime: f.mimetype, size: f.size, uploadedBy: req.user._id });
  }
  await doc.save();
  await Family.updateOne({ _id: family._id }, { $inc: { storageBytes: incoming } });
  const type = await DocumentType.findOne({ key: doc.type });
  await logActivity({ user: req.user, action: 'document.upload', document: doc._id, member: member._id, summary: `${req.user.name} uploaded ${req.files.length} file(s) to ${member.name}'s ${docLabel(doc, type)}` });
  res.status(201).json({ success: true, message: 'Uploaded', data: doc.files });
}

// GET /api/documents/:id/files/:fileId — authorised, decrypted download (any family member who can see the document)
export async function downloadDocumentFile(req, res) {
  const { doc, member } = await loadDoc(req);
  const entry = doc.files.id(req.params.fileId);
  if (!entry) throw new HttpError(404, 'File not found');
  const file = await readFile(entry.fileId);
  if (!file) throw new HttpError(404, 'File not found');

  const type = await DocumentType.findOne({ key: doc.type });
  await logActivity({ user: req.user, action: 'document.download', document: doc._id, member: member._id, summary: `${req.user.name} downloaded ${member.name}'s ${docLabel(doc, type)}` });

  const inline = req.query.inline === '1'; // inline = preview in the app, otherwise "save as"
  res.setHeader('Content-Type', file.mime);
  res.setHeader('Content-Length', file.buffer.length);
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(entry.name)}`);
  res.setHeader('Cache-Control', 'private, no-store'); // never cache sensitive files
  res.end(file.buffer);
}

// DELETE /api/documents/:id/files/:fileId
export async function deleteDocumentFile(req, res) {
  const { doc } = await loadDoc(req, { edit: true });
  const entry = doc.files.id(req.params.fileId);
  if (!entry) throw new HttpError(404, 'File not found');
  await deleteFile(entry.fileId);
  const size = entry.size || 0;
  entry.deleteOne();
  await doc.save();
  await Family.updateOne({ _id: req.user.family }, { $inc: { storageBytes: -size } });
  res.json({ success: true, message: 'File removed', data: doc.files });
}