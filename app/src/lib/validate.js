// The same rules the backend enforces, checked on the phone first.
// Why both? The phone gives instant feedback in the user's language;
// the backend is the real guard, because anyone can call the API without our app.
// Each function returns a translation key for the error, or null when the value is fine.

export const cleanEmail = (v) => String(v || '').trim().toLowerCase();

export function checkName(v) {
  return String(v || '').trim().length >= 2 ? null : 'validation.nameRequired';
}

export function checkEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail(v)) ? null : 'validation.emailInvalid';
}

// Optional field: empty is fine. Indian mobiles are 10 digits starting with 6-9.
export function checkMobile(v) {
  const digits = String(v || '').replace(/\D/g, '').slice(-10);
  if (!digits) return null;
  return /^[6-9]\d{9}$/.test(digits) ? null : 'validation.mobileInvalid';
}

export function checkPassword(v) {
  if (String(v || '').length < 8) return 'validation.passwordShort';
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) return 'validation.passwordWeak';
  return null;
}

export function checkSame(a, b) {
  return a === b ? null : 'validation.passwordMismatch';
}

export function checkCode(v) {
  return /^\d{6}$/.test(String(v || '')) ? null : 'validation.codeIncomplete';
}