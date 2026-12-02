import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Enter a valid email'],
    },
    // Indian mobile: 10 digits starting 6–9 (stored without +91)
    mobile: { type: String, trim: true, match: [/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'] },
    passwordHash: { type: String, required: true, select: false }, // never returned unless asked for
    role: { type: String, enum: ['user', 'admin'], default: 'user' }, // platform role (admin = DocVault staff)
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true }, // platform admin can disable an account
    language: { type: String, enum: ['en', 'hi'], default: 'en' },
    city: { type: String, trim: true, maxlength: 60 },
    state: { type: String, trim: true, maxlength: 60 },
    avatarColor: { type: String, default: '#2563eb' },

    // Family membership
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', index: true },
    familyRole: { type: String, enum: ['admin', 'member'], default: 'admin' }, // admin of their family
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' }, // this user's own profile in the family

    // Reminder preferences
    emailReminders: { type: Boolean, default: true },
    lastLoginAt: Date,
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

// Instance methods: available on every user document, e.g. user.setPassword('...')
userSchema.methods.setPassword = async function (plain) {
  this.passwordHash = await bcrypt.hash(plain, 12);
};
userSchema.methods.checkPassword = function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

// Whenever a user is turned into JSON (e.g. res.json(user)), strip private fields
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);