import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Ban, Check, Crown, KeyRound, Pencil, Phone, ShieldCheck, Trash2, UserCheck, Users, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import { AuthError } from '@/auth/localAdapter';
import type { Role, Status, Tier, User } from '@/auth/types';
import { useDialog } from '@/context/dialog';
import { useStore } from '@/context/store';
import { formatWhen } from '@/components/SaveStatus';
import SecurityPanel from '@/components/auth/SecurityPanel';
import Avatar from '@/components/auth/Avatar';
import { AccountRequestsPanel, AdminUserDialog } from '@/components/auth/AccountAdmin';
import { formatPhone } from '@/lib/phone';
import TelegramPanel from '@/components/auth/TelegramPanel';
import { PaymentsAdmin, SubscriptionSettingsPanel } from '@/components/subscription/PaymentsAdmin';
import { fmtDate } from '@/components/subscription/subUi';
import { subState } from '@/lib/subscription';

type Filter = 'pending' | 'approved' | 'blocked' | 'all';
const STATUS_STYLE: Record<Status, string> = {
  pending: 'bg-amber-100 text-amber-900 border-amber-300', approved: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  rejected: 'bg-parchment-200 text-navy-500 border-parchment-400', blocked: 'bg-red-50 text-red-800 border-red-300',
};

export default function AdminPage() {
  const { t } = useI18n();
  const { isAdmin, user: me, users, updateUser, deleteUser, resetPassword, settings, saveSettings, backend, refreshUsers } = useAuth();
  const { resources } = useStore();
  const { confirm, toast } = useDialog();
  const pendingCount = users.filter((u) => u.status === 'pending').length;
  const [filter, setFilter] = useState<Filter>(pendingCount ? 'pending' : 'all');
  const [editing, setEditing] = useState<User | null>(null);
  const list = useMemo(() => users.filter((u) => filter === 'all' || (filter === 'blocked' ? u.status === 'blocked' || u.status === 'rejected' : u.status === filter)), [users, filter]);
  const proMaterials = resources.filter((r) => r.tier === 'pro').length;

  if (!isAdmin) return <Navigate to="/" replace />;

  const run = async (fn: () => Promise<void>, ok: string) => {
    try { await fn(); toast(ok); } catch (e) { toast(e instanceof AuthError ? t(`auth.err_${e.code}`) : t('auth.errUnknown'), 'error'); }
  };
  const resetPw = async (u: User) => {
    const pw = `Tn-${Math.random().toString(36).slice(2, 8)}${Math.floor(Math.random() * 90 + 10)}`;
    if (!(await confirm({ title: t('admin.resetPw'), message: t('admin.resetPwText', { name: u.name }), confirmLabel: t('admin.resetPw') }))) return;
    await run(() => resetPassword(u.id, pw), t('admin.resetPwDone', { pw }));
    try { await navigator.clipboard.writeText(pw); } catch { /* ignore */ }
  };

  return (
    <div className="space-y-8">
      <header className="frame flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:p-8">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-navy text-bronze-light shadow-lift"><ShieldCheck size={30} /></span>
        <div className="flex-1">
          <p className="kicker">{t('admin.kicker')}</p>
          <h1 className="mt-1 text-3xl font-semibold text-navy sm:text-4xl">{t('admin.title')}</h1>
          <p className="mt-1 text-navy-500">{t('admin.intro')}</p>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-4">
        {[{ k: 'admin.statUsers', v: users.length, i: Users }, { k: 'admin.statPending', v: pendingCount, i: UserCheck }, { k: 'admin.statPro', v: users.filter((u) => u.role !== 'admin' && subState(u).pro).length, i: Crown }, { k: 'admin.statProMaterials', v: proMaterials, i: Crown }].map(({ k, v, i: I }) => (
          <div key={k} className="card flex items-center gap-3 p-4">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-bronze-pale text-bronze-dark"><I size={18} /></span>
            <div><p className="eyebrow">{t(k)}</p><p className="tnum font-crest text-2xl font-bold text-navy">{v}</p></div>
          </div>
        ))}
      </section>

      <section className="frame p-5 sm:p-6">
        <h2 className="rule-title text-xl font-semibold text-navy">{t('admin.tiersTitle')}</h2>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
          <label className="flex flex-1 cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 h-5 w-5 accent-bronze" checked={settings.paidMode} onChange={(e) => run(() => saveSettings({ ...settings, paidMode: e.target.checked }), t('data.saved'))} />
            <span>
              <span className="block font-semibold text-navy">{t('admin.paidMode')}</span>
              <span className="block text-sm text-navy-500">{settings.paidMode ? t('admin.paidOn') : t('admin.paidOff')}</span>
            </span>
          </label>
          <span className={`rounded-full border px-3 py-1 text-sm font-bold ${settings.paidMode ? 'border-bronze bg-bronze-pale text-bronze-dark' : 'border-emerald-300 bg-emerald-50 text-emerald-800'}`}>{settings.paidMode ? t('tier.paidModeOn') : t('tier.allFree')}</span>
        </div>
        <p className="mt-3 text-xs text-navy-500">{t('admin.tiersHint')}</p>
      </section>

      <PaymentsAdmin />
      <SubscriptionSettingsPanel />

      {editing && <AdminUserDialog u={editing} onClose={() => setEditing(null)} />}
      <AccountRequestsPanel />
      <SecurityPanel />
      <TelegramPanel />

      <section>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-xl font-semibold text-navy">{t('admin.users')}</h2>
          {backend === 'supabase' && <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => void refreshUsers()}>{t('admin.refresh')}</button>}
          {(['pending', 'approved', 'blocked', 'all'] as Filter[]).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`rounded-full border px-3 py-1 text-sm font-semibold ${filter === f ? 'border-navy bg-navy text-parchment' : 'border-parchment-400 text-navy-500 hover:border-bronze'}`}>
              {t(`admin.filter.${f}`)}{f === 'pending' && pendingCount > 0 && <span className="tnum ml-1.5 rounded-full bg-amber-500 px-1.5 text-xs text-white">{pendingCount}</span>}
            </button>
          ))}
        </div>
        {list.length === 0 ? <p className="card p-8 text-center text-navy-500">{t('admin.none')}</p> : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr className="border-b border-parchment-300 text-left text-[11px] uppercase tracking-wider text-navy-500">
                <th className="px-4 py-3">{t('auth.name')}</th><th className="px-3 py-3">{t('auth.role')}</th><th className="px-3 py-3">{t('admin.status')}</th><th className="px-3 py-3">{t('sub.userCol')}</th><th className="px-3 py-3">{t('admin.registered')}</th><th className="px-3 py-3 text-right">{t('admin.actions')}</th>
              </tr></thead>
              <tbody className="divide-y divide-parchment-300">
                {list.map((u) => {
                  const self = u.id === me?.id;
                  return (
                    <tr key={u.id} className="align-middle">
                      <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Avatar user={u} size={34} /><div className="min-w-0"><p className="font-semibold text-navy">{u.name}{self && <span className="ml-1.5 text-xs text-bronze">({t('admin.you')})</span>}</p><p className="text-xs text-navy-500">{u.login}</p>{u.phone && <p className="tnum flex items-center gap-1 text-xs text-navy-500"><Phone size={11} />{formatPhone(u.phone)}</p>}</div></div></td>
                      <td className="px-3 py-3">
                        <select className="input !w-auto !py-1" value={u.role} disabled={self} onChange={(e) => run(() => updateUser(u.id, { role: e.target.value as Role }), t('data.saved'))} aria-label={t('auth.role')}>
                          {(['teacher', 'user', 'admin'] as Role[]).map((r) => <option key={r} value={r}>{t(`auth.roles.${r}`)}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-3"><span className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[u.status]}`}>{t(`admin.statuses.${u.status}`)}</span></td>
                      <td className="px-3 py-3">
                        {u.role === 'admin' ? <span className="text-xs text-navy-500">{t('sub.status_admin')}</span> : (() => {
                          const s = subState(u);
                          return (
                            <div className="space-y-1" data-user-sub={s.kind}>
                              <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${s.pro ? 'border-bronze/40 bg-bronze-pale text-bronze-dark' : 'border-red-300 bg-red-50 text-red-800'}`}>
                                {t(`sub.status_${s.kind}`)}{(s.kind === 'trial' || s.kind === 'active') && ` · ${t('sub.daysLeft', { n: s.daysLeft })}`}
                              </span>
                              {s.expiresAt && s.kind !== 'lifetime' && <p className="tnum text-[11px] text-navy-500">{fmtDate(s.expiresAt)}</p>}
                              <select className="input !w-auto !py-0.5 text-xs" value={u.tier} onChange={(e) => run(() => updateUser(u.id, { tier: e.target.value as Tier }), t('data.saved'))} aria-label={t('sub.userCol')}>
                                <option value="free">{t('sub.tierBySub')}</option><option value="pro">{t('sub.tierLifetime')}</option>
                              </select>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="tnum px-3 py-3 text-xs text-navy-500">{formatWhen(u.createdAt, t)}</td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-1">
                          {u.status !== 'approved' && <button className="btn !bg-emerald-700 !px-2.5 !py-1.5 text-xs text-white hover:!bg-emerald-800" onClick={() => run(() => updateUser(u.id, { status: 'approved' }), t('admin.approved'))}><Check size={14} />{t('admin.approve')}</button>}
                          {u.status === 'pending' && <button className="btn-outline !px-2.5 !py-1.5 text-xs" onClick={() => run(() => updateUser(u.id, { status: 'rejected' }), t('admin.rejected'))}><X size={14} />{t('admin.reject')}</button>}
                          {u.status === 'approved' && !self && <button className="btn-outline !px-2.5 !py-1.5 text-xs" onClick={() => run(() => updateUser(u.id, { status: 'blocked' }), t('admin.blocked'))}><Ban size={14} />{t('admin.block')}</button>}
                          <button className="rounded-lg p-2 text-navy-500 hover:bg-parchment-200" onClick={() => setEditing(u)} title={t('admin.editUser')} aria-label={`${t('admin.editUser')}: ${u.name}`} data-edit-user={u.login}><Pencil size={15} /></button>
                          <button className="rounded-lg p-2 text-navy-500 hover:bg-parchment-200" onClick={() => resetPw(u)} title={t('admin.resetPw')} aria-label={`${t('admin.resetPw')}: ${u.name}`}><KeyRound size={15} /></button>
                          {!self && <button className="rounded-lg p-2 text-navy-500 hover:bg-red-50 hover:text-red-700" title={t('common.delete')} aria-label={`${t('common.delete')}: ${u.name}`}
                            onClick={async () => { if (await confirm({ title: t('admin.deleteUser'), message: t('admin.deleteUserText', { name: u.name }), confirmLabel: t('common.delete'), danger: true })) await run(() => deleteUser(u.id), t('admin.deleted')); }}><Trash2 size={15} /></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-navy-500">{backend === 'supabase' ? t('admin.cloudNote') : t('admin.localNote')}</p>
      </section>
    </div>
  );
}
