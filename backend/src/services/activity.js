import { Activity } from '../models/Activity.js';

/** Record something that happened in a family. Never throws: logging must not break the real action. */
export async function logActivity({ user, action, document, member, summary }) {
  try {
    await Activity.create({ family: user.family, actor: user._id, actorName: user.name, action, document, member, summary });
  } catch (err) {
    console.error('activity log failed:', err.message);
  }
}