import { useI18n } from '@/i18n';

/** Clear message when a file cannot be shown. */
export default function FileProblem({ code }: { code: string }) {
  const { t } = useI18n();
  const key = ['denied', 'missing', 'pdf', 'play', 'network'].includes(code) ? code : 'network';
  return (
    <div className="rounded-xl border-2 border-dashed border-bronze/40 bg-bronze-pale/40 px-5 py-8 text-center" role="alert" data-file-problem={key}>
      <p className="font-display text-lg text-navy">{t(`files.err_${key}`)}</p>
      <p className="mt-1 text-sm text-navy-500">{t(`files.hint_${key}`)}</p>
    </div>
  );
}
