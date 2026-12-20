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

async function sendFcmBestEffort(tokens: string[], title: string, body: string) {
  const fcmKey = Deno.env.get('FCM_SERVER_KEY');
  if (!fcmKey || tokens.length === 0) return { sent: 0, skipped: true };

  let sent = 0;
  for (const token of tokens) {
    try {
      const res = await fetch('https://fcm.googleapis.com/fcm/send', {
        method: 'POST',
        headers: {
          Authorization: `key=${fcmKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: token,
          priority: 'high',
          notification: { title, body },
        }),
      });
      if (res.ok) sent += 1;
    } catch {
      // non-fatal push attempt
    }
  }
  return { sent, skipped: false };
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
    const userId = userData.user.id;

    const payload = await req.json().catch(() => null);
    const logId = typeof payload?.log_id === 'string' ? payload.log_id : '';
    if (!logId) return json(400, { error: 'INVALID_INPUT', message: 'log_id requerido.' });

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: log, error: logErr } = await admin
      .from('habit_logs')
      .select('id, habit_id, user_id, group_id, habit_scope, status, scheduled_at, snoozed_at')
      .eq('id', logId)
      .maybeSingle();

    if (logErr || !log) return json(404, { error: 'LOG_NOT_FOUND', message: 'Instancia no encontrada.' });
    if (log.user_id !== userId) return json(403, { error: 'FORBIDDEN', message: 'Solo puedes aplazar tus propios hábitos.' });
    if (log.status !== 'PENDING' || log.snoozed_at !== null) {
      return json(409, {
        error: 'SNOOZE_NOT_ALLOWED',
        message: 'Solo puedes aplazar una vez al día mientras el hábito esté pendiente.',
      });
    }

    const newDeadline = new Date(
      new Date(log.scheduled_at).getTime() + 150 * 60 * 1000
    ).toISOString();

    const { data: updated, error: updateErr } = await admin
      .from('habit_logs')
      .update({
        status: 'SNOOZED',
        snoozed_at: new Date().toISOString(),
        deadline_at: newDeadline,
      })
      .eq('id', log.id)
      .select()
      .single();

    if (updateErr) return json(500, { error: 'UPDATE_ERROR', message: updateErr.message });

    let pushResult = { sent: 0, skipped: true };

    if (log.habit_scope !== 'PRIVATE') {
      const [{ data: habit }, { data: ownerProf }] = await Promise.all([
        admin.from('habits').select('title').eq('id', log.habit_id).maybeSingle(),
        admin.from('profiles').select('display_name').eq('id', userId).maybeSingle(),
      ]);

      let peerIds: string[] = [];
      if (log.group_id) {
        const { data: members } = await admin
          .from('group_members')
          .select('user_id')
          .eq('group_id', log.group_id)
          .neq('user_id', userId);
        peerIds = (members ?? []).map((m) => m.user_id);
      } else {
        const { data: ownerGroups } = await admin
          .from('group_members')
          .select('group_id')
          .eq('user_id', userId);
        const gids = (ownerGroups ?? []).map((g) => g.group_id);
        if (gids.length > 0) {
          const { data: peers } = await admin
            .from('group_members')
            .select('user_id')
            .in('group_id', gids)
            .neq('user_id', userId);
          peerIds = Array.from(new Set((peers ?? []).map((p) => p.user_id)));
        }
      }

      if (peerIds.length > 0) {
        const habitTitle = habit?.title ?? 'un hábito';
        const ownerName = ownerProf?.display_name ?? 'Un miembro';
        const notifTitle = `${ownerName} aplazó ${habitTitle}`;
        const notifBody = `${ownerName} aplazó "${habitTitle}". Le quedan 30 min antes de fallar.`;

        await admin.from('notifications').insert(
          peerIds.map((uid) => ({
            user_id: uid,
            kind: 'SNOOZE',
            title: notifTitle,
            body: notifBody,
            group_id: log.group_id,
            habit_id: log.habit_id,
            log_id: log.id,
          }))
        );

        const { data: peerProfiles } = await admin
          .from('profiles')
          .select('fcm_token')
          .in('id', peerIds)
          .not('fcm_token', 'is', null);

        const tokens = (peerProfiles ?? [])
          .map((p) => p.fcm_token)
          .filter(Boolean) as string[];
        pushResult = await sendFcmBestEffort(tokens, notifTitle, notifBody);
      }
    }

    return json(200, { log: updated, deadline_at: newDeadline, push: pushResult });
  } catch (err) {
    return json(500, { error: 'INTERNAL_ERROR', message: String(err) });
  }
});
