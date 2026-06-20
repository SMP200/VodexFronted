import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Reduce aggressive refresh retries that flood the console when Supabase
    // project is paused or the network is unavailable.
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
  global: {
    // Suppress the default fetch — wrap it so network errors are swallowed
    // silently instead of becoming unhandled rejections in the dev overlay.
    fetch: (url, options) =>
      fetch(url, options).catch(() => new Response(null, { status: 0 })),
  },
});

/**
 * Safely get the current session without throwing if Supabase is unreachable.
 * Returns null session on any network/auth error.
 */
export async function safeGetSession() {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) return null;
    return data.session;
  } catch {
    return null;
  }
}

