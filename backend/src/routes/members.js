import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { listMembers, createMember, getMember, updateMember, deleteMember } from '../controllers/memberController.js';

const router = Router();
router.use(requireAuth);

router.get('/', listMembers);
router.post('/', createMember);
router.get('/:id', getMember);
router.patch('/:id', updateMember);
router.delete('/:id', deleteMember);

export default router;