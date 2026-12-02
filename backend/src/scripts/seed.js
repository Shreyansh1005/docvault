// npm run seed — loads the document catalogue and creates the first platform admin.
// Safe to run again: existing types are updated, the admin is created only if missing.
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import { DocumentType } from '../models/DocumentType.js';
import { User } from '../models/User.js';
import { DOCUMENT_TYPES } from '../data/documentTypes.js';

await connectDB();

for (const t of DOCUMENT_TYPES) {
  // upsert = update if it exists, insert if it doesn't
  await DocumentType.updateOne({ key: t.key }, { $set: t }, { upsert: true });
}
console.log(`✅ ${DOCUMENT_TYPES.length} document types loaded`);

if (env.adminEmail && env.adminPassword) {
  const email = env.adminEmail.toLowerCase();
  let admin = await User.findOne({ email });
  if (!admin) {
    admin = new User({ name: 'DocVault Admin', email, role: 'admin', isVerified: true });
    await admin.setPassword(env.adminPassword);
    await admin.save();
    console.log(`✅ Admin created: ${email}`);
  } else {
    if (admin.role !== 'admin') {
      admin.role = 'admin';
      await admin.save();
    }
    console.log(`ℹ️  Admin already exists: ${email}`);
  }
} else {
  console.log('ℹ️  Set ADMIN_EMAIL and ADMIN_PASSWORD in .env to create an admin account');
}

await mongoose.disconnect();