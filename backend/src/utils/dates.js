import { env } from '../config/env.js';

// All "days left" maths is done on calendar dates in India time (IST), not on raw timestamps,
// so a document expiring "tomorrow" is 1 day away whether it's 8 AM or 11 PM.

/** 'YYYY-MM-DD' for a date in the app's timezone */
export function dateKey(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: env.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/** Whole days from today (IST) until `date` (negative = already past) */
export function daysUntil(date) {
  if (!date) return null;
  const a = Date.parse(dateKey(new Date()));
  const b = Date.parse(dateKey(new Date(date)));
  return Math.round((b - a) / 86_400_000);
}

/** expired | expiring (≤30 days) | upcoming (≤90) | valid | none (no expiry date) */
export function expiryStatus(date) {
  const d = daysUntil(date);
  if (d === null) return 'none';
  if (d < 0) return 'expired';
  if (d <= 30) return 'expiring';
  if (d <= 90) return 'upcoming';
  return 'valid';
}

/** DD-MM-YYYY, the format Indian users expect */
export function formatIN(date) {
  if (!date) return '';
  const [y, m, d] = dateKey(new Date(date)).split('-');
  return `${d}-${m}-${y}`;
}

/** Accept 'YYYY-MM-DD', 'DD-MM-YYYY' or an ISO string; returns a Date at noon UTC (safe from timezone shifts) or null */
export function parseDate(v) {
  if (v === undefined) return undefined; // "not sent" → leave unchanged
  if (v === null || v === '') return null; // "cleared"
  const s = String(v).trim();
  let m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], 12));
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? 'invalid' : d;
}