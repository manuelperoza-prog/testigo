import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyRound, Save, X } from 'lucide-react-native';
import { DotLoader } from '@/src/components/DotLoader';
import { PasswordInput } from '@/src/components/PasswordInput';
import { supabase } from '@/src/lib/supabase';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';
import type { Tables } from '@/src/types/database';

const TIMEZONE_PRESETS = [
  'America/Caracas',
  'America/Bogota',
  'America/Mexico_City',
  'America/Argentina/Buenos_Aires',
  'America/Santiago',
  'Europe/Madrid',
  'America/New_York',
];

interface EditProfileModalProps {
  visible: boolean;
  userId: string;
  profile: Tables<'profiles'> | null;
  email: string;
  onClose: () => void;
  onSaved: (updated: Tables<'profiles'>) => void;
}

export function EditProfileModal({
  visible,
  userId,
  profile,
  email,
  onClose,
  onSaved,
}: EditProfileModalProps) {
  const p = usePalette();
  const [displayName, setDisplayName] = useState('');
  const [timezone, setTimezone] = useState('America/Caracas');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswordFields, setShowPasswordFields] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setDisplayName(profile?.display_name ?? email.split('@')[0] ?? '');
      setTimezone(profile?.timezone ?? 'America/Caracas');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordFields(false);
      setError(null);
      setInfo(null);
    }
  }, [visible, profile, email]);

  async function handleSave() {
    const trimmedName = displayName.trim();
    const trimmedTz = timezone.trim() || 'America/Caracas';

    if (trimmedName.length < 2) {
      setError('El nombre visible debe tener al menos 2 caracteres.');
      return;
    }

    if (showPasswordFields && (newPassword.length > 0 || confirmPassword.length > 0)) {
      if (newPassword.length < 6) {
        setError('La nueva contraseña debe tener al menos 6 caracteres.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('Las contraseñas no coinciden.');
        return;
      }
    }

    setSaving(true);
    setError(null);
    setInfo(null);

    const { data: updated, error: profErr } = await supabase
      .from('profiles')
      .update({
        display_name: trimmedName,
        timezone: trimmedTz,
      })
      .eq('id', userId)
      .select('*')
      .single();

    if (profErr) {
      setSaving(false);
      setError(profErr.message);
      return;
    }

    const authUpdate: { data: { display_name: string }; password?: string } = {
      data: { display_name: trimmedName },
    };
    if (showPasswordFields && newPassword.length >= 6) {
      authUpdate.password = newPassword;
    }

    const { error: authErr } = await supabase.auth.updateUser(authUpdate);
    setSaving(false);

    if (authErr) {
      if (updated) onSaved(updated);
      setError(`Perfil guardado, pero hubo un error en cuenta/contraseña: ${authErr.message}`);
      return;
    }

    if (updated) onSaved(updated);
    setNewPassword('');
    setConfirmPassword('');
    setShowPasswordFields(false);
    setInfo('Cambios guardados correctamente.');
    setTimeout(() => {
      onClose();
    }, 350);
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <View
          style={[
            styles.card,
            { backgroundColor: p.bgElevated, borderColor: p.borderStrong },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
            <View>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>CUENTA</Text>
              <Text style={[styles.title, { color: p.textPrimary }]}>
                Editar perfil
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[styles.closeBtn, { borderColor: p.borderHairline }]}
            >
              <X size={16} color={p.textSecondary} strokeWidth={ICON_STROKE} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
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
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                CORREO (NO EDITABLE)
              </Text>
              <View
                style={[
                  styles.readonlyBox,
                  { backgroundColor: p.bgCanvas, borderColor: p.borderHairline },
                ]}
              >
                <Text style={[styles.readonlyText, { color: p.textSecondary }]}>
                  {email}
                </Text>
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                NOMBRE VISIBLE
              </Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Tu nombre"
                placeholderTextColor={p.textMuted}
                maxLength={40}
                autoComplete="name"
                style={[
                  styles.input,
                  {
                    backgroundColor: p.bgCanvas,
                    borderColor: p.borderStrong,
                    color: p.textPrimary,
                  },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                ZONA HORARIA
              </Text>
              <TextInput
                value={timezone}
                onChangeText={setTimezone}
                placeholder="America/Caracas"
                placeholderTextColor={p.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.input,
                  {
                    backgroundColor: p.bgCanvas,
                    borderColor: p.borderStrong,
                    color: p.textPrimary,
                    fontFamily: TYPO.family.mono,
                    fontSize: TYPO.size.sansSm,
                  },
                ]}
              />
              <View style={styles.chipsWrap}>
                {TIMEZONE_PRESETS.map((tz) => {
                  const active = timezone === tz;
                  const shortLabel = tz.split('/').pop()?.replaceAll('_', ' ') ?? tz;
                  return (
                    <Pressable
                      key={tz}
                      onPress={() => setTimezone(tz)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? p.accent : p.bgCanvas,
                          borderColor: active ? p.accent : p.borderHairline,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: active ? p.onAccent : p.textSecondary },
                        ]}
                      >
                        {shortLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: p.borderHairline }]} />

            <Pressable
              onPress={() => setShowPasswordFields((v) => !v)}
              style={[
                styles.pwToggleRow,
                { borderColor: p.borderHairline, backgroundColor: p.bgCanvas },
              ]}
            >
              <KeyRound size={15} color={p.accent} strokeWidth={ICON_STROKE} />
              <Text style={[styles.pwToggleText, { color: p.textPrimary }]}>
                {showPasswordFields
                  ? 'Cancelar cambio de contraseña'
                  : 'Cambiar contraseña'}
              </Text>
            </Pressable>

            {showPasswordFields ? (
              <View style={styles.pwGroup}>
                <View style={styles.field}>
                  <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                    NUEVA CONTRASEÑA (MÍN. 6)
                  </Text>
                  <PasswordInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    returnKeyType="next"
                  />
                </View>

                <View style={styles.field}>
                  <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                    CONFIRMAR CONTRASEÑA
                  </Text>
                  <PasswordInput
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    returnKeyType="done"
                  />
                </View>
              </View>
            ) : null}

            <View style={styles.actions}>
              <Pressable
                disabled={saving}
                onPress={onClose}
                style={[styles.cancelBtn, { borderColor: p.borderStrong }]}
              >
                <Text style={[styles.cancelText, { color: p.textPrimary }]}>
                  Cancelar
                </Text>
              </Pressable>
              <Pressable
                disabled={saving}
                onPress={() => void handleSave()}
                style={[
                  styles.saveBtn,
                  { backgroundColor: p.accent, opacity: saving ? 0.7 : 1 },
                ]}
              >
                {saving ? (
                  <DotLoader color={p.onAccent} />
                ) : (
                  <>
                    <Save size={15} color={p.onAccent} strokeWidth={ICON_STROKE} />
                    <Text style={[styles.saveText, { color: p.onAccent }]}>
                      Guardar
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '88%',
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.9,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
    marginTop: 2,
  },
  closeBtn: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 7,
  },
  body: {
    padding: 18,
    gap: 14,
  },
  banner: {
    borderLeftWidth: 3,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 4,
  },
  bannerText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 18,
  },
  field: {
    gap: 6,
  },
  readonlyBox: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  readonlyText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.sansSm,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansMd,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  divider: {
    height: 1,
    marginVertical: 2,
  },
  pwToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pwToggleText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  pwGroup: {
    gap: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  saveBtn: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
});
