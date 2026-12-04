import { useCallback, useRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollToFieldContext } from './AuthLayout';
import { useStyles, useTheme } from '../theme/ThemeContext';

/**
 * Frame for logged-in screens with text fields (Add member, Add document…).
 * Same keyboard handling as the login screens: KeyboardAvoidingView shrinks the
 * scroll area, and a focused TextField asks us to scroll it above the keyboard.
 * `footer` stays pinned at the bottom (e.g. the Save button).
 */
export default function FormScreen({ children, footer, refreshControl }) {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const s = useStyles(makeStyles);
  const scrollRef = useRef(null);
  const contentRef = useRef(null);

  const scrollToField = useCallback((fieldRef) => {
    setTimeout(
      () => {
        const field = fieldRef.current;
        if (!field?.measureLayout || !contentRef.current) return;
        field.measureLayout(contentRef.current, (x, y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - 120), animated: true }), () => {});
      },
      Platform.OS === 'android' ? 350 : 150
    );
  }, []);

  return (
    <View style={s.page}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ScrollToFieldContext.Provider value={scrollToField}>
        <KeyboardAvoidingView style={s.flex} behavior="padding">
          <ScrollView ref={scrollRef} contentContainerStyle={s.grow} keyboardShouldPersistTaps="handled" refreshControl={refreshControl}>
            <View ref={contentRef} collapsable={false} style={[s.inner, { paddingTop: insets.top + 12, paddingBottom: footer ? 16 : insets.bottom + 24 }]}>
              {children}
            </View>
          </ScrollView>
          {footer ? <View style={[s.footer, { paddingBottom: insets.bottom + 12 }]}>{footer}</View> : null}
        </KeyboardAvoidingView>
      </ScrollToFieldContext.Provider>
    </View>
  );
}

const makeStyles = ({ colors, space }) => ({
  page: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  inner: { flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.xl },
  footer: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.xl, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg },
});