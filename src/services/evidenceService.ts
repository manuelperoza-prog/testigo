import { supabase } from '@/src/lib/supabase';
import { computeDelayMinutes } from '@/src/utils/dates';
import type { HabitLogRow, HabitScope } from '@/src/services/habitService';

export type ProofSource = 'live_camera' | 'recent_screenshot';

export interface FeedItem {
  log: HabitLogRow;
  habitTitle: string;
  authorName: string;
  groupName: string | null;
  signedPhotoUrl: string | null;
  validCount: number;
  rejectCount: number;
  myVote: 'VALID' | 'REJECT' | null;
  otherMembersCount: number;
  isMine: boolean;
}

export interface HabitChangeNotice {
  id: string;
  title: string;
  body: string;
  groupName: string | null;
  createdAt: string;
  isDelete: boolean;
}

export function buildStoragePath(params: {
  scope: HabitScope;
  userId: string;
  groupId: string | null;
  logId: string;
}): string {
  const { scope, userId, groupId, logId } = params;
  if (scope === 'PRIVATE') {
    return `private/${userId}/${logId}.webp`;
  }
  if (scope === 'GROUP' && groupId) {
    return `group/${groupId}/${userId}/${logId}.webp`;
  }
  return `personal/${userId}/${logId}.webp`;
}

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const clean = base64.replace(/^data:[^;]+;base64,/, '').replace(/[^A-Za-z0-9+/=]/g, '');
  const len = clean.length;
  let padding = 0;
  if (clean.endsWith('==')) padding = 2;
  else if (clean.endsWith('=')) padding = 1;

  const byteLength = (len * 3) / 4 - padding;
  const bytes = new Uint8Array(byteLength);
  let p = 0;

  for (let i = 0; i < len; i += 4) {
    const c1 = BASE64_CHARS.indexOf(clean[i]);
    const c2 = BASE64_CHARS.indexOf(clean[i + 1]);
    const c3 = clean[i + 2] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 2]);
    const c4 = clean[i + 3] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 3]);

    const triplet = (c1 << 18) | (c2 << 12) | (c3 << 6) | c4;
    if (p < byteLength) bytes[p++] = (triplet >> 16) & 0xff;
    if (p < byteLength) bytes[p++] = (triplet >> 8) & 0xff;
    if (p < byteLength) bytes[p++] = triplet & 0xff;
  }

  return bytes.buffer;
}

async function readUriAsArrayBuffer(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(uri);
  const blob = await response.blob();
  return await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('No se pudo leer la imagen en memoria.'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Error leyendo archivo.'));
    reader.readAsArrayBuffer(blob);
  });
}

export async function uploadProofAndCompleteLog(params: {
  log: HabitLogRow;
  habitScope: HabitScope;
  compressedUri: string;
  compressedBase64?: string;
  proofSource: ProofSource;
  capturedAtIso: string;
  caption?: string;
}): Promise<HabitLogRow> {
  const {
    log,
    habitScope,
    compressedUri,
    compressedBase64,
    proofSource,
    capturedAtIso,
    caption,
  } = params;

  const storagePath = buildStoragePath({
    scope: habitScope,
    userId: log.user_id,
    groupId: log.group_id,
    logId: log.id,
  });

  // React Native Blob lacks .arrayBuffer(); decode ImageManipulator base64 directly
  // or fall back to FileReader.readAsArrayBuffer.
  const arrayBuffer = compressedBase64
    ? base64ToArrayBuffer(compressedBase64)
    : await readUriAsArrayBuffer(compressedUri);

  const { error: uploadError } = await supabase.storage
    .from('habit-proofs')
    .upload(storagePath, arrayBuffer, {
      contentType: 'image/webp',
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Error al subir evidencia: ${uploadError.message}`);
  }

  const now = new Date();
  const delayMinutes = computeDelayMinutes(log.scheduled_at, now);
  const votingExpiresAt =
    habitScope === 'PRIVATE'
      ? null
      : new Date(now.getTime() + 12 * 60 * 60 * 1000).toISOString();

  const { data, error: updateError } = await supabase
    .from('habit_logs')
    .update({
      status: 'COMPLETED',
      completed_at: now.toISOString(),
      voting_expires_at: votingExpiresAt,
      delay_minutes: delayMinutes,
      photo_path: storagePath,
      photo_captured_at: capturedAtIso,
      proof_source: proofSource,
      caption: caption?.trim() ? caption.trim() : null,
    })
    .eq('id', log.id)
    .select()
    .single();

  if (updateError) {
    throw new Error(`Evidencia subida pero falló actualizar el estado: ${updateError.message}`);
  }

  return data;
}

export async function fetchPhotosFeed(userId: string): Promise<FeedItem[]> {
  const { data: logs, error: logsErr } = await supabase
    .from('habit_logs')
    .select('*')
    .eq('status', 'COMPLETED')
    .order('created_at', { ascending: false })
    .limit(40);

  if (logsErr) throw logsErr;
  if (!logs || logs.length === 0) return [];

  const habitIds = Array.from(new Set(logs.map((l) => l.habit_id)));
  const authorIds = Array.from(new Set(logs.map((l) => l.user_id)));
  const groupIds = Array.from(
    new Set(logs.map((l) => l.group_id).filter(Boolean) as string[])
  );
  const logIds = logs.map((l) => l.id);

  const [habitsRes, profilesRes, groupsRes, votesRes, membersRes] = await Promise.all([
    supabase.from('habits').select('id, title').in('id', habitIds),
    supabase.from('profiles').select('id, display_name').in('id', authorIds),
    groupIds.length > 0
      ? supabase.from('groups').select('id, name').in('id', groupIds)
      : Promise.resolve({ data: [] as { id: string; name: string }[], error: null }),
    supabase.from('evidence_votes').select('*').in('log_id', logIds),
    groupIds.length > 0
      ? supabase.from('group_members').select('group_id, user_id').in('group_id', groupIds)
      : Promise.resolve({ data: [] as { group_id: string; user_id: string }[], error: null }),
  ]);

  const habitTitleMap = new Map((habitsRes.data ?? []).map((h) => [h.id, h.title]));
  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p.display_name]));
  const groupNameMap = new Map((groupsRes.data ?? []).map((g) => [g.id, g.name]));

  // Signed URLs for private storage bucket (1 hour TTL)
  const paths = logs.map((l) => l.photo_path).filter(Boolean) as string[];
  const signedMap = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signedList } = await supabase.storage
      .from('habit-proofs')
      .createSignedUrls(paths, 3600);
    for (const entry of signedList ?? []) {
      if (entry.path && entry.signedUrl) {
        signedMap.set(entry.path, entry.signedUrl);
      }
    }
  }

  // Fallback peer count for PERSONAL habits without group_id
  const { data: myPeers } = await supabase
    .from('group_members')
    .select('user_id');
  const globalPeerCount = Math.max(
    1,
    new Set((myPeers ?? []).map((p) => p.user_id).filter((id) => id !== userId)).size
  );

  return logs.map((log) => {
    const logVotes = (votesRes.data ?? []).filter((v) => v.log_id === log.id);
    const validCount = logVotes.filter((v) => v.vote === 'VALID').length;
    const rejectCount = logVotes.filter((v) => v.vote === 'REJECT').length;
    const myVoteRow = logVotes.find((v) => v.voter_id === userId);

    const groupMemberCount = log.group_id
      ? (membersRes.data ?? []).filter((m) => m.group_id === log.group_id).length
      : globalPeerCount + 1;
    const otherMembersCount =
      log.habit_scope === 'PRIVATE' ? 0 : Math.max(1, groupMemberCount - 1);

    return {
      log,
      habitTitle: habitTitleMap.get(log.habit_id) ?? 'Hábito',
      authorName: log.user_id === userId ? 'Tú' : (profileMap.get(log.user_id) ?? 'Miembro'),
      groupName: log.group_id ? (groupNameMap.get(log.group_id) ?? 'Grupo') : null,
      signedPhotoUrl: log.photo_path ? (signedMap.get(log.photo_path) ?? null) : null,
      validCount,
      rejectCount,
      myVote: (myVoteRow?.vote as 'VALID' | 'REJECT') ?? null,
      otherMembersCount,
      isMine: log.user_id === userId,
    };
  });
}

export async function castEvidenceVote(logId: string, vote: 'VALID' | 'REJECT') {
  const { data, error } = await supabase.functions.invoke('cast-evidence-vote', {
    body: { log_id: logId, vote },
  });
  if (error) throw new Error(error.message || 'No se pudo registrar tu voto.');
  if (data?.error) throw new Error(data.message || data.error);
  return data;
}

export async function fetchHabitChangeNotices(
  userId: string
): Promise<HabitChangeNotice[]> {
  const { data: rows, error } = await supabase
    .from('notifications')
    .select('id, title, body, group_id, created_at')
    .eq('user_id', userId)
    .eq('kind', 'HABIT_CHANGE')
    .order('created_at', { ascending: false })
    .limit(20);

  if (error || !rows || rows.length === 0) return [];

  const groupIds = Array.from(
    new Set(rows.map((r) => r.group_id).filter(Boolean) as string[])
  );
  let groupMap = new Map<string, string>();
  if (groupIds.length > 0) {
    const { data: groups } = await supabase
      .from('groups')
      .select('id, name')
      .in('id', groupIds);
    groupMap = new Map((groups ?? []).map((g) => [g.id, g.name]));
  }

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    body: r.body,
    groupName: r.group_id ? (groupMap.get(r.group_id) ?? 'Grupo') : null,
    createdAt: r.created_at,
    isDelete: r.title.includes(' eliminó: '),
  }));
}
