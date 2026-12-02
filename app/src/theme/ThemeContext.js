import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import { useTranslation } from 'react-i18next';
import { storage, KEYS } from '../lib/storage';
import { brand, dark, light, radius, space, statusTone } from './tokens';
import { fontFor } from './fonts';

const ThemeContext = createContext(null);
export const THEME_MODES = ['system', 'light', 'dark'];

export function ThemeProvider({ children }) {
  const system = useColorScheme(); // the phone's own setting: 'light' or 'dark'
  const { i18n } = useTranslation(); // re-render when the language (and so the font) changes
  const [mode, setModeState] = useState('system');

  useEffect(() => {
    storage.get(KEYS.theme).then((saved) => THEME_MODES.includes(saved) && setModeState(saved));
  }, []);

  const setMode = useCallback(async (m) => {
    setModeState(m);
    await storage.set(KEYS.theme, m);
  }, []);

  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  const language = i18n.language;

  const theme = useMemo(
    () => ({
      isDark,
      mode,
      setMode,
      colors: isDark ? dark : light,
      brand,
      space,
      radius,
      font: (weight = 'regular') => fontFor(weight, language),
      tone: (status) => (isDark ? dark : light)[statusTone[status] || 'green'],
    }),
    [isDark, mode, setMode, language]
  );

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const t = useContext(ThemeContext);
  if (!t) throw new Error('useTheme must be used inside <ThemeProvider>');
  return t;
}

/**
 * Styles that depend on the theme:
 *   const makeStyles = (t) => ({ box: { backgroundColor: t.colors.card } });
 *   const s = useStyles(makeStyles);
 * useMemo rebuilds them only when the theme changes, not on every render.
 */
export function useStyles(make) {
  const theme = useTheme();
  return useMemo(() => StyleSheet.create(make(theme)), [theme, make]);
}