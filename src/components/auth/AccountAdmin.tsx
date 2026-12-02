import { useCallback, useEffect, useState } from 'react';
import { Check, Inbox, Loader2, Save, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import { AuthError } from '@/auth/localAdapter';
import type { AccountRequest, User } from '@/auth/types';
import { useDialog } from '@/context/dialog';
import { formatPhone, normalizePhone } from '@/lib/phone';
import { formatWhen } from '@/components/SaveStatus';
import Modal from '@/components/Modal';
import Avatar from './Avatar';

const tempPassword = () => `Tn-${Math.random().toString(36).slice(2, 8)}${Math.floor(Math.random() * 90 + 10)}`;

/** Admin: edit someone's name, e-mail / login and phone. */
export function AdminUserDialog({ u, onClose }: { u: User; onClose: () => void }) {
  const { t } = useI18n();
  const { backend, adminUpdateProfile } = useAuth();
  const { toast } = useDialog();
  const [name, setName] = useState(u.name);
  const [login, setLogin] = useState(u.login);
  const [phone, setPhone] = useState(formatPhone(u.phone ?? ''));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const p = normalizePhone(phone);
    if (p === null) { setError(t('auth.err_phone')); return; }
    if (!name.trim() || !login.trim()) { setError(t('auth.errRequired')); return; }
    setBusy(true); setError('');
    try { await adminUpdateProfile(u.id, { name, phone: p, email: login }); toast(t('data.saved')); onClose(); }
    catch (e) { setError(e instanceof AuthError ? t(`auth.err_${e.code}`) : t('auth.errUnknown')); } finally { setBusy(false); }
  };
  return (
    <Modal size="md" title={t('admin.editUser')} onClose={onClose}>
      <div className="space-y-3 p-5" data-admin-user-dialog>
        <div className="flex items-center gap-3"><Avatar user={u} size={48} /><p className="text-sm text-navy-500">{t('admin.editUserHint')}</p></div>
        <label className="block"><span className="label">{t('auth.name')}</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} data-edit-name /></label>
        <label className="block"><span className="label">{backend === 'supabase' ? t('auth.emailField') : t('auth.loginField')}</span>
          <input className="input" type={backend === 'supabase' ? 'email' : 'text'} value={login} onChange={(e) => setLogin(e.target.value)} data-edit-login /></label>
        <label className="block"><span className="label">{t('profile.phone')}</span>
          <input className="input tnum" type="tel" value={phone} placeholder="+998 90 123 45 67" onChange={(e) => setPhone(formatPhone(e.target.value) || e.target.value)} data-edit-phone /></label>
        {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button className="btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button className="btn-primary" disabled={busy} onClick={() => void save()} data-edit-save>{busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}{t('profile.save')}</button>
        </div>
      </div>
    </Modal>
  );
}

/** Admin: requests to change e-mail/login or password — nothing changes until approved here. */
export function AccountRequestsPanel() {
  const { t } = useI18n();
  const { users, listRequests, resolveRequest } = useAuth();
  const { confirm, toast } = useDialog();
  const [list, setList] = useState<AccountRequest[]>([]);
  const load = useCallback(async () => { try { setList(await listRequests()); } catch { /* ignore */ } }, [listRequests]);
  useEffect(() => { void load(); }, [load, users]);
  const byId = new Map(users.map((u) => [u.id, u]));
  const pending = list.filter((r) => r.status === 'pending');
  const recent = list.filter((r) => r.status !== 'pending').slice(0, 8);
  if (list.length === 0) return null;

  const decide = async (r: AccountRequest, approve: boolean) => {
    const who = byId.get(r.userId)?.name ?? '—';
    try {
      if (approve && r.kind === 'password') {
        const pw = tempPassword();
        if (!(await confirm({ title: t('admin.reqApprove'), message: t('admin.reqPasswordText', { name: who }), confirmLabel: t('admin.reqApprove') }))) return;
        await resolveRequest(r.id, true, pw);
        try { await navigator.clipboard.writeText(pw); } catch { /* ignore */ }
        toast(t('admin.resetPwDone', { pw }));
      } else if (approve) {
        if (!(await confirm({ title: t('admin.reqApprove'), message: t('admin.reqEmailText', { name: who, value: r.newValue ?? '' }), confirmLabel: t('admin.reqApprove') }))) return;
        await resolveRequest(r.id, true);
        toast(t('admin.reqDone'));
      } else {
        await resolveRequest(r.id, false);
        toast(t('admin.reqRejected'));
      }
      await load();
    } catch (e) { toast(e instanceof AuthError ? t(`auth.err_${e.code}`) : t('auth.errUnknown'), 'error'); }
  };

  const row = (r: AccountRequest, actions: boolean) => {
    const u = byId.get(r.userId);
    return (
      <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 text-sm" data-account-request={r.status}>
        {u && <Avatar user={u} size={30} />}
        <span className="min-w-0"><span className="block font-semibold text-navy">{u?.name ?? '—'}</span><span className="block text-xs text-navy-500">{u?.login}</span></span>
        <span className="chip">{t(`profile.kind_${r.kind}`)}</span>
        {r.newValue && <span className="text-navy">→ <b>{r.newValue}</b></span>}
        {r.note && <span className="text-xs text-navy-500">«{r.note}»</span>}
        <span className="tnum text-xs text-navy-500">{formatWhen(r.createdAt, t)}</span>
        {actions ? (
          <span className="ml-auto flex gap-1">
            <button className="btn !bg-emerald-700 !px-2.5 !py-1.5 text-xs text-white hover:!bg-emerald-800" onClick={() => void decide(r, true)} data-req-approve><Check size={14} />{t('admin.reqApprove')}</button>
            <button className="btn-outline !px-2.5 !py-1.5 text-xs" onClick={() => void decide(r, false)} data-req-reject><X size={14} />{t('admin.reject')}</button>
          </span>
        ) : <span className={`ml-auto rounded-full border px-2 py-0.5 text-xs font-semibold ${r.status === 'approved' ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-red-300 bg-red-50 text-red-800'}`}>{t(`profile.req_${r.status}`)}</span>}
      </li>
    );
  };
  return (
    <section className="frame p-5 sm:p-6" data-account-requests>
      <h2 className="rule-title flex items-center gap-2 text-xl font-semibold text-navy"><Inbox size={19} className="text-bronze" />{t('admin.requests')}
        {pending.length > 0 && <span className="tnum rounded-full bg-amber-500 px-2 text-xs text-white">{pending.length}</span>}</h2>
      <p className="mt-1 text-sm text-navy-500">{t('admin.requestsHint')}</p>
      {pending.length > 0 ? <ul className="mt-3 divide-y divide-parchment-300 rounded-xl border border-parchment-300">{pending.map((r) => row(r, true))}</ul>
        : <p className="mt-3 text-sm text-navy-500">{t('admin.requestsNone')}</p>}
      {recent.length > 0 && <><h3 className="mt-4 text-sm font-semibold text-navy-500">{t('admin.requestsRecent')}</h3>
        <ul className="mt-2 divide-y divide-parchment-300 rounded-xl border border-parchment-300">{recent.map((r) => row(r, false))}</ul></>}
    </section>
  );
}
