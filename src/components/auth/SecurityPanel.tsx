import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, LogOut, MonitorSmartphone, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import { useDialog } from '@/context/dialog';
import { formatWhen } from '@/components/SaveStatus';
import { SUSPICIOUS, sessionApi, type ActiveSession, type SecurityEvent } from '@/lib/security';

/** Admin: active devices (with "end session"), suspicious attempts and the security limits. */
export default function SecurityPanel() {
  const { t } = useI18n();
  const { users, backend, settings, saveSettings } = useAuth();
  const { confirm, toast } = useDialog();
  const cloud = backend === 'supabase';
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [onlySuspicious, setOnlySuspicious] = useState(true);
  const [limits, setLimits] = useState({ day: settings.maxSwitchesDay ?? 6, hour: settings.maxSwitchesHour ?? 3, idle: settings.idleMinutes ?? 40 });
  useEffect(() => setLimits({ day: settings.maxSwitchesDay ?? 6, hour: settings.maxSwitchesHour ?? 3, idle: settings.idleMinutes ?? 40 }), [settings]);

  const nameOf = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const load = useCallback(async () => {
    if (!cloud) return;
    try { const [s, e] = await Promise.all([sessionApi.sessions(), sessionApi.events(80)]); setSessions(s); setEvents(e); } catch { toast(t('remote.loadError'), 'error'); }
  }, [cloud, t, toast]);
  useEffect(() => { void load(); if (!cloud) return; const iv = window.setInterval(load, 30_000); return () => window.clearInterval(iv); }, [load, cloud]);

  const active = sessions.filter((s) => s.active && nameOf.get(s.userId)?.role !== 'admin').sort((a, b) => b.lastSeen - a.lastSeen);
  const shown = events.filter((e) => !onlySuspicious || SUSPICIOUS.includes(e.kind));
  const reset = async (s: ActiveSession) => {
    const u = nameOf.get(s.userId);
    if (!(await confirm({ title: t('admin.secReset'), message: t('admin.secResetText', { name: u?.name ?? s.userId }), confirmLabel: t('admin.secReset') }))) return;
    try { await sessionApi.adminReset(s.userId); toast(t('admin.secResetDone')); await load(); } catch { toast(t('auth.errUnknown'), 'error'); }
  };
  const save = async () => {
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v) || lo));
    const next = { ...settings, maxSwitchesDay: clamp(limits.day, 1, 100), maxSwitchesHour: clamp(limits.hour, 1, 100), idleMinutes: clamp(limits.idle, 5, 240) };
    try { await saveSettings(next); toast(t('admin.secSaved')); } catch { toast(t('auth.errUnknown'), 'error'); }
  };
  const online = (s: ActiveSession) => Date.now() - s.lastSeen < 2 * 60_000;

  return (
    <section className="frame p-5 sm:p-6" data-security-panel>
      <h2 className="rule-title flex items-center gap-2 text-xl font-semibold text-navy"><ShieldCheck size={20} className="text-bronze" />{t('admin.secTitle')}</h2>
      <p className="mt-1 text-sm text-navy-500">{t('admin.secIntro')}</p>
      <p className="mt-1 text-xs text-navy-500">{t('admin.secAdminNote')}</p>
      {!cloud && <p className="mt-2 rounded-lg bg-parchment-100 px-3 py-2 text-xs text-navy-500">{t('admin.secLocal')}</p>}

      {/* limits */}
      <div className="mt-4 flex flex-wrap items-end gap-3">
        {cloud && <>
          <label className="block"><span className="label">{t('admin.secPerDay')}</span>
            <input className="input tnum !w-28" type="number" min={1} max={100} value={limits.day} onChange={(e) => setLimits({ ...limits, day: Number(e.target.value) })} data-limit-day /></label>
          <label className="block"><span className="label">{t('admin.secPerHour')}</span>
            <input className="input tnum !w-28" type="number" min={1} max={100} value={limits.hour} onChange={(e) => setLimits({ ...limits, hour: Number(e.target.value) })} data-limit-hour /></label>
        </>}
        <label className="block"><span className="label">{t('admin.secIdle')}</span>
          <input className="input tnum !w-28" type="number" min={5} max={240} value={limits.idle} onChange={(e) => setLimits({ ...limits, idle: Number(e.target.value) })} data-limit-idle /></label>
        <button className="btn-primary" onClick={save}><Save size={16} />{t('admin.secSave')}</button>
      </div>

      {cloud && <>
        {/* active devices */}
        <div className="mt-6 flex items-center gap-2">
          <h3 className="mr-auto flex items-center gap-2 font-semibold text-navy"><MonitorSmartphone size={17} className="text-bronze" />{t('admin.secSessions')} <span className="tnum rounded-full bg-parchment-200 px-2 text-xs">{active.length}</span></h3>
          <button className="btn-ghost !py-1.5 text-sm" onClick={() => void load()}><RefreshCw size={15} />{t('admin.secRefresh')}</button>
        </div>
        {active.length === 0 ? <p className="mt-2 text-sm text-navy-500">{t('admin.secNoSessions')}</p> : (
          <div className="mt-2 overflow-x-auto rounded-xl border border-parchment-300">
            <table className="w-full min-w-[640px] text-sm" data-sessions>
              <thead className="bg-parchment-100 text-left text-xs uppercase tracking-wider text-navy-500">
                <tr><th className="px-3 py-2">{t('admin.secUser')}</th><th className="px-3 py-2">{t('admin.secDevice')}</th><th className="px-3 py-2">{t('admin.secStarted')}</th><th className="px-3 py-2">{t('admin.secLastSeen')}</th><th className="px-3 py-2" /></tr>
              </thead>
              <tbody className="divide-y divide-parchment-300">
                {active.map((s) => {
                  const u = nameOf.get(s.userId);
                  return (
                    <tr key={s.userId} data-session-row={s.userId}>
                      <td className="px-3 py-2"><span className="font-semibold text-navy">{u?.name ?? '—'}</span><span className="block text-xs text-navy-500">{u?.login}</span></td>
                      <td className="px-3 py-2"><span className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${online(s) ? 'bg-emerald-500' : 'bg-parchment-400'}`} />{s.device || '—'}</span></td>
                      <td className="tnum px-3 py-2 text-navy-500">{formatWhen(s.startedAt, t)}</td>
                      <td className="tnum px-3 py-2 text-navy-500">{formatWhen(s.lastSeen, t)}</td>
                      <td className="px-3 py-2 text-right"><button className="btn-ghost !px-2 !py-1 text-xs text-red-800 hover:!bg-red-50" onClick={() => void reset(s)}><LogOut size={14} />{t('admin.secReset')}</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* events */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <h3 className="mr-auto flex items-center gap-2 font-semibold text-navy"><AlertTriangle size={17} className="text-bronze" />{t('admin.secEvents')}</h3>
          <label className="flex items-center gap-2 text-sm text-navy"><input type="checkbox" checked={onlySuspicious} onChange={(e) => setOnlySuspicious(e.target.checked)} />{t('admin.secOnlySuspicious')}</label>
        </div>
        {shown.length === 0 ? <p className="mt-2 text-sm text-navy-500">{t('admin.secNoEvents')}</p> : (
          <ol className="mt-2 max-h-96 divide-y divide-parchment-300 overflow-y-auto rounded-xl border border-parchment-300 scrollbar-thin" data-events>
            {shown.map((e) => {
              const u = e.userId ? nameOf.get(e.userId) : undefined;
              const bad = SUSPICIOUS.includes(e.kind);
              return (
                <li key={e.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2 text-sm" data-event={e.kind}>
                  <span className="tnum w-28 shrink-0 text-xs text-navy-500">{formatWhen(e.at, t)}</span>
                  <span className={`font-semibold ${bad ? 'text-red-800' : 'text-navy'}`}>{t(`security.ev_${e.kind}`)}</span>
                  <span className="text-navy">{u?.name ?? '—'}</span>
                  {e.device && <span className="text-xs text-navy-500">{e.device}</span>}
                  {e.detail && <span className="text-xs text-navy-500">· {e.detail}</span>}
                </li>
              );
            })}
          </ol>
        )}
      </>}
    </section>
  );
}
