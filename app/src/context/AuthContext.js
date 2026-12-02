import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken, setOnSessionExpired } from '../lib/api';
import { storage, KEYS } from '../lib/storage';
import { loadSavedLanguage, setLanguage } from '../i18n';

// Context = a value that any screen can read without passing props through every level
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // status: 'loading' (checking saved login) → 'signedIn' or 'signedOut'
  const [status, setStatus] = useState('loading');
  const [user, setUser] = useState(null);

  const signOut = useCallback(async () => {
    setAuthToken(null);
    await storage.remove(KEYS.token);
    await storage.remove(KEYS.user);
    setUser(null);
    setStatus('signedOut');
  }, []);

  /** Called after verify-email or login with the backend's { token, user } */
  const signIn = useCallback(async ({ token, user: u }) => {
    setAuthToken(token);
    await storage.set(KEYS.token, token);
    await storage.set(KEYS.user, JSON.stringify(u));
    await setLanguage(u.language); // the account's language wins from now on
    setUser(u);
    setStatus('signedIn');
  }, []);

  /** Replace the user object after a profile change */
  const updateUser = useCallback(async (u) => {
    setUser(u);
    await storage.set(KEYS.user, JSON.stringify(u));
  }, []);

  // Runs once when the app opens: restore the previous session, if there was one
  useEffect(() => {
    setOnSessionExpired(signOut); // api.js calls this on a 401 with a token

    (async () => {
      await loadSavedLanguage();
      const token = await storage.get(KEYS.token);
      if (!token) return setStatus('signedOut');
      setAuthToken(token);

      // Open the app IMMEDIATELY with the user saved last time (works offline too).
      // The server check below then runs in the background and only corrects things.
      let cached = null;
      try {
        cached = JSON.parse((await storage.get(KEYS.user)) || 'null');
      } catch {}
      if (cached) {
        setUser(cached);
        setStatus('signedIn');
      }

      try {
        // No cached copy = the screen is still waiting on us, so don't wait the full 45 s
        const { data } = await api('/me', { timeout: cached ? undefined : 10_000 });
        await updateUser(data);
        setStatus('signedIn');
      } catch (err) {
        if (err.status === 401) return signOut(); // token expired or account disabled
        if (!cached) setStatus('signedOut'); // can't reach the server and nothing saved: show login (token kept)
      }
    })();
  }, [signOut, updateUser]);

  // useMemo: build a new object only when something inside changes,
  // so screens using the context don't re-render for no reason
  const value = useMemo(
    () => ({ status, user, signIn, signOut, updateUser }),
    [status, user, signIn, signOut, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** const { user, signIn, signOut } = useAuth(); */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}