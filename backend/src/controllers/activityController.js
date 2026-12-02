import { Activity } from '../models/Activity.js';

// GET /api/activity?page=1 — the family's activity log (newest first)
export async function listActivity(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 30;
  const filter = { family: req.user.family };
  if (req.query.document) filter.document = req.query.document;
  const [items, total] = await Promise.all([
    Activity.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Activity.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, page, pages: Math.ceil(total / limit) || 1, total });
}