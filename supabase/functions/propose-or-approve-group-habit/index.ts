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
    const userId = userData.user.id;

    const payload = await req.json().catch(() => null);
    const habitId = typeof payload?.habit_id === 'string' ? payload.habit_id : '';
    const decision = payload?.decision;

    if (!habitId || (decision !== 'APPROVED' && decision !== 'REJECTED')) {
      return json(400, { error: 'INVALID_INPUT', message: 'habit_id y decision (APPROVED|REJECTED) requeridos.' });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: habit, error: habitErr } = await admin
      .from('habits')
      .select('id, title, group_id, habit_scope, approval_status, scheduled_time, days_of_week')
      .eq('id', habitId)
      .maybeSingle();

    if (habitErr || !habit) {
      return json(404, { error: 'HABIT_NOT_FOUND', message: 'Hábito no encontrado.' });
    }
    if (habit.habit_scope !== 'GROUP' || !habit.group_id) {
      return json(400, { error: 'NOT_A_GROUP_HABIT', message: 'Solo los hábitos grupales requieren consenso.' });
    }

    // Verify caller belongs to the group
    const { data: membership } = await admin
      .from('group_members')
      .select('user_id')
      .eq('group_id', habit.group_id)
      .eq('user_id', userId)
      .maybeSingle();

    if (!membership) {
      return json(403, { error: 'FORBIDDEN', message: 'No perteneces a este grupo.' });
    }

    // Record vote
    const { error: voteErr } = await admin.from('habit_approvals').upsert(
      {
        habit_id: habit.id,
        user_id: userId,
        decision,
        decided_at: new Date().toISOString(),
      },
      { onConflict: 'habit_id,user_id' }
    );
    if (voteErr) return json(500, { error: 'VOTE_ERROR', message: voteErr.message });

    // Mark caller's PROPOSAL notification as read
    await admin
      .from('notifications')
      .update({ is_read: true, dismissed_from_home: true })
      .eq('user_id', userId)
      .eq('habit_id', habit.id)
      .eq('kind', 'PROPOSAL');

    if (decision === 'REJECTED') {
      await admin
        .from('habits')
        .update({ approval_status: 'REJECTED', active: false })
        .eq('id', habit.id);

      const { data: members } = await admin
        .from('group_members')
        .select('user_id')
        .eq('group_id', habit.group_id)
        .neq('user_id', userId);

      if (members && members.length > 0) {
        await admin.from('notifications').insert(
          members.map((m) => ({
            user_id: m.user_id,
            kind: 'SYSTEM',
            title: `Propuesta rechazada: ${habit.title}`,
            body: 'No hubo consenso total. Para hábitos individuales puedes crearlo como Personal o Privado.',
            group_id: habit.group_id,
            habit_id: habit.id,
          }))
        );
      }

      return json(200, { approval_status: 'REJECTED' });
    }

    // Check unanimous approval across current group members
    const [{ data: members }, { data: approvals }] = await Promise.all([
      admin.from('group_members').select('user_id').eq('group_id', habit.group_id),
      admin.from('habit_approvals').select('user_id, decision').eq('habit_id', habit.id),
    ]);

    const memberIds = (members ?? []).map((m) => m.user_id);
    const approvedSet = new Set(
      (approvals ?? []).filter((a) => a.decision === 'APPROVED').map((a) => a.user_id)
    );
    const allApproved = memberIds.length > 0 && memberIds.every((id) => approvedSet.has(id));

    if (allApproved) {
      await admin
        .from('habits')
        .update({ approval_status: 'ACTIVE', active: true })
        .eq('id', habit.id);

      await admin.from('notifications').insert(
        memberIds.map((id) => ({
          user_id: id,
          kind: 'SYSTEM',
          title: `Consenso alcanzado: ${habit.title}`,
          body: 'Todos aprobaron. El hábito grupal ya está activo para todo el grupo.',
          group_id: habit.group_id,
          habit_id: habit.id,
        }))
      );

      return json(200, { approval_status: 'ACTIVE', approved_count: approvedSet.size, total_members: memberIds.length });
    }

    return json(200, {
      approval_status: 'PENDING_APPROVAL',
      approved_count: approvedSet.size,
      total_members: memberIds.length,
    });
  } catch (err) {
    return json(500, { error: 'INTERNAL_ERROR', message: String(err) });
  }
});
