import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useI18n } from '@/i18n';
import { LANGS, type Lang } from '@/data/types';

/**
 * Flag markers. Karakalpakstan has no standard flag emoji, so ✅ is used for Qaraqalpaqsha.
 */
export const FLAG: Record<Lang, string> = { kaa: '✅', uz: '🇺🇿', ru: '🇷🇺' };
const NAME: Record<Lang, string> = { kaa: 'Qaraqalpaqsha', uz: 'O‘zbekcha', ru: 'Русский' };
const SHORT: Record<Lang, string> = { kaa: 'QQ', uz: 'UZ', ru: 'RU' };

/** Compact language switcher: one button for the current language, a dropdown for the others. */
export default function LangMenu({ up = false, dark = false }: { up?: boolean; dark?: boolean }) {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open} aria-label={`${t('lang.label')}: ${NAME[lang]}`} title={t('lang.label')}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-sm font-semibold transition ${dark ? 'border-white/20 text-parchment hover:bg-white/10' : open ? 'border-bronze bg-bronze-pale text-bronze-dark' : 'border-parchment-400 bg-parchment-50 text-navy hover:border-bronze/60'}`}>
        <span className="text-base leading-none" aria-hidden="true">{FLAG[lang]}</span>
        <span className="hidden md:inline">{NAME[lang]}</span><span className="md:hidden">{SHORT[lang]}</span>
        <ChevronDown size={14} className={`transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul role="listbox" aria-label={t('lang.label')}
          className={`frame plain absolute right-0 z-50 w-48 animate-fade-in p-1.5 ${up ? 'bottom-full mb-2' : 'top-full mt-2'}`}>
          {LANGS.filter((x) => x !== lang).map((x) => (
            <li key={x}>
              <button role="option" aria-selected={false} lang={x} onClick={() => { setLang(x); setOpen(false); }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-navy hover:bg-parchment-200">
                <span className="text-base leading-none" aria-hidden="true">{FLAG[x]}</span>{NAME[x]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
