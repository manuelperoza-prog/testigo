import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Minus, Plus, Save, X } from 'lucide-react-native';
import { DotLoader } from '@/src/components/DotLoader';
import { updateHabit, type HabitRow } from '@/src/services/habitService';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

const DAY_LABELS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

interface EditHabitModalProps {
  visible: boolean;
  habit: HabitRow | null;
  userId: string;
  onClose: () => void;
  onSaved: (cancelledLogIds: string[]) => void;
}

export function EditHabitModal({
  visible,
  habit,
  userId,
  onClose,
  onSaved,
}: EditHabitModalProps) {
  const p = usePalette();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(0);
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible && habit) {
      setTitle(habit.title);
      setDescription(habit.description ?? '');
      const [hhStr, mmStr] = habit.scheduled_time.split(':');
      setHour(Number(hhStr) || 0);
      setMinute(Number(mmStr) || 0);
      setDays(
        habit.days_of_week && habit.days_of_week.length > 0
          ? [...habit.days_of_week].sort((a, b) => a - b)
          : [0, 1, 2, 3, 4, 5, 6]
      );
      setActive(habit.active);
      setError(null);
    }
  }, [visible, habit]);

  if (!habit) return null;

  const formattedTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  function toggleDay(d: number) {
    setDays((prev) => {
      if (prev.includes(d)) {
        return prev.length > 1 ? prev.filter((x) => x !== d) : prev;
      }
      return [...prev, d].sort((a, b) => a - b);
    });
  }

  function stepHour(delta: number) {
    setHour((h) => (h + delta + 24) % 24);
  }

  function stepMinute(delta: number) {
    setMinute((m) => (m + delta + 60) % 60);
  }

  async function handleSave() {
    if (!habit) return;
    if (!title.trim()) {
      setError('Escribe un nombre para el hábito.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await updateHabit({
        habitId: habit.id,
        ownerId: userId,
        title,
        description,
        scheduledTime: formattedTime,
        daysOfWeek: days,
        active,
      });
      onSaved(res.cancelledLogIds);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el hábito.');
    } finally {
      setSaving(false);
    }
  }

  const scopeText =
    habit.habit_scope === 'PRIVATE'
      ? 'PRIVADO'
      : habit.habit_scope === 'PERSONAL'
      ? 'PERSONAL'
      : 'GRUPAL';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: p.bgElevated, borderColor: p.borderStrong },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
            <View>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                MODIFICAR HÁBITO · {scopeText}
              </Text>
              <Text style={[styles.title, { color: p.textPrimary }]}>
                Editar hábito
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

            <View style={styles.field}>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>NOMBRE</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Nombre del hábito"
                placeholderTextColor={p.textMuted}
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
                DESCRIPCIÓN (OPCIONAL)
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Evidencia válida"
                placeholderTextColor={p.textMuted}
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
                HORA PROGRAMADA (T)
              </Text>
              <View
                style={[
                  styles.timeBox,
                  { backgroundColor: p.bgCanvas, borderColor: p.borderHairline },
                ]}
              >
                <View style={styles.stepper}>
                  <Pressable
                    onPress={() => stepHour(-1)}
                    style={[styles.stepBtn, { borderColor: p.borderStrong }]}
                  >
                    <Minus size={14} color={p.textPrimary} strokeWidth={ICON_STROKE} />
                  </Pressable>
                  <Pressable
                    onPress={() => stepHour(1)}
                    style={[styles.stepBtn, { borderColor: p.borderStrong }]}
                  >
                    <Plus size={14} color={p.textPrimary} strokeWidth={ICON_STROKE} />
                  </Pressable>
                </View>

                <Text style={[styles.timeDisplay, { color: p.accent }]}>
                  {formattedTime}
                </Text>

                <View style={styles.stepper}>
                  <Pressable
                    onPress={() => stepMinute(-5)}
                    style={[styles.stepBtn, { borderColor: p.borderStrong }]}
                  >
                    <Minus size={14} color={p.textPrimary} strokeWidth={ICON_STROKE} />
                  </Pressable>
                  <Pressable
                    onPress={() => stepMinute(5)}
                    style={[styles.stepBtn, { borderColor: p.borderStrong }]}
                  >
                    <Plus size={14} color={p.textPrimary} strokeWidth={ICON_STROKE} />
                  </Pressable>
                </View>
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                DÍAS DE LA SEMANA
              </Text>
              <View style={styles.daysRow}>
                {DAY_LABELS.map((lbl, idx) => {
                  const isOn = days.includes(idx);
                  return (
                    <Pressable
                      key={idx}
                      onPress={() => toggleDay(idx)}
                      style={[
                        styles.dayBtn,
                        {
                          backgroundColor: isOn ? p.accent : p.bgCanvas,
                          borderColor: isOn ? p.accent : p.borderHairline,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          { color: isOn ? p.onAccent : p.textSecondary },
                        ]}
                      >
                        {lbl}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View
              style={[
                styles.switchRow,
                { borderColor: p.borderHairline, backgroundColor: p.bgCanvas },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.switchTitle, { color: p.textPrimary }]}>
                  Hábito activo
                </Text>
                <Text style={[styles.switchSub, { color: p.textSecondary }]}>
                  Si lo pausas no generará alarmas diarias
                </Text>
              </View>
              <Switch
                value={active}
                onValueChange={setActive}
                trackColor={{ false: p.borderStrong, true: p.accent }}
                thumbColor={p.onAccent}
              />
            </View>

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
                      Guardar cambios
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
  field: { gap: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansMd,
  },
  timeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  stepper: {
    flexDirection: 'row',
    gap: 6,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeDisplay: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotMd,
  },
  daysRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  dayText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  switchRow: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  switchTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  switchSub: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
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
