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

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildWelcomeEmailHtml(displayName: string): string {
  const safeName = escapeHtml(displayName);
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Bienvenido a Testigo</title>
</head>
<body style="margin:0;padding:0;background-color:#09090D;color:#F4F4F8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#09090D;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#111117;border:1px solid #262632;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:28px 28px 20px;border-bottom:1px solid #23232F;">
              <div style="font-family:monospace;font-size:11px;letter-spacing:1.4px;color:#8B5CF6;text-transform:uppercase;margin-bottom:8px;">
                TESTIGO · HÁBITOS Y EVIDENCIA
              </div>
              <h1 style="margin:0;font-size:24px;line-height:1.25;color:#F4F4F8;font-weight:700;">
                Bienvenido, ${safeName}
              </h1>
              <p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#9A9AA8;">
                Tu cuenta ya está activa. A partir de hoy cada hábito cuenta con alarmas reales, evidencia fotográfica y verificación grupal.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="padding:12px 14px;background-color:#09090D;border:1px solid #23232F;border-left:3px solid #8B5CF6;border-radius:8px;">
                    <div style="font-family:monospace;font-size:11px;color:#8B5CF6;letter-spacing:0.8px;">01 · ALARMAS ESCALADAS (T-15 A T+120)</div>
                    <div style="margin-top:4px;font-size:13px;line-height:1.5;color:#D4D4DC;">
                      Recibirás avisos progresivos antes y después de tu hora programada. En T+120 min la alarma tomará tu pantalla completa.
                    </div>
                  </td>
                </tr>
                <tr><td style="height:10px;"></td></tr>
                <tr>
                  <td style="padding:12px 14px;background-color:#09090D;border:1px solid #23232F;border-left:3px solid #8B5CF6;border-radius:8px;">
                    <div style="font-family:monospace;font-size:11px;color:#8B5CF6;letter-spacing:0.8px;">02 · EVIDENCIA EN VIVO O CAPTURA &le; 10 MIN</div>
                    <div style="margin-top:4px;font-size:13px;line-height:1.5;color:#D4D4DC;">
                      Solo una foto real (comprimida a WebP) detiene la alarma. Si incumples tras el límite máximo, tu racha vuelve a 0 días.
                    </div>
                  </td>
                </tr>
                <tr><td style="height:10px;"></td></tr>
                <tr>
                  <td style="padding:12px 14px;background-color:#09090D;border:1px solid #23232F;border-left:3px solid #F43F5E;border-radius:8px;">
                    <div style="font-family:monospace;font-size:11px;color:#F43F5E;letter-spacing:0.8px;">03 · ACTIVA PERMISOS CRÍTICOS</div>
                    <div style="margin-top:4px;font-size:13px;line-height:1.5;color:#D4D4DC;">
                      Asegúrate de conceder Notificaciones, Alarmas exactas y Pantalla completa desde Perfil &rarr; Permisos críticos del sistema.
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px 24px;border-top:1px solid #23232F;font-family:monospace;font-size:11px;color:#636372;">
              Testigo App · Puedes gestionar tus alertas por correo en la pestaña Perfil.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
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

    const user = userData.user;
    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('id, email, display_name, welcome_email_sent_at')
      .eq('id', user.id)
      .maybeSingle();

    if (profErr || !profile) {
      return json(404, { error: 'PROFILE_NOT_FOUND' });
    }

    if (profile.welcome_email_sent_at) {
      return json(200, { sent: false, already_sent: true });
    }

    const apiKey = Deno.env.get('RESEND_API_KEY');
    const fromEmail =
      Deno.env.get('RESEND_FROM_EMAIL') ?? 'Testigo <alertas@testigo.app>';
    const targetEmail = profile.email || user.email;
    const displayName =
      profile.display_name || (targetEmail ? targetEmail.split('@')[0] : 'Usuario');

    if (!apiKey || !targetEmail) {
      return json(200, {
        sent: false,
        skipped: true,
        reason: !apiKey ? 'RESEND_API_KEY_NOT_CONFIGURED' : 'NO_TARGET_EMAIL',
      });
    }

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [targetEmail],
        subject: `Bienvenido a Testigo, ${displayName}`,
        html: buildWelcomeEmailHtml(displayName),
      }),
    });

    if (!resendRes.ok) {
      const errBody = await resendRes.text().catch(() => '');
      return json(502, {
        sent: false,
        error: 'RESEND_ERROR',
        status: resendRes.status,
        detail: errBody.slice(0, 300),
      });
    }

    const sentAt = new Date().toISOString();
    await admin
      .from('profiles')
      .update({ welcome_email_sent_at: sentAt })
      .eq('id', user.id)
      .is('welcome_email_sent_at', null);

    await admin.from('notifications').insert({
      user_id: user.id,
      kind: 'SYSTEM',
      title: '¡Bienvenido a Testigo!',
      body: 'Te enviamos un correo de bienvenida. Revisa tus permisos críticos para activar las alarmas.',
    });

    return json(200, { sent: true, sent_at: sentAt });
  } catch (err) {
    return json(500, { error: 'INTERNAL_ERROR', message: String(err) });
  }
});
