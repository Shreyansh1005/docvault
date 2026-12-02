
import mongoose from 'mongoose';

// A family admin invites someone by email to log in as one of the family's members
const inviteSchema = new mongoose.Schema(
  {
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true }, // the profile they'll own
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['pending', 'accepted', 'declined', 'cancelled'], default: 'pending', index: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

export const Invite = mongoose.model('Invite', inviteSchema);