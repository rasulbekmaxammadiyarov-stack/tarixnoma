/*
 * Pro subscription — the one place for prices, the trial length and the card that payments go to.
 * These are the defaults: in the cloud the live values come from the `subscription_settings` table
 * (admin panel → To‘lovlar → Sozlamalar), and the server takes plan prices from there, never from the browser.
 */
export type PlanMonths = 3 | 6 | 12;
export interface Plan {
  months: PlanMonths;
  /** total price in so‘m */
  amount: number;
  /** discount shown on the card, % against base_monthly × months */
  discount: number;
}
export interface SubscriptionSettings {
  /** 16 digits (spaces are ignored); the placeholder 8600XXXXXXXXXXXX means "not set yet" */
  cardNumber: string;
  cardHolder: string;
  trialDays: number;
  /** monthly price the discounts are measured against */
  baseMonthly: number;
  plans: Plan[];
}

export const SUBSCRIPTION_DEFAULTS: SubscriptionSettings = {
  cardNumber: '8600XXXXXXXXXXXX',
  cardHolder: 'Rasulbek Maxammadiyarov',
  trialDays: 30,
  baseMonthly: 30000,
  plans: [
    { months: 3, amount: 75000, discount: 15 },
    { months: 6, amount: 135000, discount: 25 },
    { months: 12, amount: 215000, discount: 40 },
  ],
};

/** ribbon on a plan card */
export const PLAN_BADGE: Partial<Record<PlanMonths, 'popular' | 'best'>> = { 6: 'popular', 12: 'best' };

/** payment receipt: picture or PDF, up to 10 MB */
export const RECEIPT_RULES = {
  exts: ['jpg', 'jpeg', 'png', 'webp', 'pdf'],
  mimes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  maxMB: 10,
} as const;

/** a warning banner shows when this many days (or fewer) are left */
export const WARN_DAYS = 3;

/** payment system of the admin's card, shown on the card block (a brand name: the same in every language) */
export const CARD_BRAND = 'HUMO';
