import mongoose from 'mongoose';

// Relations are always relative to the family owner ("self").
// `generation` places the person on the family tree: grandparents -2, parents -1, self 0, children +1, grandchildren +2
export const RELATIONS = {
  self: 0,
  spouse: 0,
  brother: 0,
  sister: 0,
  father: -1,
  mother: -1,
  father_in_law: -1,
  mother_in_law: -1,
  grandfather: -2,
  grandmother: -2,
  son: 1,
  daughter: 1,
  son_in_law: 1,
  daughter_in_law: 1,
  grandson: 2,
  granddaughter: 2,
  other: 0,
};

const memberSchema = new mongoose.Schema(
  {
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    relation: { type: String, enum: Object.keys(RELATIONS), required: true },
    dateOfBirth: Date,
    gender: { type: String, enum: ['male', 'female', 'other', ''], default: '' },
    bloodGroup: { type: String, enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', ''], default: '' },
    avatarColor: { type: String, default: '#2563eb' },
    // If this person has their own login, it's linked here (otherwise it's a profile managed by the family admin)
    linkedUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    order: { type: Number, default: 0 }, // the order members were added in (drives the tree animation)
  },
  { timestamps: true }
);

memberSchema.virtual('generation').get(function () {
  return RELATIONS[this.relation] ?? 0;
});
memberSchema.set('toJSON', { virtuals: true, transform: (d, r) => { delete r.__v; delete r.id; return r; } });

export const Member = mongoose.model('Member', memberSchema);