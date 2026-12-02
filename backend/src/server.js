import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { scheduleReminders } from './jobs/reminders.js';

// Connect to the database first, then start listening for requests
await connectDB();

app.listen(env.port, () => {
  console.log(`🚀 DocVault API running on http://localhost:${env.port}`);
});

scheduleReminders();