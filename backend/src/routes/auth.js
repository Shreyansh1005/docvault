import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { signup, verifyEmail, resendOtp, login, forgotPassword, resetPassword } from '../controllers/authController.js';

const router = Router();

// Max 20 auth requests per 15 minutes from one IP: slows down password guessing and OTP spamming
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT) || 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in a few minutes' },
});
router.use(authLimiter);

router.post('/signup', signup);
router.post('/verify-email', verifyEmail);
router.post('/resend-otp', resendOtp);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

export default router;