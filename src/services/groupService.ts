import { supabase } from '@/src/lib/supabase';
import { generateInviteCode } from '@/src/utils/dates';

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
