import mongoose from 'mongoose';
import { encryptBuffer, decryptBuffer } from '../utils/crypto.js';

// GridFS stores files inside MongoDB, split into 255 KB chunks — free on Atlas, no extra service needed.
let bucket;
function getBucket() {
  if (!bucket) bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'docfiles' });
  return bucket;
}

/** Encrypt and save a file. Returns the GridFS id and the stored (encrypted) size. */
export function saveFile({ buffer, name, mime, familyId }) {
  const { data, iv, tag } = encryptBuffer(buffer);
  return new Promise((resolve, reject) => {
    const upload = getBucket().openUploadStream(name, { metadata: { iv, tag, mime, family: String(familyId) } });
    upload.on('error', reject);
    upload.on('finish', () => resolve({ fileId: upload.id, storedSize: data.length }));
    upload.end(data);
  });
}

/** Read and decrypt a file back into memory */
export async function readFile(fileId) {
  const id = new mongoose.Types.ObjectId(String(fileId));
  const [info] = await getBucket().find({ _id: id }).toArray();
  if (!info) return null;
  const chunks = [];
  await new Promise((resolve, reject) => {
    getBucket().openDownloadStream(id).on('data', (c) => chunks.push(c)).on('error', reject).on('end', resolve);
  });
  return { buffer: decryptBuffer(Buffer.concat(chunks), info.metadata.iv, info.metadata.tag), mime: info.metadata.mime, name: info.filename, storedSize: info.length };
}

export async function deleteFile(fileId) {
  try {
    await getBucket().delete(new mongoose.Types.ObjectId(String(fileId)));
  } catch {
    /* already gone */
  }
}

/** Total bytes of all stored files (for the admin dashboard) */
export async function totalStoredBytes() {
  const [r] = await mongoose.connection.db.collection('docfiles.files').aggregate([{ $group: { _id: null, bytes: { $sum: '$length' } } }]).toArray();
  return r?.bytes || 0;
}