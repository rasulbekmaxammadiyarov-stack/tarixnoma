import { useEffect, useRef } from 'react';
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { supabase } from './supabase';

/*
 * Live curriculum: Supabase Realtime (postgres_changes) pushes every INSERT / UPDATE / DELETE
 * on materials, topics and books to the open browsers. As a fallback a cheap signature
 * (content_version(): count + newest updated_at per table) is checked when the tab becomes
 * visible / focused / online and every 45 s; a changed table is refetched silently.
 */
export type LiveTable = 'materials' | 'topics' | 'books';
export type LivePayload = RealtimePostgresChangesPayload<Record<string, unknown>>;

const POLL_MS = 45_000;
const subs = new Map<LiveTable, Set<() => void>>();
let last: Record<string, string | null> | null = null;
let inflight = false;
let lastCheck = 0;
let timer: ReturnType<typeof setInterval> | null = null;

/** pure diff of two signatures: the tables whose value changed */
export function changedTables(prev: Record<string, unknown> | null, next: Record<string, unknown>): LiveTable[] {
  if (!prev) return [];
  return (['materials', 'topics', 'books'] as const).filter((k) => prev[k] !== next[k]);
}

async function check(force = false) {
  if (!supabase || inflight || typeof document === 'undefined' || document.visibilityState === 'hidden') return;
  if (!force && Date.now() - lastCheck < 2000) return;
  inflight = true; lastCheck = Date.now();
  try {
    const { data, error } = await supabase.rpc('content_version');
    if (error || !data || typeof data !== 'object') return;
    const next = data as Record<string, string | null>;
    const diff = changedTables(last, next);
    last = next;
    diff.forEach((tb) => subs.get(tb)?.forEach((fn) => fn()));
  } catch { /* offline: try again later */ } finally { inflight = false; }
}
const onWake = () => { void check(); };

function start() {
  if (timer) return;
  timer = setInterval(() => void check(true), POLL_MS);
  document.addEventListener('visibilitychange', onWake);
  window.addEventListener('focus', onWake);
  window.addEventListener('online', onWake);
  void check(true);
}
function stop() {
  if (!timer) return;
  clearInterval(timer); timer = null; last = null;
  document.removeEventListener('visibilitychange', onWake);
  window.removeEventListener('focus', onWake);
  window.removeEventListener('online', onWake);
}

/** call `fn` when the table's signature changes; returns the unsubscribe */
export function watchVersion(table: LiveTable, fn: () => void): () => void {
  if (!supabase || typeof window === 'undefined') return () => undefined;
  let set = subs.get(table);
  if (!set) subs.set(table, (set = new Set()));
  set.add(fn);
  start();
  return () => {
    set!.delete(fn);
    if (![...subs.values()].some((s) => s.size)) stop();
  };
}

/**
 * Subscribe to one table while `enabled`. `onEvent` gets each change; `onResync` runs when the
 * data may have drifted (channel re-joined after a disconnect, or the version signature changed).
 * One channel per mount, removed with removeChannel on cleanup: no leaks, no double subscriptions.
 */
export function useLiveTable(table: LiveTable, enabled: boolean, key: string, onEvent: (p: LivePayload) => void, onResync: () => void) {
  const cb = useRef({ onEvent, onResync });
  cb.current = { onEvent, onResync };
  useEffect(() => {
    const sb = supabase;
    if (!sb || !enabled) return;
    let joined = false;
    const ch = sb.channel(`live-${table}-${Math.random().toString(36).slice(2, 9)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, (p: LivePayload) => cb.current.onEvent(p))
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        if (joined) cb.current.onResync(); // came back after a drop: events may have been missed
        joined = true;
      });
    const off = watchVersion(table, () => cb.current.onResync());
    return () => { off(); void sb.removeChannel(ch); };
  }, [table, enabled, key]);
}

/** run `fn` at most once per `ms` burst (many rows saved at once → one refetch) */
export function debounce(fn: () => void, ms = 400): () => void {
  let id: ReturnType<typeof setTimeout> | null = null;
  return () => { if (id) clearTimeout(id); id = setTimeout(() => { id = null; fn(); }, ms); };
}

/** keep the old object for rows whose content did not change (no re-render, no flicker) */
export function mergeStable<T extends { id: string }>(old: T[], fresh: T[]): T[] {
  const prev = new Map(old.map((x) => [x.id, x]));
  let same = old.length === fresh.length;
  const out = fresh.map((x, i) => {
    const o = prev.get(x.id);
    if (o && JSON.stringify(o) === JSON.stringify(x)) { if (old[i] !== o) same = false; return o; }
    same = false; return x;
  });
  return same ? old : out;
}
