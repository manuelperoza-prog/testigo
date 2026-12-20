import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function sendResendEmail(to: string, subject: string, html: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') ?? 'Testigo <alertas@testigo.app>';
  if (!apiKey) return { sent: false, skipped: true };

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: fromEmail, to: [to], subject, html }),
    });
    return { sent: res.ok, skipped: false };
  } catch {
    return { sent: false, skipped: false };
  }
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
      // non-fatal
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
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const cronSecret = Deno.env.get('CRON_SECRET');

    const incomingSecret = req.headers.get('x-cron-secret');
    const authHeader = req.headers.get('Authorization');

    // Require either valid CRON_SECRET or valid authenticated JWT
    if (!(cronSecret && incomingSecret === cronSecret)) {
      if (!authHeader) return json(401, { error: 'UNAUTHORIZED' });
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { error: userErr } = await userClient.auth.getUser();
      if (userErr) return json(401, { error: 'UNAUTHORIZED' });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    // Find newly overdue logs (PENDING / SNOOZED past deadline_at)
    const nowIso = new Date().toISOString();
    const { data: overdueLogs, error: overdueErr } = await admin
      .from('habit_logs')
      .select('id, habit_id, user_id, group_id, habit_scope, status, deadline_at')
      .in('status', ['PENDING', 'SNOOZED'])
      .lte('deadline_at', nowIso)
      .limit(100);

    if (overdueErr) return json(500, { error: 'DB_ERROR', message: overdueErr.message });

    let failedCount = 0;
    let emailsSent = 0;
    let pushesSent = 0;

    for (const log of overdueLogs ?? []) {
      const { error: updErr } = await admin
        .from('habit_logs')
        .update({ status: 'FAILED', failure_reason: 'timeout' })
        .eq('id', log.id)
        .in('status', ['PENDING', 'SNOOZED']);

      if (updErr) continue;
      failedCount += 1;

      // Reset global streak on failure
      await admin
        .from('profiles')
        .update({ current_streak: 0 })
        .eq('id', log.user_id);

      const [{ data: habit }, { data: ownerProf }] = await Promise.all([
        admin.from('habits').select('title').eq('id', log.habit_id).maybeSingle(),
        admin
          .from('profiles')
          .select('display_name, email, email_fallback_enabled, fcm_token')
          .eq('id', log.user_id)
          .maybeSingle(),
      ]);

      const habitTitle = habit?.title ?? 'Hábito';
      const ownerName = ownerProf?.display_name ?? 'Un miembro';

      // Resend email backup for owner if enabled
      if (ownerProf?.email_fallback_enabled && ownerProf.email) {
        const res = await sendResendEmail(
          ownerProf.email,
          `Testigo · Fallaste "${habitTitle}"`,
          `<p>Hola ${ownerName},</p><p>No se registró evidencia válida para <strong>${habitTitle}</strong> tras el límite máximo (+2h 30m). Tu racha global volvió a <strong>0 días</strong>.</p>`
        );
        if (res.sent) emailsSent += 1;
      }

      // Notify owner + supervising peers (never peers for PRIVATE)
      const recipientIds = new Set<string>([log.user_id]);
      if (log.habit_scope !== 'PRIVATE') {
        if (log.group_id) {
          const { data: members } = await admin
            .from('group_members')
            .select('user_id')
            .eq('group_id', log.group_id);
          for (const m of members ?? []) recipientIds.add(m.user_id);
        } else {
          const { data: ownerGroups } = await admin
            .from('group_members')
            .select('group_id')
            .eq('user_id', log.user_id);
          const gids = (ownerGroups ?? []).map((g) => g.group_id);
          if (gids.length > 0) {
            const { data: peers } = await admin
              .from('group_members')
              .select('user_id')
              .in('group_id', gids);
            for (const p of peers ?? []) recipientIds.add(p.user_id);
          }
        }
      }

      const recipients = Array.from(recipientIds);
      await admin.from('notifications').insert(
        recipients.map((uid) => ({
          user_id: uid,
          kind: 'FAIL',
          title: uid === log.user_id ? `Fallaste: ${habitTitle}` : `${ownerName} falló: ${habitTitle}`,
          body: 'Sin evidencia válida tras el límite máximo (+2h 30m). Racha global reiniciada a 0.',
          group_id: log.group_id,
          habit_id: log.habit_id,
          log_id: log.id,
        }))
      );

      const { data: tokenProfiles } = await admin
        .from('profiles')
        .select('fcm_token')
        .in('id', recipients)
        .not('fcm_token', 'is', null);

      const tokens = (tokenProfiles ?? [])
        .map((p) => p.fcm_token)
        .filter(Boolean) as string[];
      const pushRes = await sendFcmBestEffort(
        tokens,
        `FALLO · ${ownerName}`,
        `${ownerName} falló "${habitTitle}" sin evidencia.`
      );
      pushesSent += pushRes.sent;
    }

    return json(200, {
      evaluated_at: nowIso,
      failed_count: failedCount,
      emails_sent: emailsSent,
      pushes_sent: pushesSent,
    });
  } catch (err) {
    return json(500, { error: 'INTERNAL_ERROR', message: String(err) });
  }
});
