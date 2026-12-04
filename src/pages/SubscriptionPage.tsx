import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { BadgeCheck, CalendarClock, Check, CheckCircle2, Clock3, CreditCard, Crown, FileText, Hourglass, Loader2, Send, ShieldCheck, Sparkles, Trash2, Upload, XCircle } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useI18n } from '@/i18n';
import { CARD_BRAND, PLAN_BADGE, RECEIPT_RULES, SUBSCRIPTION_DEFAULTS, type Plan, type PlanMonths, type SubscriptionSettings } from '@/config/subscriptionConfig';
import { cardDigits, cardIsSet, formatCard, formatSum, monthly, validateReceipt } from '@/lib/subscription';
import { payments, PayError, type PaymentRequest } from '@/lib/payments';
import { formatSize } from '@/lib/files';
import { CopyBtn, fmtDate } from '@/components/subscription/subUi';

/** Pro subscription: status, three plans, the card to pay to, the receipt upload and the user's payments. */
export default function SubscriptionPage() {
  const { t } = useI18n();
  const { isAdmin, refreshMe } = useAuth();
  const [settings, setSettings] = useState<SubscriptionSettings>(SUBSCRIPTION_DEFAULTS);
  const [mine, setMine] = useState<PaymentRequest[] | null>(null);
  const [plan, setPlan] = useState<PlanMonths | null>(null);
  const payRef = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    try { setSettings(await payments.settings()); } catch { /* defaults */ }
    try { setMine(await payments.mine()); } catch { setMine([]); }
    void refreshMe();
  }, [refreshMe]);
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // back to the tab (e.g. after paying in the bank app): fresh status
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible') void load(); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [load]);

  const pending = mine?.find((p) => p.status === 'pending');
  const chosen = settings.plans.find((p) => p.months === plan) ?? null;
  const [justSent, setJustSent] = useState(false);
  const choose = (m: PlanMonths) => { setJustSent(false); setPlan(m); window.setTimeout(() => payRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); };

  return (
    <div className="mx-auto max-w-5xl space-y-8" data-subscription-page>
      <StatusHeader />

      {pending && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:items-center" role="status" data-pending-payment>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-500 text-white"><Hourglass size={19} /></span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-navy">{t('sub.pst_pending')} · {t('sub.months', { n: pending.months })} · {t('sub.sum', { sum: formatSum(pending.amount) })}</p>
            <p className="text-sm text-navy-700">{t('sub.pendingNote')}</p>
          </div>
        </div>
      )}

      {isAdmin && <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"><ShieldCheck size={18} />{t('sub.adminPro')}</p>}

      <section>
        <h2 className="rule-title text-2xl font-semibold text-navy">{t('sub.plansTitle')}</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3" role="radiogroup" aria-label={t('sub.plansTitle')}>
          {settings.plans.map((p) => <PlanCard key={p.months} p={p} base={settings.baseMonthly} selected={plan === p.months} onChoose={() => choose(p.months)} />)}
        </div>
      </section>

      <section ref={payRef} className="scroll-mt-24" data-pay-section>
        {chosen ? <PayBlock plan={chosen} settings={settings} blocked={!!pending} onSent={(req) => { setMine((l) => [req, ...(l ?? [])]); setPlan(null); setJustSent(true); }} />
          : justSent ? <SentNotice />
          : <p className="rounded-2xl border-2 border-dashed border-parchment-400 px-5 py-8 text-center text-navy-500" data-choose-first><CreditCard className="mx-auto mb-2 text-bronze" size={28} />{t('sub.needPlan')}</p>}
      </section>

      {mine && mine.length > 0 && <History list={mine} />}
    </div>
  );
}

function StatusHeader() {
  const { t } = useI18n();
  const { sub, user } = useAuth();
  const kind = sub.kind;
  const tone = kind === 'expired' || kind === 'none' ? 'from-[#3B0D0D] to-[#1A1310]' : 'from-[#1E293B] to-[#0B0907]';
  const total = user?.trialStartedAt && user.proExpiresAt && kind === 'trial' ? user.proExpiresAt - user.trialStartedAt : 0;
  const used = total ? Math.min(1, Math.max(0, (Date.now() - user!.trialStartedAt!) / total)) : 0;
  const Icon = kind === 'expired' || kind === 'none' ? XCircle : kind === 'trial' ? Sparkles : BadgeCheck;
  return (
    <header className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${tone} p-6 text-parchment shadow-lift sm:p-8`} data-sub-status={kind}>
      <Crown className="pointer-events-none absolute -right-6 -top-6 text-white/[.06]" size={180} />
      <p className="kicker !text-bronze-light">{t('sub.kicker')}</p>
      <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">{t('sub.title')}</h1>
      <p className="mt-2 max-w-2xl text-parchment/75">{t('sub.intro')}</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${kind === 'expired' || kind === 'none' ? 'bg-red-600 text-white' : 'bg-bronze text-white'}`}><Icon size={17} />{t(`sub.status_${kind}`)}</span>
        {(kind === 'trial' || kind === 'active') && <span className="tnum inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold" data-days-left={sub.daysLeft}><Clock3 size={16} />{t(kind === 'trial' ? 'sub.trialTitle' : 'sub.daysLeft', { n: sub.daysLeft })}</span>}
        {sub.expiresAt && <span className="tnum inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm"><CalendarClock size={16} />{t(kind === 'expired' ? 'sub.endedOn' : 'sub.until', { date: fmtDate(sub.expiresAt) })}</span>}
      </div>
      {kind === 'trial' && total > 0 && (
        <div className="mt-5 max-w-md">
          <div className="h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-r from-bronze-light to-amber-300" style={{ width: `${Math.round((1 - used) * 100)}%` }} /></div>
          <p className="mt-2 text-xs text-parchment/60">{t('sub.trialNote', { n: Math.round(total / 86_400_000) })}</p>
        </div>
      )}
    </header>
  );
}

function PlanCard({ p, base, selected, onChoose }: { p: Plan; base: number; selected: boolean; onChoose: () => void }) {
  const { t } = useI18n();
  const badge = PLAN_BADGE[p.months];
  const full = base * p.months;
  return (
    <div role="radio" aria-checked={selected} tabIndex={0} onClick={onChoose} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onChoose(); } }} data-plan={p.months}
      className={`relative flex cursor-pointer flex-col rounded-2xl border-2 bg-parchment-50 p-5 pt-7 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze ${
        selected ? 'border-bronze shadow-lift ring-4 ring-bronze/15' : badge === 'popular' ? 'border-navy/30 hover:border-bronze' : 'border-parchment-300 hover:border-bronze'}`}>
      {badge && <span className={`absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider shadow ${badge === 'best' ? 'bg-emerald-600 text-white' : 'bg-navy text-parchment'}`} data-plan-badge={badge}>{t(`sub.badge_${badge}`)}</span>}
      <div className="flex items-center justify-between gap-2">
        <p className="font-display text-xl font-semibold text-navy">{t('sub.months', { n: p.months })}</p>
        <span className="tnum rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white" data-plan-discount={p.discount}>−{p.discount}%</span>
      </div>
      <p className="tnum mt-4 font-crest text-3xl font-bold text-navy">{formatSum(p.amount)} <span className="text-base font-semibold text-navy-500">{t('sub.sum', { sum: '' }).trim()}</span></p>
      {full > p.amount && <p className="tnum mt-0.5 text-sm text-navy-400 line-through">{t('sub.insteadOf', { sum: formatSum(full) })}</p>}
      <p className="tnum mt-2 inline-flex w-fit items-center gap-1 rounded-lg bg-bronze-pale px-2 py-1 text-sm font-semibold text-bronze-dark">{t('sub.perMonth', { sum: formatSum(monthly(p)) })}</p>
      <p className="mt-1 text-xs font-semibold text-emerald-700">{t('sub.discount', { n: p.discount })}</p>
      <span className={`mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${selected ? 'bg-bronze text-white' : 'bg-navy text-parchment'}`}>
        {selected ? <><Check size={17} />{t('sub.chosen')}</> : t('sub.choose')}
      </span>
    </div>
  );
}

function SentNotice() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center rounded-3xl border border-emerald-200 bg-emerald-50 px-6 py-10 text-center" role="status" data-payment-sent>
      <CheckCircle2 className="text-emerald-600" size={48} />
      <p className="mt-3 max-w-md font-display text-xl font-semibold text-navy">{t('sub.sent')}</p>
    </div>
  );
}

function PayBlock({ plan, settings, blocked, onSent }: { plan: Plan; settings: SubscriptionSettings; blocked: boolean; onSent: (r: PaymentRequest) => void }) {
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [sent, setSent] = useState(false);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const cardOk = cardIsSet(settings.cardNumber);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pick = (f?: File | null) => {
    if (!f) return;
    const bad = validateReceipt(f);
    if (bad) { setErr(t(`sub.err_${bad}`, { mb: RECEIPT_RULES.maxMB })); return; }
    setErr(null); setSent(false); setFile(f);
    setPreview(f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name) ? URL.createObjectURL(f) : null);
  };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); };
  const clear = () => { setFile(null); setPreview(null); if (input.current) input.current.value = ''; };
  const send = async () => {
    if (!file) { setErr(t('sub.needFile')); return; }
    setErr(null); setBusy(0.05);
    try {
      const req = await payments.submit(plan.months, file, note, (p) => setBusy(p));
      setSent(true); clear(); setNote(''); onSent(req);
    } catch (e) { setErr(t(`sub.err_${e instanceof PayError ? e.code : 'network'}`, { mb: RECEIPT_RULES.maxMB })); }
    finally { setBusy(null); }
  };

  if (sent) return <SentNotice />;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* 1. what and where to pay */}
      <div className="space-y-4">
        <h2 className="rule-title text-2xl font-semibold text-navy">{t('sub.payTitle')}</h2>
        <dl className="grid grid-cols-3 gap-2 rounded-2xl border border-parchment-300 bg-parchment-50 p-4 text-sm" data-pay-summary>
          <div><dt className="text-navy-500">{t('sub.plan')}</dt><dd className="font-semibold text-navy">Pro</dd></div>
          <div><dt className="text-navy-500">{t('sub.duration')}</dt><dd className="font-semibold text-navy">{t('sub.months', { n: plan.months })}</dd></div>
          <div><dt className="text-navy-500">{t('sub.amount')}</dt><dd className="tnum font-crest text-lg font-bold text-bronze-dark" data-pay-amount>{t('sub.sum', { sum: formatSum(plan.amount) })}</dd></div>
        </dl>
        <div className="rounded-2xl bg-gradient-to-br from-[#1E3A5F] via-[#16273F] to-[#0B1220] p-4 text-white shadow-lift ring-1 ring-white/10 sm:p-5" data-pay-card>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">{t('sub.card')}</span>
            <span className="select-none rounded-md bg-white px-2 py-0.5 font-sans text-sm font-black italic leading-5 tracking-wider text-[#0B1F3A] shadow-sm" aria-label={CARD_BRAND} data-card-brand>{CARD_BRAND}</span>
          </div>
          <p className="tnum mt-3 whitespace-nowrap font-mono text-[clamp(1.05rem,5.4vw,1.6rem)] font-bold tracking-wide sm:tracking-wider" data-card-number={cardDigits(settings.cardNumber)}>{formatCard(settings.cardNumber)}</p>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-white/55">{t('sub.holder')}</p>
              <p className="truncate text-sm font-semibold sm:text-base" data-card-holder>{settings.cardHolder}</p>
            </div>
            <CopyBtn text={cardDigits(settings.cardNumber)} disabled={!cardOk} />
          </div>
        </div>
        {!cardOk && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900" role="alert" data-card-unset>{t('sub.cardNotSet')}</p>}
        <ol className="space-y-2 text-sm text-navy-700">
          {['step1', 'step2', 'step3'].map((k, i) => (
            <li key={k} className="flex items-start gap-2.5"><span className="tnum grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy text-xs font-bold text-parchment">{i + 1}</span>{t(`sub.${k}`)}</li>
          ))}
        </ol>
      </div>

      {/* 2. the receipt */}
      <div className="frame space-y-4 p-5 sm:p-6" data-receipt-form>
        <h3 className="font-display text-xl font-semibold text-navy">{t('sub.receiptTitle')}</h3>
        <input ref={input} type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} data-receipt-input disabled={blocked || busy != null} />
        {!file ? (
          <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop} disabled={blocked}
            className={`flex w-full flex-col items-center rounded-2xl border-2 border-dashed px-4 py-10 text-center transition disabled:opacity-50 ${drag ? 'border-bronze bg-bronze-pale' : 'border-parchment-400 hover:border-bronze hover:bg-parchment-100'}`} data-receipt-drop>
            <Upload className="text-bronze" size={32} />
            <span className="mt-3 font-semibold text-navy">{t('sub.drop')}</span>
            <span className="mt-1 text-xs text-navy-500">{t('sub.dropHint', { mb: RECEIPT_RULES.maxMB })}</span>
          </button>
        ) : (
          <div className="rounded-2xl border border-parchment-300 bg-parchment-50 p-3" data-receipt-picked>
            {preview ? <img src={preview} alt="" className="mx-auto max-h-72 rounded-xl object-contain" data-receipt-preview /> : (
              <div className="flex items-center gap-3 p-3"><span className="grid h-12 w-12 place-items-center rounded-xl bg-red-600 text-white"><FileText size={24} /></span><span className="text-sm font-semibold text-navy">{t('sub.pdfReceipt')}</span></div>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-sm text-navy-700">{file.name} · <span className="tnum">{formatSize(file.size)}</span></p>
              <button type="button" className="btn-outline !px-3 !py-1.5 text-sm" onClick={() => input.current?.click()} disabled={busy != null}><Upload size={15} />{t('sub.replace')}</button>
              <button type="button" className="btn-ghost !px-3 !py-1.5 text-sm text-red-700" onClick={clear} disabled={busy != null}><Trash2 size={15} />{t('sub.remove')}</button>
            </div>
          </div>
        )}
        <label className="block">
          <span className="label">{t('sub.note')}</span>
          <textarea className="input resize-y" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('sub.notePh')} disabled={blocked} data-receipt-note />
        </label>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="alert" data-receipt-error>{err}</p>}
        {blocked && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{t('sub.err_pending_exists')}</p>}
        <button type="button" className="btn-gold w-full justify-center !py-3 text-base" onClick={() => void send()} disabled={busy != null || blocked} data-receipt-send>
          {busy != null ? <><Loader2 size={18} className="animate-spin" />{t('sub.sending')} {Math.round(busy * 100)}%</> : <><Send size={18} />{t('sub.send')}</>}
        </button>
      </div>
    </div>
  );
}

function History({ list }: { list: PaymentRequest[] }) {
  const { t } = useI18n();
  const STYLE = { pending: 'border-amber-300 bg-amber-50 text-amber-900', approved: 'border-emerald-300 bg-emerald-50 text-emerald-800', rejected: 'border-red-300 bg-red-50 text-red-800' } as const;
  const ICON = { pending: Hourglass, approved: CheckCircle2, rejected: XCircle } as const;
  return (
    <section data-payment-history>
      <h2 className="rule-title text-xl font-semibold text-navy">{t('sub.historyTitle')}</h2>
      <ul className="mt-4 space-y-2">
        {list.map((p) => {
          const I = ICON[p.status];
          return (
            <li key={p.id} className="card flex flex-wrap items-center gap-3 p-4" data-payment={p.status}>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${STYLE[p.status]}`}><I size={13} />{t(`sub.pst_${p.status}`)}</span>
              <span className="font-semibold text-navy">{t('sub.months', { n: p.months })}</span>
              <span className="tnum text-navy-700">{t('sub.sum', { sum: formatSum(p.amount) })}</span>
              <span className="tnum ml-auto text-xs text-navy-500">{fmtDate(p.createdAt)}</span>
              {p.status === 'approved' && p.expiresAfter && <p className="w-full text-sm text-emerald-800">{t('sub.approvedUntil', { date: fmtDate(p.expiresAfter) })}</p>}
              {p.status === 'rejected' && p.rejectReason && <p className="w-full text-sm text-red-800">{t('sub.reason', { text: p.rejectReason })}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
