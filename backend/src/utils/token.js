import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

// A JWT carries the user's id and role, signed with our secret so it can't be faked
export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret); // throws if tampered with or expired
}