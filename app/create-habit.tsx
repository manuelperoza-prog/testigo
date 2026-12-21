import React, { useEffect, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Lock, Minus, Plus, User, Users, X } from 'lucide-react-native';
import { fetchMyGroupsAndFriends, type GroupWithMembers } from '@/src/services/groupService';
import { createHabit, type HabitScope } from '@/src/services/habitService';
import { supabase } from '@/src/lib/supabase';
import { useAppStore } from '@/src/store/useAppStore';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

const DAY_LABELS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

export default function CreateHabitScreen() {
  const p = usePalette();
  const router = useRouter();
  const session = useAppStore((s) => s.session);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scope, setScope] = useState<HabitScope>('PERSONAL');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(0);
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  const [groups, setGroups] = useState<GroupWithMembers[]>([]);
  const [privateCount, setPrivateCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session?.user) return;
    let mounted = true;
    Promise.all([
      fetchMyGroupsAndFriends(session.user.id),
      supabase
        .from('habits')
        .select('id', { count: 'exact', head: true })
        .eq('owner_id', session.user.id)
        .eq('habit_scope', 'PRIVATE')
        .eq('active', true),
    ]).then(([grpData, privRes]) => {
      if (!mounted) return;
      setGroups(grpData.groups);
      setPrivateCount(privRes.count ?? 0);
    });
    return () => {
      mounted = false;
    };
  }, [session?.user]);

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
    if (!session?.user) return;
    if (!title.trim()) {
      setError('Escribe un nombre para el hábito.');
      return;
    }
    if (scope === 'PRIVATE' && privateCount >= 3) {
      setError('MAX_PRIVATE_HABITS: Máximo 3 hábitos privados activos.');
      return;
    }
    if (scope === 'GROUP' && !selectedGroupId) {
      setError('Primero crea o únete a un grupo para proponer un hábito grupal.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await createHabit({
        ownerId: session.user.id,
        title,
        description,
        habitScope: scope,
        groupId: scope === 'PRIVATE' ? null : selectedGroupId,
        scheduledTime: formattedTime,
        daysOfWeek: days,
      });
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el hábito.');
    } finally {
      setLoading(false);
    }
  }

  const scopeOptions: {
    key: HabitScope;
    title: string;
    desc: string;
    Icon: typeof User;
  }[] = [
    {
      key: 'PERSONAL',
      title: 'Personal',
      desc: 'Solo tú lo cumples; sin consenso. Visible para tus amigos o grupo.',
      Icon: User,
    },
    {
      key: 'PRIVATE',
      title: `Privado (${privateCount}/3)`,
      desc: '100% invisible para los demás. Registro y alarma solo para ti.',
      Icon: Lock,
    },
    {
      key: 'GROUP',
      title: 'Grupal (consenso)',
      desc: 'Todos en el grupo deben aprobarlo y cumplirlo cada día.',
      Icon: Users,
    },
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
          <View>
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              ALARMAS T-15 .. T+120
            </Text>
            <Text style={[styles.title, { color: p.textPrimary }]}>
              Nuevo hábito
            </Text>
          </View>
          <Pressable
            onPress={() => router.back()}
            style={[styles.closeBtn, { borderColor: p.borderStrong }]}
            accessibilityLabel="Cerrar"
          >
            <X size={16} color={p.textPrimary} strokeWidth={ICON_STROKE} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {error ? (
            <View
              style={[
                styles.errorBar,
                { backgroundColor: p.contrastSoft, borderLeftColor: p.contrastBase },
              ]}
            >
              <Text style={[styles.errorText, { color: p.contrastBase }]}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={[styles.label, { color: p.textMuted }]}>NOMBRE</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Ej. Ir al gimnasio / Programar 2 horas"
              placeholderTextColor={p.textMuted}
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
              DESCRIPCIÓN (OPCIONAL)
            </Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Qué evidencia contará como válida"
              placeholderTextColor={p.textMuted}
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
              TIPO DE HÁBITO
            </Text>
            <View style={styles.scopeList}>
              {scopeOptions.map(({ key, title: sTitle, desc, Icon }) => {
                const active = scope === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => {
                      setScope(key);
                      if (key === 'GROUP' && !selectedGroupId && groups.length > 0) {
                        setSelectedGroupId(groups[0].id);
                      } else if (key === 'PERSONAL') {
                        setSelectedGroupId(null);
                      }
                    }}
                    style={[
                      styles.scopeCard,
                      {
                        backgroundColor: active ? p.accentSoft : p.bgElevated,
                        borderColor: active ? p.accent : p.borderHairline,
                        borderLeftColor: active ? p.accent : p.borderStrong,
                      },
                    ]}
                  >
                    <Icon
                      size={18}
                      color={active ? p.accent : p.textSecondary}
                      strokeWidth={ICON_STROKE}
                    />
                    <View style={styles.scopeText}>
                      <Text style={[styles.scopeTitle, { color: p.textPrimary }]}>
                        {sTitle}
                      </Text>
                      <Text style={[styles.scopeDesc, { color: p.textSecondary }]}>
                        {desc}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {scope !== 'PRIVATE' ? (
            <View style={styles.field}>
              <Text style={[styles.label, { color: p.textMuted }]}>
                {scope === 'PERSONAL'
                  ? '¿QUIÉN SUPERVISA ESTE HÁBITO?'
                  : 'GRUPO DESTINO DE LA PROPUESTA'}
              </Text>
              <View style={styles.pillWrap}>
                {scope === 'PERSONAL' ? (
                  <Pressable
                    onPress={() => setSelectedGroupId(null)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor:
                          selectedGroupId === null ? p.accent : p.bgElevated,
                        borderColor:
                          selectedGroupId === null ? p.accent : p.borderHairline,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        {
                          color:
                            selectedGroupId === null ? p.onAccent : p.textSecondary,
                        },
                      ]}
                    >
                      TODOS MIS AMIGOS
                    </Text>
                  </Pressable>
                ) : null}

                {groups.map((g) => {
                  const active = selectedGroupId === g.id;
                  return (
                    <Pressable
                      key={g.id}
                      onPress={() => setSelectedGroupId(g.id)}
                      style={[
                        styles.pill,
                        {
                          backgroundColor: active ? p.accent : p.bgElevated,
                          borderColor: active ? p.accent : p.borderHairline,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          { color: active ? p.onAccent : p.textSecondary },
                        ]}
                      >
                        {g.name.toUpperCase()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {scope === 'GROUP' && groups.length === 0 ? (
                <Text style={[styles.hint, { color: p.contrastBase }]}>
                  Crea o únete a un grupo en Perfil antes de proponer un hábito grupal.
                </Text>
              ) : null}
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={[styles.label, { color: p.textMuted }]}>
              HORA PROGRAMADA (T)
            </Text>
            <View
              style={[
                styles.timeBox,
                { backgroundColor: p.bgElevated, borderColor: p.borderHairline },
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
                  onPress={() => stepMinute(-15)}
                  style={[styles.stepBtn, { borderColor: p.borderStrong }]}
                >
                  <Minus size={14} color={p.textPrimary} strokeWidth={ICON_STROKE} />
                </Pressable>
                <Pressable
                  onPress={() => stepMinute(15)}
                  style={[styles.stepBtn, { borderColor: p.borderStrong }]}
                >
                  <Plus size={14} color={p.textPrimary} strokeWidth={ICON_STROKE} />
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: p.textMuted }]}>
              DÍAS DE LA SEMANA
            </Text>
            <View style={styles.daysRow}>
              {DAY_LABELS.map((lbl, idx) => {
                const active = days.includes(idx);
                return (
                  <Pressable
                    key={idx}
                    onPress={() => toggleDay(idx)}
                    style={[
                      styles.dayBtn,
                      {
                        backgroundColor: active ? p.accent : p.bgElevated,
                        borderColor: active ? p.accent : p.borderHairline,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        { color: active ? p.onAccent : p.textSecondary },
                      ]}
                    >
                      {lbl}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            onPress={() => void handleSave()}
            disabled={loading}
            style={[
              styles.saveBtn,
              { backgroundColor: p.accent, opacity: loading ? 0.65 : 1 },
            ]}
          >
            {loading ? (
              <ActivityIndicator color={p.onAccent} />
            ) : (
              <Text style={[styles.saveText, { color: p.onAccent }]}>
                {scope === 'GROUP' ? 'Enviar propuesta al grupo' : 'Guardar hábito'}
              </Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  errorBar: {
    borderLeftWidth: 3,
    padding: 10,
    borderRadius: 4,
  },
  errorText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
  },
  field: { gap: 8 },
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
  scopeList: { gap: 8 },
  scopeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: 10,
    padding: 12,
  },
  scopeText: { flex: 1, gap: 2 },
  scopeTitle: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansSm,
  },
  scopeDesc: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 18,
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  hint: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
  },
  timeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  stepper: {
    flexDirection: 'row',
    gap: 6,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeDisplay: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotLg,
  },
  daysRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  dayText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  saveBtn: {
    marginTop: 6,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
});
