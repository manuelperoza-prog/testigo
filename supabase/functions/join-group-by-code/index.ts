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

    // Verify caller JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return json(401, { error: 'UNAUTHORIZED' });
    }
    const userId = userData.user.id;

    const payload = await req.json().catch(() => null);
    const rawCode = typeof payload?.invite_code === 'string' ? payload.invite_code : '';
    const inviteCode = rawCode.trim().toUpperCase();
    if (!inviteCode || inviteCode.length < 4 || inviteCode.length > 12) {
      return json(400, { error: 'INVALID_INVITE_CODE', message: 'Código de invitación inválido.' });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: group, error: groupErr } = await admin
      .from('groups')
      .select('id, name, invite_code, created_by, created_at')
      .eq('invite_code', inviteCode)
      .maybeSingle();

    if (groupErr) return json(500, { error: 'DB_ERROR', message: groupErr.message });
    if (!group) {
      return json(404, { error: 'GROUP_NOT_FOUND', message: 'No existe ningún grupo con ese código.' });
    }

    // Check if already a member
    const { data: existing } = await admin
      .from('group_members')
      .select('group_id')
      .eq('group_id', group.id)
      .eq('user_id', userId)
      .maybeSingle();

    if (existing) {
      return json(409, { error: 'ALREADY_MEMBER', message: 'Ya perteneces a este grupo.' });
    }

    // Insert relies on DB trigger trg_enforce_group_limits (max 3 groups / max 5 members)
    const { error: insertErr } = await admin.from('group_members').insert({
      group_id: group.id,
      user_id: userId,
      role: 'member',
    });

    if (insertErr) {
      const msg = insertErr.message || 'No se pudo unir al grupo.';
      const status = msg.includes('MAX_GROUPS_REACHED') || msg.includes('GROUP_FULL') ? 409 : 400;
      return json(status, { error: 'JOIN_REJECTED', message: msg });
    }

    return json(200, { group });
  } catch (err) {
    return json(500, { error: 'INTERNAL_ERROR', message: String(err) });
  }
});
