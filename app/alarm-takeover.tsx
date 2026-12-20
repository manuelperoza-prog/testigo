import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle, Camera, Clock } from 'lucide-react-native';
import {
  cancelAlarmForLog,
  snoozeHabitLog,
} from '@/src/services/alarmSyncService';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

export default function AlarmTakeoverScreen() {
  const p = usePalette();
  const router = useRouter();
  const params = useLocalSearchParams<{
    logId?: string;
    title?: string;
    groupName?: string;
    alreadySnoozed?: string;
  }>();

  const logId = params.logId ?? '';
  const habitTitle = params.title ?? 'Hábito pendiente';
  const groupName = params.groupName ?? 'Testigo';
  const alreadySnoozed = params.alreadySnoozed === 'true';

  const [secondsElapsed, setSecondsElapsed] = useState(120 * 60);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setSecondsElapsed((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const hh = String(Math.floor(secondsElapsed / 3600)).padStart(2, '0');
  const mm = String(Math.floor((secondsElapsed % 3600) / 60)).padStart(2, '0');
  const ss = String(secondsElapsed % 60).padStart(2, '0');

  async function handleUploadNow() {
    if (logId) {
      await cancelAlarmForLog(logId);
    }
    router.replace('/(tabs)');
  }

  async function handleSnooze() {
    if (alreadySnoozed) return;
    if (!logId) {
      Alert.alert(
        'Simulación',
        'En un hábito real esto extiende el límite a T+150 min y envía notificación push FCM al grupo.'
      );
      router.back();
      return;
    }

    setBusy(true);
    try {
      await snoozeHabitLog(logId);
      Alert.alert(
        'Aplazado +30 min',
        'Tu límite se extendió a T+150 min y tu grupo fue notificado. Esta es tu última advertencia.'
      );
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert(
        'No se pudo aplazar',
        err instanceof Error
          ? err.message
          : 'Solo disponible una vez al día en Fase 5 (Edge Function snooze-habit-log).'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView
      style={[
        styles.safe,
        { backgroundColor: p.bgCanvas, borderColor: p.contrastBase },
      ]}
    >
      <View style={styles.container}>
        <View style={styles.topBlock}>
          <View style={[styles.tag, { backgroundColor: p.contrastSoft }]}>
            <AlertTriangle
              size={14}
              color={p.contrastBase}
              strokeWidth={ICON_STROKE}
            />
            <Text style={[styles.tagText, { color: p.contrastBase }]}>
              ALARMA INVASIVA · T+120 MIN
            </Text>
          </View>

          <Text style={[styles.clock, { color: p.contrastBase }]}>
            {hh}:{mm}:{ss}
          </Text>

          <Text style={[styles.title, { color: p.textPrimary }]}>
            {habitTitle}
          </Text>
          <Text style={[styles.sub, { color: p.textSecondary }]}>
            {groupName} · Si no subes evidencia ahora se publicará una tarjeta
            grande de FALLO y tu racha global volverá a 0.
          </Text>
        </View>

        <View
          style={[styles.actions, { borderTopColor: p.borderHairline }]}
        >
          <Pressable
            onPress={() => void handleUploadNow()}
            style={[styles.primaryBtn, { backgroundColor: p.contrastBase }]}
          >
            <Camera size={18} color={p.onContrast} strokeWidth={ICON_STROKE} />
            <Text style={[styles.primaryText, { color: p.onContrast }]}>
              Subir evidencia ahora
            </Text>
          </Pressable>

          <Pressable
            disabled={alreadySnoozed || busy}
            onPress={() => void handleSnooze()}
            style={[
              styles.snoozeBtn,
              {
                borderColor: p.borderStrong,
                opacity: alreadySnoozed || busy ? 0.45 : 1,
              },
            ]}
          >
            {busy ? (
              <ActivityIndicator color={p.textPrimary} />
            ) : (
              <>
                <Clock
                  size={16}
                  color={p.textPrimary}
                  strokeWidth={ICON_STROKE}
                />
                <Text style={[styles.snoozeText, { color: p.textPrimary }]}>
                  {alreadySnoozed
                    ? 'Aplazamiento de hoy ya usado'
                    : 'Aplazar (+30 min — Última advertencia)'}
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    borderWidth: 2,
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 32,
    justifyContent: 'space-between',
  },
  topBlock: {
    gap: 14,
    marginTop: 28,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  tagText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.9,
  },
  clock: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotLg,
    letterSpacing: 2,
    marginTop: 12,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansLg,
    letterSpacing: -0.5,
  },
  sub: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansMd,
    lineHeight: 22,
  },
  actions: {
    borderTopWidth: 1,
    paddingTop: 20,
    gap: 12,
  },
  primaryBtn: {
    borderRadius: 10,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryText: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
  },
  snoozeBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  snoozeText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
});
