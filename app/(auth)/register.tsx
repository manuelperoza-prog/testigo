import React, { ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { UserPlus } from 'lucide-react-native';
import { AuthBackgroundDecor } from '@/src/components/AuthBackgroundDecor';
import { TestigoLogo } from '@/src/components/TestigoLogo';
import { supabase } from '@/src/lib/supabase';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

export default function RegisterScreen() {
  const p = usePalette();
  const router = useRouter();
  const emailInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleRegister() {
    if (!displayName.trim() || !email.trim() || password.length < 6) {
      setError('Completa tu nombre, correo y una contraseña de al menos 6 caracteres.');
      return;
    }
    setLoading(true);
    setError(null);
    setInfo(null);

    const { data, error: authError } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: {
          display_name: displayName.trim(),
        },
      },
    });
    setLoading(false);

    if (authError) {
      setError(authError.message);
      return;
    }
    if (data.session) {
      router.replace('/(auth)/permissions-onboarding');
    } else {
      setInfo('Cuenta creada. Revisa tu correo para confirmar e iniciar sesión.');
    }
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
            <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
              <TestigoLogo size={46} bgColor={p.accent} />
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                NUEVO PERFIL · TESTIGO
              </Text>
              <Text style={[styles.title, { color: p.textPrimary }]}>
                Crear cuenta
              </Text>
              <Text style={[styles.subtitle, { color: p.textSecondary }]}>
                Empieza con tus hábitos privados (máx. 3) o personales, y únete a grupos de hasta 5 personas.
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
                  <Text style={[styles.bannerText, { color: p.contrastBase }]}>{error}</Text>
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
                <Text style={[styles.label, { color: p.textMuted }]}>NOMBRE</Text>
                <TextInput
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="Ej. Carlos Mendoza"
                  placeholderTextColor={p.textMuted}
                  autoComplete="name"
                  textContentType="name"
                  returnKeyType="next"
                  onSubmitEditing={() => emailInputRef.current?.focus()}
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

              <View style={styles.field}>
                <Text style={[styles.label, { color: p.textMuted }]}>CORREO</Text>
                <TextInput
                  ref={emailInputRef}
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
                  returnKeyType="next"
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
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

              <View style={styles.field}>
                <Text style={[styles.label, { color: p.textMuted }]}>
                  CONTRASEÑA (MÍN. 6)
                </Text>
                <TextInput
                  ref={passwordInputRef}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={p.textMuted}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="done"
                  onSubmitEditing={() => void handleRegister()}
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
                onPress={handleRegister}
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
                    <UserPlus size={16} color={p.onAccent} strokeWidth={ICON_STROKE} />
                    <Text style={[styles.submitText, { color: p.onAccent }]}>
                      Registrarme
                    </Text>
                  </>
                )}
              </Pressable>

              <View style={styles.footerRow}>
                <Text style={[styles.footerText, { color: p.textSecondary }]}>
                  ¿Ya tienes cuenta?
                </Text>
                <Link href="/(auth)/login" asChild>
                  <Pressable>
                    <Text style={[styles.footerLink, { color: p.accent }]}>
                      Iniciar sesión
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
  header: {
    paddingBottom: 22,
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
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 4,
  },
  bannerText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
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
    marginTop: 6,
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
