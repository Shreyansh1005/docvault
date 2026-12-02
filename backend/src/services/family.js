import { Family } from '../models/Family.js';
import { Member } from '../models/Member.js';
import { Invite } from '../models/Invite.js';
import { Document } from '../models/Document.js';
import { User } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { Activity } from '../models/Activity.js';
import { ReminderLog } from '../models/ReminderLog.js';
import { deleteFile } from './storage.js';
import { notify } from './notify.js';

/**
 * Called once a user verifies their email.
 * - If someone invited this email, they join that family as the invited member.
 * - Otherwise they get their own new family, as its admin, with themselves as the first member ("self").
 */
export async function setupFamilyForNewUser(user) {
  if (user.family) return user;

  const invite = await Invite.findOne({ email: user.email, status: 'pending', expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
  if (invite) {
    const member = await Member.findById(invite.member);
    if (member && !member.linkedUser) {
      member.linkedUser = user._id;
      await member.save();
      user.family = invite.family;
      user.familyRole = 'member';
      user.member = member._id;
      await user.save();
      invite.status = 'accepted';
      await invite.save();
      await notify(invite.invitedBy, { type: 'family', title: `${user.name} joined your family`, body: `${user.name} accepted your invite and can now see shared documents.` });
      return user;
    }
  }

  const family = await Family.create({ name: `${user.name.split(' ')[0]}'s Family`, owner: user._id });
  const member = await Member.create({ family: family._id, name: user.name, relation: 'self', linkedUser: user._id, addedBy: user._id, avatarColor: user.avatarColor, order: 0 });
  user.family = family._id;
  user.familyRole = 'admin';
  user.member = member._id;
  await user.save();
  return user;
}

/** Delete every document (and its files) that belongs to the given filter */
async function deleteDocuments(filter) {
  const docs = await Document.find(filter).select('files');
  for (const d of docs) for (const f of d.files) await deleteFile(f.fileId);
  await ReminderLog.deleteMany({ document: { $in: docs.map((d) => d._id) } });
  await Document.deleteMany(filter);
}

/** Delete a family and everything in it */
export async function deleteFamily(familyId) {
  await deleteDocuments({ family: familyId });
  await Member.deleteMany({ family: familyId });
  await Invite.deleteMany({ family: familyId });
  await Activity.deleteMany({ family: familyId });
  await Family.deleteOne({ _id: familyId });
}

/**
 * Accept an invite as an already-registered user.
 * Allowed only if their current family has no one else in it — their own documents move with them.
 */
export async function acceptInviteForExistingUser(user, invite) {
  const target = await Member.findById(invite.member);
  if (!target || target.linkedUser) throw Object.assign(new Error('This invite is no longer valid'), { status: 400 });

  const others = await User.countDocuments({ family: user.family, _id: { $ne: user._id } });
  if (others > 0) throw Object.assign(new Error('Leave or hand over your current family before joining another'), { status: 400 });

  const oldFamily = user.family;
  // Move their own documents onto the invited profile, then remove the old (now empty) family
  if (user.member) await Document.updateMany({ member: user.member }, { family: invite.family, member: target._id });
  await deleteFamily(oldFamily);

  target.linkedUser = user._id;
  await target.save();
  user.family = invite.family;
  user.familyRole = 'member';
  user.member = target._id;
  await user.save();
  invite.status = 'accepted';
  await invite.save();
  await notify(invite.invitedBy, { type: 'family', title: `${user.name} joined your family`, body: `${user.name} accepted your invite.` });
  return user;
}

/**
 * Permanently delete a user account.
 * - Family admin with other logged-in members → admin rights pass to the oldest other member; their documents stay with the family.
 * - Family admin alone → the whole family is deleted.
 * - Plain member → they leave; their profile stays in the family as a profile without login.
 */
export async function deleteUserAccount(user) {
  if (user.family) {
    const others = await User.find({ family: user.family, _id: { $ne: user._id } }).sort({ createdAt: 1 });
    if (user.familyRole === 'admin' && others.length === 0) {
      await deleteFamily(user.family);
    } else {
      if (user.member) await Member.updateOne({ _id: user.member }, { $unset: { linkedUser: 1 } });
      if (user.familyRole === 'admin') {
        others[0].familyRole = 'admin';
        await others[0].save();
        await Family.updateOne({ _id: user.family }, { owner: others[0]._id });
        await notify(others[0]._id, { type: 'family', title: 'You are now the family admin', body: `${user.name} deleted their account, so you now manage the family.` });
      }
    }
  }
  await Notification.deleteMany({ user: user._id });
  await Invite.deleteMany({ email: user.email });
  await User.deleteOne({ _id: user._id });
}