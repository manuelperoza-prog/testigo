import React, { useCallback, useState } from 'react';
import {
  Alert,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BellRing, ShieldCheck } from 'lucide-react-native';
import {
  checkNativePermissions,
  isNativeAlarmAvailable,
  requestBatteryExemption,
  requestExactAlarmPermission,
  requestFullScreenIntentPermission,
  requestNotificationSettings,
  requestOverlayPermission,
  triggerTestFullScreenAlarm,
  triggerTestNotification,
  type NativePermissionStatus,
} from '@/modules/invasive-alarm/src';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

export default function PermissionsOnboardingScreen() {
  const p = usePalette();
  const router = useRouter();
  const [status, setStatus] = useState<NativePermissionStatus>({
    notifications: false,
    exactAlarms: false,
    fullScreenIntent: false,
    overlay: false,
    ignoringBatteryOptimizations: false,
  });

  const refresh = useCallback(async () => {
    const next = await checkNativePermissions();
    setStatus(next);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  async function requestNotifications() {
    if (Platform.OS === 'android') {
      if (Number(Platform.Version) >= 33 && PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS) {
        const res = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        if (res !== PermissionsAndroid.RESULTS.GRANTED) {
          await requestNotificationSettings();
        }
      } else {
        await requestNotificationSettings();
      }
    }
    await refresh();
  }

  async function handleTestNotification() {
    const ok = await triggerTestNotification();
    if (!ok) {
      Alert.alert(
        'Permiso requerido',
        'Activa primero el permiso de Notificaciones arriba para poder recibir avisos.'
      );
    }
  }

  async function handleTestFullScreenAlarm() {
    const perms = await checkNativePermissions();
    if (!perms.notifications) {
      Alert.alert(
        'Activa Notificaciones primero',
        'Sin el permiso de Notificaciones Android bloquea la alarma T+120 min.'
      );
      return;
    }
    await triggerTestFullScreenAlarm();
    Alert.alert(
      'Prueba programada (3s)',
      'En 3 segundos sonará la alarma y se abrirá en pantalla completa (puedes bloquear o salir de la app para probarlo).'
    );
  }

  const items: {
    key: keyof NativePermissionStatus;
    name: string;
    desc: string;
    onRequest: () => Promise<void>;
  }[] = [
    {
      key: 'notifications',
      name: 'Notificaciones',
      desc: 'Recordatorios T-15 hasta T+90 min',
      onRequest: requestNotifications,
    },
    {
      key: 'exactAlarms',
      name: 'Alarmas exactas',
      desc:
        Platform.OS === 'ios'
          ? 'AlarmKit / notificaciones críticas'
          : 'SCHEDULE_EXACT_ALARM / setAlarmClock',
      onRequest: async () => {
        await requestExactAlarmPermission();
        await refresh();
      },
    },
    {
      key: 'fullScreenIntent',
      name: 'Pantalla completa',
      desc: 'USE_FULL_SCREEN_INTENT en T+120 min',
      onRequest: async () => {
        await requestFullScreenIntentPermission();
        await refresh();
      },
    },
    {
      key: 'overlay',
      name: 'Mostrar sobre otras apps',
      desc: 'SYSTEM_ALERT_WINDOW con pantalla desbloqueada',
      onRequest: async () => {
        await requestOverlayPermission();
        await refresh();
      },
    },
    {
      key: 'ignoringBatteryOptimizations',
      name: 'Exención de batería',
      desc: 'Evita que Xiaomi/Samsung/Oppo maten alarmas',
      onRequest: async () => {
        await requestBatteryExemption();
        await refresh();
      },
    },
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.iconRow}>
            <ShieldCheck size={20} color={p.accent} strokeWidth={ICON_STROKE} />
            <Text style={[styles.eyebrow, { color: p.textMuted }]}>
              {isNativeAlarmAvailable
                ? 'ALARMAS NATIVAS ACTIVAS'
                : 'CONFIGURACIÓN DE DISPOSITIVO'}
            </Text>
          </View>
          <Text style={[styles.title, { color: p.textPrimary }]}>
            Permisos críticos
          </Text>
          <Text style={[styles.subtitle, { color: p.textSecondary }]}>
            Concede cada permiso para asegurar que las alarmas locales en T+120
            min se abran incluso con la pantalla bloqueada.
          </Text>
        </View>

        <View style={styles.list}>
          {items.map((item) => {
            const granted = status[item.key];
            return (
              <View
                key={item.key}
                style={[styles.row, { borderBottomColor: p.borderHairline }]}
              >
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: p.textPrimary }]}>
                    {item.name}
                  </Text>
                  <Text style={[styles.rowDesc, { color: p.textSecondary }]}>
                    {item.desc}
                  </Text>
                </View>

                <Pressable
                  onPress={() => void item.onRequest()}
                  style={[
                    styles.badge,
                    {
                      backgroundColor: granted ? p.accentSoft : p.contrastSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      { color: granted ? p.accent : p.contrastBase },
                    ]}
                  >
                    {granted ? 'ACTIVO' : 'ACTIVAR'}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>

        {Platform.OS === 'android' && isNativeAlarmAvailable ? (
          <View style={styles.testRow}>
            <Pressable
              onPress={() => void handleTestNotification()}
              style={[styles.testBtn, { borderColor: p.borderStrong, backgroundColor: p.bgElevated }]}
            >
              <BellRing size={14} color={p.accent} strokeWidth={ICON_STROKE} />
              <Text style={[styles.testBtnText, { color: p.textPrimary }]}>
                Probar notificación
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleTestFullScreenAlarm()}
              style={[styles.testBtn, { borderColor: p.contrastBase, backgroundColor: p.contrastSoft }]}
            >
              <BellRing size={14} color={p.contrastBase} strokeWidth={ICON_STROKE} />
              <Text style={[styles.testBtnText, { color: p.contrastBase }]}>
                Probar alarma (3s)
              </Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          onPress={() => router.replace('/(tabs)')}
          style={[styles.cta, { backgroundColor: p.accent }]}
        >
          <Text style={[styles.ctaText, { color: p.onAccent }]}>
            Continuar a Testigo
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },
  header: {
    paddingBottom: 18,
    borderBottomWidth: 1,
    gap: 8,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
  list: {
    marginTop: 8,
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 12,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
  rowDesc: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  badgeText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  testRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  testBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  testBtnText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  cta: {
    marginTop: 14,
    borderRadius: 8,
    paddingVertical: 13,
    alignItems: 'center',
  },
  ctaText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
});
