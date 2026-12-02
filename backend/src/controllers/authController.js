import { User } from '../models/User.js';
import { Otp } from '../models/Otp.js';
import { HttpError } from '../utils/httpError.js';
import { generateOtp, hashOtp, otpMatches, OTP_TTL_MINUTES, OTP_MAX_ATTEMPTS, OTP_RESEND_SECONDS } from '../utils/otp.js';
import { signToken } from '../utils/token.js';
import { sendOtpEmail } from '../services/email.js';
import { setupFamilyForNewUser } from '../services/family.js';

const cleanEmail = (v) => String(v || '').trim().toLowerCase();

export function checkPasswordRules(password) {
  if (typeof password !== 'string' || password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) throw new HttpError(400, 'Password must contain letters and numbers');
}

/** Create (or replace) a code for this email + purpose and email it */
async function issueOtp(user, purpose) {
  const recent = await Otp.findOne({ email: user.email, purpose });
  if (recent && Date.now() - recent.createdAt.getTime() < OTP_RESEND_SECONDS * 1000) {
    const wait = Math.ceil((OTP_RESEND_SECONDS * 1000 - (Date.now() - recent.createdAt.getTime())) / 1000);
    throw new HttpError(429, `Please wait ${wait}s before requesting a new code`, 'OTP_COOLDOWN');
  }
  const code = generateOtp();
  await Otp.deleteMany({ email: user.email, purpose }); // only one active code at a time
  await Otp.create({ email: user.email, purpose, codeHash: hashOtp(code), expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60_000) });
  await sendOtpEmail({ to: user.email, name: user.name, code, purpose, minutes: OTP_TTL_MINUTES, language: user.language });
}

/** Check a code; throws if wrong/expired, deletes it once used */
async function consumeOtp(email, purpose, code) {
  const otp = await Otp.findOne({ email, purpose });
  if (!otp || otp.expiresAt < new Date()) throw new HttpError(400, 'Code expired. Please request a new one', 'OTP_EXPIRED');
  if (otp.attempts >= OTP_MAX_ATTEMPTS) throw new HttpError(429, 'Too many wrong attempts. Please request a new code', 'OTP_LOCKED');
  if (!otpMatches(code, otp.codeHash)) {
    otp.attempts += 1;
    await otp.save();
    const left = OTP_MAX_ATTEMPTS - otp.attempts;
    throw new HttpError(400, left > 0 ? `Wrong code. ${left} attempt(s) left` : 'Too many wrong attempts. Please request a new code', 'OTP_WRONG');
  }
  await otp.deleteOne(); // a code works only once
}

/** What the app receives after a successful login/verification */
async function session(user) {
  const fresh = await User.findById(user._id).populate('family', 'name owner');
  return { token: signToken(fresh), user: fresh };
}

// POST /api/auth/signup { name, email, mobile, password, language }
export async function signup(req, res) {
  const { name, mobile, password, language } = req.body;
  const email = cleanEmail(req.body.email);
  checkPasswordRules(password);

  let user = await User.findOne({ email });
  if (user?.isVerified) throw new HttpError(409, 'This email is already registered. Please log in', 'EMAIL_TAKEN');

  // Not verified yet (signed up before but never entered the code) → update and resend
  if (!user) user = new User({ email });
  user.name = name;
  user.mobile = mobile ? String(mobile).replace(/\D/g, '').slice(-10) : undefined;
  user.language = language === 'hi' ? 'hi' : 'en';
  await user.setPassword(password);
  await user.save(); // runs the schema validation (name, email format, mobile format)

  await issueOtp(user, 'verify_email').catch((err) => {
    if (err.code !== 'OTP_COOLDOWN') throw err; // a code was sent seconds ago: fine, they can use that one
  });
  res.status(201).json({ success: true, message: 'Account created. We sent a 6-digit code to your email', data: { email: user.email } });
}

// POST /api/auth/verify-email { email, code }
export async function verifyEmail(req, res) {
  const email = cleanEmail(req.body.email);
  const user = await User.findOne({ email });
  if (!user) throw new HttpError(404, 'No account with this email');
  if (user.isVerified) throw new HttpError(400, 'Email already verified. Please log in');

  await consumeOtp(email, 'verify_email', req.body.code);
  user.isVerified = true;
  user.lastLoginAt = new Date();
  await user.save();
  await setupFamilyForNewUser(user); // own family, or join the family that invited them

  res.json({ success: true, message: 'Email verified', data: await session(user) });
}

// POST /api/auth/resend-otp { email, purpose }
export async function resendOtp(req, res) {
  const email = cleanEmail(req.body.email);
  const purpose = req.body.purpose === 'reset_password' ? 'reset_password' : 'verify_email';
  const user = await User.findOne({ email });
  // Don't reveal whether an email exists: always answer the same way
  if (user && (purpose === 'reset_password' ? user.isVerified : !user.isVerified)) await issueOtp(user, purpose);
  res.json({ success: true, message: 'If the email is registered, a new code is on its way' });
}

// POST /api/auth/login { email, password }
export async function login(req, res) {
  const email = cleanEmail(req.body.email);
  const user = await User.findOne({ email }).select('+passwordHash');
  // Same message for "no such user" and "wrong password", so attackers can't discover emails
  if (!user || !(await user.checkPassword(String(req.body.password || '')))) throw new HttpError(401, 'Wrong email or password');
  if (!user.isActive) throw new HttpError(403, 'This account has been disabled', 'ACCOUNT_DISABLED');
  if (!user.isVerified) {
    await issueOtp(user, 'verify_email').catch(() => {}); // send a fresh code (ignore the 60s cooldown)
    throw new HttpError(403, 'Please verify your email first. We sent you a code', 'EMAIL_NOT_VERIFIED');
  }

  user.lastLoginAt = new Date();
  await user.save();
  if (!user.family && user.role !== 'admin') await setupFamilyForNewUser(user);
  res.json({ success: true, message: 'Logged in', data: await session(user) });
}

// POST /api/auth/forgot-password { email }
export async function forgotPassword(req, res) {
  const user = await User.findOne({ email: cleanEmail(req.body.email) });
  if (user?.isVerified) await issueOtp(user, 'reset_password');
  res.json({ success: true, message: 'If the email is registered, a reset code is on its way' });
}

// POST /api/auth/reset-password { email, code, password }
export async function resetPassword(req, res) {
  const email = cleanEmail(req.body.email);
  checkPasswordRules(req.body.password);
  const user = await User.findOne({ email });
  if (!user) throw new HttpError(400, 'Code expired. Please request a new one', 'OTP_EXPIRED');
  await consumeOtp(email, 'reset_password', req.body.code);
  await user.setPassword(req.body.password);
  await user.save();
  res.json({ success: true, message: 'Password changed. Please log in' });
}