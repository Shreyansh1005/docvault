import { API_URL, REQUEST_TIMEOUT_MS } from '../config';

// An error that carries the HTTP status and the backend's error code (e.g. 'OTP_WRONG')
export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// The token lives in memory here so every request can attach it.
// AuthContext sets it after login and clears it on logout.
let authToken = null;
export function setAuthToken(token) {
  authToken = token;
}
export const getAuthToken = () => authToken; // used by file upload/download (lib/files.js)

// AuthContext registers a function to run when the server says our session is no longer valid
let onSessionExpired = null;
export function setOnSessionExpired(fn) {
  onSessionExpired = fn;
}

/**
 * Call the backend.
 *   api('/auth/login', { method: 'POST', body: { email, password } })
 *   api('/me', { timeout: 10000 })   ← give up sooner than the default
 * Returns the parsed JSON on success. Throws ApiError on any failure.
 */
export async function api(path, { method = 'GET', body, timeout = REQUEST_TIMEOUT_MS } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  // fetch() has no timeout of its own: AbortController lets us cancel it ourselves
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    // We never got a response: no internet, wrong IP in .env, server down, or our timeout fired
    throw new ApiError(err.name === 'AbortError' ? 'Request timed out' : 'Network error', 0, err.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK');
  } finally {
    clearTimeout(timer);
  }

  // Our backend always answers JSON. If it doesn't (e.g. a proxy error page), use an empty object.
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    // A 401 while we *had* a token means the session expired or the account was disabled
    if (res.status === 401 && authToken && !path.startsWith('/auth/')) onSessionExpired?.();
    throw new ApiError(data.message || `Request failed (${res.status})`, res.status, data.code);
  }
  return data;
}

/**
 * Turn any error into a sentence for the screen, in the current language.
 * The backend sends English messages plus a stable `code`; we translate by code.
 *   errorText(err, t, { 401: 'errors.WRONG_LOGIN' })  ← per-screen overrides by status
 */
export function errorText(err, t, byStatus = {}) {
  if (!(err instanceof ApiError)) return t('errors.GENERIC');

  // Some messages contain a number we want to keep, e.g. "Wrong code. 3 attempt(s) left"
  const n = err.message.match(/\d+/)?.[0];

  if (err.code === 'OTP_WRONG' && !n) return t('errors.OTP_LOCKED');
  if (err.code && t(`errors.${err.code}`, { n, defaultValue: '' })) return t(`errors.${err.code}`, { n });
  if (byStatus[err.status]) return t(byStatus[err.status]);
  if (err.status === 429) return t('errors.RATE_LIMIT');
  if (err.status >= 500) return t('errors.GENERIC');
  return err.message; // a validation message from the backend (English)
}