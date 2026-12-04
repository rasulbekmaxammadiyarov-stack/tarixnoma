import { supabase } from './supabase';
import { cleanSettings, receiptMime, validateReceipt } from './subscription';
import { SUB_SETTINGS } from '@/auth/localAdapter';
import type { StoredUser } from '@/auth/types';
import type { PlanMonths, SubscriptionSettings } from '@/config/subscriptionConfig';

/*
 * Pro payments: the user pays to the admin's card, sends the receipt (picture / PDF) and an admin approves it.
 * Cloud: receipt → private bucket "receipts/<user id>/…", request → submit_payment() (the server sets the amount
 * from subscription_settings and allows one pending request), approval → admin_resolve_payment().
 * Local demo: the same flow in this browser (receipts in IndexedDB, requests in localStorage).
 */
export type PaymentStatus = 'pending' | 'approved' | 'rejected';
export interface PaymentRequest {
  id: string;
  userId: string;
  months: PlanMonths;
  amount: number;
  receiptPath: string;
  receiptName: string;
  receiptMime: string;
  receiptSize: number;
  note?: string;
  status: PaymentStatus;
  rejectReason?: string;
  createdAt: number;
  resolvedAt?: number;
  /** Pro end date after approval */
  expiresAfter?: number;
}
export type PaymentError = 'type' | 'size' | 'empty' | 'pending_exists' | 'plan' | 'receipt' | 'forbidden' | 'not_pending' | 'network';
export class PayError extends Error { constructor(public code: PaymentError) { super(code); } }

const ERR = (m?: string): PaymentError => (['pending_exists', 'plan', 'receipt', 'forbidden', 'not_pending'].find((c) => m?.includes(c)) as PaymentError | undefined) ?? 'network';

interface Row {
  id: string; user_id: string; plan_months: PlanMonths; amount: number; receipt_path: string; receipt_name: string | null; receipt_mime: string | null;
  receipt_size: number | null; note: string | null; status: PaymentStatus; reject_reason: string | null; created_at: string; resolved_at: string | null; expires_after: string | null;
}
const fromRow = (r: Row): PaymentRequest => ({
  id: r.id, userId: r.user_id, months: r.plan_months, amount: r.amount, receiptPath: r.receipt_path, receiptName: r.receipt_name ?? 'receipt',
  receiptMime: r.receipt_mime ?? '', receiptSize: r.receipt_size ?? 0, note: r.note ?? undefined, status: r.status, rejectReason: r.reject_reason ?? undefined,
  createdAt: Date.parse(r.created_at), resolvedAt: r.resolved_at ? Date.parse(r.resolved_at) : undefined, expiresAfter: r.expires_after ? Date.parse(r.expires_after) : undefined,
});
const extOf = (name: string) => (name.match(/\.([a-z0-9]+)$/i)?.[1] ?? 'jpg').toLowerCase();
const rand = () => Math.random().toString(36).slice(2, 8);

export interface PaymentsApi {
  settings(): Promise<SubscriptionSettings>;
  saveSettings(s: SubscriptionSettings): Promise<void>;
  submit(months: PlanMonths, file: File, note: string, onProgress?: (p: number) => void): Promise<PaymentRequest>;
  mine(): Promise<PaymentRequest[]>;
  /** admin: newest first, pending ones first */
  list(): Promise<PaymentRequest[]>;
  resolve(id: string, approve: boolean, reason: string): Promise<void>;
  /** short-lived link (cloud) or object URL (local) to look at the receipt */
  receiptUrl(p: PaymentRequest): Promise<string>;
}

const order = (l: PaymentRequest[]) => [...l].sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending') || b.createdAt - a.createdAt);

/* ───────────── cloud ───────────── */
function cloud(): PaymentsApi {
  const db = supabase!;
  const me = async () => { const id = (await db.auth.getUser()).data.user?.id; if (!id) throw new PayError('forbidden'); return id; };
  return {
    async settings() {
      const { data } = await db.from('subscription_settings').select('*').eq('id', 1).maybeSingle<{ card_number: string; card_holder: string; trial_days: number; base_monthly: number; plans: unknown }>();
      return cleanSettings(data ? { cardNumber: data.card_number, cardHolder: data.card_holder, trialDays: data.trial_days, baseMonthly: data.base_monthly, plans: data.plans } : null);
    },
    async saveSettings(s) {
      const c = cleanSettings(s);
      const { error } = await db.from('subscription_settings').update({
        card_number: c.cardNumber, card_holder: c.cardHolder, trial_days: c.trialDays, base_monthly: c.baseMonthly, plans: c.plans, updated_at: new Date().toISOString(),
      }).eq('id', 1);
      if (error) throw new PayError(ERR(error.message));
    },
    async submit(months, file, note, onProgress) {
      const bad = validateReceipt(file); if (bad) throw new PayError(bad);
      const uid = await me();
      const path = `${uid}/${Date.now()}-${rand()}.${extOf(file.name)}`;
      const mime = receiptMime(file);
      onProgress?.(0.1);
      const up = await db.storage.from('receipts').upload(path, file, { contentType: mime, upsert: false });
      if (up.error) throw new PayError(/mime|type/i.test(up.error.message) ? 'type' : /size|large/i.test(up.error.message) ? 'size' : 'network');
      onProgress?.(0.85);
      const { data, error } = await db.rpc('submit_payment', { p_months: months, p_path: path, p_name: file.name, p_mime: mime, p_size: file.size, p_note: note });
      if (error) {
        await db.storage.from('receipts').remove([path]).catch(() => undefined); // not sent → not kept
        throw new PayError(ERR(error.message));
      }
      onProgress?.(1);
      const { data: row } = await db.from('payment_requests').select('*').eq('id', data as string).single<Row>();
      return row ? fromRow(row) : { id: String(data), userId: uid, months, amount: 0, receiptPath: path, receiptName: file.name, receiptMime: mime, receiptSize: file.size, note, status: 'pending', createdAt: Date.now() };
    },
    async mine() {
      const uid = await me();
      const { data, error } = await db.from('payment_requests').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(20);
      if (error) throw new PayError('network');
      return (data as Row[]).map(fromRow);
    },
    async list() {
      const { data, error } = await db.from('payment_requests').select('*').order('created_at', { ascending: false }).limit(300);
      if (error) throw new PayError('network');
      return order((data as Row[]).map(fromRow));
    },
    async resolve(id, approve, reason) {
      const { error } = await db.rpc('admin_resolve_payment', { p_id: id, p_approve: approve, p_reason: reason || null });
      if (error) throw new PayError(ERR(error.message));
    },
    async receiptUrl(p) {
      const { data, error } = await db.storage.from('receipts').createSignedUrl(p.receiptPath, 600);
      if (error || !data) throw new PayError('network');
      return data.signedUrl;
    },
  };
}

/* ───────────── local demo ───────────── */
const REQ_KEY = 'tarixnoma.payments';
const read = <T,>(k: string, fb: T): T => { try { const r = localStorage.getItem(k); return r ? (JSON.parse(r) as T) : fb; } catch { return fb; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open('tarixnoma-receipts', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function idbDo<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await idb();
  return new Promise((res, rej) => { const q = fn(d.transaction('files', mode).objectStore('files')); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
function local(): PaymentsApi {
  const meId = () => read<{ userId?: string } | null>('tarixnoma.session', null)?.userId ?? '';
  const meUser = () => read<StoredUser[]>('tarixnoma.users', []).find((u) => u.id === meId());
  const all = () => read<PaymentRequest[]>(REQ_KEY, []);
  return {
    async settings() { return cleanSettings(read(SUB_SETTINGS, null)); },
    async saveSettings(s) { if (meUser()?.role !== 'admin') throw new PayError('forbidden'); write(SUB_SETTINGS, cleanSettings(s)); },
    async submit(months, file, note, onProgress) {
      const bad = validateReceipt(file); if (bad) throw new PayError(bad);
      const u = meUser(); if (!u || u.status !== 'approved') throw new PayError('forbidden');
      const plan = cleanSettings(read(SUB_SETTINGS, null)).plans.find((p) => p.months === months);
      if (!plan) throw new PayError('plan');
      if (all().some((p) => p.userId === u.id && p.status === 'pending')) throw new PayError('pending_exists');
      const path = `${u.id}/${Date.now()}-${rand()}.${extOf(file.name)}`;
      onProgress?.(0.3);
      await idbDo('readwrite', (s) => s.put(file, path));
      const req: PaymentRequest = { id: `pay-${Date.now().toString(36)}${rand()}`, userId: u.id, months, amount: plan.amount, receiptPath: path, receiptName: file.name, receiptMime: receiptMime(file), receiptSize: file.size, note: note.trim().slice(0, 500) || undefined, status: 'pending', createdAt: Date.now() };
      write(REQ_KEY, [req, ...all()]);
      onProgress?.(1);
      return req;
    },
    async mine() { return all().filter((p) => p.userId === meId()); },
    async list() { if (meUser()?.role !== 'admin') throw new PayError('forbidden'); return order(all()); },
    async resolve(id, approve, reason) {
      if (meUser()?.role !== 'admin') throw new PayError('forbidden');
      const list = all(); const r = list.find((p) => p.id === id);
      if (!r || r.status !== 'pending') throw new PayError('not_pending');
      r.status = approve ? 'approved' : 'rejected'; r.resolvedAt = Date.now();
      if (approve) {
        const users = read<StoredUser[]>('tarixnoma.users', []);
        const u = users.find((x) => x.id === r.userId);
        if (u) {
          const from = Math.max(u.proExpiresAt ?? 0, Date.now());
          const end = new Date(from); end.setMonth(end.getMonth() + r.months);
          u.proExpiresAt = end.getTime(); u.subscriptionStatus = 'active'; r.expiresAfter = u.proExpiresAt;
          write('tarixnoma.users', users);
        }
      } else r.rejectReason = reason.trim().slice(0, 500) || undefined;
      write(REQ_KEY, list);
    },
    async receiptUrl(p) {
      const blob = await idbDo<Blob | undefined>('readonly', (s) => s.get(p.receiptPath) as IDBRequest<Blob | undefined>);
      if (!blob) throw new PayError('receipt');
      return URL.createObjectURL(blob);
    },
  };
}

export const payments: PaymentsApi = supabase ? cloud() : local();
