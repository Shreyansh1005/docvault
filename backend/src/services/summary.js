import { Document } from '../models/Document.js';
import { Member } from '../models/Member.js';
import { expiryStatus, daysUntil } from '../utils/dates.js';
import { canViewDocument } from '../utils/access.js';

/** All documents of the family this user is allowed to see, with status + daysLeft added */
export async function visibleDocuments(user, filter = {}) {
  const [docs, members] = await Promise.all([
    Document.find({ family: user.family, ...filter }).sort({ expiryDate: 1 }).lean(),
    Member.find({ family: user.family }).lean(),
  ]);
  const byId = new Map(members.map((m) => [String(m._id), m]));
  return docs
    .filter((d) => canViewDocument(user, d, byId.get(String(d.member))))
    .map((d) => decorate(d, byId.get(String(d.member))));
}

/** Add the fields every screen needs: status, daysLeft, masked number, member name */
export function decorate(doc, member) {
  const d = { ...doc };
  delete d.numberEnc;
  delete d.__v;
  d.status = expiryStatus(d.expiryDate);
  d.daysLeft = daysUntil(d.expiryDate);
  d.numberMasked = d.numberLast4 ? `XXXX XXXX ${d.numberLast4}` : '';
  d.memberName = member?.name || '';
  d.fileCount = (d.files || []).length;
  return d;
}

/** Counts per status, e.g. { expired: 1, expiring: 2, upcoming: 0, valid: 5, none: 3 } */
export function countByStatus(docs) {
  const out = { expired: 0, expiring: 0, upcoming: 0, valid: 0, none: 0, total: docs.length };
  for (const d of docs) out[d.status] += 1;
  return out;
}

/** The "worst" status of a set of documents, for the coloured dot on the family tree */
export function worstStatus(docs) {
  for (const s of ['expired', 'expiring', 'upcoming']) if (docs.some((d) => d.status === s)) return s;
  return docs.length ? 'valid' : 'empty';
}