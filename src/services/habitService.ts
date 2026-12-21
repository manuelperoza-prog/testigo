import { supabase } from '@/src/lib/supabase';
import type { Tables } from '@/src/types/database';
import {
  buildScheduledAndDeadlineIso,
  getLast56Dates,
  getLocalDateString,
  getTodayWeekday,
} from '@/src/utils/dates';

export type HabitScope = 'PRIVATE' | 'PERSONAL' | 'GROUP';
export type HabitRow = Tables<'habits'>;
export type HabitLogRow = Tables<'habit_logs'>;
export type NotificationRow = Tables<'notifications'>;

export interface PendingProposal {
  habit: HabitRow;
  groupName: string;
  proposerName: string;
  approvedCount: number;
  totalMembers: number;
  myDecision: 'APPROVED' | 'REJECTED' | null;
  notificationId: string | null;
  dismissedFromHome: boolean;
}

export interface TodayHabitItem {
  habit: HabitRow;
  log: HabitLogRow | null;
  groupName: string | null;
}

export interface CreateHabitInput {
  ownerId: string;
  title: string;
  description?: string;
  habitScope: HabitScope;
  groupId: string | null;
  scheduledTime: string; // HH:MM
  daysOfWeek: number[]; // 0=Dom..6=Sáb
}

export interface GroupMemberProgress {
  userId: string;
  displayName: string;
  completed: number;
  total: number;
  pct: number;
  hasFail: boolean;
}

export async function fetchTodayDashboard(userId: string, groupNameMap: Map<string, string>) {
  const todayStr = getLocalDateString();
  const weekday = getTodayWeekday();
  const last56 = getLast56Dates();

  const [habitsRes, notificationsRes, heatmapRes] = await Promise.all([
    supabase
      .from('habits')
      .select('*')
      .eq('active', true)
      .order('scheduled_time', { ascending: true }),
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(40),
    supabase
      .from('habit_logs')
      .select('log_date, status')
      .eq('user_id', userId)
      .gte('log_date', last56[0])
      .lte('log_date', last56[55]),
  ]);

  if (habitsRes.error) throw habitsRes.error;
  if (notificationsRes.error) throw notificationsRes.error;
  if (heatmapRes.error) throw heatmapRes.error;

  const allHabits = habitsRes.data ?? [];
  const notifications = notificationsRes.data ?? [];

  // Active habits that belong to THIS user to perform today
  const myTodayHabits = allHabits.filter((h) => {
    if (h.approval_status !== 'ACTIVE') return false;
    if (!h.days_of_week.includes(weekday)) return false;
    if (h.habit_scope === 'GROUP') return true;
    return h.owner_id === userId;
  });

  // Fetch today's logs for all visible group/personal/private habits
  const { data: todayLogs, error: logsErr } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('log_date', todayStr);

  if (logsErr) throw logsErr;
  let logs = todayLogs ?? [];

  // Ensure today's habit_logs exist immediately for the logged-in user (server pg_cron handles anti-evasion too)
  const existingKeySet = new Set(
    logs.filter((l) => l.user_id === userId).map((l) => l.habit_id)
  );
  const missingForToday = myTodayHabits.filter((h) => !existingKeySet.has(h.id));

  if (missingForToday.length > 0) {
    const inserts = missingForToday.map((h) => {
      const { scheduledAt, deadlineAt } = buildScheduledAndDeadlineIso(
        todayStr,
        h.scheduled_time
      );
      return {
        habit_id: h.id,
        user_id: userId,
        group_id: h.group_id,
        habit_scope: h.habit_scope,
        is_private: h.habit_scope === 'PRIVATE',
        log_date: todayStr,
        scheduled_at: scheduledAt,
        deadline_at: deadlineAt,
        status: 'PENDING',
      };
    });

    const { data: insertedLogs } = await supabase
      .from('habit_logs')
      .upsert(inserts, { onConflict: 'habit_id,user_id,log_date', ignoreDuplicates: true })
      .select('*');

    if (insertedLogs && insertedLogs.length > 0) {
      logs = [...logs, ...insertedLogs];
    }
  }

  const myLogByHabit = new Map(
    logs.filter((l) => l.user_id === userId).map((l) => [l.habit_id, l])
  );

  const todayItems: TodayHabitItem[] = myTodayHabits.map((h) => ({
    habit: h,
    log: myLogByHabit.get(h.id) ?? null,
    groupName: h.group_id ? (groupNameMap.get(h.group_id) ?? 'Grupo') : null,
  }));

  // Private habit count across ALL active private habits (for max 3 guard)
  const activePrivateCount = allHabits.filter(
    (h) => h.owner_id === userId && h.habit_scope === 'PRIVATE' && h.active
  ).length;

  // Pending GROUP proposals requiring unanimous approval
  const pendingHabits = allHabits.filter(
    (h) => h.habit_scope === 'GROUP' && h.approval_status === 'PENDING_APPROVAL'
  );

  let pendingProposals: PendingProposal[] = [];
  if (pendingHabits.length > 0) {
    const pendingIds = pendingHabits.map((h) => h.id);
    const pendingGroupIds = Array.from(
      new Set(pendingHabits.map((h) => h.group_id).filter(Boolean) as string[])
    );
    const proposerIds = Array.from(new Set(pendingHabits.map((h) => h.owner_id)));

    const [approvalsRes, membersRes, proposersRes] = await Promise.all([
      supabase.from('habit_approvals').select('*').in('habit_id', pendingIds),
      supabase.from('group_members').select('group_id, user_id').in('group_id', pendingGroupIds),
      supabase.from('profiles').select('id, display_name').in('id', proposerIds),
    ]);

    const proposerMap = new Map(
      (proposersRes.data ?? []).map((p) => [p.id, p.display_name])
    );

    pendingProposals = pendingHabits.map((h) => {
      const hApprovals = (approvalsRes.data ?? []).filter((a) => a.habit_id === h.id);
      const approvedCount = hApprovals.filter((a) => a.decision === 'APPROVED').length;
      const myApp = hApprovals.find((a) => a.user_id === userId);
      const totalMembers = (membersRes.data ?? []).filter(
        (m) => m.group_id === h.group_id
      ).length;
      const notif = notifications.find(
        (n) => n.kind === 'PROPOSAL' && n.habit_id === h.id
      );

      return {
        habit: h,
        groupName: h.group_id ? (groupNameMap.get(h.group_id) ?? 'Grupo') : 'Grupo',
        proposerName: proposerMap.get(h.owner_id) ?? 'Un miembro',
        approvedCount,
        totalMembers: Math.max(1, totalMembers),
        myDecision: (myApp?.decision as 'APPROVED' | 'REJECTED') ?? null,
        notificationId: notif?.id ?? null,
        dismissedFromHome: notif?.dismissed_from_home ?? false,
      };
    });
  }

  // Compute 56-day heatmap (0..3 strictly from user's own logs)
  const dayStats = new Map<string, { total: number; done: number }>();
  for (const row of heatmapRes.data ?? []) {
    const curr = dayStats.get(row.log_date) ?? { total: 0, done: 0 };
    curr.total += 1;
    if (row.status === 'COMPLETED') curr.done += 1;
    dayStats.set(row.log_date, curr);
  }
  const heatmapLevels = last56.map((d) => {
    const s = dayStats.get(d);
    if (!s || s.total === 0 || s.done === 0) return 0;
    const ratio = s.done / s.total;
    if (ratio >= 1) return 3;
    if (ratio >= 0.6) return 2;
    return 1;
  });

  // Group daily progress (only non-private visible logs)
  const nonPrivateLogs = logs.filter((l) => l.habit_scope !== 'PRIVATE');
  const memberTotals = new Map<string, { completed: number; total: number; hasFail: boolean }>();
  for (const l of nonPrivateLogs) {
    const curr = memberTotals.get(l.user_id) ?? { completed: 0, total: 0, hasFail: false };
    curr.total += 1;
    if (l.status === 'COMPLETED') curr.completed += 1;
    if (l.status === 'FAILED') curr.hasFail = true;
    memberTotals.set(l.user_id, curr);
  }

  return {
    todayItems,
    pendingProposals,
    notifications,
    activePrivateCount,
    heatmapLevels,
    memberTotals,
  };
}

export async function createHabit(input: CreateHabitInput): Promise<HabitRow> {
  const title = input.title.trim();
  if (!title) throw new Error('Escribe un nombre para el hábito.');
  if (input.daysOfWeek.length === 0) throw new Error('Selecciona al menos un día.');
  if (input.habitScope === 'GROUP' && !input.groupId) {
    throw new Error('Selecciona un grupo para enviar la propuesta.');
  }

  const normalizedTime =
    input.scheduledTime.length === 5 ? `${input.scheduledTime}:00` : input.scheduledTime;

  const { data, error } = await supabase
    .from('habits')
    .insert({
      owner_id: input.ownerId,
      title,
      description: input.description?.trim() || null,
      habit_scope: input.habitScope,
      is_private: input.habitScope === 'PRIVATE',
      group_id: input.habitScope === 'PRIVATE' ? null : input.groupId,
      scheduled_time: normalizedTime,
      days_of_week: input.daysOfWeek,
      approval_status: input.habitScope === 'GROUP' ? 'PENDING_APPROVAL' : 'ACTIVE',
      active: true,
    })
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function voteGroupProposal(
  habitId: string,
  decision: 'APPROVED' | 'REJECTED'
) {
  const { data, error } = await supabase.functions.invoke(
    'propose-or-approve-group-habit',
    {
      body: { habit_id: habitId, decision },
    }
  );
  if (error) throw new Error(error.message || 'No se pudo registrar tu decisión.');
  if (data?.error) throw new Error(data.message || data.error);
  return data;
}

export async function dismissNotificationFromHome(notificationId: string) {
  const { error } = await supabase
    .from('notifications')
    .update({ dismissed_from_home: true })
    .eq('id', notificationId);

  if (error) throw new Error(error.message);
}

export async function markAllNotificationsRead(userId: string) {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) throw new Error(error.message);
}

export async function fetchOwnedHabits(userId: string): Promise<HabitRow[]> {
  const { data, error } = await supabase
    .from('habits')
    .select('*')
    .eq('owner_id', userId)
    .order('active', { ascending: false })
    .order('scheduled_time', { ascending: true });

  if (error) throw new Error(error.message);
  return data ?? [];
}

export interface UpdateHabitInput {
  habitId: string;
  ownerId: string;
  title: string;
  description?: string;
  scheduledTime: string; // HH:MM
  daysOfWeek: number[];
  active: boolean;
}

export async function updateHabit(input: UpdateHabitInput): Promise<{
  habit: HabitRow;
  cancelledLogIds: string[];
}> {
  const title = input.title.trim();
  if (!title) throw new Error('Escribe un nombre para el hábito.');
  if (input.daysOfWeek.length === 0) throw new Error('Selecciona al menos un día.');

  const normalizedTime =
    input.scheduledTime.length === 5 ? `${input.scheduledTime}:00` : input.scheduledTime;

  const { data, error } = await supabase
    .from('habits')
    .update({
      title,
      description: input.description?.trim() || null,
      scheduled_time: normalizedTime,
      days_of_week: input.daysOfWeek,
      active: input.active,
    })
    .eq('id', input.habitId)
    .eq('owner_id', input.ownerId)
    .select()
    .single();

  if (error) throw new Error(error.message);

  const todayStr = getLocalDateString();
  const weekday = getTodayWeekday();
  const { data: todayLogs } = await supabase
    .from('habit_logs')
    .select('id, status')
    .eq('habit_id', input.habitId)
    .eq('user_id', input.ownerId)
    .eq('log_date', todayStr);

  const cancelledLogIds: string[] = [];
  const runsToday = input.active && input.daysOfWeek.includes(weekday);

  for (const log of todayLogs ?? []) {
    if (!runsToday) {
      cancelledLogIds.push(log.id);
    } else if (log.status === 'PENDING') {
      const { scheduledAt, deadlineAt } = buildScheduledAndDeadlineIso(todayStr, normalizedTime);
      await supabase
        .from('habit_logs')
        .update({ scheduled_at: scheduledAt, deadline_at: deadlineAt })
        .eq('id', log.id)
        .eq('user_id', input.ownerId);
    }
  }

  return { habit: data, cancelledLogIds };
}

export async function deleteHabit(
  habitId: string,
  ownerId: string
): Promise<string[]> {
  const todayStr = getLocalDateString();
  const { data: todayLogs } = await supabase
    .from('habit_logs')
    .select('id')
    .eq('habit_id', habitId)
    .eq('log_date', todayStr);

  const logIds = (todayLogs ?? []).map((l) => l.id);

  const { error } = await supabase
    .from('habits')
    .delete()
    .eq('id', habitId)
    .eq('owner_id', ownerId);

  if (error) throw new Error(error.message);
  return logIds;
}
