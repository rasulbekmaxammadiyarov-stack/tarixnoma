import { useAuth } from '@/auth/AuthContext';

/**
 * View-only materials (slides, videos, tests): the viewer's own name and login repeated faintly over
 * the content, so a photo or screenshot shows whose account it came from. Never blocks clicks.
 * Admins see no watermark.
 */
export default function Watermark({ dark = false }: { dark?: boolean }) {
  const { user, isAdmin } = useAuth();
  if (!user || isAdmin) return null;
  const label = `${user.name} · ${user.login}`;
  return (
    <div className="pointer-events-none absolute inset-0 z-[5] select-none overflow-hidden" aria-hidden="true" data-watermark>
      <div className="absolute -inset-1/2 flex rotate-[-24deg] flex-col justify-center gap-16">
        {Array.from({ length: 9 }, (_, row) => (
          <p key={row} className={`whitespace-nowrap text-[13px] font-semibold tracking-wide ${dark ? 'text-white/[.09]' : 'text-navy/[.07]'}`} style={{ marginLeft: `${(row % 3) * -90}px` }}>
            {Array.from({ length: 8 }, () => label).join('     ')}
          </p>
        ))}
      </div>
    </div>
  );
}
