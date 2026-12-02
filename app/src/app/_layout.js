import '../i18n'; // translations first, before any screen renders
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';
import { FONT_FILES } from '../theme/fonts';
import AnimatedSplash from '../components/AnimatedSplash';

// Keep the native (still) splash on screen until our animated one is ready to take over
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  const [fontsGaveUp, setFontsGaveUp] = useState(false);

  // Safety net: if fonts take longer than 6 s (slow Wi-Fi to Metro), start anyway with system fonts
  useEffect(() => {
    const id = setTimeout(() => setFontsGaveUp(true), 6000);
    return () => clearTimeout(id);
  }, []);

  if (!fontsLoaded && !fontError && !fontsGaveUp) return null; // native splash still showing

  // Provider order matters: Theme reads the language, screens read Theme and Auth
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { status } = useAuth();
  const { colors, isDark } = useTheme();
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  const signedIn = status === 'signedIn';

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {status !== 'loading' ? (
        // Stack.Protected: a group of screens exists only while its guard is true.
        // signIn()/signOut() flip the guard and the router moves on by itself.
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
        </Stack>
      ) : null}

      {/* Drawn on top of everything until the intro has played AND the app is ready */}
      {!splashDone ? <AnimatedSplash ready={status !== 'loading'} onDone={finishSplash} /> : null}
    </>
  );
}

/**
 * Expo Router shows this instead of the app when anything below throws while rendering.
 * Without it, a crash at startup could stay hidden behind the native splash forever.
 * It hides the splash and shows the real error message, with a Try again button.
 */
export function ErrorBoundary({ error, retry }) {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: '#03241D', padding: 24, paddingTop: 80 }}>
      <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '700', marginBottom: 12 }}>DocVault could not start</Text>
      <ScrollView style={{ flex: 1 }}>
        <Text selectable style={{ color: '#FCA5A5', fontSize: 14, lineHeight: 20 }}>
          {String(error?.message || error)}
        </Text>
      </ScrollView>
      <Pressable onPress={retry} style={{ marginTop: 16, backgroundColor: '#10B981', borderRadius: 14, padding: 16, alignItems: 'center' }}>
        <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>Try again</Text>
      </Pressable>
    </View>
  );
}