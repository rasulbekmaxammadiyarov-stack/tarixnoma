// Supabase Edge Function "telegram-bot" (deployed with verify_jwt = false: Telegram calls it without a
// Supabase sign-in; every path checks its own credentials — see core.ts).
// Secrets (Supabase → Edge Functions → Secrets): TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_ID,
// TELEGRAM_WEBHOOK_SECRET. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { handle, type Db, type Env, type TgCall } from './core.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });

const env = (): Env => ({
  botToken: Deno.env.get('TELEGRAM_BOT_TOKEN') || undefined,
  adminChatId: Deno.env.get('TELEGRAM_ADMIN_CHAT_ID') || undefined,
  webhookSecret: Deno.env.get('TELEGRAM_WEBHOOK_SECRET') || undefined,
  functionUrl: `${SUPABASE_URL}/functions/v1/telegram-bot`,
});

const db: Db = {
  async person(id) {
    const { data: p } = await admin.from('profiles').select('id,name,login,role,status,created_at').eq('id', id).maybeSingle();
    if (!p) return null;
    const { data: u } = await admin.auth.admin.getUserById(id);
    const meta = (u?.user?.user_metadata ?? {}) as Record<string, unknown>;
    return { id: p.id, name: p.name, login: p.login || u?.user?.email || '', role: p.role, status: p.status, createdAt: p.created_at, lang: typeof meta.lang === 'string' ? meta.lang : undefined };
  },
  async markNotified(id) {
    const { data } = await admin.from('profiles').update({ telegram_notified_at: new Date().toISOString() }).eq('id', id).is('telegram_notified_at', null).select('id');
    return !!data?.length;
  },
  async setStatus(id, status) {
    const patch = status === 'approved' ? { status, approved_at: new Date().toISOString() } : { status };
    const { data } = await admin.from('profiles').update(patch).eq('id', id).eq('status', 'pending').select('id');
    return !!data?.length;
  },
  async isAdmin(token) {
    const { data } = await admin.auth.getUser(token);
    if (!data?.user) return false;
    const { data: p } = await admin.from('profiles').select('role,status').eq('id', data.user.id).maybeSingle();
    return p?.role === 'admin' && p?.status === 'approved';
  },
};

const tg = (token?: string): TgCall => async (method, body) => {
  if (!token) return { ok: false, description: 'no token' };
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return await r.json();
  } catch (e) { return { ok: false, description: String(e) }; }
};

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  let body: unknown = {};
  try { body = await request.json(); } catch { /* empty */ }
  const e = env();
  try {
    const res = await handle({ method: request.method, header: (n) => request.headers.get(n), body }, e, db, tg(e.botToken));
    return new Response(JSON.stringify(res.body), { status: res.status, headers: { ...CORS, 'Content-Type': 'application/json' } });
  } catch (err) {
    console.error('telegram-bot', err);
    // Telegram retries non-200 answers; a failed update is logged instead of repeated forever
    return new Response(JSON.stringify({ error: 'internal' }), { status: 200, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }
});
