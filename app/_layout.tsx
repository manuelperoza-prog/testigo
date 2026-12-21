import '../global.css';
import React, { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  JetBrainsMono_500Medium,
  JetBrainsMono_600SemiBold,
} from '@expo-google-fonts/jetbrains-mono';
import { DotGothic16_400Regular } from '@expo-google-fonts/dotgothic16';
import { UpdateAvailableModal } from '@/src/components/UpdateAvailableModal';
import { completeSupabaseAuthFromUrl } from '@/src/lib/authRedirect';
import { supabase } from '@/src/lib/supabase';
import {
  checkForAppUpdate,
  type UpdateCheckResult,
} from '@/src/services/updateService';
import { useAppStore } from '@/src/store/useAppStore';
import { usePalette } from '@/src/theme/usePalette';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const palette = usePalette();
  const router = useRouter();
  const segments = useSegments();

  const session = useAppStore((s) => s.session);
  const authInitialized = useAppStore((s) => s.authInitialized);
  const setSession = useAppStore((s) => s.setSession);
  const setProfile = useAppStore((s) => s.setProfile);
  const setAuthInitialized = useAppStore((s) => s.setAuthInitialized);
  const setThemePreference = useAppStore((s) => s.setThemePreference);
  const [availableUpdate, setAvailableUpdate] = useState<UpdateCheckResult | null>(null);

  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
    DotGothic16_400Regular,
  });

  // Sync native root background with Chroma Obsidian / Alabaster
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(palette.bgCanvas).catch(() => {});
  }, [palette.bgCanvas]);

  // Hydrate Supabase session & subscribe to auth changes
  useEffect(() => {
    let mounted = true;
    const welcomeAttempted = new Set<string>();

    async function loadProfile(userId: string) {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (mounted && data) {
        setProfile(data);
        if (
          data.theme_preference === 'light' ||
          data.theme_preference === 'dark' ||
          data.theme_preference === 'system'
        ) {
          setThemePreference(data.theme_preference);
        }
        if (!data.welcome_email_sent_at && !welcomeAttempted.has(userId)) {
          welcomeAttempted.add(userId);
          supabase.functions.invoke('send-welcome-email').catch(() => {});
        }
      }
    }

    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      if (!mounted) return;
      setSession(initialSession);
      if (initialSession?.user) {
        void loadProfile(initialSession.user.id);
      } else {
        setProfile(null);
      }
      setAuthInitialized(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        if (nextSession?.user) {
          void loadProfile(nextSession.user.id);
        } else {
          setProfile(null);
        }
      }
    );

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [setAuthInitialized, setProfile, setSession, setThemePreference]);

  // Hydrate Supabase Auth sessions arriving via deep links (OAuth / password recovery)
  useEffect(() => {
    function handleDeepLink(url: string | null) {
      if (!url) return;
      void completeSupabaseAuthFromUrl(url).then((res) => {
        if (res.handled && !res.error && res.type === 'recovery') {
          router.push('/(auth)/reset-password');
        }
      });
    }

    Linking.getInitialURL().then(handleDeepLink).catch(() => {});
    const linkSub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url));
    return () => {
      linkSub.remove();
    };
  }, [router]);

  // Hide splash when fonts + auth state are ready
  useEffect(() => {
    if ((fontsLoaded || fontError) && authInitialized) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError, authInitialized]);

  // Protect (tabs) route group behind Supabase Auth
  useEffect(() => {
    if (!authInitialized || (!fontsLoaded && !fontError)) return;
    const segs = segments as string[];
    const inAuthGroup = segs[0] === '(auth)';
    const inAuthCallback = segs[0] === 'auth';
    const allowedAuthWhileSignedIn =
      segs[1] === 'permissions-onboarding' || segs[1] === 'reset-password';

    if (inAuthCallback) return;

    if (!session && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (session && inAuthGroup && !allowedAuthWhileSignedIn) {
      router.replace('/(tabs)');
    }
  }, [authInitialized, fontsLoaded, fontError, session, segments, router]);

  // Silent non-blocking update check against GitHub Releases when signed in
  useEffect(() => {
    if (!session) return;
    let active = true;
    checkForAppUpdate().then((res) => {
      if (active && res.hasUpdate) {
        setAvailableUpdate(res);
      }
    });
    return () => {
      active = false;
    };
  }, [session]);

  if (!authInitialized || (!fontsLoaded && !fontError)) {
    return null;
  }

  return (
    <>
      <StatusBar style={palette.mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.bgCanvas },
        }}
      >
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="auth/callback" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="create-habit"
          options={{
            presentation: 'modal',
            headerShown: false,
            contentStyle: { backgroundColor: palette.bgCanvas },
          }}
        />
        <Stack.Screen
          name="alarm-takeover"
          options={{
            presentation: 'fullScreenModal',
            headerShown: false,
            gestureEnabled: false,
            contentStyle: { backgroundColor: palette.bgCanvas },
          }}
        />
      </Stack>
      <UpdateAvailableModal
        visible={availableUpdate !== null}
        update={availableUpdate}
        onClose={() => setAvailableUpdate(null)}
      />
    </>
  );
}
