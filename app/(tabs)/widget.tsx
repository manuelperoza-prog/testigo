import React, { useCallback, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { syncTodayAlarmsAndWidget } from '@/src/services/alarmSyncService';
import {
  fetchMyGroupsAndFriends,
  type GroupWithMembers,
} from '@/src/services/groupService';
import {
  fetchTodayDashboard,
  type TodayHabitItem,
} from '@/src/services/habitService';
import { useAppStore } from '@/src/store/useAppStore';
import { usePalette } from '@/src/theme/usePalette';
import { ALABASTER_PALETTE, OBSIDIAN_PALETTE, TYPO } from '@/src/theme/tokens';
import { computeDelayMinutes } from '@/src/utils/dates';

export default function WidgetScreen() {
  const p = usePalette();
  const session = useAppStore((s) => s.session);

  const [darkWidget, setDarkWidget] = useState(p.mode === 'dark');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');
  const [groups, setGroups] = useState<GroupWithMembers[]>([]);
  const [items, setItems] = useState<TodayHabitItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!session?.user) return;
      let active = true;
      fetchMyGroupsAndFriends(session.user.id).then(async ({ groups: myGroups }) => {
        if (!active) return;
        setGroups(myGroups);
        const nameMap = new Map(myGroups.map((g) => [g.id, g.name]));
        const dash = await fetchTodayDashboard(session.user.id, nameMap);
        if (active) setItems(dash.todayItems);
      });
      return () => {
        active = false;
      };
    }, [session?.user])
  );

  const scoped =
    selectedGroupId === 'all'
      ? items
      : items.filter((it) => it.habit.group_id === selectedGroupId);

  const total = scoped.length;
  const done = scoped.filter((i) => i.log?.status === 'COMPLETED').length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const overdueItems = scoped.filter(
    (i) =>
      i.log &&
      (i.log.status === 'SNOOZED' ||
        (i.log.status === 'PENDING' && computeDelayMinutes(i.log.scheduled_at) > 0))
  );
  const urgent =
    overdueItems[0] ?? scoped.find((i) => i.log?.status === 'PENDING') ?? scoped[0];
  const selectedGroupName =
    selectedGroupId === 'all'
      ? 'TODOS'
      : (groups.find((g) => g.id === selectedGroupId)?.name ?? 'GRUPO').toUpperCase();

  const w = darkWidget ? OBSIDIAN_PALETTE : ALABASTER_PALETTE;

  async function handlePinWidget() {
    await syncTodayAlarmsAndWidget({
      items: scoped,
      widgetGroupLabel: `TESTIGO · ${selectedGroupName}`,
      widgetDarkMode: darkWidget,
    });
    Alert.alert(
      'Widget actualizado',
      `Se sincronizó "${selectedGroupName}" con el widget nativo de Android (AppWidget) e iOS (WidgetKit).`
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
          <Text style={[styles.eyebrow, { color: p.textMuted }]}>
            ANDROID WIDGET · IOS WIDGETKIT
          </Text>
          <Text style={[styles.title, { color: p.textPrimary }]}>Widget</Text>
        </View>

        <View
          style={[
            styles.stage,
            { backgroundColor: p.bgElevated, borderColor: p.borderHairline },
          ]}
        >
          <View
            style={[
              styles.widgetCard,
              { backgroundColor: w.bgCanvas, borderColor: w.borderStrong },
            ]}
          >
            <View style={styles.wTop}>
              <Text style={[styles.eyebrow, { color: w.textSecondary }]}>
                TESTIGO · {selectedGroupName}
              </Text>
              <View
                style={[
                  styles.wBadge,
                  {
                    backgroundColor:
                      overdueItems.length > 0 ? w.contrastSoft : w.accentSoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.eyebrow,
                    {
                      color:
                        overdueItems.length > 0 ? w.contrastBase : w.accent,
                    },
                  ]}
                >
                  {overdueItems.length > 0
                    ? `${overdueItems.length} ATRASADO`
                    : 'AL DÍA'}
                </Text>
              </View>
            </View>

            <View style={styles.wMain}>
              <View>
                <Text style={[styles.wPct, { color: w.accent }]}>{pct}%</Text>
                <Text style={[styles.eyebrow, { color: w.textMuted }]}>
                  {done} / {total} HECHOS
                </Text>
              </View>
              <View style={styles.wNext}>
                <Text
                  style={[styles.wNextTitle, { color: w.textPrimary }]}
                  numberOfLines={1}
                >
                  {urgent ? urgent.habit.title : 'Sin pendientes'}
                </Text>
                <Text
                  style={[
                    styles.eyebrow,
                    {
                      color:
                        urgent && overdueItems.includes(urgent)
                          ? w.contrastBase
                          : w.textSecondary,
                    },
                  ]}
                >
                  {urgent?.log
                    ? overdueItems.includes(urgent)
                      ? `T+${computeDelayMinutes(urgent.log.scheduled_at)} MIN`
                      : urgent.habit.scheduled_time.slice(0, 5)
                    : 'OK'}
                </Text>
              </View>
            </View>

            <View style={[styles.wBar, { backgroundColor: w.accentSoft }]}>
              <View
                style={[
                  styles.wBarFill,
                  { backgroundColor: w.accent, width: `${pct}%` },
                ]}
              />
            </View>
          </View>
        </View>

        <View style={[styles.section, { borderBottomColor: p.borderHairline }]}>
          <Text style={[styles.eyebrow, { color: p.textMuted }]}>
            GRUPO MOSTRADO EN EL WIDGET
          </Text>
          <View style={styles.pillRow}>
            <Pressable
              onPress={() => setSelectedGroupId('all')}
              style={[
                styles.pill,
                {
                  backgroundColor:
                    selectedGroupId === 'all' ? p.accent : 'transparent',
                  borderColor:
                    selectedGroupId === 'all' ? p.accent : p.borderHairline,
                },
              ]}
            >
              <Text
                style={[
                  styles.eyebrow,
                  {
                    color:
                      selectedGroupId === 'all' ? p.onAccent : p.textSecondary,
                  },
                ]}
              >
                TODOS
              </Text>
            </Pressable>

            {groups.map((g) => {
              const active = selectedGroupId === g.id;
              return (
                <Pressable
                  key={g.id}
                  onPress={() => setSelectedGroupId(g.id)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: active ? p.accent : 'transparent',
                      borderColor: active ? p.accent : p.borderHairline,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.eyebrow,
                      { color: active ? p.onAccent : p.textSecondary },
                    ]}
                  >
                    {g.name.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={[styles.row, { borderBottomColor: p.borderHairline }]}>
          <View style={styles.rowText}>
            <Text style={[styles.rowTitle, { color: p.textPrimary }]}>
              Superficie Obsidian en widget
            </Text>
            <Text style={[styles.rowSub, { color: p.textSecondary }]}>
              Alterna el fondo nativo entre oscuro y claro
            </Text>
          </View>
          <Switch
            value={darkWidget}
            onValueChange={setDarkWidget}
            trackColor={{ false: p.borderStrong, true: p.accent }}
            thumbColor={p.onAccent}
          />
        </View>

        <Pressable
          style={[styles.cta, { backgroundColor: p.accent }]}
          onPress={() => void handlePinWidget()}
        >
          <Text style={[styles.ctaText, { color: p.onAccent }]}>
            Fijar y sincronizar widget
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 28 },
  header: {
    paddingTop: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    gap: 4,
  },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.8,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansLg,
    letterSpacing: -0.5,
  },
  stage: {
    marginTop: 18,
    padding: 18,
    borderWidth: 1,
    borderRadius: 14,
  },
  widgetCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  wTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  wBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  wMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  wPct: {
    fontFamily: TYPO.family.dot,
    fontSize: TYPO.size.dotLg,
  },
  wNext: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 4,
  },
  wNextTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
  wBar: {
    height: 4,
    borderRadius: 99,
    overflow: 'hidden',
  },
  wBarFill: { height: '100%' },
  section: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    gap: 10,
  },
  pillRow: {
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
  row: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
  rowSub: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
  },
  cta: {
    marginTop: 18,
    borderRadius: 8,
    paddingVertical: 13,
    alignItems: 'center',
  },
  ctaText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansMd,
  },
});
