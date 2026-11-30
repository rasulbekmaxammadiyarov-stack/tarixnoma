import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Hourglass, KeyRound, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';
import { AuthError } from '@/auth/localAdapter';
import BrandMark from '../BrandMark';
import LangMenu from '../LangMenu';
import { MapTexture, Skyline, SunStone } from '../heritage/Monuments';

type Mode = 'login' | 'register' | 'pending';

export default function AuthScreen() {
  const { t } = useI18n();
  const { needsSetup, createAdmin, register, login, backend } = useAuth();
  const cloud = backend === 'supabase';
  const [setupCode, setSetupCode] = useState('');
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [userLogin, setUserLogin] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [role, setRole] = useState<'teacher' | 'user'>('teacher');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const setup = needsSetup;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if ((setup || mode === 'register') && (!name.trim() || !userLogin.trim())) { setError(t('auth.errRequired')); return; }
    if ((setup || mode === 'register') && password.length < 8) { setError(t('auth.errWeak')); return; }
    if ((setup || mode === 'register') && password !== password2) { setError(t('auth.errMismatch')); return; }
    setBusy(true);
    try {
      if (setup && cloud && !setupCode.trim()) { setError(t('auth.err_badCode')); return; }
      if (setup) await createAdmin({ name, login: userLogin, password, setupCode });
      else if (mode === 'register') { await register({ name, login: userLogin, password, role }); setMode('pending'); }
      else {
        const r = await login(userLogin, password);
        if (!r.ok) setError(t(`auth.err_${r.reason}`));
      }
    } catch (err) {
      setError(err instanceof AuthError ? t(`auth.err_${err.code}`) : t('auth.errUnknown'));
    } finally { setBusy(false); }
  };

  const title = setup ? t('auth.setupTitle') : mode === 'register' ? t('auth.registerTitle') : t('auth.loginTitle');
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0B0907] text-parchment">
      {/* cinematic sky: warm sunset glow over obsidian, antique map overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_95%,rgba(234,88,12,.55),transparent_55%),radial-gradient(ellipse_at_20%_0%,rgba(30,41,59,.9),transparent_60%),linear-gradient(180deg,#0B0907_0%,#1A120B_55%,#3A1A08_100%)]" />
      <MapTexture className="absolute inset-0 h-full w-full" />
      <svg className="absolute right-[6%] top-[12%] h-40 w-40 opacity-70" viewBox="0 0 120 120" aria-hidden="true"><SunStone cx={60} cy={60} r={56} /></svg>
      <Skyline className="absolute inset-x-0 bottom-0 h-[34vh] w-full min-w-[900px] opacity-95" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/70 to-transparent" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-5 py-6 sm:px-8">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3"><BrandMark size={44} dark /><span className="font-crest text-lg font-bold tracking-[0.2em] text-bronze-light">TARIXNOMA</span></div>
          <LangMenu dark />
        </header>

        <div className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[1.1fr_minmax(0,26rem)]">
          <div className="hidden lg:block">
            <p className="kicker !text-bronze-light">{t('auth.kicker')}</p>
            <p aria-hidden="true" className="mt-4 bg-gradient-to-b from-[#F5F1EA] via-[#D9D2C5] to-[#B8873F] bg-clip-text font-display text-[5.5rem] font-semibold uppercase leading-none tracking-[0.04em] text-transparent drop-shadow-[0_2px_20px_rgba(0,0,0,.6)]">TarixNoma</p>
            <h1 className="mt-5 max-w-lg font-display text-3xl leading-snug text-parchment/90">{t('auth.lead')}</h1>
            <ul className="mt-6 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-bronze-light/90">
              {['heritage.asia', 'heritage.europe', 'heritage.africa', 'heritage.americas'].map((k) => <li key={k} className="rounded-full border border-bronze-light/30 bg-black/30 px-3 py-1 backdrop-blur">{t(k)}</li>)}
            </ul>
          </div>

          <div className="frame !rounded-2xl p-6 text-ink shadow-[0_30px_80px_-20px_rgba(0,0,0,.8)] sm:p-8">
            {mode === 'pending' ? (
              <div className="py-4 text-center">
                <Hourglass size={44} className="mx-auto text-bronze" />
                <h1 className="mt-3 text-2xl font-semibold text-navy">{t('auth.pendingTitle')}</h1>
                <p className="mt-2 text-sm text-navy-500">{t('auth.pendingText')}</p>
                <button className="btn-outline mt-6" onClick={() => { setMode('login'); setPassword(''); setPassword2(''); }}><LogIn size={16} />{t('auth.backToLogin')}</button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  {setup ? <ShieldCheck className="text-bronze" /> : mode === 'register' ? <UserPlus className="text-bronze" /> : <KeyRound className="text-bronze" />}
                  <h1 className="text-2xl font-semibold text-navy">{title}</h1>
                </div>
                <p className="mt-1 text-sm text-navy-500">{setup ? t(cloud ? 'auth.setupTextCloud' : 'auth.setupText') : mode === 'register' ? t('auth.registerText') : t('auth.loginText')}</p>
                {!setup && (
                  <div className="mt-5 grid grid-cols-2 rounded-xl border border-parchment-300 bg-parchment-100 p-1" role="tablist">
                    {(['login', 'register'] as const).map((m) => (
                      <button key={m} role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setError(''); }}
                        className={`rounded-lg py-2 text-sm font-semibold ${mode === m ? 'bg-navy text-parchment shadow' : 'text-navy-500 hover:text-navy'}`}>
                        {m === 'login' ? t('auth.login') : t('auth.register')}
                      </button>
                    ))}
                  </div>
                )}
                <form onSubmit={submit} className="mt-5 space-y-3.5" noValidate>
                  {(setup || mode === 'register') && (
                    <label className="block"><span className="label">{t('auth.name')}</span>
                      <input className="input !py-2.5" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
                  )}
                  {mode === 'register' && !setup && (
                    <div>
                      <span className="label">{t('auth.role')}</span>
                      <div className="grid grid-cols-2 gap-2">
                        {(['teacher', 'user'] as const).map((r) => (
                          <button type="button" key={r} onClick={() => setRole(r)} aria-pressed={role === r}
                            className={`rounded-lg border-2 px-3 py-2 text-sm font-semibold ${role === r ? 'border-bronze bg-bronze-pale text-bronze-dark' : 'border-parchment-300 text-navy-500'}`}>{t(`auth.roles.${r}`)}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  <label className="block"><span className="label">{cloud ? t('auth.emailField') : t('auth.loginField')}</span>
                    <input className="input !py-2.5" type={cloud ? 'email' : 'text'} inputMode={cloud ? 'email' : 'text'} value={userLogin} onChange={(e) => setUserLogin(e.target.value)} autoComplete={cloud ? 'email' : 'username'} autoCapitalize="none" spellCheck={false} /></label>
                  <label className="block"><span className="label">{t('auth.password')}</span>
                    <span className="relative block">
                      <input className="input !py-2.5 pr-10" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={setup || mode === 'register' ? 'new-password' : 'current-password'} />
                      <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-navy-500" onClick={() => setShow((v) => !v)} aria-label={show ? t('auth.hide') : t('auth.show')}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                    </span>
                  </label>
                  {(setup || mode === 'register') && (
                    <label className="block"><span className="label">{t('auth.password2')}</span>
                      <input className="input !py-2.5" type={show ? 'text' : 'password'} value={password2} onChange={(e) => setPassword2(e.target.value)} autoComplete="new-password" />
                      <span className="mt-1 block text-[11px] text-navy-500">{t('auth.passwordHint')}</span></label>
                  )}
                  {setup && cloud && (
                    <label className="block"><span className="label">{t('auth.setupCode')}</span>
                      <input className="input !py-2.5 font-mono uppercase tracking-widest" value={setupCode} onChange={(e) => setSetupCode(e.target.value)} placeholder="TN-XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} />
                      <span className="mt-1 block text-[11px] text-navy-500">{t('auth.setupCodeHint')}</span></label>
                  )}
                  {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800">{error}</p>}
                  <button className="btn-gold w-full !py-3 !text-base" disabled={busy}>
                    {setup ? <ShieldCheck size={18} /> : mode === 'register' ? <UserPlus size={18} /> : <LogIn size={18} />}
                    {setup ? t('auth.createAdmin') : mode === 'register' ? t('auth.registerBtn') : t('auth.loginBtn')}
                  </button>
                </form>
                {mode === 'register' && !setup && <p className="mt-3 text-center text-xs text-navy-500">{t('auth.approvalNote')}</p>}
                <p className="mt-3 text-center text-xs text-navy-500">{cloud ? t('auth.cloudNote') : setup ? t('auth.localNote') : ''}</p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
