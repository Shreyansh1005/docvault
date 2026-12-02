import { User } from '../models/User.js';
import { Family } from '../models/Family.js';
import { Member } from '../models/Member.js';
import { Document } from '../models/Document.js';
import { DocumentType } from '../models/DocumentType.js';
import { ReminderLog } from '../models/ReminderLog.js';
import { Otp } from '../models/Otp.js';
import { HttpError } from '../utils/httpError.js';
import { deleteUserAccount } from '../services/family.js';
import { totalStoredBytes } from '../services/storage.js';
import { runReminders } from '../jobs/reminders.js';
import { generateOtp, hashOtp, OTP_TTL_MINUTES } from '../utils/otp.js';
import { sendOtpEmail } from '../services/email.js';

// The platform admin sees counts and dates only — never document numbers or files.

// GET /api/admin/stats
export async function stats(req, res) {
  const dayAgo = new Date(Date.now() - 86_400_000);
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const [users, verified, active7d, families, members, documents, withFiles, sentToday, sentWeek, failedWeek, bytes, byType, signups] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    User.countDocuments({ role: 'user', isVerified: true }),
    User.countDocuments({ role: 'user', lastLoginAt: { $gte: weekAgo } }),
    Family.countDocuments(),
    Member.countDocuments(),
    Document.countDocuments(),
    Document.countDocuments({ 'files.0': { $exists: true } }),
    ReminderLog.countDocuments({ status: 'sent', createdAt: { $gte: dayAgo } }),
    ReminderLog.countDocuments({ status: 'sent', createdAt: { $gte: weekAgo } }),
    ReminderLog.countDocuments({ status: 'failed', createdAt: { $gte: weekAgo } }),
    totalStoredBytes(),
    Document.aggregate([{ $group: { _id: '$type', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    // sign-ups per day for the last 14 days
    User.aggregate([
      { $match: { role: 'user', createdAt: { $gte: new Date(Date.now() - 14 * 86_400_000) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  res.json({
    success: true,
    data: {
      users: { total: users, verified, unverified: users - verified, active7d },
      families,
      members,
      documents: { total: documents, withFiles, byType },
      reminders: { sentToday, sentWeek, failedWeek },
      storageMb: Math.round((bytes / 1024 / 1024) * 10) / 10,
      signups,
    },
  });
}

// GET /api/admin/users?q=&status=verified|unverified|disabled&page=1
export async function listUsers(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 25;
  const filter = {};
  if (req.query.q) {
    const rx = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); // escape regex characters
    filter.$or = [{ name: rx }, { email: rx }, { mobile: rx }];
  }
  if (req.query.status === 'verified') filter.isVerified = true;
  if (req.query.status === 'unverified') filter.isVerified = false;
  if (req.query.status === 'disabled') filter.isActive = false;

  const [users, total] = await Promise.all([
    User.find(filter).populate('family', 'name').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  // Add member + document counts for each user's family
  const familyIds = users.map((u) => u.family?._id).filter(Boolean);
  const [memberCounts, docCounts] = await Promise.all([
    Member.aggregate([{ $match: { family: { $in: familyIds } } }, { $group: { _id: '$family', n: { $sum: 1 } } }]),
    Document.aggregate([{ $match: { family: { $in: familyIds } } }, { $group: { _id: '$family', n: { $sum: 1 } } }]),
  ]);
  const count = (arr, id) => arr.find((x) => String(x._id) === String(id))?.n || 0;
  const data = users.map((u) => {
    delete u.passwordHash;
    return { ...u, members: count(memberCounts, u.family?._id), documents: count(docCounts, u.family?._id) };
  });
  res.json({ success: true, data, page, pages: Math.ceil(total / limit) || 1, total });
}

// PATCH /api/admin/users/:id { isActive }
export async function setUserActive(req, res) {
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'User not found');
  if (user.role === 'admin') throw new HttpError(400, "Admin accounts can't be disabled here");
  user.isActive = Boolean(req.body.isActive);
  await user.save();
  res.json({ success: true, message: user.isActive ? 'Account enabled' : 'Account disabled', data: user });
}

// POST /api/admin/users/:id/resend-verification
export async function resendVerification(req, res) {
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'User not found');
  if (user.isVerified) throw new HttpError(400, 'This user is already verified');
  const code = generateOtp();
  await Otp.deleteMany({ email: user.email, purpose: 'verify_email' });
  await Otp.create({ email: user.email, purpose: 'verify_email', codeHash: hashOtp(code), expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60_000) });
  await sendOtpEmail({ to: user.email, name: user.name, code, purpose: 'verify_email', minutes: OTP_TTL_MINUTES, language: user.language });
  res.json({ success: true, message: `Verification code sent to ${user.email}` });
}

// DELETE /api/admin/users/:id
export async function deleteUser(req, res) {
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'User not found');
  if (user.role === 'admin') throw new HttpError(400, "Admin accounts can't be deleted here");
  await deleteUserAccount(user);
  res.json({ success: true, message: 'User deleted' });
}

// GET /api/admin/reminders?status=sent|failed&page=1
export async function listReminderLogs(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 50;
  const filter = req.query.status ? { status: req.query.status } : {};
  const [items, total] = await Promise.all([
    ReminderLog.find(filter).populate('document', 'type title').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    ReminderLog.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, page, pages: Math.ceil(total / limit) || 1, total });
}

// POST /api/admin/reminders/run — run today's reminders now (for testing)
export async function runRemindersNow(req, res) {
  res.json({ success: true, data: await runReminders() });
}

/* ── Document type manager ── */

const TYPE_FIELDS = ['key', 'name', 'category', 'hasExpiry', 'expiryLabel', 'numberLabel', 'maskOnly', 'defaultReminderDays', 'validity', 'portal', 'steps', 'documentsNeeded', 'order', 'active'];
const pick = (body) => Object.fromEntries(TYPE_FIELDS.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));

// GET /api/admin/document-types (includes inactive ones)
export async function adminListTypes(req, res) {
  res.json({ success: true, data: await DocumentType.find().sort({ order: 1 }) });
}

// POST /api/admin/document-types
export async function createType(req, res) {
  if (!req.body.key || !req.body.name?.en) throw new HttpError(400, 'key and name.en are required');
  const type = await DocumentType.create(pick(req.body));
  res.status(201).json({ success: true, message: 'Document type created', data: type });
}

// PATCH /api/admin/document-types/:id
export async function updateType(req, res) {
  const body = pick(req.body);
  delete body.key; // the key is referenced by existing documents, so it can't change
  const type = await DocumentType.findByIdAndUpdate(req.params.id, body, { new: true, runValidators: true });
  if (!type) throw new HttpError(404, 'Document type not found');
  res.json({ success: true, message: 'Document type updated', data: type });
}

// DELETE /api/admin/document-types/:id — only if no document uses it (otherwise deactivate it)
export async function deleteType(req, res) {
  const type = await DocumentType.findById(req.params.id);
  if (!type) throw new HttpError(404, 'Document type not found');
  const used = await Document.countDocuments({ type: type.key });
  if (used) throw new HttpError(400, `${used} document(s) use this type. Set it inactive instead`);
  await type.deleteOne();
  res.json({ success: true, message: 'Document type deleted' });
}