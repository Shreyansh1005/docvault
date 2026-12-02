import { verifyToken } from '../utils/token.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/httpError.js';

// Protects a route: only requests with a valid "Authorization: Bearer <token>" header get through
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Please log in');

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new HttpError(401, 'Session expired, please log in again');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new HttpError(401, 'Account not available');

  req.user = user; // the next functions in the chain can use req.user
  next();
}

// Use after requireAuth: requireRole('admin')
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) throw new HttpError(403, 'You do not have access to this');
    next();
  };
}