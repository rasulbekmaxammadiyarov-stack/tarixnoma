import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, ExternalLink, Eye, FileText, Loader2, Phone, ReceiptText, RefreshCw, Save, Settings2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useDialog } from '@/context/dialog';
import { useI18n } from '@/i18n';
import { SUBSCRIPTION_DEFAULTS, type SubscriptionSettings } from '@/config/subscriptionConfig';
import { cardIsSet, cleanSettings, formatSum } from '@/lib/subscription';
import { payments, PayError, type PaymentRequest, type PaymentStatus } from '@/lib/payments';
import { formatPhone } from '@/lib/phone';
import { formatSize } from '@/lib/files';
import Avatar from '../auth/Avatar';
import Modal from '../Modal';
import { fmtDate } from './subUi';

type F = PaymentStatus | 'all';
const STYLE: Record<PaymentStatus, string> = { pending: 'border-amber-300 bg-amber-50 text-amber-900', approved: 'border-emerald-300 bg-emerald-50 text-emerald-800', rejected: 'border-red-300 bg-red-50 text-red-800' };

/** Admin: receipts sent by users — look at them, approve (adds the plan's months) or reject with a reason. */
export function PaymentsAdmin() {
  const { t } = useI18n();
  const { users, refreshUsers } = useAuth();
  const { confirm, toast } = useDialog();
  const [list, setList] = useState<PaymentRequest[] | null>(null);
  const [filter, setFilter] = useState<F>('pending');
  const [viewing, setViewing] = useState<PaymentRequest | null>(null);
  const [rejecting, setRejecting] = useState<PaymentRequest | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => { try { setList(await payments.list()); } catch { setList([]); } }, []);
  useEffect(() => { void load(); }, [load]);
  const byId = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const pendingN = list?.filter((p) => p.status === 'pending').length ?? 0;
  const shown = (list ?? []).filter((p) => filter === 'all' || p.status === filter);
  const err = (e: unknown) => toast(t(`sub.err_${e instanceof PayError ? e.code : 'network'}`), 'error');

  const approve = async (p: PaymentRequest) => {
    const u = byId.get(p.userId);
    if (!(await confirm({ title: t('sub.approveTitle'), message: t('sub.approveText', { name: u?.name ?? '—', months: p.months, sum: formatSum(p.amount) }), confirmLabel: t('sub.approve') }))) return;
    setBusy(p.id);
    try { await payments.resolve(p.id, true, ''); toast(t('sub.approvedToast')); setViewing(null); await Promise.all([load(), refreshUsers()]); } catch (e) { err(e); } finally { setBusy(null); }
  };
  const reject = async (p: PaymentRequest, reason: string) => {
    setBusy(p.id);
    try { await payments.resolve(p.id, false, reason); toast(t('sub.rejectedToast')); setRejecting(null); setViewing(null); await load(); } catch (e) { err(e); } finally { setBusy(null); }
  };

  return (
    <section className="frame p-5 sm:p-6" data-payments-admin>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="rule-title mr-auto flex items-center gap-2 text-xl font-semibold text-navy"><ReceiptText size={20} className="text-bronze" />{t('sub.adminTitle')}
          {pendingN > 0 && <span className="tnum rounded-full bg-amber-500 px-2 text-sm text-white" data-pending-count>{pendingN}</span>}</h2>
        <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => void load()}><RefreshCw size={14} />{t('admin.refresh')}</button>
      </div>
      <p className="mt-1 text-sm text-navy-500">{t('sub.adminIntro')}</p>
      <div className="mt-4 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('sub.adminTitle')}>
        {(['pending', 'approved', 'rejected', 'all'] as F[]).map((f) => (
          <button key={f} role="radio" aria-checked={filter === f} onClick={() => setFilter(f)} data-pay-filter={f}
            className={`rounded-full border px-3 py-1 text-sm font-semibold ${filter === f ? 'border-navy bg-navy text-parchment' : 'border-parchment-400 text-navy-500 hover:border-bronze'}`}>
            {t(`sub.f_${f}`)}{f === 'pending' && pendingN > 0 && <span className="tnum ml-1.5 rounded-full bg-amber-500 px-1.5 text-xs text-white">{pendingN}</span>}
          </button>
        ))}
      </div>
      {list === null ? <div className="grid place-items-center py-10"><Loader2 className="animate-spin text-bronze" /></div>
        : shown.length === 0 ? <p className="mt-4 rounded-xl bg-parchment-100 p-6 text-center text-navy-500">{t('sub.noPayments')}</p> : (
          <ul className="mt-4 space-y-2">
            {shown.map((p) => {
              const u = byId.get(p.userId);
              return (
                <li key={p.id} className="flex flex-col gap-3 rounded-xl border border-parchment-300 bg-parchment-50 p-3 sm:flex-row sm:items-center sm:p-4" data-payment-row={p.status}>
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {u ? <Avatar user={u} size={40} /> : <span className="h-10 w-10 rounded-full bg-parchment-300" />}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy">{u?.name ?? '—'} <span className="text-xs font-normal text-navy-500">{u?.login}</span></p>
                      <p className="tnum flex flex-wrap items-center gap-x-3 text-xs text-navy-500">
                        <span className="inline-flex items-center gap-1"><Phone size={11} />{u?.phone ? formatPhone(u.phone) : t('sub.noPhone')}</span>
                        <span>{fmtDate(p.createdAt)}</span>
                      </p>
                      {p.note && <p className="mt-0.5 line-clamp-2 text-xs text-navy-700">“{p.note}”</p>}
                      {p.status === 'rejected' && p.rejectReason && <p className="mt-0.5 text-xs text-red-800">{t('sub.reason', { text: p.rejectReason })}</p>}
                      {p.status === 'approved' && p.expiresAfter && <p className="mt-0.5 text-xs text-emerald-800">{t('sub.approvedUntil', { date: fmtDate(p.expiresAfter) })}</p>}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-navy px-2.5 py-1 text-xs font-bold text-parchment">{t('sub.months', { n: p.months })}</span>
                    <span className="tnum font-crest font-bold text-bronze-dark">{t('sub.sum', { sum: formatSum(p.amount) })}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${STYLE[p.status]}`}>{t(`sub.pst_${p.status}`)}</span>
                    <button className="btn-outline !px-2.5 !py-1.5 text-xs" onClick={() => setViewing(p)} data-view-receipt><Eye size={14} />{t('sub.viewReceipt')}</button>
                    {p.status === 'pending' && <>
                      <button className="btn !bg-emerald-700 !px-2.5 !py-1.5 text-xs text-white hover:!bg-emerald-800" disabled={busy === p.id} onClick={() => void approve(p)} data-approve-payment><Check size={14} />{t('sub.approve')}</button>
                      <button className="btn-outline !px-2.5 !py-1.5 text-xs text-red-700" disabled={busy === p.id} onClick={() => setRejecting(p)} data-reject-payment><X size={14} />{t('sub.reject')}</button>
                    </>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      {viewing && <ReceiptViewer p={viewing} name={byId.get(viewing.userId)?.name ?? ''} onClose={() => setViewing(null)}
        onApprove={viewing.status === 'pending' ? () => void approve(viewing) : undefined} onReject={viewing.status === 'pending' ? () => setRejecting(viewing) : undefined} />}
      {rejecting && <RejectDialog busy={busy === rejecting.id} onClose={() => setRejecting(null)} onReject={(r) => void reject(rejecting, r)} />}
    </section>
  );
}

function ReceiptViewer({ p, name, onClose, onApprove, onReject }: { p: PaymentRequest; name: string; onClose: () => void; onApprove?: () => void; onReject?: () => void }) {
  const { t } = useI18n();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    let live = true; let made: string | null = null;
    payments.receiptUrl(p).then((u) => { made = u; if (live) setUrl(u); }).catch(() => live && setFailed(true));
    return () => { live = false; if (made?.startsWith('blob:')) URL.revokeObjectURL(made); };
  }, [p]);
  const pdf = p.receiptMime === 'application/pdf';
  return (
    <Modal size="xl" title={`${t('sub.viewReceipt')} — ${name}`} subtitle={`${t('sub.months', { n: p.months })} · ${t('sub.sum', { sum: formatSum(p.amount) })} · ${p.receiptName} · ${formatSize(p.receiptSize)}`} onClose={onClose}>
      <div className="p-3 sm:p-4" data-receipt-viewer>
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {!pdf && <>
            <button className="btn-ghost !px-2 !py-1.5" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} aria-label={t('books.zoomOut')}><ZoomOut size={16} /></button>
            <span className="tnum w-12 text-center text-xs">{Math.round(zoom * 100)}%</span>
            <button className="btn-ghost !px-2 !py-1.5" onClick={() => setZoom((z) => Math.min(4, z + 0.25))} aria-label={t('books.zoomIn')}><ZoomIn size={16} /></button>
          </>}
          {url && <a className="btn-ghost !py-1.5 text-sm" href={url} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} />{t('sub.openReceipt')}</a>}
          <span className="flex-1" />
          {onApprove && <button className="btn !bg-emerald-700 !py-1.5 text-sm text-white hover:!bg-emerald-800" onClick={onApprove}><Check size={15} />{t('sub.approve')}</button>}
          {onReject && <button className="btn-outline !py-1.5 text-sm text-red-700" onClick={onReject}><X size={15} />{t('sub.reject')}</button>}
        </div>
        <div className="grid max-h-[72vh] min-h-[40vh] place-items-center overflow-auto rounded-xl bg-[#1A1612] p-2">
          {failed ? <p className="text-parchment/70">{t('sub.err_receipt')}</p>
            : !url ? <Loader2 className="animate-spin text-bronze-light" size={32} />
              : pdf ? <iframe src={url} title={p.receiptName} className="h-[70vh] w-full rounded-lg bg-white" />
                : <img src={url} alt={p.receiptName} style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? '100%' : 'none' }} className="h-auto rounded-lg object-contain" data-receipt-image />}
        </div>
        {p.note && <p className="mt-3 rounded-lg bg-parchment-100 px-3 py-2 text-sm text-navy-700"><FileText size={14} className="mr-1 inline" />{p.note}</p>}
      </div>
    </Modal>
  );
}

function RejectDialog({ busy, onClose, onReject }: { busy: boolean; onClose: () => void; onReject: (reason: string) => void }) {
  const { t } = useI18n();
  const [reason, setReason] = useState('');
  return (
    <Modal size="md" title={t('sub.rejectTitle')} onClose={onClose}>
      <form className="space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); onReject(reason); }} data-reject-dialog>
        <label className="block"><span className="label">{t('sub.rejectReason')}</span>
          <textarea className="input resize-y" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('sub.rejectPh')} autoFocus data-reject-reason />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" className="btn !bg-red-700 text-white hover:!bg-red-800" disabled={busy}><X size={15} />{t('sub.reject')}</button>
        </div>
      </form>
    </Modal>
  );
}

/** Admin: prices, discounts, trial length and the card (the server reads the amounts from here). */
export function SubscriptionSettingsPanel() {
  const { t } = useI18n();
  const { toast } = useDialog();
  const [s, setS] = useState<SubscriptionSettings>(SUBSCRIPTION_DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [cardErr, setCardErr] = useState(false);
  useEffect(() => { payments.settings().then(setS).catch(() => undefined); }, []);
  const setPlan = (m: number, k: 'amount' | 'discount', v: string) => setS((x) => ({ ...x, plans: x.plans.map((p) => (p.months === m ? { ...p, [k]: Number(v.replace(/\D/g, '')) || 0 } : p)) }));
  const save = async () => {
    const digits = s.cardNumber.replace(/\s+/g, '');
    if (!/^\d{16}$/.test(digits) && digits !== SUBSCRIPTION_DEFAULTS.cardNumber) { setCardErr(true); return; }
    setBusy(true);
    try { const c = cleanSettings({ ...s, cardNumber: digits }); await payments.saveSettings(c); setS(c); toast(t('sub.saved')); } catch (e) { toast(t(`sub.err_${e instanceof PayError ? e.code : 'network'}`), 'error'); } finally { setBusy(false); }
  };
  return (
    <section className="frame p-5 sm:p-6" data-sub-settings>
      <h2 className="rule-title flex items-center gap-2 text-xl font-semibold text-navy"><Settings2 size={20} className="text-bronze" />{t('sub.settingsTitle')}</h2>
      <p className="mt-1 text-sm text-navy-500">{t('sub.settingsHint')}</p>
      {!cardIsSet(s.cardNumber) && <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" role="alert" data-card-warn><AlertTriangle size={16} className="mt-0.5 shrink-0" />{t('sub.cardWarn')}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">{t('sub.cardNumber')}</span>
          <input className="input tnum font-mono" inputMode="numeric" value={s.cardNumber} maxLength={19} onChange={(e) => { setCardErr(false); setS({ ...s, cardNumber: e.target.value.replace(/[^\dX ]/gi, '') }); }} placeholder="8600 0000 0000 0000" data-set-card />
          {cardErr && <span className="mt-1 block text-xs font-medium text-red-700" role="alert">{t('sub.cardInvalid')}</span>}
        </label>
        <label className="block"><span className="label">{t('sub.cardHolder')}</span>
          <input className="input" value={s.cardHolder} maxLength={80} onChange={(e) => setS({ ...s, cardHolder: e.target.value })} data-set-holder /></label>
        <label className="block"><span className="label">{t('sub.trialDays')}</span>
          <input className="input tnum" inputMode="numeric" value={s.trialDays} onChange={(e) => setS({ ...s, trialDays: Number(e.target.value.replace(/\D/g, '').slice(0, 3)) || 0 })} /></label>
        <label className="block"><span className="label">{t('sub.baseMonthly')}</span>
          <input className="input tnum" inputMode="numeric" value={s.baseMonthly} onChange={(e) => setS({ ...s, baseMonthly: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></label>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {s.plans.map((p) => (
          <div key={p.months} className="rounded-xl border border-parchment-300 bg-parchment-50 p-3">
            <label className="block"><span className="label">{t('sub.planAmount', { n: p.months })}</span>
              <input className="input tnum" inputMode="numeric" value={p.amount} onChange={(e) => setPlan(p.months, 'amount', e.target.value)} data-set-amount={p.months} /></label>
            <label className="mt-2 block"><span className="label">{t('sub.planDiscount')}</span>
              <input className="input tnum !w-24" inputMode="numeric" value={p.discount} onChange={(e) => setPlan(p.months, 'discount', e.target.value.slice(0, 2))} /></label>
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-end"><button className="btn-gold" onClick={() => void save()} disabled={busy} data-save-sub-settings>{busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}{t('sub.save')}</button></div>
    </section>
  );
}
