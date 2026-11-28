import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { GRADES, RESOURCE_TYPES } from '@/data/types';
import { haystack, normalize } from '@/data/resources';
import { topicById } from '@/data/topics';
import ResourceCard, { EmptyState } from '@/components/ResourceCard';

export default function SearchPage() {
  const { t } = useI18n();
  const { resources } = useStore();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const type = params.get('type') ?? '';
  const grade = params.get('grade') ?? '';
  const set = (k: string, v: string) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }); };

  const results = useMemo(() => {
    const terms = normalize(q.trim()).split(/\s+/).filter(Boolean);
    return resources.filter((r) => {
      if (type && r.type !== type) return false;
      if (grade && r.grade !== Number(grade)) return false;
      if (!terms.length) return true;
      const h = haystack(r, r.topicId ? topicById(r.topicId) : undefined);
      return terms.every((x) => h.includes(x));
    });
  }, [resources, q, type, grade]);

  return (
    <div>
      <p className="kicker">{t('search.results')}</p>
      <h1 className="mt-1 text-3xl font-semibold text-navy">{q ? t('search.resultsFor', { q, n: results.length }) : t('search.results')}</h1>
      <form className="relative mt-4 md:hidden" onSubmit={(e) => e.preventDefault()}>
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-300" />
        <input className="input pl-9" value={q} onChange={(e) => set('q', e.target.value)} placeholder={t('search.placeholder')} />
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        <select className="input !w-auto" value={type} onChange={(e) => set('type', e.target.value)} aria-label={t('search.type')}>
          <option value="">{t('search.allTypes')}</option>
          {RESOURCE_TYPES.map((x) => <option key={x} value={x}>{t(`tabs.${x}`)}</option>)}
        </select>
        <select className="input !w-auto" value={grade} onChange={(e) => set('grade', e.target.value)} aria-label={t('upload.grade')}>
          <option value="">{t('search.allGrades')}</option>
          {GRADES.map((g) => <option key={g} value={g}>{t('grade.label', { n: g })}</option>)}
        </select>
      </div>
      <div className="mt-6">
        {results.length === 0 ? <EmptyState title={t('search.empty')} hint={t('search.emptyHint')} />
          : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{results.map((r) => <ResourceCard key={r.id} r={r} showGrade />)}</div>}
      </div>
    </div>
  );
}
