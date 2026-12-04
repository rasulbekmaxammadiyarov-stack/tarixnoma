/*
 * TarixNoma Telegram bot — shared logic of the two Edge Functions (pure TypeScript: no Deno / network
 * specifics, unit-tested with mocks in tests/telegramBot.test.ts).
 *
 *  telegram-notify  — a new sign-up ({ type: 'new_user', id } from the register form or the database
 *                     trigger): the admin chat gets the person's details with ✅ / ❌ buttons (once per
 *                     account). Admin panel: { action: 'status' | 'setup' } (admin sign-in required).
 *  telegram-webhook — Telegram updates: a button press from the admin chat approves / rejects the account
 *                     (only while pending) and the message shows the result; /start replies with the chat id.
 *
 * Only the account id is taken from callers; name, login, language and status are read from the database.
 */

/** Admin chat used when TELEGRAM_ADMIN_CHAT_ID is not set. */
export const DEFAULT_ADMIN_CHAT_ID = '826721936';

export interface Env { botToken?: string; adminChatId: string; webhookSecret?: string; webhookUrl: string }
export interface Person { id: string; name: string; login: string; role: string; status: string; createdAt: string; lang?: string }
export interface Db {
  person(id: string): Promise<Person | null>;
  /** mark as announced; false if it already was (no duplicate messages) */
  markNotified(id: string): Promise<boolean>;
  setStatus(id: string, status: 'approved' | 'rejected'): Promise<boolean>;
  isAdmin(accessToken: string): Promise<boolean>;
  /** Pro payment request with its user and a signed link to the receipt */
  payment(id: string): Promise<Payment | null>;
  /** mark the payment as announced; false if it already was */
  markPaymentNotified(id: string): Promise<boolean>;
}
export interface Payment {
  id: string; name: string; login: string; phone?: string; months: number; amount: number; note?: string;
  status: string; createdAt: string; receiptMime: string; receiptUrl?: string;
}
export const ADMIN_URL = 'https://rasulbekmaxammadiyarov-stack.github.io/tarixnoma/#/admin';
export type TgCall = (method: string, body: Record<string, unknown>) => Promise<{ ok: boolean; result?: unknown; description?: string }>;
export interface Req { method: string; header: (name: string) => string | null; body: unknown }
export interface Res { status: number; body: Record<string, unknown> }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const LANG: Record<string, string> = { kaa: 'Qoraqalpoqça', uz: 'Özbekça', ru: 'Rusça' };
const ROLE: Record<string, string> = { teacher: 'Öqituvçi', user: 'Foydalanuvçi', admin: 'Administrator' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const configured = (env: Env) => !!env.botToken;

/** "01.12.2026 18:05" in Tashkent time */
export function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}`;
}

const PENDING_LINE = '⏳ Holat: tasdiqlaş kutilmoqda';
export function signupText(p: Person): string {
  return [
    '🆕 <b>Yangi öqituvçi röyxatdan ötdi</b>',
    '',
    `👤 <b>Ism-familiya:</b> ${esc(p.name || '—')}`,
    `📧 <b>Login / e-mail:</b> ${esc(p.login || '—')}`,
    `🎓 <b>Rol:</b> ${esc(ROLE[p.role] ?? p.role)}`,
    `🌐 <b>Til:</b> ${esc(LANG[p.lang ?? ''] ?? (p.lang || '—'))}`,
    `🕒 <b>Röyxatdan ötgan:</b> ${when(p.createdAt)} (Toşkent)`,
    '',
    PENDING_LINE,
  ].join('\n');
}
export const keyboard = (id: string) => ({ inline_keyboard: [[{ text: '✅ Tasdiqlaş', callback_data: `approve:${id}` }, { text: '❌ Rad etiş', callback_data: `reject:${id}` }]] });
const STATUS_LINE: Record<string, string> = { approved: '✅ Tasdiqlandi', rejected: '❌ Rad etildi', blocked: '⛔ Bloklangan', pending: '⏳ Tasdiqlaş kutilmoqda' };
const DONE_TOAST: Record<string, string> = { approve: 'Öqituvçi hisobi tasdiqlandi!', reject: 'Öqituvçi hisobi rad etildi.' };

const sum = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export function paymentText(p: Payment): string {
  const note = (p.note ?? '').trim();
  return [
    '💳 <b>Yangi Pro tölovi (chek)</b>',
    '',
    `👤 <b>Ism-familiya:</b> ${esc(p.name || '—')}`,
    `📞 <b>Telefon:</b> ${esc(p.phone || '—')}`,
    `📧 <b>Login:</b> ${esc(p.login || '—')}`,
    `📦 <b>Tarif:</b> ${p.months} oy`,
    `💰 <b>Summa:</b> ${sum(p.amount)} söm`,
    ...(note ? [`📝 <b>Izoh:</b> ${esc(note.length > 300 ? note.slice(0, 300) + '…' : note)}`] : []),
    `🕒 <b>Yuborilgan:</b> ${when(p.createdAt)} (Toşkent)`,
    ...(p.receiptUrl ? [`🧾 <a href="${esc(p.receiptUrl)}">Chekni oçiş</a> (7 kun amal qiladi)`] : []),
    '',
    `⏳ Tekşiriş: <a href="${ADMIN_URL}">Admin panel → Tölovlar / Cheklar</a>`,
  ].join('\n');
}

/* ───────────── telegram-notify ───────────── */
export async function handleNotify(req: Req, env: Env, db: Db, tg: TgCall): Promise<Res> {
  if (req.method !== 'POST') return { status: 405, body: { error: 'method' } };
  const body = (req.body ?? {}) as Record<string, unknown>;

  // new sign-up (register form or database trigger)
  if ((body.type === 'new_user' || body.type === undefined) && typeof body.id === 'string' && !body.action) {
    if (!UUID.test(body.id)) return { status: 400, body: { error: 'id' } };
    if (!configured(env)) return { status: 200, body: { skipped: 'not_configured' } };
    const p = await db.person(body.id);
    if (!p || p.status !== 'pending') return { status: 200, body: { skipped: 'not_pending' } };
    if (!(await db.markNotified(p.id))) return { status: 200, body: { skipped: 'already_sent' } };
    const r = await tg('sendMessage', { chat_id: env.adminChatId, text: signupText(p), parse_mode: 'HTML', reply_markup: keyboard(p.id), disable_web_page_preview: true });
    return { status: 200, body: { sent: r.ok, error: r.ok ? undefined : r.description } };
  }

  // new Pro payment receipt (database trigger)
  if (body.type === 'payment' && typeof body.id === 'string') {
    if (!UUID.test(body.id)) return { status: 400, body: { error: 'id' } };
    if (!configured(env)) return { status: 200, body: { skipped: 'not_configured' } };
    const p = await db.payment(body.id);
    if (!p || p.status !== 'pending') return { status: 200, body: { skipped: 'not_pending' } };
    if (!(await db.markPaymentNotified(p.id))) return { status: 200, body: { skipped: 'already_sent' } };
    const text = paymentText(p);
    let r: Awaited<ReturnType<TgCall>> = { ok: false };
    if (p.receiptUrl) {
      const method = p.receiptMime.startsWith('image/') ? 'sendPhoto' : 'sendDocument';
      r = await tg(method, { chat_id: env.adminChatId, [method === 'sendPhoto' ? 'photo' : 'document']: p.receiptUrl, caption: text, parse_mode: 'HTML' });
    }
    if (!r.ok) r = await tg('sendMessage', { chat_id: env.adminChatId, text, parse_mode: 'HTML', disable_web_page_preview: true });
    return { status: 200, body: { sent: r.ok, error: r.ok ? undefined : r.description } };
  }

  // admin panel: what is set up; connect the webhook + test message
  if (body.action === 'status' || body.action === 'setup') {
    const token = (req.header('authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!token || !(await db.isAdmin(token))) return { status: 403, body: { error: 'forbidden' } };
    const base = { token: !!env.botToken, chatId: !!env.adminChatId, secret: !!env.webhookSecret };
    if (!env.botToken) return { status: 200, body: { ...base, ready: false } };
    if (body.action === 'setup') {
      const set = await tg('setWebhook', { url: env.webhookUrl, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true, ...(env.webhookSecret ? { secret_token: env.webhookSecret } : {}) });
      if (!set.ok) return { status: 200, body: { ...base, ready: false, error: set.description ?? 'setWebhook' } };
      const test = await tg('sendMessage', { chat_id: env.adminChatId, text: '✅ <b>TarixNoma boti ulandi.</b>\nYangi öqituvçilar haqidagi xabarlar şu yerga keladi.', parse_mode: 'HTML' });
      if (!test.ok) return { status: 200, body: { ...base, webhook: true, ready: false, error: test.description ?? 'sendMessage' } };
    }
    const info = await tg('getWebhookInfo', {});
    const webhook = ((info.result as { url?: string } | undefined)?.url ?? '') === env.webhookUrl;
    return { status: 200, body: { ...base, webhook, ready: webhook } };
  }
  return { status: 400, body: { error: 'unknown' } };
}

/* ───────────── telegram-webhook ───────────── */
export async function handleWebhook(req: Req, env: Env, db: Db, tg: TgCall): Promise<Res> {
  if (req.method !== 'POST') return { status: 405, body: { error: 'method' } };
  // with TELEGRAM_WEBHOOK_SECRET set, Telegram sends it on every update
  if (env.webhookSecret && req.header('x-telegram-bot-api-secret-token') !== env.webhookSecret) return { status: 401, body: { error: 'secret' } };
  const u = (req.body ?? {}) as Record<string, unknown>;

  const msg = u.message as { chat?: { id?: number | string }; text?: string } | undefined;
  if (msg?.text?.startsWith('/start')) {
    await tg('sendMessage', { chat_id: msg.chat?.id, text: `👋 TarixNoma boti.\nBu chat ID: <code>${msg.chat?.id}</code>`, parse_mode: 'HTML' });
    return { status: 200, body: { ok: true, handled: 'start' } };
  }
  const cq = u.callback_query as { id?: string; data?: string; from?: { id?: number | string }; message?: { chat?: { id?: number | string }; message_id?: number } } | undefined;
  if (!cq?.id) return { status: 200, body: { ok: true, handled: 'ignored' } };
  const answer = (text: string) => tg('answerCallbackQuery', { callback_query_id: cq.id, text, show_alert: false });

  // only the admin chat may approve
  if (String(cq.message?.chat?.id) !== String(env.adminChatId)) { await answer('Ruxsat yöq'); return { status: 200, body: { ok: false, handled: 'forbidden_chat' } }; }
  const m = /^(approve|reject):([0-9a-f-]{36})$/i.exec(cq.data ?? '');
  if (!m || !UUID.test(m[2])) { await answer('Nomaʼlum buyruq'); return { status: 200, body: { ok: false, handled: 'bad_data' } }; }
  const [, act, id] = m;
  const p = await db.person(id);
  if (!p) { await answer('Foydalanuvçi topilmadi'); return { status: 200, body: { ok: false, handled: 'not_found' } }; }

  // a genuine press from Telegram: answering it succeeds only for a real callback id. Without the webhook
  // secret this is what stops a forged request from approving anyone; with it, it is just the reply.
  const pending = p.status === 'pending';
  const ack = await answer(pending ? DONE_TOAST[act] : `Holat allaqachon: ${STATUS_LINE[p.status] ?? p.status}`);
  if (!ack.ok && !env.webhookSecret) return { status: 200, body: { ok: false, handled: 'unverified' } };

  let status = p.status;
  if (pending) {
    const target = act === 'approve' ? 'approved' : 'rejected';
    if (await db.setStatus(id, target)) status = target;
  }
  const changed = status !== p.status;
  const line = `${STATUS_LINE[status] ?? status}${changed ? ` — ${when(new Date().toISOString())}` : ' (avvalroq)'}`;
  await tg('editMessageText', { chat_id: cq.message?.chat?.id, message_id: cq.message?.message_id, text: signupText({ ...p, status }).replace(PENDING_LINE, `<b>${line}</b>`), parse_mode: 'HTML', reply_markup: { inline_keyboard: [] } });
  return { status: 200, body: { ok: true, handled: act, status, changed } };
}
