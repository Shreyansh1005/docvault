import 'dotenv/config';

// Read every setting once, in one place. If a required one is missing, stop early with a clear message.
const required = ['MONGODB_URI', 'JWT_SECRET', 'ENCRYPTION_KEY'];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`❌ Missing ${key} in .env`);
    process.exit(1);
  }
}
if (!/^[0-9a-f]{64}$/i.test(process.env.ENCRYPTION_KEY)) {
  console.error('❌ ENCRYPTION_KEY must be 64 hex characters (32 bytes). Generate one with:\n   node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
  process.exit(1);
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  encryptionKey: Buffer.from(process.env.ENCRYPTION_KEY, 'hex'),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:8081',
  appName: 'DocVault',
  timezone: process.env.TZ_NAME || 'Asia/Kolkata',
  reminderCron: process.env.REMINDER_CRON || '0 9 * * *', // every day at 09:00 IST
  // Email. Two ways to send, checked in this order:
  //  1. BREVO_API_KEY: Brevo's HTTPS API (free 300/day). Use this on Render: its free plan blocks SMTP ports.
  //  2. SMTP_USER + SMTP_PASS: Gmail SMTP with an App Password (fine on your own PC).
  // If neither is set, emails are printed in the terminal / Render logs instead (handy for development).
  brevoApiKey: process.env.BREVO_API_KEY || '',
  brevoApiUrl: process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  mailFrom: process.env.MAIL_FROM || 'DocVault <no-reply@docvault.app>',
  // Upload limits
  maxFileMb: Number(process.env.MAX_FILE_MB) || 5,
  familyStorageMb: Number(process.env.FAMILY_STORAGE_MB) || 100,
  // First admin account (created by `npm run seed`)
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
};