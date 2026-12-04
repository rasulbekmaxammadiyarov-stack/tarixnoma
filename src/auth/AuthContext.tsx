import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { localAdapter } from './localAdapter';
import { supabaseAdapter } from './supabaseAdapter';
import { cloudEnabled } from '@/lib/supabase';
import type { AccountRequest, AuthSettings, Role, User } from './types';
import type { EndReason } from '@/lib/security';
import { subState, type SubState } from '@/lib/subscription';

/** Supabase (shared cloud accounts) when configured at build time, otherwise the local demo backend. */
const adapter = cloudEnabled ? supabaseAdapter : localAdapter;

interface AuthValue {
  ready: boolean;
  /** 'supabase' when accounts live in the cloud database */
  backend: 'local' | 'supabase';
  user: User | null;
  needsSetup: boolean;
  settings: AuthSettings;
  isAdmin: boolean;
  /** create/edit/delete materials, export/import/reset, user management */
  canManage: boolean;
  /** Pro subscription right now (trial / paid / lifetime / expired), by the clock */
  sub: SubState;
  /** subscriptions are enforced (admin: paid mode on) */
  paidMode: boolean;
  /** access to a material: everything is PRO unless marked free; locked = a card without content (no Pro) */
  canAccess: (tier?: 'free' | 'pro', locked?: boolean) => boolean;
  /** re-read the signed-in account (e.g. after a payment was approved) */
  refreshMe: () => Promise<void>;
  createAdmin: typeof adapter.createAdmin;
  register: typeof adapter.register;
  login: typeof adapter.login;
  logout: () => Promise<void>;
  /** sign out because the system ended this device's session; the reason is shown afterwards */
  forceLogout: (reason: EndReason) => Promise<void>;
  /** why the last sign-in was ended by the system (until dismissed) */
  endNotice: EndReason | null;
  dismissEndNotice: () => void;
  users: User[];
  refreshUsers: () => Promise<void>;
  updateUser: (id: string, patch: Partial<Pick<User, 'name' | 'role' | 'status' | 'tier'>>) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;
  resetPassword: (id: string, password: string) => Promise<void>;
  saveSettings: (s: AuthSettings) => Promise<void>;
  /** own phone + picture (what users may change themselves) */
  updateMyProfile: (p: { phone: string; avatarPath: string }) => Promise<void>;
  requestChange: (kind: AccountRequest['kind'], value: string, note: string) => Promise<void>;
  myRequests: () => Promise<AccountRequest[]>;
  listRequests: () => Promise<AccountRequest[]>;
  resolveRequest: (id: string, approve: boolean, tempPassword?: string) => Promise<void>;
  adminUpdateProfile: (id: string, p: { name: string; phone: string; email: string }) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** a replaced device just drops its own sign-in (the server already ended it) */
async function supabaseSignOutLocal() {
  const { supabase } = await import('@/lib/supabase');
  if (supabase) await supabase.auth.signOut({ scope: 'local' });
  else await adapter.logout();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [settings, setSettings] = useState<AuthSettings>({ paidMode: false });
  const [users, setUsers] = useState<User[]>([]);
  const [endNotice, setEndNotice] = useState<EndReason | null>(null);

  const refreshUsers = useCallback(async () => { setUsers(await adapter.listUsers()); }, []);

  useEffect(() => {
    (async () => {
      const [setup, cur, st] = await Promise.all([adapter.needsSetup(), adapter.current(), adapter.getSettings()]);
      setNeedsSetup(setup); setUser(cur); setSettings(st); setEndNotice(adapter.takeEnded?.() ?? null); setReady(true);
    })();
  }, []);
  useEffect(() => { if (user?.role === 'admin') void refreshUsers(); }, [user, refreshUsers]);
  // react to changes made in another tab (e.g. admin approves / blocks a user)
  useEffect(() => {
    const h = async (e: StorageEvent) => {
      if (!e.key?.startsWith('tarixnoma.users') && e.key !== 'tarixnoma.session' && e.key !== 'tarixnoma.authSettings') return;
      setUser(await adapter.current()); setSettings(await adapter.getSettings()); setNeedsSetup(await adapter.needsSetup());
    };
    window.addEventListener('storage', h);
    return () => window.removeEventListener('storage', h);
  }, []);

  const isAdmin = user?.role === 'admin';
  // the clock moves on: re-check the subscription every minute (a trial ends while the page is open)
  const [tick, setTick] = useState(0);
  useEffect(() => { const iv = window.setInterval(() => setTick((n) => n + 1), 60_000); return () => window.clearInterval(iv); }, []);
  const sub = useMemo(() => subState(user), [user, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const value = useMemo<AuthValue>(() => ({
    ready, backend: adapter.kind, user, needsSetup, settings, isAdmin,
    canManage: isAdmin,
    sub, paidMode: settings.paidMode,
    canAccess: (tier, locked) => isAdmin || (!locked && (!settings.paidMode || tier === 'free' || sub.pro)),
    refreshMe: async () => { const u = await adapter.current(); if (u) setUser(u); },
    createAdmin: async (input) => { const u = await adapter.createAdmin(input); setUser(u); setNeedsSetup(false); return u; },
    register: (input) => adapter.register(input),
    login: async (login, password) => { const r = await adapter.login(login, password); if (r.ok) setUser(r.user); return r; },
    // the cloud curriculum cache belongs to the signed-in account (PRO rows may differ)
    logout: async () => { await adapter.logout(); try { localStorage.removeItem('tarixnoma.cloud.cache'); } catch { /* ignore */ } setUser(null); },
    forceLogout: async (reason) => {
      // hide everything at once; dropping the sign-in itself may take a moment
      setEndNotice(reason); setUser(null);
      try { localStorage.removeItem('tarixnoma.cloud.cache'); } catch { /* ignore */ }
      try { await supabaseSignOutLocal(); } catch { /* ignore */ }
    },
    endNotice, dismissEndNotice: () => setEndNotice(null),
    users, refreshUsers,
    updateUser: async (id, patch) => {
      const u = await adapter.updateUser(id, patch);
      if (u.id === user?.id) setUser(u.status === 'approved' ? u : null);
      await refreshUsers();
    },
    deleteUser: async (id) => { await adapter.deleteUser(id); await refreshUsers(); },
    resetPassword: (id, password) => adapter.resetPassword(id, password),
    // optimistic: the switch moves at once and rolls back if the server refuses
    updateMyProfile: async (p) => { setUser(await adapter.updateMyProfile(p)); },
    requestChange: (kind, value, note) => adapter.requestChange(kind, value, note),
    myRequests: () => adapter.myRequests(),
    listRequests: () => adapter.listRequests(),
    resolveRequest: async (id, approve, tempPassword) => { await adapter.resolveRequest(id, approve, tempPassword); await refreshUsers(); },
    adminUpdateProfile: async (id, p) => {
      await adapter.adminUpdateProfile(id, p);
      await refreshUsers();
      if (id === user?.id) setUser(await adapter.current());
    },
    saveSettings: async (s) => { const prev = settings; setSettings(s); try { await adapter.saveSettings(s); } catch (e) { setSettings(prev); throw e; } },
  }), [ready, user, needsSetup, settings, isAdmin, users, refreshUsers, endNotice, sub]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
export type { Role };
