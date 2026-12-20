import { supabase } from '@/src/lib/supabase';

function parseParams(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const part of raw.split('&')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = decodeURIComponent(part.slice(0, idx));
    const val = decodeURIComponent(part.slice(idx + 1).replace(/\+/g, ' '));
    if (key) out[key] = val;
  }
  return out;
}

const inflight = new Map<string, Promise<{ handled: boolean; error: string | null; type: string | null }>>();
const recentResults = new Map<string, { at: number; res: { handled: boolean; error: string | null; type: string | null } }>();

/**
 * Hydrates a Supabase session from an OAuth or password-recovery redirect URL.
 * Supports both PKCE (?code=...) and implicit (#access_token=...&refresh_token=...).
 * Deduplicates concurrent/duplicate triggers for the exact same redirect URL.
 */
export async function completeSupabaseAuthFromUrl(url: string): Promise<{
  handled: boolean;
  error: string | null;
  type: string | null;
}> {
  const cached = recentResults.get(url);
  if (cached && Date.now() - cached.at < 5000) {
    return cached.res;
  }
  const existing = inflight.get(url);
  if (existing) return existing;

  const task = (async () => {
    const hashIdx = url.indexOf('#');
    const queryIdx = url.indexOf('?');

    const hashStr = hashIdx >= 0 ? url.slice(hashIdx + 1) : '';
    const queryStr =
      queryIdx >= 0
        ? url.slice(queryIdx + 1, hashIdx >= 0 && hashIdx > queryIdx ? hashIdx : undefined)
        : '';

    const params = {
      ...parseParams(queryStr),
      ...parseParams(hashStr),
    };

    if (params.error || params.error_description) {
      return {
        handled: true,
        error: params.error_description ?? params.error ?? 'Error de autenticación.',
        type: params.type ?? null,
      };
    }

    if (params.code) {
      const { error } = await supabase.auth.exchangeCodeForSession(params.code);
      return {
        handled: true,
        error: error ? error.message : null,
        type: params.type ?? null,
      };
    }

    if (params.access_token && params.refresh_token) {
      const { error } = await supabase.auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token,
      });
      return {
        handled: true,
        error: error ? error.message : null,
        type: params.type ?? null,
      };
    }

    return { handled: false, error: null, type: null };
  })();

  inflight.set(url, task);
  try {
    const res = await task;
    recentResults.set(url, { at: Date.now(), res });
    return res;
  } finally {
    inflight.delete(url);
  }
}
