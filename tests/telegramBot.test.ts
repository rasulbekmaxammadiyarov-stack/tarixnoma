import { describe, expect, it } from 'vitest';
import { DEFAULT_ADMIN_CHAT_ID, handleNotify, handleWebhook, signupText, when, type Db, type Env, type Payment, type Person, type Req, type TgCall } from '../supabase/functions/_shared/telegram';

const ID = '1d9bcfdb-c538-4bc9-bf3e-5e201951f45b';
const ENV: Env = { botToken: '123:abc', adminChatId: DEFAULT_ADMIN_CHAT_ID, webhookSecret: 's3cret', webhookUrl: 'https://x.supabase.co/functions/v1/telegram-webhook' };

function setup(person: Partial<Person> = {}, tgOk = (_m: string) => true) {
  const p: Person = { id: ID, name: 'Madina <Karimova>', login: 'madina@school.uz', role: 'teacher', status: 'pending', createdAt: '2026-12-01T13:05:00Z', lang: 'kaa', ...person };
  const pay: Payment = { id: ID, name: 'Madina', login: 'madina', phone: '+998 90 123 45 67', months: 6, amount: 135000, note: 'Click <orqali>', status: 'pending', createdAt: '2026-12-01T13:05:00Z', receiptMime: 'image/png', receiptUrl: 'https://x.supabase.co/storage/v1/object/sign/receipts/a.png?token=t' };
  const state = { notified: false, payNotified: false, pay, status: p.status, calls: [] as { method: string; body: Record<string, unknown> }[] };
  const db: Db = {
    person: async (id) => (id === ID ? { ...p, status: state.status } : null),
    markNotified: async () => { if (state.notified) return false; state.notified = true; return true; },
    setStatus: async (_id, s) => { if (state.status !== 'pending') return false; state.status = s; return true; },
    isAdmin: async (t) => t === 'admin-jwt',
    payment: async (id) => (id === ID ? { ...state.pay } : null),
    markPaymentNotified: async () => { if (state.payNotified) return false; state.payNotified = true; return true; },
  };
  const tg: TgCall = async (method, body) => {
    state.calls.push({ method, body });
    if (method === 'getWebhookInfo') return { ok: true, result: { url: ENV.webhookUrl } };
    return { ok: tgOk(method), description: tgOk(method) ? undefined : 'Bad Request: query is too old or query ID is invalid' };
  };
  return { db, tg, state };
}
const req = (body: unknown, headers: Record<string, string> = {}): Req => ({ method: 'POST', header: (n) => headers[n.toLowerCase()] ?? null, body });
const press = (data: string, chat: number | string = DEFAULT_ADMIN_CHAT_ID, secret: string | null = 's3cret') =>
  req({ callback_query: { id: 'cq1', data, from: { id: 1 }, message: { chat: { id: Number(chat) }, message_id: 55 } } }, secret ? { 'x-telegram-bot-api-secret-token': secret } : {});

describe('telegram-notify', () => {
  it('formats the sign-up message (escaped, Tashkent time, language)', () => {
    const t = signupText({ id: ID, name: 'A <b>', login: 'a@b.uz', role: 'teacher', status: 'pending', createdAt: '2026-12-01T13:05:00Z', lang: 'uz' });
    expect(t).toContain('A &lt;b&gt;');
    expect(t).toContain('Öqituvçi');
    expect(t).toContain('Özbekça');
    expect(when('2026-12-01T13:05:00Z')).toBe('01.12.2026 18:05');
  });

  it('register form ({ id }) → message to the default admin chat with approve / reject buttons, once', async () => {
    const { db, tg, state } = setup();
    expect(DEFAULT_ADMIN_CHAT_ID).toBe('826721936');
    const r = await handleNotify(req({ id: ID }), ENV, db, tg);
    expect(r.body.sent).toBe(true);
    const msg = state.calls.find((c) => c.method === 'sendMessage')!;
    expect(msg.body.chat_id).toBe('826721936');
    expect(String(msg.body.text)).toContain('madina@school.uz');
    expect(String(msg.body.text)).toContain('Qoraqalpoqça');
    expect(msg.body.reply_markup).toEqual({ inline_keyboard: [[{ text: '✅ Tasdiqlaş', callback_data: `approve:${ID}` }, { text: '❌ Rad etiş', callback_data: `reject:${ID}` }]] });
    // the database trigger arrives too → not sent twice
    expect((await handleNotify(req({ type: 'new_user', id: ID }), ENV, db, tg)).body.skipped).toBe('already_sent');
  });

  it('no bot token → sign-up unaffected, nothing sent; bad id refused', async () => {
    const { db, tg, state } = setup();
    expect((await handleNotify(req({ id: ID }), { ...ENV, botToken: undefined }, db, tg)).body.skipped).toBe('not_configured');
    expect(state.calls).toHaveLength(0);
    expect((await handleNotify(req({ id: 'x; drop table' }), ENV, db, tg)).status).toBe(400);
  });

  it('admin panel: only admins; setup registers the telegram-webhook URL with the secret', async () => {
    const { db, tg, state } = setup();
    expect((await handleNotify(req({ action: 'status' }), ENV, db, tg)).status).toBe(403);
    const r = await handleNotify(req({ action: 'setup' }, { authorization: 'Bearer admin-jwt' }), ENV, db, tg);
    expect(r.body.ready).toBe(true);
    expect(state.calls.find((c) => c.method === 'setWebhook')!.body).toMatchObject({ url: ENV.webhookUrl, secret_token: 's3cret' });
  });
});

describe('telegram-webhook', () => {
  it('✅ from the admin chat approves, edits the message, answers "Öqituvçi hisobi tasdiqlandi!"', async () => {
    const { db, tg, state } = setup();
    const r = await handleWebhook(press(`approve:${ID}`), ENV, db, tg);
    expect(r.body).toMatchObject({ handled: 'approve', status: 'approved', changed: true });
    expect(state.status).toBe('approved');
    const edit = state.calls.find((c) => c.method === 'editMessageText')!;
    expect(String(edit.body.text)).toContain('✅ Tasdiqlandi');
    expect(edit.body.reply_markup).toEqual({ inline_keyboard: [] });
    expect(state.calls.find((c) => c.method === 'answerCallbackQuery')!.body.text).toBe('Öqituvçi hisobi tasdiqlandi!');
    // a later press changes nothing
    expect((await handleWebhook(press(`reject:${ID}`), ENV, db, tg)).body.changed).toBe(false);
  });

  it('❌ rejects and the message says "❌ Rad etildi"', async () => {
    const { db, tg, state } = setup();
    await handleWebhook(press(`reject:${ID}`), ENV, db, tg);
    expect(state.status).toBe('rejected');
    expect(String(state.calls.find((c) => c.method === 'editMessageText')!.body.text)).toContain('❌ Rad etildi');
  });

  it('refuses other chats, wrong secret and bad data', async () => {
    const { db, tg, state } = setup();
    expect((await handleWebhook(press(`approve:${ID}`, 999), ENV, db, tg)).body.handled).toBe('forbidden_chat');
    expect((await handleWebhook(press(`approve:${ID}`, DEFAULT_ADMIN_CHAT_ID, 'guess'), ENV, db, tg)).status).toBe(401);
    expect((await handleWebhook(press('approve:../../x'), ENV, db, tg)).body.handled).toBe('bad_data');
    expect(state.status).toBe('pending');
  });

  it('without a webhook secret: a forged press (Telegram does not know the callback id) changes nothing', async () => {
    const { db, tg, state } = setup({}, (m) => m !== 'answerCallbackQuery');
    const r = await handleWebhook(press(`approve:${ID}`, DEFAULT_ADMIN_CHAT_ID, null), { ...ENV, webhookSecret: undefined }, db, tg);
    expect(r.body.handled).toBe('unverified');
    expect(state.status).toBe('pending');
  });

  it('without a webhook secret: a genuine press still works', async () => {
    const { db, tg, state } = setup();
    await handleWebhook(press(`approve:${ID}`, DEFAULT_ADMIN_CHAT_ID, null), { ...ENV, webhookSecret: undefined }, db, tg);
    expect(state.status).toBe('approved');
  });

  it('/start replies with the chat id', async () => {
    const { db, tg, state } = setup();
    await handleWebhook(req({ message: { chat: { id: 4242 }, text: '/start' } }, { 'x-telegram-bot-api-secret-token': 's3cret' }), ENV, db, tg);
    expect(String(state.calls[0].body.text)).toContain('4242');
  });
});

describe('telegram-notify: payments', () => {
  it('sends the receipt photo with name, phone, login, plan and amount once', async () => {
    const { db, tg, state } = setup();
    const r = await handleNotify(req({ type: 'payment', id: ID }), ENV, db, tg);
    expect(r.body.sent).toBe(true);
    expect(state.calls).toHaveLength(1);
    const c = state.calls[0];
    expect(c.method).toBe('sendPhoto');
    expect(c.body.photo).toBe(state.pay.receiptUrl);
    const cap = String(c.body.caption);
    for (const s of ['Madina', '+998 90 123 45 67', 'madina', '6 oy', '135 000 söm', 'Click &lt;orqali&gt;', '#/admin']) expect(cap).toContain(s);
    expect((await handleNotify(req({ type: 'payment', id: ID }), ENV, db, tg)).body.skipped).toBe('already_sent');
  });
  it('PDF goes as a document; falls back to a text message with the link', async () => {
    const { db, tg, state } = setup({}, (m) => m !== 'sendDocument');
    state.pay.receiptMime = 'application/pdf';
    const r = await handleNotify(req({ type: 'payment', id: ID }), ENV, db, tg);
    expect(state.calls.map((c) => c.method)).toEqual(['sendDocument', 'sendMessage']);
    expect(String(state.calls[1].body.text)).toContain('Chekni oçiş');
    expect(r.body.sent).toBe(true);
  });
  it('skips resolved payments, bad ids and a missing token', async () => {
    const { db, tg, state } = setup();
    state.pay.status = 'approved';
    expect((await handleNotify(req({ type: 'payment', id: ID }), ENV, db, tg)).body.skipped).toBe('not_pending');
    expect((await handleNotify(req({ type: 'payment', id: 'nope' }), ENV, db, tg)).status).toBe(400);
    expect((await handleNotify(req({ type: 'payment', id: ID }), { ...ENV, botToken: undefined }, db, tg)).body.skipped).toBe('not_configured');
    expect(state.calls).toHaveLength(0);
  });
});
