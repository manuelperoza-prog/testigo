import { supabase } from '@/src/lib/supabase';
import type { TodayHabitItem } from '@/src/services/habitService';
import { computeDelayMinutes } from '@/src/utils/dates';
import {
  cancelHabitChain,
  dismissActiveAlarm,
  scheduleHabitChain,
  updateWidgetData,
  type WidgetSnapshot,
} from '@/modules/invasive-alarm/src';

export async function syncTodayAlarmsAndWidget(params: {
  items: TodayHabitItem[];
  widgetGroupLabel?: string;
  widgetDarkMode?: boolean;
  soundEnabled?: boolean;
}) {
  const {
    items,
    widgetGroupLabel = 'TESTIGO · TODOS',
    widgetDarkMode = true,
    soundEnabled = true,
  } = params;

  // 1. Schedule pending/snoozed chains; cancel completed/failed chains (never block widget sync)
  await Promise.all(
    items.map(async (it) => {
      if (!it.log) return;
      try {
        if (it.log.status === 'PENDING' || it.log.status === 'SNOOZED') {
          await scheduleHabitChain({
            logId: it.log.id,
            habitId: it.habit.id,
            title: it.habit.title,
            groupName: it.groupName ?? (it.habit.habit_scope === 'PRIVATE' ? 'Privado' : 'Personal'),
            scheduledAtEpochMs: new Date(it.log.scheduled_at).getTime(),
            deadlineAtEpochMs: new Date(it.log.deadline_at).getTime(),
            soundEnabled,
            alreadySnoozed: it.log.status === 'SNOOZED',
          });
        } else {
          await cancelHabitChain(it.log.id);
        }
      } catch (err) {
        console.warn('Error syncing alarm chain for log', it.log.id, err);
      }
    })
  );

  // 2. Push fresh snapshot to Android AppWidget / iOS WidgetKit
  const total = items.length;
  const done = items.filter((i) => i.log?.status === 'COMPLETED').length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const overdueItems = items.filter(
    (i) =>
      i.log &&
      (i.log.status === 'SNOOZED' ||
        (i.log.status === 'PENDING' && computeDelayMinutes(i.log.scheduled_at) > 0))
  );
  const urgent =
    overdueItems[0] ?? items.find((i) => i.log?.status === 'PENDING') ?? items[0];
  const urgentOverdue = Boolean(urgent && overdueItems.includes(urgent));

  const snapshot: WidgetSnapshot = {
    label: widgetGroupLabel,
    done,
    total,
    pct,
    overdueCount: overdueItems.length,
    nextTitle: urgent ? urgent.habit.title : 'Sin pendientes',
    nextMeta: urgent?.log
      ? urgentOverdue
        ? `T+${computeDelayMinutes(urgent.log.scheduled_at)} MIN`
        : urgent.habit.scheduled_time.slice(0, 5)
      : 'OK',
    nextOverdue: urgentOverdue,
    darkMode: widgetDarkMode,
    updatedAtIso: new Date().toISOString(),
  };

  await updateWidgetData(snapshot);
  return snapshot;
}

export async function cancelAlarmForLog(logId: string) {
  await cancelHabitChain(logId);
  await dismissActiveAlarm();
}

export async function snoozeHabitLog(logId: string) {
  const { data, error } = await supabase.functions.invoke('snooze-habit-log', {
    body: { log_id: logId },
  });
  if (error) throw new Error(error.message || 'No se pudo aplazar el hábito.');
  if (data?.error) throw new Error(data.message || data.error);
  await dismissActiveAlarm();
  return data;
}
