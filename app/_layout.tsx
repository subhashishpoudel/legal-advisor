import { ComplaintProvider } from '../utils/complaintNavigation';
import { localMode } from '../utils/development';
import { Text } from 'react-native';
import { useEffect } from 'react';
import { Stack, useRouter, useSegments, useGlobalSearchParams } from 'expo-router';
import { PaperProvider, MD3LightTheme, MD3DarkTheme } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { ClerkProvider, useAuth, useUser } from '@clerk/clerk-expo';
import { tokenCache } from '../utils/tokenCache';
import { COLORS } from '../utils/theme';
import { ThemeProvider, useTheme } from '../utils/ThemeContext';
import { RoleProvider } from '../utils/RoleContext';
import { supabase } from '../utils/supabase';

SplashScreen.preventAutoHideAsync().catch(() => {});

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY as string;
if (!publishableKey) {
  throw new Error('Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in .env');
}

// ── InitialLayout ─────────────────────────────────────────────────────────────
function InitialLayout() {
  const { isSignedIn, isLoaded } = useAuth();
  const { user } = useUser();
  const segments = useSegments();
  const { apply } = useGlobalSearchParams();
  const router = useRouter();
  const { isDark } = useTheme();

  // Hide splash once
  useEffect(() => {
    const timer = setTimeout(async () => {
      try { await SplashScreen.hideAsync(); } catch {}
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  // Auth guard
  useEffect(() => {
    if (!isLoaded) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inSplash    = segments[0] === 'splash';

    if (!isSignedIn && !inAuthGroup && !inSplash) {
      router.replace('/(auth)/landing');
    } else if (isSignedIn && inAuthGroup) {
      router.replace(apply === 'lawyer' || segments.join('/') === '(auth)/lawyer-apply' ? '/(modals)/lawyer-apply' : '/(tabs)');
    }
  }, [isSignedIn, isLoaded, segments, apply]);

  // Register/update user in platform_users whenever they sign in
  useEffect(() => {
    if (localMode || !isSignedIn || !user?.id) return;
    const role = (user.publicMetadata?.role as string) ?? 'user';
    // Only register non-admin users — admins are managed manually
    if (role === 'admin') return;
    supabase
      .from('platform_users')
      .upsert(
        {
          clerk_user_id:     user.id,
          email:             user.primaryEmailAddress?.emailAddress ?? '',
          full_name:         user.fullName ?? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim(),
          role:              role,
          joined_at:         new Date().toISOString(),
          status:            'active',
        },
        { onConflict: 'clerk_user_id', ignoreDuplicates: true }
      )
      .then(({ error }) => {
        if (error) console.warn('[Auth] platform_users upsert:', error.message);
      });
  }, [isSignedIn, user?.id]);

  const paperTheme = isDark
    ? { ...MD3DarkTheme,  colors: { ...MD3DarkTheme.colors,  primary: COLORS.primary, secondary: COLORS.secondary, background: '#0F172A' } }
    : { ...MD3LightTheme, colors: { ...MD3LightTheme.colors, primary: COLORS.primary, secondary: COLORS.secondary, background: COLORS.white } };

  return (
    <PaperProvider theme={paperTheme}>
      <ComplaintProvider key={user?.id ?? 'guest'}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index"    />
          <Stack.Screen name="splash"   options={{ animation: 'none' }} />
          <Stack.Screen name="(auth)"   options={{ animation: 'fade' }} />
          <Stack.Screen name="(tabs)"   options={{ animation: 'fade' }} />
          <Stack.Screen name="complaint" options={{ animation: 'slide_from_right', title: 'Police Complaint' }} />
          <Stack.Screen name="(chat)"   options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="(lawyer)" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="(admin)"  options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="(modals)" options={{ animation: 'slide_from_bottom' }} />
        </Stack>
      </ComplaintProvider>
      {localMode && <Text style={{ backgroundColor: '#FEF3C7', color: '#713F12', textAlign: 'center', padding: 5 }}>Demo · In-memory chat only · Clerk sign-in is real</Text>}
    </PaperProvider>
  );
}

// ── RootLayout ────────────────────────────────────────────────────────────────
export default function RootLayout() {
  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <SafeAreaProvider>
        <ThemeProvider>
          <RoleProvider>
            <InitialLayout />
          </RoleProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </ClerkProvider>
  );
}
