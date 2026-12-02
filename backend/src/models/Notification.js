import mongoose from 'mongoose';

// In-app notifications (the bell icon)
const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['reminder', 'invite', 'family', 'system'], default: 'system' },
    title: { type: String, required: true },
    body: String,
    document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

// Auto-delete notifications after 90 days
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });

export const Notification = mongoose.model('Notification', notificationSchema);