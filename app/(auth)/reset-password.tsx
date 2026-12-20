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
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyRound } from 'lucide-react-native';
import { supabase } from '@/src/lib/supabase';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

export default function ResetPasswordScreen() {
  const p = usePalette();
  const router = useRouter();
  const confirmInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleUpdatePassword() {
    if (password.length < 6) {
      setError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setLoading(true);
    setError(null);
    const { error: updErr } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    setDone(true);
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.inner}>
            <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                NUEVA CONTRASEÑA
              </Text>
              <Text style={[styles.title, { color: p.textPrimary }]}>
                Restablecer acceso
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

              {done ? (
                <>
                  <View
                    style={[
                      styles.banner,
                      { backgroundColor: p.accentSoft, borderLeftColor: p.accent },
                    ]}
                  >
                    <Text style={[styles.bannerText, { color: p.accent }]}>
                      Contraseña actualizada correctamente.
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => router.replace('/(tabs)')}
                    style={[styles.submitBtn, { backgroundColor: p.accent }]}
                  >
                    <Text style={[styles.submitText, { color: p.onAccent }]}>
                      Entrar a Testigo
                    </Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: p.textMuted }]}>
                      NUEVA CONTRASEÑA
                    </Text>
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="••••••••"
                      placeholderTextColor={p.textMuted}
                      secureTextEntry
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="new-password"
                      textContentType="newPassword"
                      returnKeyType="next"
                      onSubmitEditing={() => confirmInputRef.current?.focus()}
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
                      CONFIRMAR CONTRASEÑA
                    </Text>
                    <TextInput
                      ref={confirmInputRef}
                      value={confirm}
                      onChangeText={setConfirm}
                      placeholder="••••••••"
                      placeholderTextColor={p.textMuted}
                      secureTextEntry
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="new-password"
                      textContentType="newPassword"
                      returnKeyType="done"
                      onSubmitEditing={() => void handleUpdatePassword()}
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
                    onPress={() => void handleUpdatePassword()}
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
                        <KeyRound size={16} color={p.onAccent} strokeWidth={ICON_STROKE} />
                        <Text style={[styles.submitText, { color: p.onAccent }]}>
                          Guardar contraseña
                        </Text>
                      </>
                    )}
                  </Pressable>
                </>
              )}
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
});
