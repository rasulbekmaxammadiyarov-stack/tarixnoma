import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CircleDashed, Loader2, Send, RefreshCw } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import { useDialog } from '@/context/dialog';
import { supabase } from '@/lib/supabase';

interface Status { token: boolean; chatId: boolean; secret: boolean; webhook?: boolean; ready: boolean; error?: string }

/** Admin: Telegram bot for new sign-ups — what is set up, and a button to connect + send a test message. */
export default function TelegramPanel() {
  const { t } = useI18n();
  const { backend } = useAuth();
  const { toast } = useDialog();
  const [st, setSt] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);

  const call = useCallback(async (action: 'status' | 'setup') => {
    if (!supabase) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('telegram-notify', { body: { action } });
      if (error) throw error;
      setSt(data as Status);
      if (action === 'setup') toast((data as Status).ready ? t('tg.connected') : t('tg.notConnected'), (data as Status).ready ? 'success' : 'error');
    } catch { setSt(null); if (action === 'setup') toast(t('tg.unreachable'), 'error'); } finally { setBusy(false); }
  }, [t, toast]);
  useEffect(() => { if (backend === 'supabase') void call('status'); }, [backend, call]);

  if (backend !== 'supabase') return null;
  const row = (ok: boolean | undefined, label: string) => (
    <li className="flex items-center gap-2 text-sm">{ok ? <CheckCircle2 size={16} className="text-emerald-600" /> : <CircleDashed size={16} className="text-navy-300" />}<span className={ok ? 'text-navy' : 'text-navy-500'}>{label}</span></li>
  );
  return (
    <section className="frame p-5 sm:p-6" data-telegram-panel>
      <h2 className="rule-title flex items-center gap-2 text-xl font-semibold text-navy"><Send size={19} className="text-bronze" />{t('tg.title')}</h2>
      <p className="mt-1 text-sm text-navy-500">{t('tg.intro')}</p>
      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div>
          <ul className="space-y-1.5" data-telegram-status>
            {row(st?.token, t('tg.stToken'))}
            {row(st?.chatId, t('tg.stChat'))}
            {row(st?.secret, t('tg.stSecret'))}
            {row(st?.webhook, t('tg.stWebhook'))}
          </ul>
          <p className={`mt-3 rounded-lg px-3 py-2 text-sm font-semibold ${st?.ready ? 'bg-emerald-50 text-emerald-800' : 'bg-parchment-100 text-navy-500'}`} data-telegram-ready={st?.ready ? 'yes' : 'no'}>
            {st?.ready ? t('tg.ready') : t('tg.notReady')}
          </p>
          {st?.error && <p className="mt-2 text-xs text-red-700">{st.error}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-primary" disabled={busy || !st?.token} onClick={() => void call('setup')}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}{t('tg.connect')}</button>
            <button className="btn-ghost" disabled={busy} onClick={() => void call('status')}><RefreshCw size={15} />{t('tg.check')}</button>
          </div>
        </div>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-navy-700 marker:font-semibold marker:text-bronze">
          {[1, 2, 3, 4, 5].map((n) => <li key={n}>{t(`tg.step${n}`)}</li>)}
        </ol>
      </div>
    </section>
  );
}
