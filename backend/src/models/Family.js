import mongoose from 'mongoose';

// A household. Every user belongs to exactly one family; documents belong to the family.
const familySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    storageBytes: { type: Number, default: 0 }, // total size of uploaded files
  },
  { timestamps: true }
);

export const Family = mongoose.model('Family', familySchema);