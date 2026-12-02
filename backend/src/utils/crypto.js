import crypto from 'node:crypto';
import { env } from '../config/env.js';

// AES-256-GCM: strong encryption that also detects tampering (the "auth tag").
// Each value gets a fresh random IV, so the same number encrypts differently every time.

/** Encrypt a short string → "iv.tag.ciphertext" (all base64) */
export function encryptText(plain) {
  if (plain === undefined || plain === null || plain === '') return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', env.encryptionKey, iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}

export function decryptText(packed) {
  if (!packed) return '';
  const [iv, tag, enc] = packed.split('.').map((s) => Buffer.from(s, 'base64'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', env.encryptionKey, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
}

/** Encrypt a file buffer → { data, iv, tag } */
export function encryptBuffer(buffer) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', env.encryptionKey, iv);
  const data = Buffer.concat([cipher.update(buffer), cipher.final()]);
  return { data, iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64') };
}

export function decryptBuffer(data, iv, tag) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', env.encryptionKey, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

/** "AB1234567" → "XXXXX4567" style mask from the last 4 characters */
export function maskLast4(last4) {
  return last4 ? `XXXX XXXX ${last4}` : '';
}