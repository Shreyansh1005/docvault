import { Notification } from '../models/Notification.js';

// GET /api/notifications?unread=1
export async function listNotifications(req, res) {
  const filter = { user: req.user._id };
  if (req.query.unread === '1') filter.read = false;
  const [items, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(100),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);
  res.json({ success: true, data: items, unread });
}

// POST /api/notifications/read { ids?: [] } — mark some (or all) as read
export async function markRead(req, res) {
  const filter = { user: req.user._id, read: false };
  if (Array.isArray(req.body?.ids) && req.body.ids.length) filter._id = { $in: req.body.ids };
  const r = await Notification.updateMany(filter, { read: true });
  res.json({ success: true, data: { updated: r.modifiedCount } });
}