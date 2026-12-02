import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Small key-value storage that survives app restarts.
// Phones: SecureStore keeps values in the Android Keystore / iOS Keychain (encrypted by the OS).
// Web: SecureStore doesn't exist there, so we fall back to the browser's localStorage.
const isWeb = Platform.OS === 'web';

export const storage = {
  async get(key) {
    if (isWeb) {
      try { return window.localStorage.getItem(key); } catch { return null; }
    }
    return SecureStore.getItemAsync(key);
  },

  async set(key, value) {
    if (isWeb) {
      try { window.localStorage.setItem(key, value); } catch {}
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },

  async remove(key) {
    if (isWeb) {
      try { window.localStorage.removeItem(key); } catch {}
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};

// Key names in one place so a typo can't create a second, different key
export const KEYS = {
  token: 'dv.token',
  user: 'dv.user',
  language: 'dv.language',
  theme: 'dv.theme',
};