import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();

// GET /api/health → is the server up, and is the database connected?
router.get('/', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    time: new Date().toISOString(),
  });
});

export default router;