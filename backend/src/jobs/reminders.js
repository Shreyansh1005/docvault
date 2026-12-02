import cron from 'node-cron';
import { env } from '../config/env.js';
import { Document } from '../models/Document.js';
import { DocumentType } from '../models/DocumentType.js';
import { Member } from '../models/Member.js';
import { User } from '../models/User.js';
import { ReminderLog } from '../models/ReminderLog.js';
import { daysUntil, formatIN } from '../utils/dates.js';
import { canViewDocument } from '../utils/access.js';
import { sendReminderEmail } from '../services/email.js';
import { notify } from '../services/notify.js';

/** Notification text in the user's language */
function reminderText(lang, memberName, docName, left, expiry) {
  if (lang === 'hi') {
    return {
      title: left === 0 ? `${memberName} का ${docName} आज समाप्त हो रहा है` : `${memberName} का ${docName} ${left} दिन में समाप्त हो रहा है`,
      body: `समाप्ति तिथि: ${expiry}`,
    };
  }
  return {
    title: left === 0 ? `${memberName}'s ${docName} expires today` : `${memberName}'s ${docName} expires in ${left} day${left === 1 ? '' : 's'}`,
    body: `Expiry: ${expiry}`,
  };
}

/**
 * The daily reminder run.
 * For every document with an expiry date: if "days left" is one of its reminderDays (e.g. 30),
 * and we haven't already sent that reminder, email + notify everyone in the family who can see it.
 */
export async function runReminders({ dryRun = false } = {}) {
  const started = Date.now();
  const types = new Map((await DocumentType.find()).map((t) => [t.key, t]));
  // Look at documents expiring within a year, or expired in the last day (for the "expired" notice)
  const horizon = new Date(Date.now() + 366 * 86_400_000);
  const docs = await Document.find({ expiryDate: { $ne: null, $lte: horizon } });

  let sent = 0;
  let failed = 0;
  for (const doc of docs) {
    const left = daysUntil(doc.expiryDate);
    if (left === null || left < 0 || !doc.reminderDays.includes(left)) continue;

    // Skip if this exact reminder was already logged (unique index guarantees it)
    const already = await ReminderLog.exists({ document: doc._id, expiryDate: doc.expiryDate, daysBefore: left });
    if (already) continue;

    const member = await Member.findById(doc.member);
    const users = await User.find({ family: doc.family, isActive: true, isVerified: true });
    const recipients = users.filter((u) => canViewDocument(u, doc, member));
    if (!recipients.length || dryRun) continue;

    const type = types.get(doc.type);
    const log = { document: doc._id, family: doc.family, expiryDate: doc.expiryDate, daysBefore: left, recipients: recipients.map((u) => u.email) };
    try {
      for (const u of recipients) {
        const docName = doc.title || type?.name?.[u.language] || type?.name?.en || doc.type;
        await notify(u._id, { type: 'reminder', document: doc._id, ...reminderText(u.language, member?.name || '', docName, left, formatIN(doc.expiryDate)) });
        if (u.emailReminders) {
          await sendReminderEmail({ to: u.email, name: u.name, language: u.language, docName, memberName: member?.name || '', expiryText: formatIN(doc.expiryDate), daysLeft: left });
        }
      }
      await ReminderLog.create(log);
      sent += 1;
    } catch (err) {
      failed += 1;
      await ReminderLog.create({ ...log, status: 'failed', error: err.message }).catch(() => {});
      console.error('reminder failed:', err.message);
    }
  }
  const result = { checked: docs.length, sent, failed, ms: Date.now() - started };
  console.log('⏰ reminders run:', result);
  return result;
}

/** Schedule the daily run (09:00 India time by default) */
export function scheduleReminders() {
  cron.schedule(env.reminderCron, () => runReminders().catch((e) => console.error('reminders crashed:', e)), { timezone: env.timezone });
  console.log(`⏰ Reminders scheduled: "${env.reminderCron}" (${env.timezone})`);
}