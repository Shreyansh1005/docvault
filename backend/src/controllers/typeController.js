import { DocumentType } from '../models/DocumentType.js';

// GET /api/document-types — the catalogue the "Add document" screen shows (public, cached by the app)
export async function listTypes(req, res) {
  const types = await DocumentType.find({ active: true }).sort({ order: 1, key: 1 });
  res.json({ success: true, data: types });
}