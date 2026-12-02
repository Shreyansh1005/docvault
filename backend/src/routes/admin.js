import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import * as admin from '../controllers/adminController.js';

const router = Router();
router.use(requireAuth, requireRole('admin')); // platform admins only

router.get('/stats', admin.stats);

router.get('/users', admin.listUsers);
router.patch('/users/:id', admin.setUserActive);
router.post('/users/:id/resend-verification', admin.resendVerification);
router.delete('/users/:id', admin.deleteUser);

router.get('/reminders', admin.listReminderLogs);
router.post('/reminders/run', admin.runRemindersNow);

router.get('/document-types', admin.adminListTypes);
router.post('/document-types', admin.createType);
router.patch('/document-types/:id', admin.updateType);
router.delete('/document-types/:id', admin.deleteType);

export default router;