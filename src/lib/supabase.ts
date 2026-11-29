import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/**
 * Supabase client when the build has VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY
 * (see .env.production). Without them the app falls back to the local demo adapter.
 */
export const supabase: SupabaseClient | null = url && key
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tarixnoma.sb-auth' } })
  : null;
export const cloudEnabled = !!supabase;
/** raw endpoint values (used for uploads with progress) */
export const SUPABASE_URL = url ?? '';
export const SUPABASE_KEY = key ?? '';
