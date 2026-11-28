/**
 * Supabase integration point (optional).
 *
 * The current app ships with a local, localStorage-backed data layer in
 * `store.tsx` so it runs with zero setup. When you want a real backend
 * (shared accounts, multi-device sync, auth), wire Supabase here.
 *
 * 1. `npm i @supabase/supabase-js`
 * 2. Set in a `.env.local` (Vite exposes vars prefixed with VITE_):
 *      VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
 *      VITE_SUPABASE_ANON_KEY=your-anon-key
 * 3. Replace the localStorage actions in `store.tsx` with calls to
 *    `supabase.from("sales").insert(...)` etc.
 *
 * This module intentionally does NOT import @supabase/supabase-js so the
 * project builds and runs even when the dependency is absent.
 */

const env = import.meta.env as unknown as Record<string, string | undefined>;
const url = env.VITE_SUPABASE_URL;
const anonKey = env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export interface SupabaseLike {
  from: (table: string) => unknown;
}

let _client: SupabaseLike | null = null;

/** Lazily create the client only when env vars are present. */
export async function getSupabaseClient(): Promise<SupabaseLike | null> {
  if (!isSupabaseConfigured) return null;
  if (_client) return _client;
  try {
    // Non-literal specifier keeps the dependency optional (TS won't resolve it).
    const specifier = "@supabase/supabase-js";
    const mod = (await import(specifier)) as { createClient: (u: string, k: string) => unknown };
    _client = mod.createClient(url as string, anonKey as string) as unknown as SupabaseLike;
    return _client;
  } catch {
    return null;
  }
}
