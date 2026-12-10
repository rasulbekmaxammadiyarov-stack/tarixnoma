import { Loader2 } from 'lucide-react';
import { useI18n } from '@/i18n';

/** shown the moment the reader opens, until the asked page can be drawn */
export default function BookOpening({ n }: { n?: number }) {
  const { t } = useI18n();
  return (
    <div className="absolute inset-0 grid place-items-center p-6" data-book-opening={n || undefined} role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="relative h-24 w-[72px] overflow-hidden rounded-r-lg rounded-l-sm border border-bronze/40 bg-gradient-to-br from-parchment-50 to-bronze-pale shadow-2xl">
          <div className="absolute inset-y-0 left-0 w-2 bg-bronze/50" />
          <div className="absolute inset-x-3 top-4 h-1.5 animate-pulse rounded bg-bronze/40" />
          <div className="absolute inset-x-3 top-8 h-1.5 animate-pulse rounded bg-bronze/30 [animation-delay:150ms]" />
          <div className="absolute inset-x-3 top-12 h-1.5 animate-pulse rounded bg-bronze/20 [animation-delay:300ms]" />
          {n ? <span className="tnum absolute inset-x-0 bottom-2 text-center font-crest text-lg font-bold text-navy">{n}</span> : null}
        </div>
        <div className="flex items-center gap-2 text-base font-semibold text-parchment"><Loader2 size={18} className="animate-spin text-bronze-light" />{n ? t('books.opening', { n }) : t('files.loading')}</div>
      </div>
    </div>
  );
}
