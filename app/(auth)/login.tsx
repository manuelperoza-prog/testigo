import React, { ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { LogIn, Mail } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { AuthBackgroundDecor } from '@/src/components/AuthBackgroundDecor';
import { PasswordInput } from '@/src/components/PasswordInput';
import { TestigoLogo } from '@/src/components/TestigoLogo';
import { completeSupabaseAuthFromUrl } from '@/src/lib/authRedirect';
import { supabase } from '@/src/lib/supabase';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

WebBrowser.maybeCompleteAuthSession();

function GoogleMark({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21.8 12.23c0-.71-.06-1.4-.18-2.05H12v3.88h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.48z"
        fill={color}
      />
      <Path
        d="M12 22c2.76 0 5.07-.91 6.76-2.48l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.92-1.8-5.73-4.22H2.86v2.64A10 10 0 0 0 12 22z"
        fill={color}
        opacity={0.8}
      />
      <Path
        d="M6.27 13.72a6 6 0 0 1 0-3.44V7.64H2.86a10 10 0 0 0 0 8.72l3.41-2.64z"
        fill={color}
        opacity={0.6}
      />
      <Path
        d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 3 14.76 2 12 2a10 10 0 0 0-9.14 5.64l3.41 2.64C7.08 7.86 9.34 6.06 12 6.06z"
        fill={color}
        opacity={0.9}
      />
    </Svg>
  );
}

function GithubMark({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill={color}>
      <Path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.64-1.34-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2z" />
    </Svg>
  );
}

export default function LoginScreen() {
  const p = usePalette();
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'password' | 'email'>('password');
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const redirectTo =
    Platform.OS === 'web'
      ? typeof window !== 'undefined'
        ? `${window.location.origin}/`
        : undefined
      : Linking.createURL('auth/callback');

  async function handleLogin() {
    if (!email.trim()) {
      setError('Ingresa tu correo electrónico.');
      return;
    }
    setLoading(true);
    setError(null);
    setInfo(null);

    if (mode === 'email') {
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: redirectTo },
      });
      setLoading(false);
      if (otpErr) {
        setError(otpErr.message);
      } else {
        setInfo('Te enviamos un correo electrónico con tu acceso seguro.');
      }
      return;
    }

    if (!password) {
      setLoading(false);
      setError('Ingresa tu contraseña.');
      return;
    }

    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setLoading(false);
    if (authError) {
      setError(authError.message);
    }
  }

  async function handleOAuth(provider: 'google' | 'github') {
    setError(null);
    setInfo(null);
    setOauthLoading(provider);
    try {
      if (Platform.OS === 'web') {
        const { error: oauthErr } = await supabase.auth.signInWithOAuth({
          provider,
          options: { redirectTo },
        });
        if (oauthErr) {
          setError(
            `No se pudo iniciar con ${provider.toUpperCase()}. Activa el proveedor en Supabase Auth (${oauthErr.message}).`
          );
        }
        return;
      }

      const { data, error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (oauthErr || !data?.url) {
        setError(
          `No se pudo iniciar con ${provider.toUpperCase()}. Activa el proveedor en Supabase Auth (${oauthErr?.message ?? 'sin URL de autorización'}).`
        );
        return;
      }

      const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (res.type === 'success' && res.url) {
        const authRes = await completeSupabaseAuthFromUrl(res.url);
        if (authRes.error) {
          setError(authRes.error);
        } else if (!authRes.handled) {
          setError('No se recibieron credenciales de acceso. Intenta de nuevo.');
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Error al abrir autenticación con ${provider.toUpperCase()}.`
      );
    } finally {
      setOauthLoading(null);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <AuthBackgroundDecor />
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.inner}>
            <View style={[styles.brandSection, { borderBottomColor: p.borderHairline }]}>
              <TestigoLogo size={54} bgColor={p.accent} />
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                TESTIGO · HÁBITOS Y EVIDENCIA
              </Text>
              <Text style={[styles.title, { color: p.textPrimary }]}>
                Iniciar sesión
              </Text>
              <Text style={[styles.subtitle, { color: p.textSecondary }]}>
                Cumple tus hábitos diarios con alarmas reales y verificación grupal.
              </Text>
            </View>

            <View style={styles.form}>
              {/* Mode switch: Password vs Email OTP */}
              <View
                style={[
                  styles.modeSeg,
                  { backgroundColor: p.bgElevated, borderColor: p.borderHairline },
                ]}
              >
                <Pressable
                  onPress={() => {
                    setMode('password');
                    setError(null);
                    setInfo(null);
                  }}
                  style={[
                    styles.modeBtn,
                    mode === 'password' && { backgroundColor: p.accent },
                  ]}
                >
                  <Text
                    style={[
                      styles.modeText,
                      { color: mode === 'password' ? p.onAccent : p.textSecondary },
                    ]}
                  >
                    CONTRASEÑA
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setMode('email');
                    setError(null);
                    setInfo(null);
                  }}
                  style={[
                    styles.modeBtn,
                    mode === 'email' && { backgroundColor: p.accent },
                  ]}
                >
                  <Text
                    style={[
                      styles.modeText,
                      { color: mode === 'email' ? p.onAccent : p.textSecondary },
                    ]}
                  >
                    CORREO ELECTRÓNICO
                  </Text>
                </Pressable>
              </View>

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

              {info ? (
                <View
                  style={[
                    styles.banner,
                    { backgroundColor: p.accentSoft, borderLeftColor: p.accent },
                  ]}
                >
                  <Text style={[styles.bannerText, { color: p.accent }]}>{info}</Text>
                </View>
              ) : null}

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
                  returnKeyType={mode === 'password' ? 'next' : 'done'}
                  onSubmitEditing={() => {
                    if (mode === 'password') {
                      passwordInputRef.current?.focus();
                    } else {
                      void handleLogin();
                    }
                  }}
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

              {mode === 'password' ? (
                <View style={styles.field}>
                  <View style={styles.labelRow}>
                    <Text style={[styles.label, { color: p.textMuted }]}>
                      CONTRASEÑA
                    </Text>
                    <Link href="/(auth)/forgot-password" asChild>
                      <Pressable>
                        <Text style={[styles.forgotLink, { color: p.accent }]}>
                          ¿Olvidaste tu contraseña?
                        </Text>
                      </Pressable>
                    </Link>
                  </View>
                  <PasswordInput
                    ref={passwordInputRef}
                    value={password}
                    onChangeText={setPassword}
                    autoComplete="password"
                    textContentType="password"
                    importantForAutofill="yes"
                    returnKeyType="done"
                    onSubmitEditing={() => void handleLogin()}
                  />
                </View>
              ) : null}

              <Pressable
                onPress={() => void handleLogin()}
                disabled={loading}
                style={[
                  styles.submitBtn,
                  { backgroundColor: p.accent, opacity: loading ? 0.65 : 1 },
                ]}
              >
                {loading ? (
                  <ActivityIndicator color={p.onAccent} />
                ) : (
                  <>
                    {mode === 'email' ? (
                      <Mail size={16} color={p.onAccent} strokeWidth={ICON_STROKE} />
                    ) : (
                      <LogIn size={16} color={p.onAccent} strokeWidth={ICON_STROKE} />
                    )}
                    <Text style={[styles.submitText, { color: p.onAccent }]}>
                      {mode === 'email' ? 'Enviar acceso por correo' : 'Entrar a Testigo'}
                    </Text>
                  </>
                )}
              </Pressable>

              {/* Divider */}
              <View style={styles.dividerRow}>
                <View style={[styles.dividerLine, { backgroundColor: p.borderHairline }]} />
                <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                  O CONTINÚA CON
                </Text>
                <View style={[styles.dividerLine, { backgroundColor: p.borderHairline }]} />
              </View>

              {/* Free OAuth Providers (Google + GitHub — Apple omitted due to paid Developer fee) */}
              <View style={styles.oauthGrid}>
                <Pressable
                  disabled={oauthLoading !== null}
                  onPress={() => void handleOAuth('google')}
                  style={[
                    styles.oauthBtn,
                    {
                      backgroundColor: p.bgElevated,
                      borderColor: p.borderStrong,
                      opacity: oauthLoading !== null && oauthLoading !== 'google' ? 0.6 : 1,
                    },
                  ]}
                >
                  {oauthLoading === 'google' ? (
                    <ActivityIndicator size="small" color={p.accent} />
                  ) : (
                    <GoogleMark color={p.textPrimary} />
                  )}
                  <Text style={[styles.oauthText, { color: p.textPrimary }]}>
                    Google
                  </Text>
                </Pressable>

                <Pressable
                  disabled={oauthLoading !== null}
                  onPress={() => void handleOAuth('github')}
                  style={[
                    styles.oauthBtn,
                    {
                      backgroundColor: p.bgElevated,
                      borderColor: p.borderStrong,
                      opacity: oauthLoading !== null && oauthLoading !== 'github' ? 0.6 : 1,
                    },
                  ]}
                >
                  {oauthLoading === 'github' ? (
                    <ActivityIndicator size="small" color={p.accent} />
                  ) : (
                    <GithubMark color={p.textPrimary} />
                  )}
                  <Text style={[styles.oauthText, { color: p.textPrimary }]}>
                    GitHub
                  </Text>
                </Pressable>
              </View>

              <View style={styles.footerRow}>
                <Text style={[styles.footerText, { color: p.textSecondary }]}>
                  ¿No tienes cuenta?
                </Text>
                <Link href="/(auth)/register" asChild>
                  <Pressable>
                    <Text style={[styles.footerLink, { color: p.accent }]}>
                      Crear cuenta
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
  brandSection: {
    paddingBottom: 20,
    borderBottomWidth: 1,
    gap: 8,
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
    paddingTop: 20,
    gap: 14,
  },
  modeSeg: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  modeText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  banner: {
    borderLeftWidth: 3,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 4,
  },
  bannerText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 18,
  },
  field: { gap: 6 },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.9,
  },
  forgotLink: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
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
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  oauthGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  oauthBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  oauthText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  footerRow: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  footerText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
  },
  footerLink: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
});
