import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DotLoader } from '@/src/components/DotLoader';
import { completeSupabaseAuthFromUrl } from '@/src/lib/authRedirect';
import { useAppStore } from '@/src/store/useAppStore';
import { usePalette } from '@/src/theme/usePalette';
import { TYPO } from '@/src/theme/tokens';

export default function NotFoundScreen() {
  const p = usePalette();
  const router = useRouter();
  const session = useAppStore((s) => s.session);
  const incomingUrl = Linking.useURL();

  useEffect(() => {
    let active = true;
    if (
      incomingUrl &&
      (incomingUrl.includes('access_token=') ||
        incomingUrl.includes('code=') ||
        incomingUrl.includes('auth/callback'))
    ) {
      void completeSupabaseAuthFromUrl(incomingUrl).then((res) => {
        if (!active) return;
        if (res.type === 'recovery') {
          router.replace('/(auth)/reset-password');
        } else {
          router.replace('/(tabs)');
        }
      });
    }
    return () => {
      active = false;
    };
  }, [incomingUrl, router]);

  const isAuthRedirect =
    incomingUrl &&
    (incomingUrl.includes('access_token=') ||
      incomingUrl.includes('code=') ||
      incomingUrl.includes('auth/callback'));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <View style={styles.center}>
        {isAuthRedirect ? (
          <DotLoader variant="block" label="ABRIENDO SESIÓN" showPercent />
        ) : (
          <>
            <Text style={[styles.code, { color: p.accent }]}>404</Text>
            <Text style={[styles.title, { color: p.textPrimary }]}>
              Ruta no encontrada
            </Text>
            <Pressable
              onPress={() => router.replace(session ? '/(tabs)' : '/(auth)/login')}
              style={[styles.btn, { backgroundColor: p.accent }]}
            >
              <Text style={[styles.btnText, { color: p.onAccent }]}>
                Volver al inicio
              </Text>
            </Pressable>
          </>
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
    gap: 14,
  },
  code: {
    fontFamily: TYPO.family.dot,
    fontSize: 48,
    letterSpacing: 2,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
  },
  btn: {
    marginTop: 8,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 11,
  },
  btnText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
});
