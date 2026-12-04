export type Role = 'admin' | 'teacher' | 'user';
export type Status = 'pending' | 'approved' | 'rejected' | 'blocked';
/** 'pro' on an account = lifetime Pro given by an administrator; everyone else has the trial / paid period */
export type Tier = 'free' | 'pro';
export type SubStatus = 'none' | 'trial' | 'active' | 'expired';

export interface User {
  id: string;
  name: string;
  /** username or e-mail used to sign in */
  login: string;
  role: Role;
  status: Status;
  tier: Tier;
  createdAt: number;
  approvedAt?: number;
  /** +998XXXXXXXXX — set by the user */
  phone?: string;
  /** profile picture: storage path (cloud) or data URL (local demo) — set by the user */
  avatarPath?: string;
  /** free trial started (set once, when the account is approved) */
  trialStartedAt?: number;
  /** Pro is open until this moment (trial or paid period) */
  proExpiresAt?: number;
  subscriptionStatus?: SubStatus;
}
/** A user's request to change e-mail/login or password; an administrator approves or rejects it. */
export interface AccountRequest {
  id: string;
  userId: string;
  kind: 'email' | 'password';
  newValue?: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: number;
  resolvedAt?: number;
}
/** Stored record (local adapter only): never exported or shown. */
export interface StoredUser extends User { salt: string; hash: string }

export interface AuthSettings {
  /** When false (default) every material and game is free for everyone. */
  paidMode: boolean;
  /** device switches allowed per account (cloud only; defaults 6 a day / 3 an hour) */
  maxSwitchesDay?: number;
  maxSwitchesHour?: number;
}

export type LoginResult =
  | { ok: true; user: User }
  | { ok: false; reason: 'invalid' | 'pending' | 'rejected' | 'blocked' | 'unconfirmed' | 'limit' | 'limitHour' };

/**
 * Contract every auth backend implements. The bundled `localAdapter` keeps accounts in
 * this browser (demo / single device). A Supabase adapter (see README and
 * supabase/schema.sql) implements the same calls with Auth + Postgres RLS.
 */
export interface AuthAdapter {
  /** 'local' = this browser only (demo); 'supabase' = shared cloud accounts */
  readonly kind: 'local' | 'supabase';
  needsSetup(): Promise<boolean>;
  /** setupCode is required by the Supabase backend (one-time admin claim code) */
  createAdmin(input: { name: string; login: string; password: string; setupCode?: string }): Promise<User>;
  register(input: { name: string; login: string; password: string; role: Exclude<Role, 'admin'> }): Promise<User>;
  login(login: string, password: string): Promise<LoginResult>;
  current(): Promise<User | null>;
  logout(): Promise<void>;
  listUsers(): Promise<User[]>;
  updateUser(id: string, patch: Partial<Pick<User, 'name' | 'role' | 'status' | 'tier'>>): Promise<User>;
  deleteUser(id: string): Promise<void>;
  resetPassword(id: string, password: string): Promise<void>;
  getSettings(): Promise<AuthSettings>;
  saveSettings(s: AuthSettings): Promise<void>;
  /** own phone + profile picture (the only fields users change themselves) */
  updateMyProfile(p: { phone: string; avatarPath: string }): Promise<User>;
  /** ask an administrator to change e-mail/login or password */
  requestChange(kind: AccountRequest['kind'], value: string, note: string): Promise<void>;
  myRequests(): Promise<AccountRequest[]>;
  /** admin */
  listRequests(): Promise<AccountRequest[]>;
  resolveRequest(id: string, approve: boolean, tempPassword?: string): Promise<void>;
  adminUpdateProfile(id: string, p: { name: string; phone: string; email: string }): Promise<void>;
  /** why the last check found this device signed out by the system (once), if it did */
  takeEnded?(): import('@/lib/security').EndReason | null;
}
