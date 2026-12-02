import mongoose from 'mongoose';

// Family activity log: who did what, when ("Rahul downloaded Papa's Passport")
const activitySchema = new mongoose.Schema(
  {
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    actorName: String,
    action: { type: String, required: true }, // e.g. 'document.download'
    document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
    summary: String, // ready-to-show text
  },
  { timestamps: true }
);

activitySchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 3600 }); // keep one year

export const Activity = mongoose.model('Activity', activitySchema);