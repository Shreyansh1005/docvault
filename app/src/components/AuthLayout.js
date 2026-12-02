import { createContext, useCallback, useMemo, useRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FolderLogo from './FolderLogo';
import LanguageSwitch from './LanguageSwitch';
import { useStyles, useTheme } from '../theme/ThemeContext';

/**
 * Every logged-out screen: a curved emerald band on top (logo, language, title),
 * then the form on the page colour below it. Same look in light and dark mode,
 * only the page colour under the band changes.
 *
 * sway: the logo's gentle 3D swing. Only for screens WITHOUT text fields (Welcome),
 * so nothing moves while someone is typing.
 *
 * Keyboard: KeyboardAvoidingView shrinks the scroll area by the keyboard's height
 * (both iOS and Android), and when a field is focused we scroll it up above the
 * keyboard. The fields themselves are never re-rendered or re-focused by this.
 */

// TextField reads this to ask: "please scroll me into view"
export const ScrollToFieldContext = createContext(null);

export default function AuthLayout({ title, subtitle, children, logoSize = 104, showLanguage = true, sway = false }) {
  const insets = useSafeAreaInsets(); // notch height: the band goes UNDER the status bar
  const { brand } = useTheme();
  const s = useStyles(makeStyles);
  const scrollRef = useRef(null); // the ScrollView
  const contentRef = useRef(null); // everything inside it: positions are measured from here

  const scrollToField = useCallback((fieldRef) => {
    // Wait until the keyboard has finished opening, then measure where the field is
    // inside the content and scroll so it sits about 140px from the top of the screen.
    setTimeout(
      () => {
        const field = fieldRef.current;
        const content = contentRef.current;
        if (!field?.measureLayout || !content) return;
        field.measureLayout(
          content,
          (x, y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - 140), animated: true }),
          () => {},
        );
      },
      Platform.OS === 'android' ? 350 : 150,
    );
  }, []);
  const ctx = useMemo(() => scrollToField, [scrollToField]);

  return (
    <View style={s.page}>
      <StatusBar style="light" />
      <ScrollToFieldContext.Provider value={ctx}>
        <KeyboardAvoidingView style={s.flex} behavior="padding">
          <ScrollView ref={scrollRef} contentContainerStyle={s.grow} keyboardShouldPersistTaps="handled">
            <View ref={contentRef} collapsable={false} style={s.grow}>
              <LinearGradient colors={brand.band} start={{ x: 0.8, y: 0 }} end={{ x: 0.2, y: 1 }} style={[s.band, { paddingTop: insets.top + 14 }]}>
                <View style={s.bandInner}>
                  <View style={s.topRow}>
                    <Text style={s.wordmark}>
                      Doc<Text style={s.wordmarkAccent}>Vault</Text>
                    </Text>
                    {showLanguage ? <LanguageSwitch onDark /> : null}
                  </View>
                  <View style={s.logo}>
                    <FolderLogo size={logoSize} sway={sway} />
                  </View>
                  <Text style={s.title}>{title}</Text>
                  {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
                </View>
              </LinearGradient>

              <View style={[s.body, { paddingBottom: insets.bottom + 24 }]}>{children}</View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </ScrollToFieldContext.Provider>
    </View>
  );
}

const makeStyles = ({ colors, brand, font, space }) => ({
  page: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  band: { borderBottomLeftRadius: 40, borderBottomRightRadius: 40, paddingBottom: space.xxl },
  bandInner: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: space.xl },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  wordmark: { fontFamily: 'Outfit_800ExtraBold', fontSize: 20, color: brand.onBand },
  wordmarkAccent: { color: brand.mint },
  logo: { alignItems: 'center', marginTop: space.lg, marginBottom: space.lg },
  title: { fontFamily: font('bold'), fontSize: 28, color: brand.onBand, textAlign: 'center' },
  subtitle: { fontFamily: font('regular'), fontSize: 15, color: brand.onBandMuted, textAlign: 'center', marginTop: 4, lineHeight: 22 },
  body: { flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: space.xl, paddingTop: space.xl },
});