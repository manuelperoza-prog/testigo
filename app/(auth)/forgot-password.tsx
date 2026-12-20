import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import { ArrowLeft, Mail } from 'lucide-react-native';
import { AuthBackgroundDecor } from '@/src/components/AuthBackgroundDecor';
import { DotLoader } from '@/src/components/DotLoader';
import { supabase } from '@/src/lib/supabase';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

export default function ForgotPasswordScreen() {
  const p = usePalette();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const redirectTo =
    Platform.OS === 'web'
      ? typeof window !== 'undefined'
        ? `${window.location.origin}/reset-password`
        : undefined
      : Linking.createURL('/reset-password');

  async function handleReset() {
    if (!email.trim()) {
      setError('Ingresa el correo asociado a tu cuenta.');
      return;
    }
    setLoading(true);
    setError(null);
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo }
    );
    setLoading(false);
    if (resetErr) {
      setError(resetErr.message);
      return;
    }
    setSent(true);
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <AuthBackgroundDecor />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.inner}>
            <Pressable onPress={() => router.back()} style={styles.backRow}>
              <ArrowLeft size={16} color={p.textSecondary} strokeWidth={ICON_STROKE} />
              <Text style={[styles.backText, { color: p.textSecondary }]}>
                Volver al inicio
              </Text>
            </Pressable>

            <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                RECUPERACIÓN DE CUENTA
              </Text>
              <Text style={[styles.title, { color: p.textPrimary }]}>
                Recuperar contraseña
              </Text>
              <Text style={[styles.subtitle, { color: p.textSecondary }]}>
                Te enviaremos un enlace seguro para establecer una nueva contraseña.
              </Text>
            </View>

            <View style={styles.form}>
              {error ? (
                <View
                  style={[
                    styles.banner,
                    { backgroundColor: p.contrastSoft, borderLeftColor: p.contrastBase },
                  ]}
                >
                  <Text style={[styles.bannerText, { color: p.contrastBase }]}>
                    {error}
                  </Text>
                </View>
              ) : null}

              {sent ? (
                <View
                  style={[
                    styles.banner,
                    { backgroundColor: p.accentSoft, borderLeftColor: p.accent },
                  ]}
                >
                  <Text style={[styles.bannerText, { color: p.accent }]}>
                    Enlace enviado a {email.trim().toLowerCase()}. Revisa tu bandeja
                    de entrada o spam para crear una nueva contraseña.
                  </Text>
                </View>
              ) : (
                <>
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: p.textMuted }]}>CORREO</Text>
                    <TextInput
                      value={email}
                      onChangeText={setEmail}
                      placeholder="tu@correo.com"
                      placeholderTextColor={p.textMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      textContentType="emailAddress"
                      importantForAutofill="yes"
                      keyboardType="email-address"
                      returnKeyType="done"
                      onSubmitEditing={() => void handleReset()}
                      style={[
                        styles.input,
                        {
                          backgroundColor: p.bgElevated,
                          borderColor: p.borderStrong,
                          color: p.textPrimary,
                        },
                      ]}
                    />
                  </View>

                  <Pressable
                    onPress={() => void handleReset()}
                    disabled={loading}
                    style={[
                      styles.submitBtn,
                      { backgroundColor: p.accent, opacity: loading ? 0.65 : 1 },
                    ]}
                  >
                    {loading ? (
                      <DotLoader color={p.onAccent} />
                    ) : (
                      <>
                        <Mail size={16} color={p.onAccent} strokeWidth={ICON_STROKE} />
                        <Text style={[styles.submitText, { color: p.onAccent }]}>
                          Enviar enlace de recuperación
                        </Text>
                      </>
                    )}
                  </Pressable>
                </>
              )}

              <View style={styles.footerRow}>
                <Link href="/(auth)/login" asChild>
                  <Pressable>
                    <Text style={[styles.footerLink, { color: p.accent }]}>
                      Ir a iniciar sesión
                    </Text>
                  </Pressable>
                </Link>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 64,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 440,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 20,
  },
  backText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  header: {
    paddingBottom: 20,
    borderBottomWidth: 1,
    gap: 6,
  },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.9,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansLg,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 19,
  },
  form: {
    paddingTop: 22,
    gap: 14,
  },
  banner: {
    borderLeftWidth: 3,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 4,
  },
  bannerText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 19,
  },
  field: { gap: 6 },
  label: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.9,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansMd,
  },
  submitBtn: {
    marginTop: 4,
    borderRadius: 8,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
  footerRow: {
    marginTop: 8,
    alignItems: 'center',
  },
  footerLink: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
});
