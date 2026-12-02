import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { listTypes } from '../controllers/typeController.js';
import { listNotifications, markRead } from '../controllers/notificationController.js';
import { listActivity } from '../controllers/activityController.js';

const router = Router();

router.get('/document-types', listTypes); // public: the app can show types before login

router.get('/notifications', requireAuth, listNotifications);
router.post('/notifications/read', requireAuth, markRead);
router.get('/activity', requireAuth, listActivity);

export default router;