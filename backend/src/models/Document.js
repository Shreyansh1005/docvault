import mongoose from 'mongoose';

const fileSchema = new mongoose.Schema(
  {
    fileId: { type: mongoose.Schema.Types.ObjectId, required: true }, // id in GridFS
    name: String,
    mime: String,
    size: Number, // original size in bytes
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const documentSchema = new mongoose.Schema(
  {
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    type: { type: String, required: true }, // DocumentType.key
    title: { type: String, trim: true, maxlength: 100 }, // shown for 'custom' type or as a nickname
    // The document number is encrypted at rest; numberLast4 lets us show "XXXX 1234" without decrypting
    numberEnc: { type: String, select: false },
    numberLast4: { type: String, default: '' },
    issueDate: Date,
    expiryDate: { type: Date, index: true },
    issuer: { type: String, trim: true, maxlength: 120 }, // issuing authority / insurer / RTO
    notes: { type: String, trim: true, maxlength: 1000 },
    visibility: { type: String, enum: ['shared', 'private'], default: 'shared' },
    reminderDays: { type: [Number], default: [60, 30, 15, 7, 1, 0] },
    checklist: { type: [Boolean], default: [] }, // ticks for the type's renewal steps
    files: [fileSchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

documentSchema.set('toJSON', { transform: (d, r) => { delete r.numberEnc; delete r.__v; return r; } });

export const Document = mongoose.model('Document', documentSchema);