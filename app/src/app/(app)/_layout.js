import { Stack } from 'expo-router';
import { useTheme } from '../../theme/ThemeContext';

// Logged-in area: the tab screens, plus screens that open ON TOP of the tabs
// (like "Add document", which slides up as a modal).
export default function AppLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="add" options={{ presentation: 'modal' }} />
    </Stack>
  );
}