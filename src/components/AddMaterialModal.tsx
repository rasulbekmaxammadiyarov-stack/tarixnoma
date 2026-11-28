import { useState, type FormEvent } from 'react';
import { CheckCircle2, Plus, Trash2, Upload } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { GRADES, RESOURCE_TYPES, hasTracks, l, type Grade, type MCQ, type Resource, type ResourceType, type Track } from '@/data/types';
import Modal from './Modal';
import TypeIcon from './TypeIcon';

interface DraftQ { q: string; options: string[]; answer: number }
const emptyQ = (): DraftQ => ({ q: '', options: ['', '', '', ''], answer: 0 });
const same = (s: string) => l(s, s);

export default function AddMaterialModal({ defaultGrade, defaultType }: { defaultGrade?: Grade; defaultType?: ResourceType }) {
  const { t } = useI18n();
  const { setUploadOpen, addCustom, open } = useStore();
  const [type, setType] = useState<ResourceType>(defaultType ?? 'lesson');
  const [grade, setGrade] = useState<Grade>(defaultGrade ?? 7);
  const [track, setTrack] = useState<Track>('uzbekistan');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [duration, setDuration] = useState('10');
  const [tags, setTags] = useState('');
  const [slidesText, setSlidesText] = useState('');
  const [objectives, setObjectives] = useState('');
  const [questions, setQuestions] = useState<DraftQ[]>([emptyQ()]);
  const [error, setError] = useState('');
  const [done, setDone] = useState<Resource | null>(null);

  const effectiveTrack: Track = hasTracks(grade) ? (track === 'general' ? 'uzbekistan' : track) : 'general';
  const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setError(t('upload.required')); return; }
    const mcq: MCQ[] = questions
      .filter((q) => q.q.trim() && q.options.filter((o) => o.trim()).length >= 2)
      .map((q) => ({ q: same(q.q.trim()), options: q.options.filter((o) => o.trim()).map((o) => same(o.trim())), answer: q.answer }));
    const r: Resource = {
      id: `custom-${Date.now().toString(36)}`,
      type, grade, track: effectiveTrack, custom: true, createdAt: Date.now(),
      title: same(title.trim()),
      description: same(description.trim() || title.trim()),
      tags: lines(tags.replace(/,/g, '\n')).map(same),
      url: url.trim() || undefined,
      ...(type === 'video' ? { durationMin: Number(duration) || undefined } : {}),
      ...(type === 'slides' ? { slides: lines(slidesText).map((line, i) => {
        const [head, ...rest] = line.split(/\s[—-]\s|:\s/);
        return { title: same(rest.length ? head : i === 0 ? title.trim() : `${i + 1}`), bullets: [same(rest.length ? rest.join(' — ') : line)] };
      }) } : {}),
      ...(type === 'lesson' ? { objectives: lines(objectives).map(same) } : {}),
      ...(type === 'quiz' ? { quiz: { mcq } } : {}),
    };
    addCustom(r);
    setDone(r);
  };

  const close = () => setUploadOpen(false);

  if (done) {
    return (
      <Modal title={t('upload.title')} onClose={close} size="md">
        <div className="flex flex-col items-center p-8 text-center animate-pop">
          <CheckCircle2 size={56} className="text-emerald-600" />
          <p className="mt-3 font-display text-2xl text-navy">{t('upload.success')}</p>
          <p className="mt-1 text-navy-500">{done.title.uz} · {t('grade.label', { n: done.grade })} · {t(`tabs.${done.type}`)}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button className="btn-primary" onClick={() => { close(); open(done); }}>{t('common.open')}</button>
            <button className="btn-outline" onClick={() => { setDone(null); setTitle(''); setDescription(''); setUrl(''); setQuestions([emptyQ()]); setSlidesText(''); }}><Plus size={16} />{t('upload.title')}</button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={<span className="flex items-center gap-2"><Upload size={20} className="text-bronze" />{t('upload.title')}</span>} subtitle={t('upload.subtitle')} onClose={close} size="lg">
      <form onSubmit={submit} className="space-y-5 p-4 sm:p-6">
        <div>
          <span className="label">{t('upload.type')}</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {RESOURCE_TYPES.map((x) => (
              <button type="button" key={x} onClick={() => setType(x)}
                className={`flex flex-col items-center gap-1 rounded-xl border-2 px-2 py-3 text-xs font-semibold transition ${type === x ? 'border-bronze bg-bronze-pale text-bronze-dark' : 'border-parchment-300 bg-parchment-50 text-navy-500 hover:border-bronze/50'}`}>
                <TypeIcon type={x} size={20} />{t(`tabs.${x}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">{t('upload.grade')}</span>
            <select className="input" value={grade} onChange={(e) => setGrade(Number(e.target.value) as Grade)}>
              {GRADES.map((g) => <option key={g} value={g}>{t('grade.label', { n: g })}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">{t('upload.track')}</span>
            <select className="input" value={effectiveTrack} disabled={!hasTracks(grade)} onChange={(e) => setTrack(e.target.value as Track)}>
              {hasTracks(grade)
                ? (['uzbekistan', 'world'] as Track[]).map((x) => <option key={x} value={x}>{t(`track.${x}`)}</option>)
                : <option value="general">{t('track.general')}</option>}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="label">{t('upload.titleField')} *</span>
          <input className="input" value={title} onChange={(e) => { setTitle(e.target.value); setError(''); }} placeholder="Amir Temur davlatining boshqaruv tizimi" />
          {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
        </label>
        <label className="block">
          <span className="label">{t('upload.description')}</span>
          <textarea className="input min-h-[70px]" value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <label className="block">
            <span className="label">{t('upload.url')}</span>
            <input className="input" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
          </label>
          {type === 'video' && (
            <label className="block">
              <span className="label">{t('upload.duration')}</span>
              <input className="input" type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} />
            </label>
          )}
        </div>
        <label className="block">
          <span className="label">{t('upload.tags')}</span>
          <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Temuriylar, XIV asr" />
        </label>

        {type === 'lesson' && (
          <label className="block">
            <span className="label">{t('upload.objectives')}</span>
            <textarea className="input min-h-[90px]" value={objectives} onChange={(e) => setObjectives(e.target.value)} />
          </label>
        )}
        {type === 'slides' && (
          <label className="block">
            <span className="label">{t('upload.slidesText')}</span>
            <textarea className="input min-h-[120px] font-mono text-xs" value={slidesText} onChange={(e) => setSlidesText(e.target.value)}
              placeholder={'Kirish: Temuriylar davri\nMarkazlashgan davlat — 1370-yil\nUlug‘bek rasadxonasi — 1420-yillar'} />
          </label>
        )}
        {type === 'game' && <p className="rounded-lg bg-bronze-pale px-3 py-2 text-sm text-bronze-dark">{t('upload.gameNote')}</p>}

        {type === 'quiz' && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="label !mb-0">{t('upload.questions')}</span>
              <span className="text-xs text-navy-500">{t('upload.correctHint')}</span>
            </div>
            <div className="space-y-3">
              {questions.map((q, qi) => (
                <div key={qi} className="card p-3">
                  <div className="flex gap-2">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-navy font-crest text-sm font-bold text-parchment">{qi + 1}</span>
                    <input className="input" value={q.q} placeholder={t('upload.questionText')}
                      onChange={(e) => setQuestions((qs) => qs.map((x, i) => (i === qi ? { ...x, q: e.target.value } : x)))} />
                    {questions.length > 1 && (
                      <button type="button" className="rounded-lg p-2 text-navy-500 hover:bg-red-50 hover:text-red-600" onClick={() => setQuestions((qs) => qs.filter((_, i) => i !== qi))} aria-label={t('common.remove')}><Trash2 size={16} /></button>
                    )}
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {q.options.map((o, oi) => (
                      <label key={oi} className="flex items-center gap-2">
                        <input type="radio" name={`ans-${qi}`} checked={q.answer === oi} className="accent-bronze"
                          onChange={() => setQuestions((qs) => qs.map((x, i) => (i === qi ? { ...x, answer: oi } : x)))} />
                        <input className="input !py-1.5" value={o} placeholder={t('upload.option', { n: oi + 1 })}
                          onChange={(e) => setQuestions((qs) => qs.map((x, i) => (i === qi ? { ...x, options: x.options.map((y, j) => (j === oi ? e.target.value : y)) } : x)))} />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <button type="button" className="btn-outline mt-3" onClick={() => setQuestions((qs) => [...qs, emptyQ()])}><Plus size={16} />{t('upload.addQuestion')}</button>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-parchment-300 pt-4">
          <button type="button" className="btn-ghost" onClick={close}>{t('common.cancel')}</button>
          <button type="submit" className="btn-gold"><Upload size={16} />{t('upload.submit')}</button>
        </div>
      </form>
    </Modal>
  );
}
