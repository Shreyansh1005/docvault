import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const hasSmtp = Boolean(env.smtpUser && env.smtpPass);

// Gmail SMTP: free, ~500 emails/day — plenty for launch
const transporter = hasSmtp
  ? nodemailer.createTransport({ service: 'gmail', auth: { user: env.smtpUser, pass: env.smtpPass } })
  : null;

/** Simple branded HTML wrapper shared by every email */
function layout(inner) {
  return `<div style="font-family:Arial,'Noto Sans Devanagari',sans-serif;max-width:520px;margin:auto;padding:24px;color:#0f172a">
    <h2 style="color:#1e3a8a;margin:0 0 16px">🔐 ${env.appName}</h2>${inner}
    <p style="color:#94a3b8;font-size:12px;margin-top:28px">${env.appName} · Family document reminders</p></div>`;
}

async function send({ to, subject, text, html }) {
  // No SMTP configured → print the email so you can still test everything locally
  if (!hasSmtp) {
    console.log(`\n📧 [DEV EMAIL] to ${to}\n   Subject: ${subject}\n   ${text.replace(/\n/g, '\n   ')}\n`);
    return;
  }
  await transporter.sendMail({ from: env.mailFrom, to, subject, text, html });
}

/* ── OTP emails ── */
const otpCopy = {
  en: {
    verify_email: { subject: 'Your DocVault verification code', line: 'Use this code to verify your email:' },
    reset_password: { subject: 'Your DocVault password reset code', line: 'Use this code to reset your password:' },
    hi: 'Hi',
    footer: (m) => `The code expires in ${m} minutes. If you didn't request it, you can ignore this email.`,
  },
  hi: {
    verify_email: { subject: 'आपका DocVault सत्यापन कोड', line: 'अपना ईमेल सत्यापित करने के लिए यह कोड डालें:' },
    reset_password: { subject: 'आपका DocVault पासवर्ड रीसेट कोड', line: 'पासवर्ड रीसेट करने के लिए यह कोड डालें:' },
    hi: 'नमस्ते',
    footer: (m) => `यह कोड ${m} मिनट में समाप्त हो जाएगा। अगर आपने इसका अनुरोध नहीं किया, तो इस ईमेल को अनदेखा करें।`,
  },
};

export function sendOtpEmail({ to, name, code, purpose, minutes, language = 'en' }) {
  const t = otpCopy[language] || otpCopy.en;
  const { subject, line } = t[purpose];
  return send({
    to,
    subject,
    text: `${t.hi} ${name},\n\n${line} ${code}\n\n${t.footer(minutes)}`,
    html: layout(`<p>${t.hi} ${name},</p><p>${line}</p>
      <p style="font-size:34px;font-weight:bold;letter-spacing:8px;color:#1e3a8a;margin:18px 0">${code}</p>
      <p style="color:#64748b;font-size:13px">${t.footer(minutes)}</p>`),
  });
}

/* ── Family invite ── */
export function sendInviteEmail({ to, inviterName, familyName, memberName, language = 'en' }) {
  const en = language !== 'hi';
  const subject = en ? `${inviterName} invited you to ${familyName} on DocVault` : `${inviterName} ने आपको DocVault पर ${familyName} में आमंत्रित किया है`;
  const line = en
    ? `${inviterName} added you as "${memberName}" in ${familyName}. Sign up or log in to DocVault with this email to see and download your family's documents.`
    : `${inviterName} ने आपको ${familyName} में "${memberName}" के रूप में जोड़ा है। परिवार के दस्तावेज़ देखने और डाउनलोड करने के लिए इसी ईमेल से DocVault पर साइन अप या लॉग इन करें।`;
  return send({ to, subject, text: line, html: layout(`<p>${line}</p>`) });
}

/* ── Expiry reminder ── */
export function sendReminderEmail({ to, name, language = 'en', docName, memberName, expiryText, daysLeft }) {
  const en = language !== 'hi';
  const when = daysLeft < 0
    ? (en ? 'has expired' : 'की अवधि समाप्त हो चुकी है')
    : daysLeft === 0
      ? (en ? 'expires today' : 'आज समाप्त हो रहा है')
      : en ? `expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'}` : `${daysLeft} दिन में समाप्त हो रहा है`;
  const subject = en ? `⏰ ${memberName}'s ${docName} ${when}` : `⏰ ${memberName} का ${docName} ${when}`;
  const line = en
    ? `${memberName}'s <b>${docName}</b> ${when} (${expiryText}). Open DocVault to see the renewal checklist.`
    : `${memberName} का <b>${docName}</b> ${when} (${expiryText})। नवीनीकरण की सूची देखने के लिए DocVault खोलें।`;
  return send({
    to,
    subject,
    text: `${en ? 'Hi' : 'नमस्ते'} ${name},\n\n${line.replace(/<\/?b>/g, '')}`,
    html: layout(`<p>${en ? 'Hi' : 'नमस्ते'} ${name},</p><p style="font-size:15px">${line}</p>`),
  });
}