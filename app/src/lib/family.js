// Shared family helpers: relations, avatar colours, initials, ages.
// The relation keys match the backend (models/Member.js → RELATIONS).

// Relations grouped by generation, in the order the "Add member" form shows them
export const RELATION_GROUPS = [
  { generation: -2, keys: ['grandfather', 'grandmother'] },
  { generation: -1, keys: ['father', 'mother', 'father_in_law', 'mother_in_law'] },
  { generation: 0, keys: ['spouse', 'brother', 'sister'] },
  { generation: 1, keys: ['son', 'daughter', 'son_in_law', 'daughter_in_law'] },
  { generation: 2, keys: ['grandson', 'granddaughter'] },
  { generation: 0, keys: ['other'] },
];

// A sensible default gender for a relation, so the form can pre-fill it
export const RELATION_GENDER = {
  grandfather: 'male', father: 'male', father_in_law: 'male', brother: 'male', son: 'male', son_in_law: 'male', grandson: 'male',
  grandmother: 'female', mother: 'female', mother_in_law: 'female', sister: 'female', daughter: 'female', daughter_in_law: 'female', granddaughter: 'female',
};

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

// Avatar colours: readable with white initials in both light and dark mode
export const AVATAR_COLORS = ['#0E9F6E', '#2563EB', '#7C3AED', '#DB2777', '#EA580C', '#CA8A04', '#0891B2', '#475569'];

/** "Rajesh Mehta" → "RM", "Priya" → "PR" */
export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Whole years since a date of birth, or null */
export function ageFrom(dob) {
  if (!dob) return null;
  const b = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const beforeBirthday = now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : null;
}

/** Date → "DD-MM-YYYY" (the format the form uses and the backend accepts) */
export function toDMY(date) {
  if (!date) return '';
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getUTCDate())}-${pad(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;
}

/**
 * Typing helper for DD-MM-YYYY fields: keeps digits only and adds the dashes itself,
 * so the user just types 15081990 and sees 15-08-1990.
 */
export function maskDMY(text) {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}

/** true if "DD-MM-YYYY" is a real calendar date (any year 1900–2100) */
export function isValidDMY(v) {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(v);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  return d.getUTCDate() === +m[1] && d.getUTCMonth() === +m[2] - 1 && +m[3] >= 1900 && +m[3] <= 2100;
}

/** true if "DD-MM-YYYY" is a real calendar date that is not in the future */
export function isValidPastDMY(v) {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(v);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  const real = d.getUTCDate() === +m[1] && d.getUTCMonth() === +m[2] - 1;
  return real && d <= new Date() && +m[3] >= 1900;
}