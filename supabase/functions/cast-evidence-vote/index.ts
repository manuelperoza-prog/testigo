import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return json(405, { error: 'METHOD_NOT_ALLOWED' });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json(401, { error: 'MISSING_AUTH_HEADER' });

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json(401, { error: 'UNAUTHORIZED' });
    const voterId = userData.user.id;

    const payload = await req.json().catch(() => null);
    const logId = typeof payload?.log_id === 'string' ? payload.log_id : '';
    const vote = payload?.vote;

    if (!logId || (vote !== 'VALID' && vote !== 'REJECT')) {
      return json(400, { error: 'INVALID_INPUT', message: 'log_id y vote (VALID|REJECT) requeridos.' });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: log, error: logErr } = await admin
      .from('habit_logs')
      .select('id, habit_id, user_id, group_id, habit_scope, status, voting_expires_at')
      .eq('id', logId)
      .maybeSingle();

    if (logErr || !log) {
      return json(404, { error: 'LOG_NOT_FOUND', message: 'Evidencia no encontrada.' });
    }
    if (log.habit_scope === 'PRIVATE') {
      return json(403, { error: 'PRIVATE_LOG', message: 'Los hábitos privados no admiten votación.' });
    }
    if (log.user_id === voterId) {
      return json(403, { error: 'SELF_VOTE_FORBIDDEN', message: 'No puedes votar tu propia evidencia.' });
    }
    if (log.status !== 'COMPLETED') {
      return json(409, { error: 'LOG_NOT_VOTABLE', message: 'Esta evidencia ya no está abierta a votación.' });
    }
    if (log.voting_expires_at && Date.now() > new Date(log.voting_expires_at).getTime()) {
      return json(409, { error: 'VOTING_EXPIRED', message: 'El plazo de votación de 12 horas ya cerró.' });
    }

    // Determine eligible peer voters (excluding owner)
    let eligiblePeerIds: string[] = [];
    if (log.group_id) {
      const { data: members } = await admin
        .from('group_members')
        .select('user_id')
        .eq('group_id', log.group_id);
      eligiblePeerIds = (members ?? []).map((m) => m.user_id).filter((id) => id !== log.user_id);
    } else {
      // PERSONAL habit with group_id = null: friends sharing at least one group with owner
      const { data: ownerGroups } = await admin
        .from('group_members')
        .select('group_id')
        .eq('user_id', log.user_id);
      const groupIds = (ownerGroups ?? []).map((g) => g.group_id);
      if (groupIds.length > 0) {
        const { data: peers } = await admin
          .from('group_members')
          .select('user_id')
          .in('group_id', groupIds);
        eligiblePeerIds = Array.from(
          new Set((peers ?? []).map((p) => p.user_id).filter((id) => id !== log.user_id))
        );
      }
    }

    if (!eligiblePeerIds.includes(voterId)) {
      return json(403, { error: 'NOT_AUTHORIZED_VOTER', message: 'No compartes grupo con el autor de esta evidencia.' });
    }

    // Record vote
    const { error: upsertErr } = await admin.from('evidence_votes').upsert(
      { log_id: log.id, voter_id: voterId, vote, created_at: new Date().toISOString() },
      { onConflict: 'log_id,voter_id' }
    );
    if (upsertErr) return json(500, { error: 'VOTE_ERROR', message: upsertErr.message });

    // Tally votes
    const { data: allVotes } = await admin
      .from('evidence_votes')
      .select('vote')
      .eq('log_id', log.id);

    const validCount = (allVotes ?? []).filter((v) => v.vote === 'VALID').length;
    const rejectCount = (allVotes ?? []).filter((v) => v.vote === 'REJECT').length;
    const otherMembersCount = Math.max(1, eligiblePeerIds.length);
    const threshold = Math.floor(otherMembersCount / 2) + 1;

    if (rejectCount >= threshold) {
      await admin
        .from('habit_logs')
        .update({ status: 'FAILED', failure_reason: 'peer_rejected' })
        .eq('id', log.id);

      // Reset global streak on peer rejection
      await admin
        .from('profiles')
        .update({ current_streak: 0 })
        .eq('id', log.user_id);

      const [{ data: habit }, { data: ownerProf }] = await Promise.all([
        admin.from('habits').select('title').eq('id', log.habit_id).maybeSingle(),
        admin.from('profiles').select('display_name').eq('id', log.user_id).maybeSingle(),
      ]);

      const recipients = [log.user_id, ...eligiblePeerIds];
      const habitTitle = habit?.title ?? 'Hábito';
      const ownerName = ownerProf?.display_name ?? 'Un miembro';

      await admin.from('notifications').insert(
        recipients.map((uid) => ({
          user_id: uid,
          kind: 'FAIL',
          title: `Evidencia rechazada: ${habitTitle}`,
          body:
            uid === log.user_id
              ? `Tu evidencia fue rechazada por mayoría (${rejectCount}/${otherMembersCount}). Tu racha global volvió a 0.`
              : `La evidencia de ${ownerName} en "${habitTitle}" fue rechazada (${rejectCount}/${otherMembersCount}).`,
          group_id: log.group_id,
          habit_id: log.habit_id,
          log_id: log.id,
        }))
      );

      return json(200, {
        status: 'FAILED',
        failure_reason: 'peer_rejected',
        valid_count: validCount,
        reject_count: rejectCount,
        threshold,
      });
    }

    return json(200, {
      status: 'COMPLETED',
      valid_count: validCount,
      reject_count: rejectCount,
      threshold,
    });
  } catch (err) {
    return json(500, { error: 'INTERNAL_ERROR', message: String(err) });
  }
});
