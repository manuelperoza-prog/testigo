import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DotLoader } from '@/src/components/DotLoader';
import { TestigoLogo } from '@/src/components/TestigoLogo';
import { completeSupabaseAuthFromUrl } from '@/src/lib/authRedirect';
import { supabase } from '@/src/lib/supabase';
import { usePalette } from '@/src/theme/usePalette';
import { TYPO } from '@/src/theme/tokens';

/**
 * Handles Expo Router deep links matching testigo:///auth/callback (or testigo://auth/callback)
 * returned by Google / GitHub OAuth before redirecting into the app.
 */
export default function AuthCallbackScreen() {
  const p = usePalette();
  const router = useRouter();
  const incomingUrl = Linking.useURL();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function processAuth() {
      const url = incomingUrl ?? (await Linking.getInitialURL());
      if (url) {
        const res = await completeSupabaseAuthFromUrl(url);
        if (!active) return;
        if (res.error) {
          setError(res.error);
          setTimeout(() => {
            if (active) router.replace('/(auth)/login');
          }, 1600);
          return;
        }
        if (res.type === 'recovery') {
          router.replace('/(auth)/reset-password');
          return;
        }
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!active) return;
      if (session) {
        router.replace('/(tabs)');
      } else {
        setTimeout(() => {
          if (active) router.replace('/(auth)/login');
        }, 400);
      }
    }

    void processAuth();
    return () => {
      active = false;
    };
  }, [incomingUrl, router]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <View style={styles.center}>
        <TestigoLogo size={54} bgColor={p.accent} />
        {error ? (
          <View
            style={[
              styles.errBox,
              { backgroundColor: p.contrastSoft, borderLeftColor: p.contrastBase },
            ]}
          >
            <Text style={[styles.errText, { color: p.contrastBase }]}>{error}</Text>
          </View>
        ) : (
          <DotLoader variant="block" label="AUTENTICANDO" showPercent />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
    gap: 24,
  },
  errBox: {
    borderLeftWidth: 3,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 4,
    maxWidth: 360,
  },
  errText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    textAlign: 'center',
  },
});
