import { User } from '../models/User.js';
import { Member } from '../models/Member.js';
import { HttpError } from '../utils/httpError.js';
import { checkPasswordRules } from './authController.js';
import { deleteUserAccount } from '../services/family.js';

const EDITABLE = ['name', 'mobile', 'language', 'city', 'state', 'avatarColor', 'emailReminders'];

// GET /api/me
export async function getMe(req, res) {
  const user = await User.findById(req.user._id).populate('family', 'name owner storageBytes');
  res.json({ success: true, data: user });
}

// PATCH /api/me { name?, mobile?, language?, city?, state?, avatarColor?, emailReminders? }
export async function updateMe(req, res) {
  const user = req.user;
  for (const key of EDITABLE) {
    if (req.body[key] === undefined) continue;
    user[key] = key === 'mobile' ? String(req.body.mobile).replace(/\D/g, '').slice(-10) || undefined : req.body[key];
  }
  await user.save();
  // Keep the user's own family profile in sync with their account name/colour
  if (user.member && (req.body.name !== undefined || req.body.avatarColor !== undefined)) {
    await Member.updateOne({ _id: user.member }, { name: user.name, avatarColor: user.avatarColor });
  }
  await user.populate('family', 'name owner storageBytes'); // same shape as GET /api/me
  res.json({ success: true, message: 'Profile updated', data: user });
}

// POST /api/me/change-password { currentPassword, newPassword }
export async function changePassword(req, res) {
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await user.checkPassword(String(req.body.currentPassword || '')))) throw new HttpError(400, 'Current password is wrong');
  checkPasswordRules(req.body.newPassword);
  await user.setPassword(req.body.newPassword);
  await user.save();
  res.json({ success: true, message: 'Password changed' });
}

// DELETE /api/me { password }  — permanently delete the account (and, if alone, the family's data)
export async function deleteMe(req, res) {
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await user.checkPassword(String(req.body?.password || '')))) throw new HttpError(400, 'Password is wrong');
  await deleteUserAccount(user);
  res.json({ success: true, message: 'Your account has been deleted' });
}