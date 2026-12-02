import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import * as family from '../controllers/familyController.js';

const router = Router();
router.use(requireAuth);

router.get('/', family.getFamily);
router.patch('/', family.renameFamily);
router.get('/tree', family.getTree);

// Invites — "mine" must come before "/:id" routes so Express doesn't treat "mine" as an id
router.get('/invites/mine', family.myInvites);
router.get('/invites', family.listInvites);
router.post('/invites', family.invite);
router.delete('/invites/:id', family.cancelInvite);
router.post('/invites/:id/accept', family.acceptInvite);
router.post('/invites/:id/decline', family.declineInvite);

router.post('/leave', family.leaveFamily);
router.post('/transfer-admin', family.transferAdmin);
router.post('/members/:memberId/remove-login', family.removeLogin);

export default router;