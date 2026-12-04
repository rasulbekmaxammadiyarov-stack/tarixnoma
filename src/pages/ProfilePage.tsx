import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { fmtDate } from '@/components/subscription/subUi';
import { Camera, Check, Crown, KeyRound, Lock, Loader2, Mail, Phone, Save, Send, Trash2, UserRound, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import { AuthError } from '@/auth/localAdapter';
import type { AccountRequest } from '@/auth/types';
import { useDialog } from '@/context/dialog';
import { AVATAR_MAX_MB, prepareAvatar, removeAvatarFile, uploadAvatar } from '@/lib/avatar';
import { formatPhone, normalizePhone } from '@/lib/phone';
import { formatWhen } from '@/components/SaveStatus';
import Avatar from '@/components/auth/Avatar';
import Modal from '@/components/Modal';

/**
 * My profile: the user changes only the picture and phone number. Name, e-mail / login and password are
 * shown read-only and changed by an administrator — on request (the database enforces the same rule).
 */
export default function ProfilePage() {
  const { t } = useI18n();
  const { user, backend, updateMyProfile, myRequests, sub, isAdmin } = useAuth();
  const { toast } = useDialog();
  const [phone, setPhone] = useState(() => formatPhone(user?.phone ?? ''));
  const [phoneErr, setPhoneErr] = useState('');
  const [busy, setBusy] = useState<'' | 'avatar' | 'phone'>('');
  const [avatarErr, setAvatarErr] = useState('');
  const [asking, setAsking] = useState<AccountRequest['kind'] | null>(null);
  const [requests, setRequests] = useState<AccountRequest[]>([]);
  const [draft, setDraft] = useState<{ blob: Blob; url: string } | null>(null);  // chosen, not saved yet
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (draft) URL.revokeObjectURL(draft.url); }, [draft]);
  const loadRequests = useCallback(async () => { try { setRequests(await myRequests()); } catch { /* ignore */ } }, [myRequests]);
  useEffect(() => { void loadRequests(); }, [loadRequests]);
  if (!user) return null;
  const err = (e: unknown) => (e instanceof AuthError ? t(`auth.err_${e.code}`) : t('auth.errUnknown'));

  const pickAvatar = async (f: File) => {
    setAvatarErr('');
    const blob = await prepareAvatar(f);
    if (typeof blob === 'string') { setAvatarErr(t(`profile.avatar_${blob}`, { mb: AVATAR_MAX_MB })); return; }
    setDraft({ blob, url: URL.createObjectURL(blob) });
  };
  const saveAvatar = async () => {
    if (!draft) return;
    const { blob } = draft;
    setBusy('avatar');
    try {
      const old = user.avatarPath;
      const path = await uploadAvatar(user.id, blob);
      await updateMyProfile({ phone: user.phone ?? '', avatarPath: path });
      if (old && old !== path) void removeAvatarFile(old);
      setDraft(null);
      toast(t('profile.avatarSaved'));
    } catch (e) { setAvatarErr(e instanceof Error && e.message === 'upload' ? t('profile.avatar_upload') : err(e)); } finally { setBusy(''); }
  };
  const removeAvatar = async () => {
    setBusy('avatar');
    try { const old = user.avatarPath; await updateMyProfile({ phone: user.phone ?? '', avatarPath: '' }); void removeAvatarFile(old); toast(t('profile.avatarRemoved')); }
    catch (e) { setAvatarErr(err(e)); } finally { setBusy(''); }
  };
  const savePhone = async () => {
    const n = normalizePhone(phone);
    if (n === null) { setPhoneErr(t('auth.err_phone')); return; }
    setPhoneErr(''); setBusy('phone');
    try { await updateMyProfile({ phone: n, avatarPath: user.avatarPath ?? '' }); setPhone(formatPhone(n)); toast(t('profile.phoneSaved')); }
    catch (e) { setPhoneErr(err(e)); } finally { setBusy(''); }
  };
  const locked = (icon: typeof Mail, label: string, value: string, field: string) => {
    const I = icon;
    return (
      <label className="block" data-locked={field}>
        <span className="label flex items-center gap-1.5">{label}<Lock size={12} className="text-navy-300" /></span>
        <span className="relative block">
          <I size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-300" />
          <input className="input cursor-not-allowed !bg-parchment-100 pl-9 text-navy-500" value={value} readOnly aria-readonly="true" tabIndex={-1} />
        </span>
      </label>
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6" data-profile-page>
      {asking && <RequestDialog kind={asking} cloud={backend === 'supabase'} onClose={() => setAsking(null)} onSent={() => { setAsking(null); void loadRequests(); }} />}
      <header className="frame flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left">
        <Avatar user={user} size={88} className="ring-4 ring-bronze/30" />
        <div className="min-w-0">
          <p className="kicker">{t('profile.kicker')}</p>
          <h1 className="mt-1 truncate text-3xl font-semibold text-navy">{user.name}</h1>
          <div className="mt-2 flex flex-wrap justify-center gap-1.5 sm:justify-start">
            <span className="chip">{t(`auth.roles.${user.role}`)}</span>
            <span className={`chip ${sub.pro ? 'border-bronze bg-bronze-pale text-bronze-dark' : 'border-red-300 bg-red-50 text-red-800'}`}>{sub.pro ? <Crown size={11} /> : <Lock size={11} />}{t(`sub.status_${sub.kind}`)}</span>
          </div>
        </div>
      </header>

      {/* Pro subscription: how long it lasts, and the way to extend it */}
      {!isAdmin && (
        <section className={`flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center ${sub.pro ? 'border-bronze/30 bg-gradient-to-r from-bronze-pale/70 to-parchment-50' : 'border-red-200 bg-red-50'}`} data-profile-sub={sub.kind}>
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-white ${sub.pro ? 'bg-bronze' : 'bg-red-600'}`}>{sub.pro ? <Crown size={22} /> : <Lock size={22} />}</span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-semibold text-navy">
              {sub.kind === 'trial' ? t('sub.trialTitle', { n: sub.daysLeft }) : sub.kind === 'active' ? t('sub.badgeTitle', { n: sub.daysLeft }) : t(`sub.status_${sub.kind}`)}
            </p>
            <p className="tnum text-sm text-navy-700">
              {(sub.kind === 'trial' || sub.kind === 'active') && <>{t('sub.daysLeft', { n: sub.daysLeft })} · </>}
              {sub.expiresAt && sub.kind !== 'lifetime' ? t(sub.kind === 'expired' ? 'sub.endedOn' : 'sub.until', { date: fmtDate(sub.expiresAt) }) : ''}
            </p>
          </div>
          {sub.kind !== 'lifetime' && <Link to="/subscription" className="btn-gold shrink-0 justify-center" data-profile-sub-link><Crown size={16} />{t('sub.activate')}</Link>}
        </section>
      )}

      {/* editable by the user */}
      <section className="frame p-5 sm:p-6">
        <h2 className="rule-title text-xl font-semibold text-navy">{t('profile.mine')}</h2>
        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          <div data-avatar-field>
            <p className="label">{t('profile.avatar')}</p>
            <div className="flex items-center gap-3">
              {draft
                ? <img src={draft.url} alt="" width={64} height={64} className="h-16 w-16 rounded-full object-cover ring-2 ring-bronze" data-avatar-preview />
                : <Avatar user={user} size={64} />}
              {draft ? (
                <div className="flex flex-wrap gap-2">
                  <button className="btn-primary !py-1.5" disabled={!!busy} onClick={() => void saveAvatar()} data-avatar-save>
                    {busy === 'avatar' ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}{t('profile.save')}
                  </button>
                  <button className="btn-ghost !py-1.5" disabled={!!busy} onClick={() => setDraft(null)} data-avatar-cancel><X size={15} />{t('common.cancel')}</button>
                </div>
              ) : (
              <div className="flex flex-wrap gap-2">
                <button className="btn-outline !py-1.5" disabled={!!busy} onClick={() => file.current?.click()} data-avatar-pick>
                  {busy === 'avatar' ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}{user.avatarPath ? t('profile.avatarChange') : t('profile.avatarUpload')}
                </button>
                {user.avatarPath && <button className="btn-ghost !py-1.5 text-red-800" disabled={!!busy} onClick={() => void removeAvatar()} data-avatar-remove><Trash2 size={15} />{t('common.delete')}</button>}
              </div>
              )}
            </div>
            {draft && <p className="mt-2 text-xs font-semibold text-bronze-dark" data-avatar-hint>{t('profile.avatarPreview')}</p>}
            <input ref={file} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" className="hidden" data-avatar-input
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void pickAvatar(f); }} />
            <p className="mt-2 text-xs text-navy-500">{t('profile.avatarRules', { mb: AVATAR_MAX_MB })}</p>
            {avatarErr && <p className="mt-1 text-sm text-red-700" role="alert">{avatarErr}</p>}
          </div>
          <div>
            <label className="block">
              <span className="label">{t('profile.phone')}</span>
              <span className="relative block">
                <Phone size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-300" />
                <input className="input tnum pl-9" type="tel" inputMode="tel" autoComplete="tel" placeholder="+998 90 123 45 67" value={phone} data-phone
                  onChange={(e) => { setPhone(formatPhone(e.target.value) || e.target.value.replace(/[^\d+ ]/g, '')); setPhoneErr(''); }} />
              </span>
            </label>
            <p className="mt-1 text-xs text-navy-500">{t('profile.phoneHint')}</p>
            {phoneErr && <p className="mt-1 text-sm text-red-700" role="alert">{phoneErr}</p>}
            <button className="btn-primary mt-3" disabled={!!busy} onClick={() => void savePhone()} data-phone-save>
              {busy === 'phone' ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}{t('profile.save')}
            </button>
          </div>
        </div>
      </section>

      {/* changed only by an administrator */}
      <section className="frame p-5 sm:p-6" data-protected-fields>
        <h2 className="rule-title flex items-center gap-2 text-xl font-semibold text-navy"><Lock size={18} className="text-bronze" />{t('profile.account')}</h2>
        <p className="mt-1 text-sm text-navy-500">{t('profile.adminOnly')}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {locked(UserRound, t('auth.name'), user.name, 'name')}
          {locked(Mail, backend === 'supabase' ? t('auth.emailField') : t('auth.loginField'), user.login, 'login')}
          {locked(KeyRound, t('auth.password'), '••••••••', 'password')}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-outline !py-1.5" onClick={() => setAsking('email')} data-request="email"><Send size={15} />{t('profile.requestEmail')}</button>
          <button className="btn-outline !py-1.5" onClick={() => setAsking('password')} data-request="password"><Send size={15} />{t('profile.requestPassword')}</button>
        </div>
        {requests.length > 0 && (
          <div className="mt-5" data-my-requests>
            <h3 className="font-semibold text-navy">{t('profile.myRequests')}</h3>
            <ul className="mt-2 divide-y divide-parchment-300 rounded-xl border border-parchment-300">
              {requests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm" data-request-row={r.status}>
                  <span className="font-semibold text-navy">{t(`profile.kind_${r.kind}`)}</span>
                  {r.newValue && <span className="text-navy-500">→ {r.newValue}</span>}
                  <span className="tnum text-xs text-navy-500">{formatWhen(r.createdAt, t)}</span>
                  <span className={`ml-auto rounded-full border px-2 py-0.5 text-xs font-semibold ${r.status === 'approved' ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : r.status === 'rejected' ? 'border-red-300 bg-red-50 text-red-800' : 'border-amber-300 bg-amber-50 text-amber-900'}`}>{t(`profile.req_${r.status}`)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

/** Ask the administrator to change e-mail/login or password (nothing changes until they approve). */
function RequestDialog({ kind, cloud, onClose, onSent }: { kind: AccountRequest['kind']; cloud: boolean; onClose: () => void; onSent: () => void }) {
  const { t } = useI18n();
  const { requestChange } = useAuth();
  const { toast } = useDialog();
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (kind === 'email' && !value.trim()) { setError(t('auth.err_email')); return; }
    setBusy(true); setError('');
    try { await requestChange(kind, value, note); toast(t('profile.requestSent')); onSent(); }
    catch (e) { setError(e instanceof AuthError ? t(`auth.err_${e.code}`) : t('auth.errUnknown')); } finally { setBusy(false); }
  };
  return (
    <Modal size="md" title={kind === 'email' ? t('profile.requestEmail') : t('profile.requestPassword')} onClose={onClose}>
      <div className="space-y-3 p-5" data-request-dialog>
        <p className="text-sm text-navy-500">{t('profile.requestHint')}</p>
        {kind === 'email' && (
          <label className="block"><span className="label">{cloud ? t('profile.newEmail') : t('profile.newLogin')}</span>
            <input className="input" type={cloud ? 'email' : 'text'} value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" data-request-value /></label>
        )}
        <label className="block"><span className="label">{t('profile.note')}</span>
          <textarea className="input min-h-[80px]" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('profile.notePlaceholder')} /></label>
        {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button className="btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button className="btn-primary" disabled={busy} onClick={() => void send()} data-request-send>{busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}{t('profile.send')}</button>
        </div>
      </div>
    </Modal>
  );
}
