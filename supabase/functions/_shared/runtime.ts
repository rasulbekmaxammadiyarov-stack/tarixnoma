// Deno side of the Telegram functions: Supabase (service role), Telegram API, settings and CORS.
// Secrets (Supabase → Edge Functions → Secrets): TELEGRAM_BOT_TOKEN (required), TELEGRAM_ADMIN_CHAT_ID
// (default 826721936), TELEGRAM_WEBHOOK_SECRET (recommended). SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are
// provided by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { DEFAULT_ADMIN_CHAT_ID, type Db, type Env, type Req, type Res, type TgCall } from './telegram.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });

export const env = (): Env => ({
  botToken: Deno.env.get('TELEGRAM_BOT_TOKEN') || undefined,
  adminChatId: Deno.env.get('TELEGRAM_ADMIN_CHAT_ID') || DEFAULT_ADMIN_CHAT_ID,
  webhookSecret: Deno.env.get('TELEGRAM_WEBHOOK_SECRET') || undefined,
  webhookUrl: `${SUPABASE_URL}/functions/v1/telegram-webhook`,
});

export const db: Db = {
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
  async payment(id) {
    const { data: r } = await admin.from('payment_requests').select('id,user_id,plan_months,amount,note,status,created_at,receipt_path,receipt_mime').eq('id', id).maybeSingle();
    if (!r) return null;
    const { data: p } = await admin.from('profiles').select('name,login,phone').eq('id', r.user_id).maybeSingle();
    const { data: link } = await admin.storage.from('receipts').createSignedUrl(r.receipt_path, 7 * 24 * 3600);
    return {
      id: r.id, name: p?.name ?? '', login: p?.login ?? '', phone: p?.phone ?? undefined, months: r.plan_months, amount: r.amount, note: r.note ?? undefined,
      status: r.status, createdAt: r.created_at, receiptMime: r.receipt_mime ?? '', receiptUrl: link?.signedUrl,
    };
  },
  async markPaymentNotified(id) {
    const { data } = await admin.from('payment_requests').update({ telegram_notified_at: new Date().toISOString() }).eq('id', id).is('telegram_notified_at', null).select('id');
    return !!data?.length;
  },
  async isAdmin(token) {
    const { data } = await admin.auth.getUser(token);
    if (!data?.user) return false;
    const { data: p } = await admin.from('profiles').select('role,status').eq('id', data.user.id).maybeSingle();
    return p?.role === 'admin' && p?.status === 'approved';
  },
};

export const tg = (token?: string): TgCall => async (method, body) => {
  if (!token) return { ok: false, description: 'no token' };
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return await r.json();
  } catch (e) { return { ok: false, description: String(e) }; }
};

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };

/** Serve a handler with CORS; errors are logged and answered with 200 (Telegram would retry forever). */
export function serve(handler: (req: Req, e: Env, d: Db, t: TgCall) => Promise<Res>) {
  Deno.serve(async (request: Request) => {
    if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    let body: unknown = {};
    try { body = await request.json(); } catch { /* empty */ }
    const e = env();
    try {
      const res = await handler({ method: request.method, header: (n) => request.headers.get(n), body }, e, db, tg(e.botToken));
      return new Response(JSON.stringify(res.body), { status: res.status, headers: { ...CORS, 'Content-Type': 'application/json' } });
    } catch (err) {
      console.error('telegram', err);
      return new Response(JSON.stringify({ error: 'internal' }), { status: 200, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
  });
}
