import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LogIn } from 'lucide-react-native';
import { supabase } from '@/src/lib/supabase';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

export default function LoginScreen() {
  const p = usePalette();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y contraseña.');
      return;
    }
    setLoading(true);
    setError(null);
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setLoading(false);
    if (authError) {
      setError(authError.message);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <View style={[styles.brandSection, { borderBottomColor: p.borderHairline }]}>
          <View style={[styles.logoMark, { backgroundColor: p.accent }]}>
            <Text style={[styles.logoText, { color: p.onAccent }]}>T</Text>
          </View>
          <Text style={[styles.eyebrow, { color: p.textMuted }]}>
            HÁBITOS · PRESIÓN SOCIAL · EVIDENCIA
          </Text>
          <Text style={[styles.title, { color: p.textPrimary }]}>
            Iniciar sesión
          </Text>
          <Text style={[styles.subtitle, { color: p.textSecondary }]}>
            Cumple tus hábitos diarios con alarmas reales y verificación grupal.
          </Text>
        </View>

        <View style={styles.form}>
          {error ? (
            <View
              style={[
                styles.errorBar,
                {
                  backgroundColor: p.contrastSoft,
                  borderLeftColor: p.contrastBase,
                },
              ]}
            >
              <Text style={[styles.errorText, { color: p.contrastBase }]}>
                {error}
              </Text>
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
              keyboardType="email-address"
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
              CONTRASEÑA
            </Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={p.textMuted}
              secureTextEntry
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
            onPress={handleLogin}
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
                <LogIn size={16} color={p.onAccent} strokeWidth={ICON_STROKE} />
                <Text style={[styles.submitText, { color: p.onAccent }]}>
                  Entrar a Testigo
                </Text>
              </>
            )}
          </Pressable>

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
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  brandSection: {
    paddingBottom: 24,
    borderBottomWidth: 1,
    gap: 8,
  },
  logoMark: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  logoText: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotMd,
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
    paddingTop: 24,
    gap: 14,
  },
  errorBar: {
    borderLeftWidth: 3,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 4,
  },
  errorText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
  },
  field: {
    gap: 6,
  },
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
