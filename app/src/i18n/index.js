import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import { storage, KEYS } from '../lib/storage';
import en from './en';
import hi from './hi';

export const LANGUAGES = ['en', 'hi'];

// Before we know the user's choice, follow the phone's language
const deviceLanguage = getLocales()[0]?.languageCode === 'hi' ? 'hi' : 'en';

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, hi: { translation: hi } },
  lng: deviceLanguage,
  fallbackLng: 'en', // a key missing in hi.js shows the English text instead of the key name
  interpolation: { escapeValue: false }, // React already escapes text, so i18next doesn't need to
});

// Has the user picked a language before? Set by loadSavedLanguage() at app start.
export const languageState = { chosen: false };

/** Read the saved language (if any) and switch to it. Call once at startup. */
export async function loadSavedLanguage() {
  const saved = await storage.get(KEYS.language);
  if (LANGUAGES.includes(saved)) {
    languageState.chosen = true;
    await i18n.changeLanguage(saved);
  }
}

/** Switch language now and remember it for next time. */
export async function setLanguage(lang) {
  if (!LANGUAGES.includes(lang)) return;
  languageState.chosen = true;
  await i18n.changeLanguage(lang); // every component using useTranslation() re-renders
  await storage.set(KEYS.language, lang);
}

export default i18n;