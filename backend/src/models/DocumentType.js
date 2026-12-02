import mongoose from 'mongoose';

const bilingual = { en: { type: String, default: '' }, hi: { type: String, default: '' } };

// The catalogue of document kinds (Passport, Driving Licence, PUC…), editable by the platform admin
const documentTypeSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, lowercase: true, trim: true }, // e.g. 'passport'
    name: bilingual,
    category: { type: String, enum: ['identity', 'vehicle', 'insurance', 'travel', 'property', 'other'], default: 'other' },
    hasExpiry: { type: Boolean, default: true },
    expiryLabel: bilingual, // e.g. "Expiry date" or "Next update due"
    numberLabel: bilingual, // e.g. "Passport number"
    maskOnly: { type: Boolean, default: false }, // true for Aadhaar: we store only the last 4 digits
    defaultReminderDays: { type: [Number], default: [60, 30, 15, 7, 1, 0] },
    validity: bilingual, // e.g. "10 years (5 for minors)"
    portal: { name: String, url: String }, // where to renew
    steps: [bilingual], // renewal checklist
    documentsNeeded: [bilingual],
    order: { type: Number, default: 100 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const DocumentType = mongoose.model('DocumentType', documentTypeSchema);