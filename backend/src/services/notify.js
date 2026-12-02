import { Notification } from '../models/Notification.js';

/** Create an in-app notification. Never throws. */
export async function notify(userId, { type = 'system', title, body, document }) {
  try {
    await Notification.create({ user: userId, type, title, body, document });
  } catch (err) {
    console.error('notify failed:', err.message);
  }
}