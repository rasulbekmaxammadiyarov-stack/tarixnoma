import type { AccountRequest, AuthAdapter, AuthSettings, LoginResult, StoredUser, User } from './types';
import { cleanSettings } from '@/lib/subscription';

/*
 * Local (single-browser) auth backend for demos and offline use.
 * Passwords are salted + SHA-256 hashed via Web Crypto, but everything lives in this
 * browser's localStorage, so it is NOT a security boundary — use the Supabase adapter
 * for real accounts shared across devices.
 */
const USERS = 'tarixnoma.users';
const SESSION = 'tarixnoma.session';
const SETTINGS = 'tarixnoma.authSettings';
const REQUESTS = 'tarixnoma.accountRequests';
const PHONE = /^\+998[0-9]{9}$/;
export const SUB_SETTINGS = 'tarixnoma.subscription';

const read = <T,>(k: string, fb: T): T => { try { const r = localStorage.getItem(k); return r ? (JSON.parse(r) as T) : fb; } catch { return fb; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };
const users = () => read<StoredUser[]>(USERS, []);
const saveUsers = (u: StoredUser[]) => write(USERS, u);
const strip = ({ salt: _s, hash: _h, ...u }: StoredUser): User => u; // eslint-disable-line @typescript-eslint/no-unused-vars
const norm = (login: string) => login.trim().toLowerCase();
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`);

async function hash(password: string, salt: string) {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function newSalt() {
  const a = new Uint8Array(16); crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export type AuthErrorCode = 'exists' | 'weak' | 'notfound' | 'lastAdmin' | 'email' | 'confirm' | 'rate' | 'badCode' | 'phone' | 'tooMany' | 'forbidden' | 'unknown';
export class AuthError extends Error { constructor(public code: AuthErrorCode) { super(code); } }

export const localAdapter: AuthAdapter = {
  kind: 'local',
  async needsSetup() { return !users().some((u) => u.role === 'admin'); },

  async createAdmin({ name, login, password }) {
    if (!(await this.needsSetup())) throw new AuthError('exists');
    if (password.length < 8) throw new AuthError('weak');
    const salt = newSalt();
    const u: StoredUser = { id: uid(), name: name.trim(), login: norm(login), role: 'admin', status: 'approved', tier: 'pro', createdAt: Date.now(), approvedAt: Date.now(), salt, hash: await hash(password, salt) };
    saveUsers([...users(), u]);
    write(SESSION, { userId: u.id });
    return strip(u);
  },

  async register({ name, login, password, role }) {
    if (password.length < 8) throw new AuthError('weak');
    if (users().some((u) => u.login === norm(login))) throw new AuthError('exists');
    const salt = newSalt();
    const u: StoredUser = { id: uid(), name: name.trim(), login: norm(login), role, status: 'pending', tier: 'free', createdAt: Date.now(), salt, hash: await hash(password, salt) };
    saveUsers([...users(), u]);
    return strip(u);
  },

  async login(login, password): Promise<LoginResult> {
    const u = users().find((x) => x.login === norm(login));
    if (!u || (await hash(password, u.salt)) !== u.hash) return { ok: false, reason: 'invalid' };
    if (u.status !== 'approved') return { ok: false, reason: u.status };
    write(SESSION, { userId: u.id });
    return { ok: true, user: strip(u) };
  },

  async current() {
    const s = read<{ userId?: string } | null>(SESSION, null);
    const u = s?.userId ? users().find((x) => x.id === s.userId) : undefined;
    return u && u.status === 'approved' ? strip(u) : null;
  },

  async logout() { try { localStorage.removeItem(SESSION); } catch { /* ignore */ } },

  async listUsers() { return users().map(strip).sort((a, b) => b.createdAt - a.createdAt); },

  async updateUser(id, patch) {
    const list = users();
    const i = list.findIndex((u) => u.id === id);
    if (i < 0) throw new AuthError('notfound');
    const next = { ...list[i], ...patch };
    // never remove the last approved administrator
    const admins = list.filter((u) => u.role === 'admin' && u.status === 'approved');
    if (list[i].role === 'admin' && admins.length === 1 && (next.role !== 'admin' || next.status !== 'approved')) throw new AuthError('lastAdmin');
    if (patch.status === 'approved' && !list[i].approvedAt) next.approvedAt = Date.now();
    // approval starts the free trial once (same rule as the database trigger)
    if (patch.status === 'approved' && list[i].status !== 'approved' && next.role !== 'admin' && !next.trialStartedAt) {
      const days = cleanSettings(read(SUB_SETTINGS, null)).trialDays;
      next.trialStartedAt = Date.now();
      next.proExpiresAt = Math.max(next.proExpiresAt ?? 0, Date.now() + days * 86_400_000);
      if (next.subscriptionStatus !== 'active') next.subscriptionStatus = 'trial';
    }
    list[i] = next; saveUsers(list);
    return strip(next);
  },

  async deleteUser(id) {
    const list = users();
    const u = list.find((x) => x.id === id);
    if (u?.role === 'admin' && list.filter((x) => x.role === 'admin').length === 1) throw new AuthError('lastAdmin');
    saveUsers(list.filter((x) => x.id !== id));
  },

  async resetPassword(id, password) {
    if (password.length < 8) throw new AuthError('weak');
    const list = users();
    const u = list.find((x) => x.id === id);
    if (!u) throw new AuthError('notfound');
    u.salt = newSalt(); u.hash = await hash(password, u.salt);
    saveUsers(list);
  },

  async getSettings() { return read<AuthSettings>(SETTINGS, { paidMode: false }); },
  async saveSettings(s) { write(SETTINGS, s); },

  async updateMyProfile({ phone, avatarPath }) {
    const me = await this.current();
    if (!me) throw new AuthError('forbidden');
    if (phone && !PHONE.test(phone)) throw new AuthError('phone');
    const list = users();
    const u = list.find((x) => x.id === me.id)!;
    u.phone = phone || undefined; u.avatarPath = avatarPath || undefined;
    saveUsers(list);
    return strip(u);
  },
  async requestChange(kind, value, note) {
    const me = await this.current();
    if (!me) throw new AuthError('forbidden');
    const v = value.trim().toLowerCase();
    if (kind === 'email' && !v) throw new AuthError('email');
    const all = read<AccountRequest[]>(REQUESTS, []);
    if (all.filter((r) => r.userId === me.id && r.status === 'pending').length >= 3) throw new AuthError('tooMany');
    write(REQUESTS, [{ id: uid(), userId: me.id, kind, newValue: kind === 'email' ? v : undefined, note: note.slice(0, 300), status: 'pending', createdAt: Date.now() }, ...all]);
  },
  async myRequests() { const me = await this.current(); return read<AccountRequest[]>(REQUESTS, []).filter((r) => r.userId === me?.id); },
  async listRequests() { return read<AccountRequest[]>(REQUESTS, []); },
  async resolveRequest(id, approve, tempPassword) {
    const all = read<AccountRequest[]>(REQUESTS, []);
    const r = all.find((x) => x.id === id);
    if (!r || r.status !== 'pending') throw new AuthError('unknown');
    if (approve) {
      if (r.kind === 'email') await this.adminUpdateProfile(r.userId, { ...(() => { const u = users().find((x) => x.id === r.userId)!; return { name: u.name, phone: u.phone ?? '' }; })(), email: r.newValue! });
      else await this.resetPassword(r.userId, tempPassword ?? '');
    }
    r.status = approve ? 'approved' : 'rejected'; r.resolvedAt = Date.now();
    write(REQUESTS, all);
  },
  async adminUpdateProfile(id, { name, phone, email }) {
    if (phone && !PHONE.test(phone)) throw new AuthError('phone');
    const list = users();
    const login = norm(email);
    if (!login) throw new AuthError('email');
    if (list.some((x) => x.id !== id && x.login === login)) throw new AuthError('exists');
    const u = list.find((x) => x.id === id);
    if (!u) throw new AuthError('notfound');
    u.name = name.trim() || u.name; u.phone = phone || undefined; u.login = login;
    saveUsers(list);
  },
};
