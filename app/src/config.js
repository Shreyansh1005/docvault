// Values that change between your laptop, your phone and production live in .env
// Expo replaces process.env.EXPO_PUBLIC_* with the real value when it builds the app.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');

// How long to wait for the server before giving up.
// Render's free tier sleeps after 15 minutes idle and needs ~30-50s to wake, so keep this generous.
export const REQUEST_TIMEOUT_MS = 45_000;