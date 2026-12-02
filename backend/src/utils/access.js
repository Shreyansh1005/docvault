import { HttpError } from './httpError.js';

export const isFamilyAdmin = (user) => user.familyRole === 'admin';

/**
 * Can this user see this document?
 * - shared documents: everyone in the family
 * - private documents: the family admin, the person who created it, and the member it belongs to (if they have a login)
 */
export function canViewDocument(user, doc, member) {
  if (String(doc.family) !== String(user.family)) return false;
  if (doc.visibility !== 'private') return true;
  if (isFamilyAdmin(user)) return true;
  if (String(doc.createdBy) === String(user._id)) return true;
  return Boolean(member?.linkedUser && String(member.linkedUser) === String(user._id));
}

/** Can this user change/delete it? Family admin, the creator, or the member it belongs to */
export function canEditDocument(user, doc, member) {
  if (String(doc.family) !== String(user.family)) return false;
  if (isFamilyAdmin(user)) return true;
  if (String(doc.createdBy) === String(user._id)) return true;
  return Boolean(member?.linkedUser && String(member.linkedUser) === String(user._id));
}

/** Members can add documents for themselves; the family admin can add for anyone */
export function assertCanManageMember(user, member) {
  if (!member || String(member.family) !== String(user.family)) throw new HttpError(404, 'Member not found');
  if (isFamilyAdmin(user)) return;
  if (member.linkedUser && String(member.linkedUser) === String(user._id)) return;
  throw new HttpError(403, 'Only the family admin can manage documents for this member');
}

export function assertFamilyAdmin(user) {
  if (!isFamilyAdmin(user)) throw new HttpError(403, 'Only the family admin can do this');
}