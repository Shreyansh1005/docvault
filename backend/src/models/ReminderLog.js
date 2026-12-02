import mongoose from 'mongoose';

// One row per reminder sent, so the daily job never sends the same reminder twice
const reminderLogSchema = new mongoose.Schema(
  {
    document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family' },
    expiryDate: { type: Date, required: true },
    daysBefore: { type: Number, required: true },
    recipients: [String],
    status: { type: String, enum: ['sent', 'failed'], default: 'sent' },
    error: String,
  },
  { timestamps: true }
);

// Unique: the same document + expiry date + "days before" can only be logged once
reminderLogSchema.index({ document: 1, expiryDate: 1, daysBefore: 1 }, { unique: true });

export const ReminderLog = mongoose.model('ReminderLog', reminderLogSchema);