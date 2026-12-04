import { Stack } from 'expo-router';
import { useTheme } from '../../theme/ThemeContext';

// Logged-in area: the tab screens, plus screens that open ON TOP of the tabs.
// "modal" screens slide up from the bottom (forms); the others push in from the side.
export default function AppLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="add" options={{ presentation: 'modal' }} />
      <Stack.Screen name="member/form" options={{ presentation: 'modal' }} />
      <Stack.Screen name="member/[id]" />
      <Stack.Screen name="doc/[id]" />
       <Stack.Screen name="notifications" />
      <Stack.Screen name="admin/index" />
      <Stack.Screen name="admin/type" options={{ presentation: 'modal' }} />
    </Stack>
  );
}