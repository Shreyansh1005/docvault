import { Member, RELATIONS } from '../models/Member.js';
import { Document } from '../models/Document.js';
import { Invite } from '../models/Invite.js';
import { Family } from '../models/Family.js';
import { HttpError } from '../utils/httpError.js';
import { assertFamilyAdmin } from '../utils/access.js';
import { visibleDocuments, countByStatus, worstStatus } from '../services/summary.js';
import { logActivity } from '../services/activity.js';
import { parseDate } from '../utils/dates.js';
import { deleteFile } from '../services/storage.js';

const FIELDS = ['name', 'relation', 'dateOfBirth', 'gender', 'bloodGroup', 'avatarColor'];

function applyFields(member, body) {
  for (const k of FIELDS) {
    if (body[k] === undefined) continue;
    if (k === 'dateOfBirth') {
      const d = parseDate(body[k]);
      if (d === 'invalid') throw new HttpError(400, 'Date of birth is not a valid date');
      member.dateOfBirth = d || undefined;
    } else member[k] = body[k];
  }
  if (member.relation && !(member.relation in RELATIONS)) throw new HttpError(400, 'Choose a valid relation');
}

// GET /api/members
export async function listMembers(req, res) {
  const [members, docs] = await Promise.all([Member.find({ family: req.user.family }).sort({ order: 1 }), visibleDocuments(req.user)]);
  const data = members.map((m) => {
    const mine = docs.filter((d) => String(d.member) === String(m._id));
    return { ...m.toJSON(), documents: countByStatus(mine), status: worstStatus(mine), hasLogin: Boolean(m.linkedUser) };
  });
  res.json({ success: true, data });
}

// POST /api/members { name, relation, dateOfBirth?, gender?, bloodGroup?, avatarColor? } — family admin only
export async function createMember(req, res) {
  assertFamilyAdmin(req.user);
  if (req.body.relation === 'self') throw new HttpError(400, 'Choose a relation');
  const count = await Member.countDocuments({ family: req.user.family });
  if (count >= 30) throw new HttpError(400, 'A family can have up to 30 members');
  const member = new Member({ family: req.user.family, addedBy: req.user._id, order: count });
  applyFields(member, req.body);
  await member.save();
  await logActivity({ user: req.user, action: 'member.add', member: member._id, summary: `${req.user.name} added ${member.name} (${member.relation})` });
  res.status(201).json({ success: true, message: `${member.name} added`, data: member });
}

// GET /api/members/:id — one member with their visible documents
export async function getMember(req, res) {
  const member = await Member.findOne({ _id: req.params.id, family: req.user.family });
  if (!member) throw new HttpError(404, 'Member not found');
  const documents = await visibleDocuments(req.user, { member: member._id });
  res.json({ success: true, data: { member: { ...member.toJSON(), hasLogin: Boolean(member.linkedUser) }, documents, counts: countByStatus(documents) } });
}

// PATCH /api/members/:id — family admin, or the member themselves
export async function updateMember(req, res) {
  const member = await Member.findOne({ _id: req.params.id, family: req.user.family });
  if (!member) throw new HttpError(404, 'Member not found');
  const isSelf = member.linkedUser && String(member.linkedUser) === String(req.user._id);
  if (req.user.familyRole !== 'admin' && !isSelf) throw new HttpError(403, 'Only the family admin can edit this member');
  if (member.relation === 'self' && req.body.relation && req.body.relation !== 'self') throw new HttpError(400, "The family owner's relation is always 'self'");
  if (member.relation !== 'self' && req.body.relation === 'self') throw new HttpError(400, 'Choose a relation');
  applyFields(member, req.body);
  await member.save();
  res.json({ success: true, message: 'Member updated', data: member });
}

// DELETE /api/members/:id — family admin; deletes the member and ALL their documents
export async function deleteMember(req, res) {
  assertFamilyAdmin(req.user);
  const member = await Member.findOne({ _id: req.params.id, family: req.user.family });
  if (!member) throw new HttpError(404, 'Member not found');
  if (member.relation === 'self' || String(member._id) === String(req.user.member)) throw new HttpError(400, "You can't delete yourself");
  if (member.linkedUser) throw new HttpError(400, `${member.name} has a login. Remove their login first`);

  const docs = await Document.find({ member: member._id }).select('files');
  let freed = 0;
  for (const d of docs) for (const f of d.files) { await deleteFile(f.fileId); freed += f.size || 0; }
  await Document.deleteMany({ member: member._id });
  await Invite.updateMany({ member: member._id, status: 'pending' }, { status: 'cancelled' });
  await member.deleteOne();
  if (freed) await Family.updateOne({ _id: req.user.family }, { $inc: { storageBytes: -freed } });
  await logActivity({ user: req.user, action: 'member.delete', summary: `${req.user.name} removed ${member.name} and ${docs.length} document(s)` });
  res.json({ success: true, message: `${member.name} removed` });
}