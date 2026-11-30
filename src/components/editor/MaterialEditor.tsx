import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Pencil, Plus, Save } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useStore } from '@/context/store';
import { useDialog } from '@/context/dialog';
import { CITIES } from '@/data/games';
import { ruText } from '@/i18n/ruContent';
import { DEFAULT_EQUIPMENT, DEFAULT_HOMEWORK, DEFAULT_NOTES, defaultStages } from '@/data/resources';
import { GRADES, RESOURCE_TYPES, hasTracks, l, type ChoiceItem, type FileRef, type GameKind, type Grade, type L, type MCQ, type Resource, type ResourceType, type Track } from '@/data/types';
import { CATEGORY_LABEL, GAME_CATEGORIES, GAME_META, META } from '@/data/gameMeta';
import Modal from '../Modal';
import TypeIcon from '../TypeIcon';
import { BiInput, BiLines, EventsEditor, ListEditor, Section, TermsEditor } from './fields';
import { FileField, QuizImport } from './FileUpload';
import { deleteFile } from '@/lib/files';
import { useTopics } from '@/context/topics';
import { pick } from '@/data/topicList';
import { booksFor } from '@/data/types';
import { LANGS } from '@/data/types';

const blank = () => l('', '');
const emptyQ = (): MCQ => ({ q: blank(), options: [blank(), blank(), blank(), blank()], answer: 0 });
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/** Make sure the structures a type needs exist (used for new materials and type switches). */
const emptyChoice = (): ChoiceItem => ({ q: blank(), options: [blank(), blank()], answer: 0, explain: blank() });

function withTypeDefaults(d: Resource): Resource {
  const r = { ...d };
  if (r.type === 'lesson') {
    r.objectives ??= [];
    r.stages ??= defaultStages();
    r.notes ??= clone(DEFAULT_NOTES); r.homework ??= clone(DEFAULT_HOMEWORK); r.equipment ??= clone(DEFAULT_EQUIPMENT);
    r.events ??= []; r.terms ??= [];
  }
  if (r.type === 'slides') r.slides ??= [{ title: blank(), bullets: [] }];
  if (r.type === 'video') { r.events ??= []; r.durationMin ??= 10; }
  if (r.type === 'quiz') r.quiz ??= { mcq: [emptyQ()], chrono: [] };
  if (r.type === 'game') {
    const engine = r.game ? META[r.game]?.engine : undefined;
    if (engine === 'timeline') r.events ??= [];
    if (engine === 'matching') r.terms ??= [];
    if (engine === 'era') { r.eras ??= []; r.mapQuestions ??= []; }
    if (engine === 'map') r.mapQuestions ??= [];
    if (engine === 'whoami') r.persons ??= [{ answer: blank(), facts: [], distractors: [] }];
    if (engine === 'truefalse') r.statements ??= [{ text: blank(), isTrue: true, explain: blank() }];
    if (engine === 'chest') r.words ??= [{ answer: blank(), clue: blank() }];
    if (engine === 'source') r.quotes ??= [{ text: blank(), answer: blank(), distractors: [], note: blank() }];
    if (engine === 'choice') r.rounds ??= [emptyChoice()];
    if (engine === 'route') r.routes ??= [{ title: blank(), stops: [] }];
  }
  return r;
}

/** Pre-fill Russian fields from the built-in content dictionary so admins can edit them. */
function hydrateRu<T>(x: T): T {
  if (Array.isArray(x)) return x.map(hydrateRu) as T;
  if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if (typeof o.uz === 'string' && typeof o.kaa === 'string' && Object.keys(o).length <= 3) {
      return (o.ru ? o : { ...o, ru: ruText(o.uz) ?? '' }) as T;
    }
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, hydrateRu(v)])) as T;
  }
  return x;
}

/** Deep pass on save: trim text and fill an empty Karakalpak value from Uzbek. */
function finalizeText<T>(x: T): T {
  if (Array.isArray(x)) return x.map(finalizeText) as T;
  if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    const keys = Object.keys(o);
    if ((keys.length === 2 || keys.length === 3) && typeof o.uz === 'string' && typeof o.kaa === 'string') {
      const uz = o.uz.trim(), kaa = o.kaa.trim(), ru = typeof o.ru === 'string' ? o.ru.trim() : '';
      const base = uz || kaa || ru;
      // Russian stays optional: empty → dictionary / Uzbek fallback at display time
      return (ru ? { uz: base, kaa: kaa || base, ru } : { uz: base, kaa: kaa || base }) as T;
    }
    return Object.fromEntries(keys.map((k) => [k, finalizeText(o[k])])) as T;
  }
  return x;
}
const hasText = (v?: L) => !!v && !!(v.uz.trim() || v.kaa.trim() || v.ru?.trim());

/** Drop empty rows so a half-filled form never produces broken materials. */
function clean(r: Resource): Resource {
  const out = { ...r };
  if (out.objectives) out.objectives = out.objectives.filter(hasText);
  if (out.events) out.events = out.events.filter((e) => hasText(e.text));
  if (out.terms) out.terms = out.terms.filter((x) => hasText(x.term));
  if (out.stages) out.stages = out.stages.filter((s) => hasText(s.title) || hasText(s.text));
  if (out.slides) out.slides = out.slides.filter((s) => hasText(s.title) || s.bullets.some(hasText));
  if (out.quiz) {
    out.quiz = {
      mcq: out.quiz.mcq.filter((q) => hasText(q.q) && q.options.filter(hasText).length >= 2).map((q) => {
        const kept = q.options.map((o, i) => ({ o, i })).filter(({ o }) => hasText(o));
        const answer = Math.max(0, kept.findIndex(({ i }) => i === q.answer));
        return { ...q, options: kept.map(({ o }) => o), answer, explain: hasText(q.explain) ? q.explain : undefined };
      }),
      chrono: (out.quiz.chrono ?? []).filter((e) => hasText(e.text)),
    };
  }
  if (out.eras) out.eras = out.eras.filter((e) => hasText(e.name)).map((e) => ({ ...e, clues: e.clues.filter(hasText) }));
  if (out.mapQuestions) out.mapQuestions = out.mapQuestions.filter((q) => hasText(q.prompt));
  if (out.persons) out.persons = out.persons.filter((p) => hasText(p.answer)).map((p) => ({ ...p, facts: p.facts.filter(hasText).slice(0, 4), distractors: p.distractors.filter(hasText) }));
  if (out.statements) out.statements = out.statements.filter((x) => hasText(x.text));
  if (out.words) out.words = out.words.filter((x) => hasText(x.answer));
  if (out.quotes) out.quotes = out.quotes.filter((x) => hasText(x.text) && hasText(x.answer)).map((x) => ({ ...x, distractors: x.distractors.filter(hasText) }));
  if (!hasText(out.era)) delete out.era;
  return out;
}

export default function MaterialEditor() {
  const { t, tr, lang } = useI18n();
  const { topicsOf } = useTopics();
  const { editing, closeEditor, saveResource, open } = useStore();
  const { confirm, toast } = useDialog();
  const isEdit = editing?.mode === 'edit';

  const initial = useMemo<Resource>(() => {
    if (editing?.mode === 'edit') return withTypeDefaults(hydrateRu(clone(editing.resource)));
    const d = editing?.mode === 'new' ? editing.defaults ?? {} : {};
    return withTypeDefaults({
      id: '', type: 'lesson', grade: 7, track: 'uzbekistan', title: blank(), description: blank(), tags: [], ...d,
    } as Resource);
  }, [editing]);
  const [draft, setDraft] = useState<Resource>(initial);
  // id used for uploads before a new material is saved
  const newId = useMemo(() => `custom-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, [editing]);
  const materialId = isEdit ? draft.id : newId;
  // files uploaded in this editing session (removed again if not kept)
  const sessionFiles = useRef<FileRef[]>([]);
  const setFile = (ref: FileRef | undefined) => { if (ref) sessionFiles.current.push(ref); set({ file: ref }); };
  /** after saving / cancelling: delete uploads that are not the material's file any more */
  const cleanupFiles = (kept?: FileRef) => {
    for (const f of sessionFiles.current) if (f.key !== kept?.key) void deleteFile(f);
    if (initial.file && initial.file.key !== kept?.key) void deleteFile(initial.file);
    sessionFiles.current = [];
  };
  const [error, setError] = useState('');
  const set = (patch: Partial<Resource>) => setDraft((d) => ({ ...d, ...patch }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);

  type TK = 'uz' | 'kaa' | 'ru';
  const tagText = (k: TK) => draft.tags.map((x) => x[k] ?? '').join(', ');
  const [tagsRaw, setTagsRaw] = useState({ uz: tagText('uz'), kaa: tagText('kaa'), ru: tagText('ru') });
  const setTags = (k: TK, v: string) => {
    const next = { ...tagsRaw, [k]: v };
    setTagsRaw(next);
    const a = next.uz.split(','), b = next.kaa.split(','), c = next.ru.split(',');
    const tags: L[] = [];
    for (let i = 0; i < Math.max(a.length, b.length, c.length); i++) {
      const tag = l((a[i] ?? '').trim(), (b[i] ?? '').trim(), (c[i] ?? '').trim());
      if (tag.uz || tag.kaa || tag.ru) tags.push(tag);
    }
    set({ tags });
  };

  const tryClose = async () => {
    if (!dirty || (await confirm({ title: t('confirm.discardTitle'), message: t('confirm.discard'), confirmLabel: t('common.close'), danger: true }))) {
      for (const f of sessionFiles.current) void deleteFile(f);
      sessionFiles.current = [];
      closeEditor();
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!hasText(draft.title)) { setError(t('upload.required')); document.getElementById('editor-title')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const now = Date.now();
    let r = clean(finalizeText(draft));
    r = {
      ...r,
      track: hasTracks(r.grade) ? (r.track === 'general' && r.type !== 'game' ? 'uzbekistan' : r.track) : 'general',
      url: r.url?.trim() || undefined,
      updatedAt: now,
    };
    if (isEdit) {
      if (r.builtin) r.edited = true;
    } else {
      r = { ...r, id: newId, custom: true, createdAt: now };
    }
    // a file only belongs to its own material type (video → video, slides → slides, test file → test)
    if (r.file && r.file.kind !== r.type) delete r.file;
    if (!r.lang) delete r.lang;
    if (!r.topicId) delete r.topicId;
    cleanupFiles(r.file);
    saveResource(r);
    closeEditor();
    toast(isEdit ? t('data.saved') : t('data.added'));
    if (!isEdit) open(r);
  };

  const trackOptions: Track[] = hasTracks(draft.grade) ? (draft.type === 'game' ? ['uzbekistan', 'world', 'general'] : ['uzbekistan', 'world']) : ['general'];
  const engine = draft.game ? META[draft.game]?.engine : undefined;
  const KindButton = ({ k, label }: { k: GameKind | 'link'; label: string }) => {
    const on = (draft.game ?? 'link') === k;
    return (
      <button type="button" aria-pressed={on} onClick={() => setDraft((d) => withTypeDefaults({ ...d, game: k === 'link' ? undefined : k }))}
        className={`rounded-lg border-2 px-2.5 py-1 text-[13px] font-semibold ${on ? 'border-bronze bg-bronze-pale text-bronze-dark' : 'border-parchment-300 text-navy-500 hover:border-bronze/50'}`}>
        {label}
      </button>
    );
  };
  const stagesTotal = (draft.stages ?? []).reduce((a, s) => a + (Number(s.min) || 0), 0);

  return (
    <Modal
      title={<span className="flex items-center gap-2">{isEdit ? <Pencil size={20} className="text-bronze" /> : <Plus size={20} className="text-bronze" />}{isEdit ? t('editor.titleEdit') : t('editor.titleNew')}</span>}
      subtitle={t('editor.subtitle')}
      onClose={tryClose}
      size="xl"
    >
      <form onSubmit={submit} className="space-y-8 p-4 sm:p-6" noValidate>
        {/* ── general ── */}
        <Section title={t('editor.general')}>
          <div>
            <span className="label">{t('upload.type')}</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {RESOURCE_TYPES.map((x) => (
                <button type="button" key={x} onClick={() => setDraft((d) => withTypeDefaults({ ...d, type: x as ResourceType, game: x === 'game' ? d.game ?? 'timeline' : d.game }))}
                  aria-pressed={draft.type === x}
                  className={`flex flex-col items-center gap-1 rounded-xl border-2 px-2 py-3 text-xs font-semibold transition ${draft.type === x ? 'border-bronze bg-bronze-pale text-bronze-dark' : 'border-parchment-300 bg-parchment-50 text-navy-500 hover:border-bronze/50'}`}>
                  <TypeIcon type={x} size={20} />{t(`typeSingle.${x}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="label">{t('upload.grade')}</span>
              <select className="input" value={draft.grade} onChange={(e) => {
                const g = Number(e.target.value) as Grade;
                set({ grade: g, track: hasTracks(g) ? (draft.track === 'general' && draft.type !== 'game' ? 'uzbekistan' : draft.track) : 'general' });
              }}>
                {GRADES.map((g) => <option key={g} value={g}>{t('grade.label', { n: g })}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="label">{t('upload.track')}</span>
              <select className="input" value={trackOptions.includes(draft.track) ? draft.track : trackOptions[0]} disabled={trackOptions.length === 1} onChange={(e) => set({ track: e.target.value as Track })}>
                {trackOptions.map((x) => <option key={x} value={x}>{t(`track.${x}`)}</option>)}
              </select>
            </label>
            <div>
              <span className="label">{t('editor.era')}</span>
              <div className="grid grid-cols-3 gap-2">
                {(['uz', 'kaa', 'ru'] as const).map((k) => (
                  <div key={k} className="relative">
                    <span className={`absolute left-2 top-2 z-10 rounded px-1 text-[9px] font-bold ${k === 'uz' ? 'bg-navy text-parchment' : k === 'kaa' ? 'bg-bronze text-white' : 'bg-[#1F4E8C] text-white'}`}>{k === 'uz' ? 'UZ' : k === 'kaa' ? 'QQ' : 'RU'}</span>
                    <input className="input !pl-9 font-crest" value={draft.era?.[k] ?? ''} placeholder={k === 'uz' ? '1370' : ''} title={t('editor.eraHint')} aria-label={`${t('editor.era')} (${k})`}
                      onChange={(e) => set({ era: { ...(draft.era ?? blank()), [k]: e.target.value } })} />
                  </div>
                ))}
              </div>
              <span className="mt-0.5 block text-[11px] text-navy-500">{t('editor.eraHint')}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-parchment-300 bg-parchment-100/60 px-3 py-2">
            <span className="label !mb-0">{t('tier.label')}</span>
            <div className="inline-flex rounded-lg border border-parchment-300 bg-parchment-50 p-0.5" role="radiogroup" aria-label={t('tier.label')}>
              {(['free', 'pro'] as const).map((x) => (
                <button type="button" key={x} role="radio" aria-checked={(draft.tier ?? 'free') === x} onClick={() => set({ tier: x === 'free' ? undefined : 'pro' })}
                  className={`rounded-md px-3 py-1 text-xs font-bold ${(draft.tier ?? 'free') === x ? (x === 'pro' ? 'bg-bronze text-white' : 'bg-navy text-parchment') : 'text-navy-500'}`}>{t(`tier.${x}`)}</button>
              ))}
            </div>
            <span className="text-[11px] text-navy-500">{t('tier.editorHint')}</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">{t('files.topic')}</span>
              <select className="input" value={draft.topicId ?? ''} onChange={(e) => set({ topicId: e.target.value || undefined })} data-topic-select>
                <option value="">{t('files.noTopic')}</option>
                {booksFor(draft.grade).map((b) => {
                  const list = topicsOf(draft.grade, b);
                  return list.length ? <optgroup key={b} label={t(`topics.book_${b}`)}>{list.map((x, i) => <option key={x.id} value={x.id}>{i + 1}. {pick(x.title, lang)}</option>)}</optgroup> : null;
                })}
              </select>
            </label>
            <label className="block">
              <span className="label">{t('files.materialLang')}</span>
              <select className="input" value={draft.lang ?? ''} onChange={(e) => set({ lang: (e.target.value || undefined) as Resource['lang'] })} data-lang-select>
                <option value="">{t('files.allLangs')}</option>
                {LANGS.map((x) => <option key={x} value={x}>{t(`files.lang_${x}`)}</option>)}
              </select>
            </label>
          </div>
          <div id="editor-title">
            <BiInput label={t('editor.titleField')} required value={draft.title} onChange={(title) => { set({ title }); setError(''); }} placeholder="Amir Temur davlatining boshqaruv tizimi" />
            {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
          </div>
          <BiInput label={t('editor.description')} value={draft.description} onChange={(description) => set({ description })} multiline rows={3} />
          <div>
            <span className="label">{t('editor.tags')}</span>
            <div className="grid gap-2 sm:grid-cols-3">
              <input className="input" value={tagsRaw.uz} onChange={(e) => setTags('uz', e.target.value)} placeholder="UZ: Temuriylar, XIV asr" aria-label={`${t('editor.tags')} (uz)`} />
              <input className="input" value={tagsRaw.kaa} onChange={(e) => setTags('kaa', e.target.value)} placeholder="QQ: Temuriyler, XIV ásir" aria-label={`${t('editor.tags')} (kaa)`} />
              <input className="input" value={tagsRaw.ru} onChange={(e) => setTags('ru', e.target.value)} placeholder="RU: Темуриды, XIV век" aria-label={`${t('editor.tags')} (ru)`} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
            <label className="block">
              <span className="label">{t('upload.url')}</span>
              <input className="input" type="url" value={draft.url ?? ''} onChange={(e) => set({ url: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" />
            </label>
            {draft.type === 'video' && (
              <label className="block">
                <span className="label">{t('upload.duration')}</span>
                <input className="input" type="number" min={1} value={draft.durationMin ?? ''} onChange={(e) => set({ durationMin: e.target.value ? Number(e.target.value) : undefined })} />
              </label>
            )}
          </div>
        </Section>

        {/* ── type-specific ── */}
        <Section title={`${t('editor.content')}: ${t(`tabs.${draft.type}`)}`}>
          {draft.type === 'lesson' && (
            <>
              <BiLines label={t('editor.objectives')} value={draft.objectives ?? []} onChange={(objectives) => set({ objectives })} />
              <ListEditor label={`${t('editor.stages')} · ${t('editor.totalMinutes', { n: stagesTotal })}`} items={draft.stages ?? []} onChange={(stages) => set({ stages })}
                make={() => ({ title: blank(), min: 5, text: blank() })}
                render={(s, setS) => (
                  <div className="space-y-2">
                    <div className="grid gap-2 sm:grid-cols-[1fr_96px]">
                      <BiInput value={s.title} onChange={(title) => setS({ ...s, title })} placeholder={t('editor.stageTitle')} />
                      <input type="number" min={0} className="input font-crest" value={s.min} onChange={(e) => setS({ ...s, min: Number(e.target.value) || 0 })} aria-label={t('editor.minutes')} title={t('editor.minutes')} />
                    </div>
                    <BiInput value={s.text} onChange={(text) => setS({ ...s, text })} placeholder={t('editor.stageText')} multiline rows={2} />
                  </div>
                )} />
              <BiInput label={t('editor.notes')} value={draft.notes} onChange={(notes) => set({ notes })} multiline rows={3} />
              <BiInput label={t('editor.equipment')} value={draft.equipment} onChange={(equipment) => set({ equipment })} />
              <BiInput label={t('editor.homework')} value={draft.homework} onChange={(homework) => set({ homework })} multiline rows={2} />
              <EventsEditor label={t('editor.events')} items={draft.events ?? []} onChange={(events) => set({ events })} />
              <TermsEditor label={t('editor.terms')} items={draft.terms ?? []} onChange={(terms) => set({ terms })} />
            </>
          )}

          {draft.type === 'slides' && (
            <FileField kind="slides" value={draft.file?.kind === 'slides' ? draft.file : undefined} materialId={materialId}
              onUploaded={(ref) => setFile(ref)} onRemove={() => set({ file: undefined })} />
          )}
          {draft.type === 'slides' && <p className="text-xs text-navy-500">{t('files.orManualSlides')}</p>}
          {draft.type === 'slides' && (
            <ListEditor label={t('editor.slides')} addLabel={`${t('common.add')}: ${t('editor.slide')}`} items={draft.slides ?? []} onChange={(slides) => set({ slides })}
              make={() => ({ title: blank(), bullets: [] })}
              render={(s, setS, i) => (
                <div className="space-y-2">
                  <BiInput value={s.title} onChange={(title) => setS({ ...s, title })} placeholder={`${t('editor.slideTitle')} ${i + 1}`} />
                  <BiLines label={t('editor.bullets')} value={s.bullets} onChange={(bullets) => setS({ ...s, bullets })} rows={3} />
                </div>
              )} />
          )}

          {draft.type === 'video' && (
            <>
              <FileField kind="video" value={draft.file?.kind === 'video' ? draft.file : undefined} materialId={materialId}
                onUploaded={(ref, { minutes }) => { setFile(ref); if (minutes && !draft.durationMin) set({ durationMin: minutes }); }} onRemove={() => set({ file: undefined })} />
              <p className="text-xs text-navy-500">{t('files.orLink')}</p>
              <EventsEditor label={t('editor.events')} items={draft.events ?? []} onChange={(events) => set({ events })} />
            </>
          )}

          {draft.type === 'quiz' && draft.quiz && (
            <>
              <QuizImport materialId={materialId} file={draft.file?.kind === 'quiz' ? draft.file : undefined} onFile={(ref) => (ref ? setFile(ref) : set({ file: undefined }))}
                onApply={(qs, mode) => setDraft((d) => {
                  const keep = mode === 'append' ? (d.quiz?.mcq ?? []).filter((q) => q.q.uz.trim() || q.q.kaa.trim()) : [];
                  return { ...d, quiz: { mcq: [...keep, ...qs], chrono: d.quiz?.chrono ?? [] } };
                })} />
              <ListEditor label={t('editor.questions')} addLabel={`${t('common.add')}: ${t('editor.question')}`} items={draft.quiz.mcq}
                onChange={(mcq) => set({ quiz: { ...draft.quiz!, mcq } })} make={emptyQ}
                render={(q, setQ, qi) => (
                  <div className="space-y-2">
                    <BiInput value={q.q} onChange={(v) => setQ({ ...q, q: v })} placeholder={`${t('editor.question')} ${qi + 1}`} />
                    <p className="text-[11px] text-navy-500">{t('upload.correctHint')}</p>
                    <div className="space-y-1.5">
                      {q.options.map((o, oi) => (
                        <div key={oi} className="flex items-start gap-2">
                          <label className={`mt-1.5 flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-xs font-bold ${q.answer === oi ? 'bg-emerald-600 text-white' : 'bg-parchment-200 text-navy-500'}`} title={t('editor.correct')}>
                            <input type="radio" className="accent-emerald-600" name={`ans-${qi}`} checked={q.answer === oi} onChange={() => setQ({ ...q, answer: oi })} />
                            {'ABCDEF'[oi]}
                          </label>
                          <div className="flex-1"><BiInput value={o} onChange={(v) => setQ({ ...q, options: q.options.map((y, j) => (j === oi ? v : y)) })} placeholder={t('editor.option', { n: oi + 1 })} /></div>
                        </div>
                      ))}
                    </div>
                    <BiInput value={q.explain} onChange={(v) => setQ({ ...q, explain: v })} placeholder={t('files.explainField')} multiline rows={1} />
                  </div>
                )} />
              <EventsEditor label={t('editor.chrono')} items={draft.quiz.chrono ?? []} onChange={(chrono) => set({ quiz: { ...draft.quiz!, chrono } })} />
            </>
          )}

          {draft.type === 'game' && (
            <>
              <div>
                <span className="label">{t('editor.gameKind')}</span>
                <div className="space-y-2">
                  {GAME_CATEGORIES.map((c) => (
                    <div key={c}>
                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-navy-500">{tr(CATEGORY_LABEL[c])}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {GAME_META.filter((g) => g.cat === c).map((g) => <KindButton key={g.kind} k={g.kind} label={tr(g.title)} />)}
                      </div>
                    </div>
                  ))}
                  <KindButton k="link" label={t('tabsGame.link')} />
                </div>
              </div>
              {draft.game && META[draft.game] && <p className="rounded-lg bg-parchment-100 px-3 py-2 text-sm text-ink">{tr(META[draft.game].rules)}</p>}
              {engine === 'timeline' && <EventsEditor label={t('editor.timelineEvents')} items={draft.events ?? []} onChange={(events) => set({ events })} />}
              {engine === 'matching' && <TermsEditor label={t('editor.pairs')} items={draft.terms ?? []} onChange={(terms) => set({ terms })} />}
              {(engine === 'era' || engine === 'map') && (
                <>
                  {engine === 'era' && <ListEditor label={t('editor.eras')} items={draft.eras ?? []} onChange={(eras) => set({ eras })}
                    make={() => ({ id: `era-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name: blank(), period: '', clues: [] })}
                    render={(e, setE) => (
                      <div className="space-y-2">
                        <div className="grid gap-2 sm:grid-cols-[1fr_180px]">
                          <BiInput value={e.name} onChange={(name) => setE({ ...e, name })} placeholder={t('editor.eraName')} />
                          <input className="input font-crest" value={e.period} onChange={(ev) => setE({ ...e, period: ev.target.value })} placeholder={t('editor.period')} aria-label={t('editor.period')} />
                        </div>
                        <BiLines label={t('editor.clues')} value={e.clues} onChange={(clues) => setE({ ...e, clues })} rows={3} />
                      </div>
                    )} />}
                  <ListEditor label={t('editor.mapQuestions')} items={draft.mapQuestions ?? []} onChange={(mapQuestions) => set({ mapQuestions })}
                    make={() => ({ city: CITIES[0].id, prompt: blank() })}
                    render={(q, setQ) => (
                      <div className="grid gap-2 sm:grid-cols-[170px_1fr]">
                        <select className="input" value={q.city} onChange={(e) => setQ({ ...q, city: e.target.value })} aria-label={t('editor.city')}>
                          {CITIES.map((c) => <option key={c.id} value={c.id}>{c.name.uz} / {c.name.kaa}</option>)}
                        </select>
                        <BiInput value={q.prompt} onChange={(prompt) => setQ({ ...q, prompt })} placeholder={t('editor.prompt')} />
                      </div>
                    )} />
                </>
              )}
              {engine === 'whoami' && (
                <ListEditor label={t('editor.persons')} items={draft.persons ?? []} onChange={(persons) => set({ persons })}
                  make={() => ({ answer: blank(), facts: [], distractors: [] })}
                  render={(p, setP) => (
                    <div className="space-y-2">
                      <BiInput value={p.answer} onChange={(answer) => setP({ ...p, answer })} placeholder={t('editor.personName')} />
                      <BiLines label={t('editor.facts')} value={p.facts} onChange={(facts) => setP({ ...p, facts })} rows={4} />
                      <BiLines label={t('editor.distractors')} value={p.distractors} onChange={(distractors) => setP({ ...p, distractors })} rows={3} />
                    </div>
                  )} />
              )}
              {engine === 'truefalse' && (
                <ListEditor label={t('editor.statements')} items={draft.statements ?? []} onChange={(statements) => set({ statements })}
                  make={() => ({ text: blank(), isTrue: true, explain: blank() })}
                  render={(x, setX) => (
                    <div className="space-y-2">
                      <BiInput value={x.text} onChange={(text) => setX({ ...x, text })} placeholder={t('editor.statement')} multiline rows={2} />
                      <div className="inline-flex rounded-lg border border-parchment-300 bg-parchment-100 p-0.5" role="radiogroup" aria-label={t('editor.statement')}>
                        {[true, false].map((v) => (
                          <button type="button" key={String(v)} role="radio" aria-checked={x.isTrue === v} onClick={() => setX({ ...x, isTrue: v })}
                            className={`rounded-md px-3 py-1 text-xs font-bold ${x.isTrue === v ? (v ? 'bg-emerald-600 text-white' : 'bg-[#7C2D12] text-white') : 'text-navy-500'}`}>
                            {v ? t('games.truefalse.true') : t('games.truefalse.false')}
                          </button>
                        ))}
                      </div>
                      <BiInput value={x.explain} onChange={(explain) => setX({ ...x, explain })} placeholder={t('editor.explain')} multiline rows={2} />
                    </div>
                  )} />
              )}
              {engine === 'chest' && (
                <ListEditor label={t('editor.words')} items={draft.words ?? []} onChange={(words) => set({ words })}
                  make={() => ({ answer: blank(), clue: blank() })}
                  render={(x, setX) => (
                    <div className="space-y-2">
                      <BiInput value={x.answer} onChange={(answer) => setX({ ...x, answer })} placeholder={t('editor.word')} />
                      <BiInput value={x.clue} onChange={(clue) => setX({ ...x, clue })} placeholder={t('editor.clue')} multiline rows={2} />
                    </div>
                  )} />
              )}
              {engine === 'source' && (
                <ListEditor label={t('editor.quotes')} items={draft.quotes ?? []} onChange={(quotes) => set({ quotes })}
                  make={() => ({ text: blank(), answer: blank(), distractors: [], note: blank() })}
                  render={(x, setX) => (
                    <div className="space-y-2">
                      <BiInput value={x.text} onChange={(text) => setX({ ...x, text })} placeholder={t('editor.quote')} multiline rows={2} />
                      <BiInput value={x.answer} onChange={(answer) => setX({ ...x, answer })} placeholder={t('editor.quoteAnswer')} />
                      <BiLines label={t('editor.distractors')} value={x.distractors} onChange={(distractors) => setX({ ...x, distractors })} rows={3} />
                      <BiInput value={x.note} onChange={(note) => setX({ ...x, note })} placeholder={t('editor.note')} multiline rows={2} />
                    </div>
                  )} />
              )}
              {engine === 'choice' && (
                <ListEditor label={t('editor.rounds')} items={draft.rounds ?? []} onChange={(rounds) => set({ rounds })} make={emptyChoice}
                  render={(x, setX) => (
                    <div className="space-y-2">
                      <BiInput value={x.q} onChange={(q) => setX({ ...x, q })} placeholder={t('editor.question')} multiline rows={2} />
                      <BiLines label={t('editor.optionsLines')} value={x.options} onChange={(options) => setX({ ...x, options, answer: Math.min(x.answer, Math.max(0, options.length - 1)) })} rows={4} />
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="flex items-center gap-2 text-sm text-navy">{t('editor.correctOption')}
                          <select className="input !w-auto !py-1" value={x.answer} onChange={(e) => setX({ ...x, answer: Number(e.target.value) })}>
                            {x.options.map((o, k) => <option key={k} value={k}>{k + 1}. {(o.uz || o.kaa || '').slice(0, 40)}</option>)}
                          </select>
                        </label>
                        <label className="flex items-center gap-1.5 text-sm text-navy-500"><input type="checkbox" className="accent-bronze" checked={!!x.ordered} onChange={(e) => setX({ ...x, ordered: e.target.checked || undefined })} />{t('editor.keepOrder')}</label>
                      </div>
                      <BiInput value={x.explain} onChange={(explain) => setX({ ...x, explain })} placeholder={t('editor.explain')} multiline rows={2} />
                    </div>
                  )} />
              )}
              {engine === 'route' && (
                <ListEditor label={t('editor.routes')} items={draft.routes ?? []} onChange={(routes) => set({ routes })} make={() => ({ title: blank(), stops: [] })}
                  render={(x, setX) => (
                    <div className="space-y-2">
                      <BiInput value={x.title} onChange={(title) => setX({ ...x, title })} placeholder={t('editor.routeTitle')} />
                      <BiLines label={t('editor.stops')} value={x.stops} onChange={(stops) => setX({ ...x, stops })} rows={5} />
                    </div>
                  )} />
              )}
              {!draft.game && <p className="rounded-lg bg-bronze-pale px-3 py-2 text-sm text-bronze-dark">{t('upload.gameNote')}</p>}
            </>
          )}
        </Section>

        <div className="sticky bottom-0 z-20 -mx-4 flex justify-end gap-2 border-t border-parchment-300 bg-parchment-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
          <button type="button" className="btn-ghost" onClick={tryClose}>{t('common.cancel')}</button>
          <button type="submit" className="btn-gold"><Save size={16} />{isEdit ? t('editor.save') : t('editor.create')}</button>
        </div>
      </form>
    </Modal>
  );
}
