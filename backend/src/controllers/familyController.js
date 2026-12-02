import { Family } from '../models/Family.js';
import { Member, RELATIONS } from '../models/Member.js';
import { User } from '../models/User.js';
import { Invite } from '../models/Invite.js';
import { HttpError } from '../utils/httpError.js';
import { assertFamilyAdmin } from '../utils/access.js';
import { visibleDocuments, countByStatus, worstStatus } from '../services/summary.js';
import { sendInviteEmail } from '../services/email.js';
import { notify } from '../services/notify.js';
import { logActivity } from '../services/activity.js';
import { acceptInviteForExistingUser, setupFamilyForNewUser } from '../services/family.js';

const INVITE_DAYS = 14;

/** Members with their document summary and who has a login */
async function membersWithSummary(user) {
  const [members, docs, users] = await Promise.all([
    Member.find({ family: user.family }).sort({ order: 1, createdAt: 1 }),
    visibleDocuments(user),
    User.find({ family: user.family }).select('name email familyRole member lastLoginAt'),
  ]);
  const pending = await Invite.find({ family: user.family, status: 'pending', expiresAt: { $gt: new Date() } }).select('member email');
  return members.map((m) => {
    const mine = docs.filter((d) => String(d.member) === String(m._id));
    const login = users.find((u) => String(u._id) === String(m.linkedUser));
    const invite = pending.find((i) => String(i.member) === String(m._id));
    return {
      ...m.toJSON(),
      documents: countByStatus(mine),
      status: worstStatus(mine),
      hasLogin: Boolean(login),
      login: login ? { email: login.email, familyRole: login.familyRole, lastLoginAt: login.lastLoginAt } : null,
      invitePending: invite ? invite.email : null,
    };
  });
}

// GET /api/family — the family, its members (with document counts) and its logged-in users
export async function getFamily(req, res) {
  const family = await Family.findById(req.user.family);
  if (!family) throw new HttpError(404, 'Family not found');
  const members = await membersWithSummary(req.user);
  res.json({ success: true, data: { family, members, myRole: req.user.familyRole, myMember: req.user.member } });
}

// PATCH /api/family { name }
export async function renameFamily(req, res) {
  assertFamilyAdmin(req.user);
  const name = String(req.body.name || '').trim();
  if (!name) throw new HttpError(400, 'Family name is required');
  const family = await Family.findByIdAndUpdate(req.user.family, { name: name.slice(0, 80) }, { new: true });
  res.json({ success: true, message: 'Family renamed', data: family });
}

/**
 * GET /api/family/tree
 * Members grouped into generations, ready for the app to draw:
 * { levels: [ { generation: -1, label: 'Parents', members: [...] }, ... ] }
 */
export async function getTree(req, res) {
  const members = await membersWithSummary(req.user);
  const labels = { '-2': 'Grandparents', '-1': 'Parents', 0: 'You & siblings', 1: 'Children', 2: 'Grandchildren' };
  const levels = [-2, -1, 0, 1, 2]
    .map((g) => ({
      generation: g,
      label: labels[g],
      // keep "self" in the middle of its row, spouse right next to them
      members: members
        .filter((m) => m.generation === g)
        .sort((a, b) => rank(a) - rank(b) || a.order - b.order),
    }))
    .filter((l) => l.members.length);
  res.json({ success: true, data: { levels, count: members.length } });
}
const rank = (m) => ({ brother: 0, sister: 0, self: 1, spouse: 2 }[m.relation] ?? 3);

// POST /api/family/invites { email, memberId? , name?, relation? }
// Invite by email to an existing profile (memberId) or create a new member profile in the same step.
export async function invite(req, res) {
  assertFamilyAdmin(req.user);
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a valid email');
  if (email === req.user.email) throw new HttpError(400, "You can't invite yourself");

  let member;
  if (req.body.memberId) {
    member = await Member.findOne({ _id: req.body.memberId, family: req.user.family });
    if (!member) throw new HttpError(404, 'Member not found');
    if (member.linkedUser) throw new HttpError(400, `${member.name} already has a login`);
  } else {
    // `in` checks the key exists — RELATIONS.brother is 0, which `!RELATIONS[x]` would wrongly treat as missing
    if (!(req.body.relation in RELATIONS) || req.body.relation === 'self') throw new HttpError(400, 'Choose a relation');
    const count = await Member.countDocuments({ family: req.user.family });
    member = await Member.create({ family: req.user.family, name: req.body.name, relation: req.body.relation, addedBy: req.user._id, order: count });
  }

  const existing = await User.findOne({ email });
  if (existing && String(existing.family) === String(req.user.family)) throw new HttpError(400, 'This person is already in your family');

  await Invite.updateMany({ member: member._id, status: 'pending' }, { status: 'cancelled' });
  const inv = await Invite.create({ family: req.user.family, member: member._id, email, invitedBy: req.user._id, expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000) });
  const family = await Family.findById(req.user.family);
  await sendInviteEmail({ to: email, inviterName: req.user.name, familyName: family.name, memberName: member.name, language: existing?.language || req.user.language });
  if (existing) await notify(existing._id, { type: 'invite', title: `${req.user.name} invited you to ${family.name}`, body: 'Open Family → Invitations to accept.' });
  await logActivity({ user: req.user, action: 'member.invite', member: member._id, summary: `${req.user.name} invited ${email} as ${member.name}` });

  res.status(201).json({ success: true, message: `Invite sent to ${email}`, data: { invite: inv, member } });
}

// GET /api/family/invites — invites this family has sent (family admin)
export async function listInvites(req, res) {
  assertFamilyAdmin(req.user);
  const invites = await Invite.find({ family: req.user.family }).populate('member', 'name relation').sort({ createdAt: -1 }).limit(50);
  res.json({ success: true, data: invites });
}

// DELETE /api/family/invites/:id — cancel a pending invite
export async function cancelInvite(req, res) {
  assertFamilyAdmin(req.user);
  const inv = await Invite.findOneAndUpdate({ _id: req.params.id, family: req.user.family, status: 'pending' }, { status: 'cancelled' }, { new: true });
  if (!inv) throw new HttpError(404, 'Invite not found');
  res.json({ success: true, message: 'Invite cancelled' });
}

// GET /api/family/invites/mine — invites other families have sent to my email
export async function myInvites(req, res) {
  const invites = await Invite.find({ email: req.user.email, status: 'pending', expiresAt: { $gt: new Date() } })
    .populate('family', 'name')
    .populate('member', 'name relation')
    .populate('invitedBy', 'name');
  res.json({ success: true, data: invites });
}

// POST /api/family/invites/:id/accept
export async function acceptInvite(req, res) {
  const inv = await Invite.findOne({ _id: req.params.id, email: req.user.email, status: 'pending', expiresAt: { $gt: new Date() } });
  if (!inv) throw new HttpError(404, 'Invite not found or expired');
  try {
    await acceptInviteForExistingUser(req.user, inv);
  } catch (err) {
    throw new HttpError(err.status || 400, err.message);
  }
  await logActivity({ user: req.user, action: 'member.join', summary: `${req.user.name} joined the family` });
  res.json({ success: true, message: 'You joined the family' });
}

// POST /api/family/invites/:id/decline
export async function declineInvite(req, res) {
  const inv = await Invite.findOneAndUpdate({ _id: req.params.id, email: req.user.email, status: 'pending' }, { status: 'declined' }, { new: true });
  if (!inv) throw new HttpError(404, 'Invite not found');
  res.json({ success: true, message: 'Invite declined' });
}

// POST /api/family/leave — a member leaves; they get their own new family, their profile stays here without login
export async function leaveFamily(req, res) {
  if (req.user.familyRole === 'admin') throw new HttpError(400, 'The family admin cannot leave. Make someone else admin first');
  const name = req.user.name;
  await Member.updateOne({ _id: req.user.member }, { $unset: { linkedUser: 1 } });
  await logActivity({ user: req.user, action: 'member.leave', summary: `${name} left the family` });
  req.user.family = undefined;
  req.user.member = undefined;
  await setupFamilyForNewUser(req.user);
  res.json({ success: true, message: 'You left the family' });
}

// POST /api/family/members/:memberId/remove-login — admin removes someone's login access (profile + documents stay)
export async function removeLogin(req, res) {
  assertFamilyAdmin(req.user);
  const member = await Member.findOne({ _id: req.params.memberId, family: req.user.family });
  if (!member?.linkedUser) throw new HttpError(404, 'This member has no login');
  if (String(member.linkedUser) === String(req.user._id)) throw new HttpError(400, "You can't remove yourself");
  const other = await User.findById(member.linkedUser);
  member.linkedUser = undefined;
  await member.save();
  if (other) {
    other.family = undefined;
    other.member = undefined;
    await setupFamilyForNewUser(other);
    await notify(other._id, { type: 'family', title: 'You were removed from a family', body: `${req.user.name} removed your access. You now have your own family.` });
  }
  await logActivity({ user: req.user, action: 'member.remove_login', member: member._id, summary: `${req.user.name} removed ${member.name}'s login` });
  res.json({ success: true, message: `${member.name} can no longer log in to this family` });
}

// POST /api/family/transfer-admin { memberId } — hand the admin role to another logged-in member
export async function transferAdmin(req, res) {
  assertFamilyAdmin(req.user);
  const member = await Member.findOne({ _id: req.body.memberId, family: req.user.family });
  if (!member?.linkedUser || String(member.linkedUser) === String(req.user._id)) throw new HttpError(400, 'Choose another member who has a login');
  await User.updateOne({ _id: member.linkedUser }, { familyRole: 'admin' });
  req.user.familyRole = 'member';
  await req.user.save();
  await Family.updateOne({ _id: req.user.family }, { owner: member.linkedUser });
  await notify(member.linkedUser, { type: 'family', title: 'You are now the family admin', body: `${req.user.name} made you the admin of the family.` });
  await logActivity({ user: req.user, action: 'family.transfer_admin', member: member._id, summary: `${req.user.name} made ${member.name} the family admin` });
  res.json({ success: true, message: `${member.name} is now the family admin` });
}