import { supabase } from '@/src/lib/supabase';
import {
  formatShortTime,
  generateInviteCode,
  getLocalDateString,
  getTodayWeekday,
} from '@/src/utils/dates';

export interface GroupMemberProfile {
  user_id: string;
  role: string;
  display_name: string;
  email: string;
  current_streak: number;
}

export interface GroupWithMembers {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  created_at: string;
  members: GroupMemberProfile[];
}

export interface FriendSummary {
  user_id: string;
  display_name: string;
  current_streak: number;
  sharedGroupsCount: number;
}

export interface FriendNextHabit {
  habitId: string;
  title: string;
  scheduledTime: string;
  dayLabel: string;
  habitScope: 'PERSONAL' | 'GROUP';
  groupName: string | null;
  isPendingToday: boolean;
}

export async function fetchMyGroupsAndFriends(userId: string): Promise<{
  groups: GroupWithMembers[];
  friends: FriendSummary[];
}> {
  const { data: myMemberships, error: memErr } = await supabase
    .from('group_members')
    .select('group_id')
    .eq('user_id', userId);

  if (memErr) throw memErr;
  const groupIds = (myMemberships ?? []).map((m) => m.group_id);
  if (groupIds.length === 0) return { groups: [], friends: [] };

  const [{ data: groupRows, error: gErr }, { data: allMembers, error: amErr }] =
    await Promise.all([
      supabase
        .from('groups')
        .select('id, name, invite_code, created_by, created_at')
        .in('id', groupIds)
        .order('created_at', { ascending: true }),
      supabase
        .from('group_members')
        .select('group_id, user_id, role')
        .in('group_id', groupIds),
    ]);

  if (gErr) throw gErr;
  if (amErr) throw amErr;

  const memberUserIds = Array.from(
    new Set((allMembers ?? []).map((m) => m.user_id))
  );

  const { data: profiles, error: pErr } = await supabase
    .from('profiles')
    .select('id, display_name, email, current_streak')
    .in('id', memberUserIds);

  if (pErr) throw pErr;
  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  const groups: GroupWithMembers[] = (groupRows ?? []).map((g) => {
    const members: GroupMemberProfile[] = (allMembers ?? [])
      .filter((m) => m.group_id === g.id)
      .map((m) => {
        const prof = profileMap.get(m.user_id);
        return {
          user_id: m.user_id,
          role: m.role,
          display_name: prof?.display_name ?? 'Miembro',
          email: prof?.email ?? '',
          current_streak: prof?.current_streak ?? 0,
        };
      });
    return { ...g, members };
  });

  const friendMap = new Map<string, FriendSummary>();
  for (const g of groups) {
    for (const m of g.members) {
      if (m.user_id === userId) continue;
      const existing = friendMap.get(m.user_id);
      if (existing) {
        existing.sharedGroupsCount += 1;
      } else {
        friendMap.set(m.user_id, {
          user_id: m.user_id,
          display_name: m.display_name,
          current_streak: m.current_streak,
          sharedGroupsCount: 1,
        });
      }
    }
  }

  return {
    groups,
    friends: Array.from(friendMap.values()),
  };
}

export async function createGroup(name: string, userId: string) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Escribe un nombre para el grupo.');

  // Retry once on invite_code collision
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateInviteCode();
    const { data, error } = await supabase
      .from('groups')
      .insert({
        name: trimmed,
        invite_code: code,
        created_by: userId,
      })
      .select()
      .single();

    if (!error && data) return data;
    if (error && error.message.includes('invite_code')) {
      lastError = new Error(error.message);
      continue;
    }
    throw new Error(error?.message ?? 'No se pudo crear el grupo.');
  }
  throw lastError ?? new Error('No se pudo generar un código único.');
}

export async function joinGroupByCode(rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  if (!code) throw new Error('Ingresa un código de invitación.');

  const { data, error } = await supabase.functions.invoke('join-group-by-code', {
    body: { invite_code: code },
  });

  if (error) {
    throw new Error(error.message || 'No se pudo unir al grupo.');
  }
  if (data?.error) {
    throw new Error(data.message || data.error);
  }
  return data.group;
}

export async function leaveGroup(groupId: string, userId: string) {
  const { error } = await supabase
    .from('group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('user_id', userId);

  if (error) throw new Error(error.message);
}

const WEEKDAY_LABELS = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];

export async function fetchFriendNextHabit(
  friendUserId: string,
  myGroups: GroupWithMembers[]
): Promise<FriendNextHabit | null> {
  const sharedGroupIds = myGroups
    .filter((g) => g.members.some((m) => m.user_id === friendUserId))
    .map((g) => g.id);
  const groupNameMap = new Map(myGroups.map((g) => [g.id, g.name]));

  const todayStr = getLocalDateString();
  const [habitsRes, logsRes] = await Promise.all([
    supabase
      .from('habits')
      .select('id, owner_id, group_id, habit_scope, title, scheduled_time, days_of_week')
      .eq('active', true)
      .eq('approval_status', 'ACTIVE')
      .in('habit_scope', ['PERSONAL', 'GROUP'])
      .order('scheduled_time', { ascending: true }),
    supabase
      .from('habit_logs')
      .select('habit_id, status')
      .eq('user_id', friendUserId)
      .eq('log_date', todayStr),
  ]);

  if (habitsRes.error) throw new Error(habitsRes.error.message);

  const visibleHabits = (habitsRes.data ?? []).filter((h) => {
    if (h.habit_scope === 'PERSONAL') return h.owner_id === friendUserId;
    if (h.habit_scope === 'GROUP') {
      return h.group_id !== null && sharedGroupIds.includes(h.group_id);
    }
    return false;
  });

  if (visibleHabits.length === 0) return null;

  const todayStatusByHabit = new Map(
    (logsRes.data ?? []).map((l) => [l.habit_id, l.status])
  );

  const now = new Date();
  const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
  const todayWeekday = getTodayWeekday(now);

  for (let offset = 0; offset < 7; offset++) {
    const weekday = (todayWeekday + offset) % 7;
    const candidates = visibleHabits.filter((h) => {
      if (!h.days_of_week.includes(weekday)) return false;
      if (offset === 0) {
        const st = todayStatusByHabit.get(h.id);
        if (st === 'COMPLETED' || st === 'FAILED') return false;
        if (st === 'PENDING' || st === 'SNOOZED') return true;
        return formatShortTime(h.scheduled_time) >= nowHHMM;
      }
      return true;
    });

    if (candidates.length > 0) {
      const next = candidates[0];
      const dayLabel =
        offset === 0
          ? 'HOY'
          : offset === 1
          ? 'MAÑANA'
          : WEEKDAY_LABELS[weekday] ?? '';
      return {
        habitId: next.id,
        title: next.title,
        scheduledTime: formatShortTime(next.scheduled_time),
        dayLabel,
        habitScope: next.habit_scope as 'PERSONAL' | 'GROUP',
        groupName: next.group_id ? (groupNameMap.get(next.group_id) ?? 'Grupo') : null,
        isPendingToday: offset === 0,
      };
    }
  }

  return null;
}
