import type { User } from '@/auth/types';
import { RECEIPT_RULES, SUBSCRIPTION_DEFAULTS, type Plan, type PlanMonths, type SubscriptionSettings } from '@/config/subscriptionConfig';

export type SubKind = 'admin' | 'lifetime' | 'trial' | 'active' | 'expired' | 'none';
export interface SubState {
  kind: SubKind;
  /** Pro content is open */
  pro: boolean;
  /** whole days left (rounded up), 0 when expired */
  daysLeft: number;
  expiresAt?: number;
}
const DAY = 86_400_000;

/**
 * What a user's subscription is right now. The clock decides (like the database): a trial or a paid
 * period whose end has passed is expired even if the stored label still says otherwise.
 */
export function subState(u: User | null | undefined, now = Date.now()): SubState {
  if (!u) return { kind: 'none', pro: false, daysLeft: 0 };
  if (u.role === 'admin') return { kind: 'admin', pro: true, daysLeft: 0 };
  if (u.tier === 'pro') return { kind: 'lifetime', pro: true, daysLeft: 0 };
  const exp = u.proExpiresAt;
  if (exp && exp > now) return { kind: u.subscriptionStatus === 'active' ? 'active' : 'trial', pro: true, daysLeft: Math.max(1, Math.ceil((exp - now) / DAY)), expiresAt: exp };
  if (exp) return { kind: 'expired', pro: false, daysLeft: 0, expiresAt: exp };
  return { kind: 'none', pro: false, daysLeft: 0 };
}

/** "75 000" */
export const formatSum = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
/** monthly price of a plan, rounded to hundreds ("17 900") */
export const monthly = (p: Plan) => Math.round(p.amount / p.months / 100) * 100;
export const cardDigits = (s: string) => s.replace(/\s+/g, '');
/** 16 digits — the placeholder (8600XXXXXXXXXXXX) is not a usable card */
export const cardIsSet = (s: string) => /^\d{16}$/.test(cardDigits(s));
/** "8600 1234 5678 9012" */
export const formatCard = (s: string) => cardDigits(s).replace(/(.{4})(?=.)/g, '$1 ');

/** settings read from anywhere (JSON row, localStorage) → always complete and sane */
export function cleanSettings(v: unknown): SubscriptionSettings {
  const o = (v ?? {}) as Record<string, unknown>;
  const num = (x: unknown, fb: number, min = 0, max = 100_000_000) => { const n = Math.round(Number(x)); return Number.isFinite(n) && n >= min && n <= max ? n : fb; };
  const plans = (Array.isArray(o.plans) ? o.plans : []).flatMap((p): Plan[] => {
    const q = (p ?? {}) as Record<string, unknown>;
    const months = Number(q.months) as PlanMonths;
    if (![3, 6, 12].includes(months)) return [];
    const def = SUBSCRIPTION_DEFAULTS.plans.find((x) => x.months === months)!;
    return [{ months, amount: num(q.amount, def.amount, 1), discount: num(q.discount, def.discount, 0, 99) }];
  });
  const byMonths = new Map(plans.map((p) => [p.months, p]));
  return {
    cardNumber: typeof o.cardNumber === 'string' && o.cardNumber.trim() ? o.cardNumber.trim().slice(0, 32) : SUBSCRIPTION_DEFAULTS.cardNumber,
    cardHolder: typeof o.cardHolder === 'string' && o.cardHolder.trim() ? o.cardHolder.trim().slice(0, 80) : SUBSCRIPTION_DEFAULTS.cardHolder,
    trialDays: num(o.trialDays, SUBSCRIPTION_DEFAULTS.trialDays, 0, 365),
    baseMonthly: num(o.baseMonthly, SUBSCRIPTION_DEFAULTS.baseMonthly, 1),
    plans: SUBSCRIPTION_DEFAULTS.plans.map((d) => byMonths.get(d.months) ?? d),
  };
}

export type ReceiptError = 'type' | 'size' | 'empty';
export function validateReceipt(f: File): ReceiptError | null {
  if (!f.size) return 'empty';
  const ext = (f.name.match(/\.([a-z0-9]+)$/i)?.[1] ?? '').toLowerCase();
  if (!(RECEIPT_RULES.exts as readonly string[]).includes(ext)) return 'type';
  if (f.size > RECEIPT_RULES.maxMB * 1024 * 1024) return 'size';
  return null;
}
/** browsers sometimes leave the type empty — derive it from the extension */
export function receiptMime(f: File): string {
  if ((RECEIPT_RULES.mimes as readonly string[]).includes(f.type)) return f.type;
  const ext = (f.name.match(/\.([a-z0-9]+)$/i)?.[1] ?? '').toLowerCase();
  return ext === 'pdf' ? 'application/pdf' : ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
}
