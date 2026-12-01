import { describe, expect, it } from 'vitest';
import { handle, signupText, when, type Db, type Env, type Person, type Req, type TgCall } from '../supabase/functions/telegram-bot/core';

const ID = '1d9bcfdb-c538-4bc9-bf3e-5e201951f45b';
const ENV: Env = { botToken: '123:abc', adminChatId: '777', webhookSecret: 's3cret', functionUrl: 'https://x.supabase.co/functions/v1/telegram-bot' };

function setup(person: Partial<Person> = {}) {
  const p: Person = { id: ID, name: 'Madina <Karimova>', login: 'madina@school.uz', role: 'teacher', status: 'pending', createdAt: '2026-12-01T13:05:00Z', lang: 'kaa', ...person };
  const state = { notified: false, status: p.status, calls: [] as { method: string; body: Record<string, unknown> }[], admin: true };
  const db: Db = {
    person: async (id) => (id === ID ? { ...p, status: state.status } : null),
    markNotified: async () => { if (state.notified) return false; state.notified = true; return true; },
    setStatus: async (_id, s) => { if (state.status !== 'pending') return false; state.status = s; return true; },
    isAdmin: async (t) => state.admin && t === 'admin-jwt',
  };
  const tg: TgCall = async (method, body) => { state.calls.push({ method, body }); return method === 'getWebhookInfo' ? { ok: true, result: { url: ENV.functionUrl } } : { ok: true }; };
  return { db, tg, state };
}
const req = (body: unknown, headers: Record<string, string> = {}): Req => ({ method: 'POST', header: (n) => headers[n.toLowerCase()] ?? null, body });
const press = (data: string, chat = 777) => req({ callback_query: { id: 'cq1', data, message: { chat: { id: chat }, message_id: 55 } } }, { 'x-telegram-bot-api-secret-token': 's3cret' });

describe('telegram bot', () => {
  it('formats the sign-up message (escaped, Tashkent time, language)', () => {
    const t = signupText({ id: ID, name: 'A <b>', login: 'a@b.uz', role: 'teacher', status: 'pending', createdAt: '2026-12-01T13:05:00Z', lang: 'uz' });
    expect(t).toContain('A &lt;b&gt;');
    expect(t).toContain('Öqituvçi');
    expect(t).toContain('Özbekça');
    expect(when('2026-12-01T13:05:00Z')).toBe('01.12.2026 18:05');
  });

  it('announces a new pending account once, with approve / reject buttons', async () => {
    const { db, tg, state } = setup();
    const r = await handle(req({ type: 'new_user', id: ID }), ENV, db, tg);
    expect(r.body.sent).toBe(true);
    const msg = state.calls.find((c) => c.method === 'sendMessage')!;
    expect(msg.body.chat_id).toBe('777');
    expect(String(msg.body.text)).toContain('madina@school.uz');
    expect(String(msg.body.text)).toContain('Qoraqalpoqça');
    expect(JSON.stringify(msg.body.reply_markup)).toContain(`approve:${ID}`);
    expect(JSON.stringify(msg.body.reply_markup)).toContain(`reject:${ID}`);
    const again = await handle(req({ type: 'new_user', id: ID }), ENV, db, tg);
    expect(again.body.skipped).toBe('already_sent');
  });

  it('bot not configured → sign-up is not affected, nothing sent', async () => {
    const { db, tg, state } = setup();
    const r = await handle(req({ type: 'new_user', id: ID }), { functionUrl: ENV.functionUrl }, db, tg);
    expect(r.status).toBe(200);
    expect(r.body.skipped).toBe('not_configured');
    expect(state.calls).toHaveLength(0);
  });

  it('✅ from the admin chat approves the account and updates the message', async () => {
    const { db, tg, state } = setup();
    const r = await handle(press(`approve:${ID}`), ENV, db, tg);
    expect(r.body).toMatchObject({ handled: 'approve', status: 'approved', changed: true });
    expect(state.status).toBe('approved');
    const edit = state.calls.find((c) => c.method === 'editMessageText')!;
    expect(String(edit.body.text)).toContain('✅ Tasdiqlandi');
    expect(edit.body.reply_markup).toEqual({ inline_keyboard: [] });
    // pressing again later does not change anything
    const again = await handle(press(`reject:${ID}`), ENV, db, tg);
    expect(again.body.changed).toBe(false);
    expect(state.status).toBe('approved');
  });

  it('❌ rejects', async () => {
    const { db, tg, state } = setup();
    await handle(press(`reject:${ID}`), ENV, db, tg);
    expect(state.status).toBe('rejected');
  });

  it('refuses wrong secret, other chats and bad data', async () => {
    const { db, tg, state } = setup();
    expect((await handle(req({}, { 'x-telegram-bot-api-secret-token': 'nope' }), ENV, db, tg)).status).toBe(401);
    const other = await handle(press(`approve:${ID}`, 999), ENV, db, tg);
    expect(other.body.handled).toBe('forbidden_chat');
    expect(state.status).toBe('pending');
    expect((await handle(press('approve:../../x'), ENV, db, tg)).body.handled).toBe('bad_data');
  });

  it('admin panel: only admins; setup registers the webhook with the secret', async () => {
    const { db, tg, state } = setup();
    expect((await handle(req({ action: 'status' }), ENV, db, tg)).status).toBe(403);
    const r = await handle(req({ action: 'setup' }, { authorization: 'Bearer admin-jwt' }), ENV, db, tg);
    expect(r.body.ready).toBe(true);
    const set = state.calls.find((c) => c.method === 'setWebhook')!;
    expect(set.body).toMatchObject({ url: ENV.functionUrl, secret_token: 's3cret' });
    const st = await handle(req({ action: 'status' }, { authorization: 'Bearer admin-jwt' }), { functionUrl: ENV.functionUrl }, db, tg);
    expect(st.body).toMatchObject({ token: false, ready: false });
  });

  it('/start replies with the chat id', async () => {
    const { db, tg, state } = setup();
    await handle(req({ message: { chat: { id: 4242 }, text: '/start' } }, { 'x-telegram-bot-api-secret-token': 's3cret' }), ENV, db, tg);
    expect(String(state.calls[0].body.text)).toContain('4242');
  });
});
