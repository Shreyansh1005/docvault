import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';

// The frame for ordinary screens (no green band): safe area, keyboard handling,
// scrolling, and a max width so it stays readable on a laptop (web).
export default function Screen({ children, scroll = true, edges = ['top', 'bottom'], contentStyle, refreshControl }) {
  const { colors, space } = useTheme();
  const inner = <View style={[styles.inner, { padding: space.xl }, contentStyle]}>{children}</View>;
  return (
    <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView contentContainerStyle={styles.grow} keyboardShouldPersistTaps="handled" refreshControl={refreshControl}>
            {inner}
          </ScrollView>
        ) : (
          inner
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  inner: { flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center' },
});