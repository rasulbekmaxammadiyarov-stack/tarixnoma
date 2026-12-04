import { describe, expect, it } from 'vitest';
import { cardIsSet, cleanSettings, formatCard, formatSum, monthly, subState, validateReceipt } from '../src/lib/subscription';
import { SUBSCRIPTION_DEFAULTS } from '../src/config/subscriptionConfig';
import type { User } from '../src/auth/types';

const DAY = 86_400_000, NOW = Date.parse('2026-12-04T10:00:00Z');
const u = (p: Partial<User>): User => ({ id: 'u', name: 'U', login: 'u', role: 'teacher', status: 'approved', tier: 'free', createdAt: 0, ...p }) as User;

describe('subState', () => {
  it('trial / active / expired / lifetime / admin', () => {
    expect(subState(u({ proExpiresAt: NOW + 23.2 * DAY, subscriptionStatus: 'trial' }), NOW)).toMatchObject({ kind: 'trial', pro: true, daysLeft: 24 });
    expect(subState(u({ proExpiresAt: NOW + 2 * 3600_000, subscriptionStatus: 'active' }), NOW)).toMatchObject({ kind: 'active', pro: true, daysLeft: 1 });
    expect(subState(u({ proExpiresAt: NOW - 1, subscriptionStatus: 'trial' }), NOW)).toMatchObject({ kind: 'expired', pro: false });
    expect(subState(u({ tier: 'pro' }), NOW)).toMatchObject({ kind: 'lifetime', pro: true });
    expect(subState(u({ role: 'admin' }), NOW)).toMatchObject({ kind: 'admin', pro: true });
    expect(subState(u({}), NOW)).toMatchObject({ kind: 'none', pro: false });
    expect(subState(null, NOW).pro).toBe(false);
  });
});

describe('prices and card', () => {
  it('formats sums and monthly prices', () => {
    expect(formatSum(215000)).toBe('215\u00a0000');
    const [p3, p6, p12] = SUBSCRIPTION_DEFAULTS.plans;
    expect([p3.amount, p6.amount, p12.amount]).toEqual([75000, 135000, 215000]);
    expect([monthly(p3), monthly(p6), monthly(p12)]).toEqual([25000, 22500, 17900]);
  });
  it('placeholder card is not usable; real card is formatted', () => {
    expect(cardIsSet('8600XXXXXXXXXXXX')).toBe(false);
    expect(cardIsSet('8600 1234 5678 9012')).toBe(true);
    expect(formatCard('8600123456789012')).toBe('8600 1234 5678 9012');
  });
  it('cleans broken settings', () => {
    const s = cleanSettings({ cardHolder: '', trialDays: -4, plans: [{ months: 6, amount: 'x', discount: 25 }, { months: 5, amount: 1 }] });
    expect(s.trialDays).toBe(SUBSCRIPTION_DEFAULTS.trialDays);
    expect(s.plans.map((p) => p.months)).toEqual([3, 6, 12]);
    expect(s.plans.find((p) => p.months === 6)!.amount).toBe(135000);
    expect(cleanSettings(null)).toEqual(cleanSettings(SUBSCRIPTION_DEFAULTS));
  });
});

describe('receipt rules', () => {
  const f = (name: string, type: string, size: number) => { const x = new File([new Uint8Array(Math.min(size, 16))], name, { type }); Object.defineProperty(x, 'size', { value: size }); return x; };
  it('accepts jpg/png/webp/pdf up to 10 MB', () => {
    expect(validateReceipt(f('a.jpg', 'image/jpeg', 1000))).toBeNull();
    expect(validateReceipt(f('a.PDF', 'application/pdf', 10 * 1024 * 1024))).toBeNull();
    expect(validateReceipt(f('a.webp', '', 5))).toBeNull();
    expect(validateReceipt(f('a.gif', 'image/gif', 5))).toBe('type');
    expect(validateReceipt(f('a.png', 'image/png', 10 * 1024 * 1024 + 1))).toBe('size');
    expect(validateReceipt(f('a.png', 'image/png', 0))).toBe('empty');
  });
});
