import type { AuthError as SbAuthError, PostgrestError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { AuthError } from './localAdapter';
import type { AuthAdapter, LoginResult, Role, Status, Tier, User } from './types';
import { sessionApi, type EndReason } from '@/lib/security';

/** set when the start-up check finds this device was replaced / reset by an admin */
let ended: EndReason | null = null;

/*
 * Supabase backend: Auth (e-mail + password) + Postgres with Row Level Security.
 * Schema, policies and RPCs: supabase/schema.sql. New sign-ups get a 'pending' profile
 * from a database trigger; only approved profiles may enter. The first administrator is
 * claimed once with a one-time setup code (claim_admin RPC).
 */
const sb = () => {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
};

interface ProfileRow { id: string; name: string; login: string; role: Role; status: Status; tier: Tier; created_at: string; approved_at: string | null }
const toUser = (p: ProfileRow): User => ({
  id: p.id, name: p.name, login: p.login, role: p.role, status: p.status, tier: p.tier,
  createdAt: Date.parse(p.created_at), approvedAt: p.approved_at ? Date.parse(p.approved_at) : undefined,
});
const email = (login: string) => login.trim().toLowerCase();

/** Translate Supabase errors into the app's error codes. */
function mapAuthError(e: SbAuthError | PostgrestError | Error): AuthError {
  const code = (e as { code?: string }).code ?? '';
  const msg = e.message ?? '';
  if (code === 'user_already_exists' || code === 'email_exists' || /already registered/i.test(msg)) return new AuthError('exists');
  if (code === 'email_address_invalid' || code === 'validation_failed' || /invalid.*email|email.*invalid/i.test(msg)) return new AuthError('email');
  if (code === 'weak_password') return new AuthError('weak');
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return new AuthError('rate');
  if (code === 'email_not_confirmed' || /sending (confirmation|magic link) email|confirm/i.test(msg)) return new AuthError('confirm');
  if (/last_admin/.test(msg)) return new AuthError('lastAdmin');
  return new AuthError('unknown');
}

async function profile(id: string): Promise<User | null> {
  const { data, error } = await sb().from('profiles').select('*').eq('id', id).maybeSingle<ProfileRow>();
  if (error || !data) return null;
  return toUser(data);
}

export const supabaseAdapter: AuthAdapter = {
  kind: 'supabase',

  async needsSetup() {
    const { data, error } = await sb().rpc('admin_exists');
    return !error && data === false;
  },

  async createAdmin({ name, login, password, setupCode }) {
    if (password.length < 8) throw new AuthError('weak');
    const client = sb();
    const { data, error } = await client.auth.signUp({ email: email(login), password, options: { data: { name: name.trim(), login: email(login), role: 'teacher' } } });
    // a previous attempt (e.g. with a mistyped code) may already have created this account:
    // then sign in with the same password and claim with it
    if (error && mapAuthError(error).code !== 'exists') throw mapAuthError(error);
    if (error || !data.session) {
      // e-mail confirmation is switched on in the project → sign-in is refused until it is turned off
      const r = await client.auth.signInWithPassword({ email: email(login), password });
      if (r.error) throw mapAuthError(r.error).code === 'confirm' ? new AuthError('confirm') : new AuthError(error ? 'exists' : 'unknown');
    }
    const { data: ok, error: rpcErr } = await client.rpc('claim_admin', { code: (setupCode ?? '').trim().toUpperCase() });
    if (rpcErr || ok !== true) { await client.auth.signOut(); throw new AuthError('badCode'); }
    const me = (await client.auth.getUser()).data.user;
    const u = me ? await profile(me.id) : null;
    if (!u) throw new AuthError('unknown');
    return u;
  },

  async register({ name, login, password, role }) {
    if (password.length < 8) throw new AuthError('weak');
    const client = sb();
    // the interface language is shown to the admin in the Telegram sign-up notice
    let lang = 'kaa'; try { lang = localStorage.getItem('tarixnoma.lang') || 'kaa'; } catch { /* ignore */ }
    const { data, error } = await client.auth.signUp({ email: email(login), password, options: { data: { name: name.trim(), login: email(login), role, lang } } });
    if (error) throw mapAuthError(error);
    // Supabase hides "already registered" by returning a user without identities
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new AuthError('exists');
    // tell the admin on Telegram (the database trigger does the same; the function sends it only once).
    // Never awaited and never fails the sign-up.
    if (data.user?.id) {
      try { void client.functions.invoke('telegram-notify', { body: { type: 'new_user', id: data.user.id } }).catch(() => undefined); } catch { /* ignore */ }
    }
    if (data.session) await client.auth.signOut(); // pending accounts don't stay signed in
    return { id: data.user?.id ?? '', name: name.trim(), login: email(login), role, status: 'pending', tier: 'free', createdAt: Date.now() };
  },

  async login(login, password): Promise<LoginResult> {
    const client = sb();
    const { data, error } = await client.auth.signInWithPassword({ email: email(login), password });
    if (error) {
      const m = mapAuthError(error);
      return { ok: false, reason: m.code === 'confirm' ? 'unconfirmed' : 'invalid' };
    }
    const u = await profile(data.user.id);
    if (!u || u.status !== 'approved') {
      await client.auth.signOut();
      return { ok: false, reason: u ? u.status as Exclude<Status, 'approved'> : 'pending' };
    }
    // one active device per account: this sign-in becomes the active one (or is refused by the switch limit)
    try {
      const c = await sessionApi.claim();
      if (!c.ok) {
        await client.auth.signOut({ scope: 'local' });
        return { ok: false, reason: c.reason === 'limit' ? (c.perHour ? 'limitHour' : 'limit') : 'invalid' };
      }
    } catch {
      await client.auth.signOut({ scope: 'local' });
      return { ok: false, reason: 'invalid' };
    }
    return { ok: true, user: u };
  },

  async current() {
    const client = sb();
    const { data } = await client.auth.getSession();
    if (!data.session) return null;
    const u = await profile(data.session.user.id);
    if (!u || u.status !== 'approved') { await client.auth.signOut(); return null; }
    // still the account's active device?
    try {
      const s = await sessionApi.touch();
      if (!s.ok && s.reason === 'none') {
        const c = await sessionApi.claim();   // signed in before the device lock existed
        if (!c.ok) { await client.auth.signOut({ scope: 'local' }); return null; }
      } else if (!s.ok && (s.reason === 'replaced' || s.reason === 'reset')) {
        ended = s.reason;
        await client.auth.signOut({ scope: 'local' });
        return null;
      }
    } catch { /* offline: the database still refuses data to a replaced device */ }
    return u;
  },

  takeEnded() { const e = ended; ended = null; return e; },

  async logout() { await sessionApi.release(); await sb().auth.signOut({ scope: 'local' }); },

  async listUsers() {
    const { data, error } = await sb().from('profiles').select('*').order('created_at', { ascending: false });
    if (error) throw mapAuthError(error);
    return (data as ProfileRow[]).map(toUser);
  },

  async updateUser(id, patch) {
    const { data, error } = await sb().from('profiles').update(patch).eq('id', id).select('*').single<ProfileRow>();
    if (error) throw mapAuthError(error);
    return toUser(data);
  },

  async deleteUser(id) {
    const { error } = await sb().rpc('admin_delete_user', { target: id });
    if (error) throw mapAuthError(error);
  },

  async resetPassword(id, password) {
    if (password.length < 8) throw new AuthError('weak');
    const { error } = await sb().rpc('admin_set_password', { target: id, new_password: password });
    if (error) throw mapAuthError(error);
  },

  async getSettings() {
    const { data } = await sb().from('app_settings').select('*').eq('id', 1).maybeSingle<{ paid_mode: boolean; max_switches_day?: number; max_switches_hour?: number }>();
    return { paidMode: !!data?.paid_mode, maxSwitchesDay: data?.max_switches_day ?? 6, maxSwitchesHour: data?.max_switches_hour ?? 3 };
  },

  async saveSettings(s) {
    const { error } = await sb().from('app_settings').update({
      paid_mode: s.paidMode, updated_at: new Date().toISOString(),
      ...(s.maxSwitchesDay ? { max_switches_day: s.maxSwitchesDay } : {}), ...(s.maxSwitchesHour ? { max_switches_hour: s.maxSwitchesHour } : {}),
    }).eq('id', 1);
    if (error) throw mapAuthError(error);
  },
};
