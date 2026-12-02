import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import healthRoutes from './routes/health.js';
import authRoutes from './routes/auth.js';
import meRoutes from './routes/me.js';
import familyRoutes from './routes/family.js';
import memberRoutes from './routes/members.js';
import documentRoutes from './routes/documents.js';
import miscRoutes from './routes/misc.js';
import adminRoutes from './routes/admin.js';
import { notFound, errorHandler } from './middleware/error.js';

const app = express();
app.set('trust proxy', 1); // behind Render's proxy: use the real client IP (needed for rate limiting)

// ── Middleware: runs on every request, in this order ──
app.use(helmet()); // security headers
app.use(cors({ origin: true, credentials: true, exposedHeaders: ['Content-Disposition'] })); // allow the app to call this API
app.use(express.json({ limit: '1mb' })); // read JSON request bodies into req.body
if (env.nodeEnv === 'development') app.use(morgan('dev')); // log each request

// ── Routes ──
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/me', meRoutes);
app.use('/api/family', familyRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', miscRoutes);

// ── Fallbacks (must come last) ──
app.use(notFound);
app.use(errorHandler);

export default app;