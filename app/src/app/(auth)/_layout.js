import { Stack } from 'expo-router';
import { useTheme } from '../../theme/ThemeContext';

// (auth) is a "group": brackets mean the folder name is NOT part of the URL,
// so (auth)/login.js is simply /login.
// anchor: the screen that sits at the bottom of this stack (what "back" eventually returns to)
export const unstable_settings = { anchor: 'welcome' };

export default function AuthLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="verify" />
      <Stack.Screen name="forgot" />
      <Stack.Screen name="reset" />
    </Stack>
  );
}