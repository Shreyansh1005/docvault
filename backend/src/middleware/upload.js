import multer from 'multer';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

// Keep uploads in memory (not on disk): we encrypt them and push them straight into MongoDB GridFS
export const uploadFiles = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxFileMb * 1024 * 1024, files: 4 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED.includes(file.mimetype)) cb(null, true);
    else cb(new HttpError(400, 'Only PDF, JPG, PNG or WEBP files are allowed'));
  },
}).array('files', 4); // field name "files", up to 4 per request (e.g. front + back)

/** Turn multer's own errors (file too large…) into friendly messages */
export function handleUpload(req, res, next) {
  uploadFiles(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return next(new HttpError(400, `Each file must be under ${env.maxFileMb} MB`));
    if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') return next(new HttpError(400, 'Upload up to 4 files at a time, in the "files" field'));
    next(err);
  });
}