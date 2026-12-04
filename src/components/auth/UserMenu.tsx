import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Lock, LogOut, ShieldCheck, UserPen } from 'lucide-react';
import Avatar from './Avatar';
import { useI18n } from '@/i18n';
import { useAuth } from '@/auth/AuthContext';

export default function UserMenu() {
  const { t } = useI18n();
  const { user, isAdmin, users, logout, sub } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open]);
  if (!user) return null;
  const pending = isAdmin ? users.filter((u) => u.status === 'pending').length : 0;
  const initials = user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label={`${t('auth.account')}: ${user.name}`}
        className="relative grid h-10 w-10 place-items-center rounded-full ring-2 ring-bronze/40 transition hover:ring-bronze" data-initials={initials}>
        <Avatar user={user} size={40} />
        {pending > 0 && <span className="tnum absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full border-2 border-parchment bg-amber-500 px-1 text-[10px] text-white">{pending}</span>}
      </button>
      {open && (
        <div role="menu" className="frame plain absolute right-0 top-full z-50 mt-2 w-64 animate-fade-in p-2">
          <div className="px-3 pb-2 pt-2">
            <p className="font-semibold text-navy">{user.name}</p>
            <p className="text-xs text-navy-500">{user.login}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="chip">{t(`auth.roles.${user.role}`)}</span>
              <span className={`chip ${sub.pro ? 'border-bronze bg-bronze-pale text-bronze-dark' : 'border-red-300 bg-red-50 text-red-800'}`} data-menu-sub={sub.kind}>
                {sub.pro ? <Crown size={11} /> : <Lock size={11} />}{sub.kind === 'trial' ? t('sub.badge_trial', { n: sub.daysLeft }) : sub.kind === 'active' ? t('sub.badge_active', { n: sub.daysLeft }) : t(`sub.status_${sub.kind}`)}
              </span>
            </div>
          </div>
          <div className="mx-3 my-1 h-px bg-parchment-300" />
          {isAdmin && (
            <Link role="menuitem" to="/admin" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-navy hover:bg-parchment-200">
              <ShieldCheck size={17} className="text-bronze" />{t('admin.title')}
              {pending > 0 && <span className="tnum ml-auto rounded-full bg-amber-500 px-1.5 text-xs text-white">{pending}</span>}
            </Link>
          )}
          {!isAdmin && (
            <Link role="menuitem" to="/subscription" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-navy hover:bg-parchment-200" data-menu-subscription>
              <Crown size={17} className="text-bronze" />{t('sub.nav')}
            </Link>
          )}
          <Link role="menuitem" to="/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-navy hover:bg-parchment-200" data-menu-profile>
            <UserPen size={17} className="text-bronze" />{t('profile.edit')}
          </Link>
          <div className="mx-3 my-1 h-px bg-parchment-300" />
          <button role="menuitem" onClick={() => { setOpen(false); void logout(); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-semibold text-red-800 hover:bg-red-50">
            <LogOut size={17} />{t('auth.logout')}
          </button>
        </div>
      )}
    </div>
  );
}
