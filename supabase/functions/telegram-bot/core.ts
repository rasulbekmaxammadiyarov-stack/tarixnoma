/*
 * TarixNoma Telegram bot — pure logic (no Deno / network specifics, so it is unit-tested with mocks).
 *
 *  1. New sign-up (a database trigger posts { type: 'new_user', id }): the admin chat gets a message with
 *     the person's details and ✅ Tasdiqlaş / ❌ Rad etiş buttons. Sent once per account.
 *  2. Telegram webhook (header X-Telegram-Bot-Api-Secret-Token): a button press from the admin chat
 *     approves / rejects the account (only while it is still pending) and the message shows the result.
 *     /start answers with the chat id (to fill TELEGRAM_ADMIN_CHAT_ID).
 *  3. Admin panel (Authorization: Bearer <admin's sign-in>): { action: 'status' | 'setup' } — check the
 *     settings, register the webhook and send a test message.
 * Not configured yet → sign-ups are simply not announced; registration itself never depends on the bot.
 */

export interface Env { botToken?: string; adminChatId?: string; webhookSecret?: string; functionUrl: string; siteUrl?: string }
export interface Person { id: string; name: string; login: string; role: string; status: string; createdAt: string; lang?: string }
export interface Db {
  person(id: string): Promise<Person | null>;
  /** mark as announced; false if it already was (no duplicate messages) */
  markNotified(id: string): Promise<boolean>;
  setStatus(id: string, status: 'approved' | 'rejected'): Promise<boolean>;
  isAdmin(accessToken: string): Promise<boolean>;
}
export type TgCall = (method: string, body: Record<string, unknown>) => Promise<{ ok: boolean; result?: unknown; description?: string }>;
export interface Req { method: string; header: (name: string) => string | null; body: unknown }
export interface Res { status: number; body: Record<string, unknown> }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const LANG: Record<string, string> = { kaa: 'Qoraqalpoqça', uz: 'Özbekça', ru: 'Rusça' };
const ROLE: Record<string, string> = { teacher: 'Öqituvçi', user: 'Foydalanuvçi', admin: 'Administrator' };
export const configured = (env: Env) => !!(env.botToken && env.adminChatId);

/** "01.12.2026 18:05" in Tashkent time */
export function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}`;
}

export function signupText(p: Person): string {
  return [
    '🆕 <b>Yangi foydalanuvçi röyxatdan ötdi</b>',
    '',
    `👤 <b>Ism-familiya:</b> ${esc(p.name || '—')}`,
    `📧 <b>Login / e-mail:</b> ${esc(p.login || '—')}`,
    `🎓 <b>Rol:</b> ${esc(ROLE[p.role] ?? p.role)}`,
    `🌐 <b>Til:</b> ${esc(LANG[p.lang ?? ''] ?? (p.lang || '—'))}`,
    `🕒 <b>Röyxatdan ötgan:</b> ${when(p.createdAt)} (Toşkent)`,
    '',
    '⏳ Holat: tasdiqlaş kutilmoqda',
  ].join('\n');
}
const keyboard = (id: string) => ({ inline_keyboard: [[{ text: '✅ Tasdiqlaş', callback_data: `approve:${id}` }, { text: '❌ Rad etiş', callback_data: `reject:${id}` }]] });
const STATUS_LINE: Record<string, string> = { approved: '✅ Tasdiqlandi', rejected: '❌ Rad etildi', blocked: '⛔ Bloklangan', pending: '⏳ Tasdiqlaş kutilmoqda' };

/** One request → one response. */
export async function handle(req: Req, env: Env, db: Db, tg: TgCall): Promise<Res> {
  if (req.method !== 'POST') return { status: 405, body: { error: 'method' } };
  const body = (req.body ?? {}) as Record<string, unknown>;

  // ── Telegram webhook
  const secretHeader = req.header('x-telegram-bot-api-secret-token');
  if (secretHeader !== null) {
    if (!env.webhookSecret || secretHeader !== env.webhookSecret) return { status: 401, body: { error: 'secret' } };
    return { status: 200, body: await onUpdate(body, env, db, tg) };
  }

  // ── new sign-up from the database trigger (only the id is trusted; everything else is read from the DB)
  if (body.type === 'new_user' && typeof body.id === 'string') {
    if (!configured(env)) return { status: 200, body: { skipped: 'not_configured' } };
    const p = await db.person(body.id);
    if (!p || p.status !== 'pending') return { status: 200, body: { skipped: 'not_pending' } };
    if (!(await db.markNotified(p.id))) return { status: 200, body: { skipped: 'already_sent' } };
    const r = await tg('sendMessage', { chat_id: env.adminChatId, text: signupText(p), parse_mode: 'HTML', reply_markup: keyboard(p.id), disable_web_page_preview: true });
    return { status: 200, body: { sent: r.ok, error: r.ok ? undefined : r.description } };
  }

  // ── admin panel
  if (body.action === 'status' || body.action === 'setup') {
    const token = (req.header('authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!token || !(await db.isAdmin(token))) return { status: 403, body: { error: 'forbidden' } };
    const base = { token: !!env.botToken, chatId: !!env.adminChatId, secret: !!env.webhookSecret };
    if (!env.botToken) return { status: 200, body: { ...base, ready: false } };
    if (body.action === 'setup') {
      if (!env.webhookSecret) return { status: 200, body: { ...base, ready: false, error: 'no_secret' } };
      const set = await tg('setWebhook', { url: env.functionUrl, secret_token: env.webhookSecret, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
      if (!set.ok) return { status: 200, body: { ...base, ready: false, error: set.description ?? 'setWebhook' } };
      if (env.adminChatId) {
        const test = await tg('sendMessage', { chat_id: env.adminChatId, text: '✅ <b>TarixNoma boti ulandi.</b>\nYangi foydalanuvçilar haqidagi xabarlar şu yerga keladi.', parse_mode: 'HTML' });
        if (!test.ok) return { status: 200, body: { ...base, webhook: true, ready: false, error: test.description ?? 'sendMessage' } };
      }
    }
    const info = await tg('getWebhookInfo', {});
    const url = (info.result as { url?: string } | undefined)?.url ?? '';
    const webhook = url === env.functionUrl;
    return { status: 200, body: { ...base, webhook, ready: webhook && base.chatId && base.secret } };
  }
  return { status: 400, body: { error: 'unknown' } };
}

async function onUpdate(u: Record<string, unknown>, env: Env, db: Db, tg: TgCall): Promise<Record<string, unknown>> {
  const msg = u.message as { chat?: { id?: number | string }; text?: string } | undefined;
  if (msg?.text?.startsWith('/start')) {
    await tg('sendMessage', { chat_id: msg.chat?.id, text: `👋 TarixNoma boti.\nBu chat ID: <code>${msg.chat?.id}</code>\nUni Supabase'da TELEGRAM_ADMIN_CHAT_ID sifatida saqlang.`, parse_mode: 'HTML' });
    return { ok: true, handled: 'start' };
  }
  const cq = u.callback_query as { id: string; data?: string; message?: { chat?: { id?: number | string }; message_id?: number; text?: string } } | undefined;
  if (!cq) return { ok: true, handled: 'ignored' };
  const answer = (text: string) => tg('answerCallbackQuery', { callback_query_id: cq.id, text, show_alert: false });
  // only the admin chat may approve
  if (!env.adminChatId || String(cq.message?.chat?.id) !== String(env.adminChatId)) { await answer('Ruxsat yöq'); return { ok: false, handled: 'forbidden_chat' }; }
  const m = /^(approve|reject):([0-9a-f-]{36})$/i.exec(cq.data ?? '');
  if (!m) { await answer('Nomaʼlum buyruq'); return { ok: false, handled: 'bad_data' }; }
  const [, act, id] = m;
  const p = await db.person(id);
  if (!p) { await answer('Foydalanuvçi topilmadi'); return { ok: false, handled: 'not_found' }; }
  let status = p.status;
  if (p.status === 'pending') {
    const target = act === 'approve' ? 'approved' : 'rejected';
    if (await db.setStatus(id, target)) status = target;
  }
  const changed = status !== p.status;
  const line = `${STATUS_LINE[status] ?? status}${changed ? ` — ${when(new Date().toISOString())}` : ' (avvalroq)'}`;
  await tg('editMessageText', { chat_id: cq.message?.chat?.id, message_id: cq.message?.message_id, text: `${signupText({ ...p, status }).replace(/⏳ Holat: tasdiqlaş kutilmoqda$/, `<b>${line}</b>`)}`, parse_mode: 'HTML', reply_markup: { inline_keyboard: [] } });
  await answer(changed ? (status === 'approved' ? 'Tasdiqlandi ✅' : 'Rad etildi ❌') : `Holat allaqachon: ${STATUS_LINE[status] ?? status}`);
  return { ok: true, handled: act, status, changed };
}
