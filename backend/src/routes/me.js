import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getMe, updateMe, changePassword, deleteMe } from '../controllers/profileController.js';

const router = Router();
router.use(requireAuth); // every route below needs a logged-in user

router.get('/', getMe);
router.patch('/', updateMe);
router.post('/change-password', changePassword);
router.delete('/', deleteMe);

export default router;