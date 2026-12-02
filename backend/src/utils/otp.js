import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_SECONDS = 60;

// crypto.randomInt is cryptographically secure (Math.random is not)
export function generateOtp() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

// HMAC = a hash mixed with our secret key, so a leaked database can't be brute-forced offline
export function hashOtp(code) {
  return crypto.createHmac('sha256', env.jwtSecret).update(String(code)).digest('hex');
}

// Compare in constant time so attackers can't learn anything from response timing
export function otpMatches(code, hash) {
  const a = Buffer.from(hashOtp(code));
  const b = Buffer.from(hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}