import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from './supabase';

/*
 * Security helpers shared by the auth adapter, the guard and the admin panel.
 * The single-device lock itself is enforced by the database (supabase/security.sql): data reads need
 * the account's active auth session, so a replaced device gets nothing even if its page keeps running.
 */

/** Why a sign-in was ended by the system (shown to the user afterwards). */
export type EndReason = 'replaced' | 'reset' | 'idle';

/** Short readable device name, e.g. "Chrome · Windows". */
export function deviceLabel(ua = navigator.userAgent): string {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /YaBrowser/.test(ua) ? 'Yandex' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'macOS'
    : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : '';
  const mobile = /Mobi|Android|iPhone/.test(ua) ? ' (mobile)' : '';
  return `${browser}${os ? ` · ${os}` : ''}${mobile}`;
}

/** Stable per-device value (browser + screen + locale traits, hashed). Same device → same value. */
export async function deviceFingerprint(): Promise<string> {
  const n = navigator as Navigator & { deviceMemory?: number };
  const raw = [navigator.userAgent, navigator.language, navigator.platform, n.hardwareConcurrency, n.deviceMemory ?? '',
    screen.width, screen.height, screen.colorDepth, Intl.DateTimeFormat().resolvedOptions().timeZone].join('|');
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    return [...new Uint8Array(buf)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    let h = 0; for (let i = 0; i < raw.length; i++) h = (h * 31 + raw.charCodeAt(i)) | 0;
    return `h${(h >>> 0).toString(16)}`;
  }
}

export type ClaimResult = { ok: true; kind: 'login' | 'takeover' | 'switch' | 'same' } | { ok: false; reason: 'limit' | 'denied' | 'nosession'; perHour?: boolean; limit?: number };
export type TouchResult = { ok: true } | { ok: false; reason: 'replaced' | 'reset' | 'none' | 'nosession'; device?: string };

const sb = () => { if (!supabase) throw new Error('no cloud'); return supabase; };

export const sessionApi = {
  async claim(): Promise<ClaimResult> {
    const { data, error } = await sb().rpc('claim_session', { p_device: deviceLabel(), p_fingerprint: await deviceFingerprint() });
    if (error) throw error;
    return data as ClaimResult;
  },
  async touch(): Promise<TouchResult> {
    const { data, error } = await sb().rpc('touch_session');
    if (error) throw error;
    return data as TouchResult;
  },
  async release() { try { await sb().rpc('release_session'); } catch { /* signing out anyway */ } },
  /** fire-and-forget report for the admin log (throttled on the server) */
  log(kind: 'devtools' | 'capture_key' | 'print' | 'idle' | 'forced_out', detail = '') {
    if (!supabase) return;
    void supabase.rpc('log_security_event', { p_kind: kind, p_detail: detail.slice(0, 300) }).then(() => undefined, () => undefined);
  },
  async adminReset(userId: string) {
    const { error } = await sb().rpc('admin_reset_session', { target: userId });
    if (error) throw error;
  },
  async sessions(): Promise<ActiveSession[]> {
    const { data, error } = await sb().from('user_sessions').select('user_id,auth_session,device,started_at,last_seen');
    if (error) throw error;
    return (data as SessionRow[]).map((r) => ({ userId: r.user_id, active: !!r.auth_session, device: r.device, startedAt: Date.parse(r.started_at), lastSeen: Date.parse(r.last_seen) }));
  },
  async events(limit = 60): Promise<SecurityEvent[]> {
    const { data, error } = await sb().from('security_events').select('id,user_id,kind,device,detail,created_at').order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return (data as EventRow[]).map((r) => ({ id: r.id, userId: r.user_id, kind: r.kind, device: r.device, detail: r.detail, at: Date.parse(r.created_at) }));
  },
  /** live notice when this account's active-device row changes */
  watch(userId: string, onChange: () => void): () => void {
    if (!supabase) return () => undefined;
    const ch = supabase.channel(`session-${userId}-${Math.random().toString(36).slice(2, 7)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_sessions', filter: `user_id=eq.${userId}` }, onChange)
      .subscribe();
    return () => { void supabase?.removeChannel(ch); };
  },
};
interface SessionRow { user_id: string; auth_session: string | null; device: string; started_at: string; last_seen: string }
interface EventRow { id: number; user_id: string | null; kind: SecurityEventKind; device: string; detail: string; created_at: string }
export interface ActiveSession { userId: string; active: boolean; device: string; startedAt: number; lastSeen: number }
export type SecurityEventKind = 'login' | 'takeover' | 'switch' | 'limit' | 'logout' | 'admin_reset' | 'devtools' | 'capture_key' | 'print' | 'idle' | 'forced_out';
export interface SecurityEvent { id: number; userId: string | null; kind: SecurityEventKind; device: string; detail: string; at: number }
/** events an admin should notice */
export const SUSPICIOUS: SecurityEventKind[] = ['takeover', 'limit', 'devtools', 'capture_key', 'print', 'forced_out'];

/* ── protected views: materials and books register while they are open ── */
let open = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
/** Mark protected content (a material viewer, a book) as on screen while the calling component is mounted. */
export function useProtectedView(active = true) {
  useEffect(() => {
    if (!active) return;
    open++; emit();
    return () => { open--; emit(); };
  }, [active]);
}
/** Number of protected views currently on screen. */
export function useProtectedCount(): number {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => open, () => 0);
}
