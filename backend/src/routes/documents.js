import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { handleUpload } from '../middleware/upload.js';
import * as docs from '../controllers/documentController.js';

const router = Router();
router.use(requireAuth);

// Fixed paths first, then "/:id" paths
router.get('/dashboard', docs.dashboard);
router.get('/calendar', docs.calendar);
router.get('/', docs.listDocuments);
router.post('/', docs.createDocument);

router.get('/:id', docs.getDocument);
router.patch('/:id', docs.updateDocument);
router.delete('/:id', docs.deleteDocument);
router.post('/:id/reveal', docs.revealNumber);
router.patch('/:id/checklist', docs.tickChecklist);

router.post('/:id/files', handleUpload, docs.uploadDocumentFiles);
router.get('/:id/files/:fileId', docs.downloadDocumentFile);
router.delete('/:id/files/:fileId', docs.deleteDocumentFile);

export default router;