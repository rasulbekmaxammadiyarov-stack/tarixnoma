import { useRef, useState, type DragEvent } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, FileText, FileUp, Film, Presentation, RefreshCw, Trash2, TriangleAlert, Upload } from 'lucide-react';
import type { FileKind, FileRef, MCQ } from '@/data/types';
import { useI18n } from '@/i18n';
import { FILE_RULES, acceptFor, formatSize, uploadFile, validateFile } from '@/lib/files';
import { CSV_TEMPLATE, JSON_TEMPLATE, parseQuizFile, textIn, type ImportResult, type Lng } from '@/lib/quizImport';

export type QuizApplyMode = 'append' | 'replace' | 'translate';
const LANG_CODE: Record<Lng, string> = { uz: 'UZ', kaa: 'QQ', ru: 'RU' };

const ICON = { lesson: FileText, video: Film, slides: Presentation, quiz: FileSpreadsheet } as const;

/** Read a video's length (minutes) from the local file before uploading. */
function videoMinutes(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (m: number | null) => { URL.revokeObjectURL(url); resolve(m); };
    v.preload = 'metadata';
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) && v.duration > 0 ? Math.max(1, Math.round(v.duration / 60)) : null);
    v.onerror = () => done(null);
    setTimeout(() => done(null), 4000);
    v.src = url;
  });
}

/**
 * "Fayl tanlash / Upload": drag & drop or pick a file, check type and size, upload with a progress
 * bar, then show the attached file with replace / remove. Works next to the manual and link methods.
 */
export function FileField({ kind, value, materialId, onUploaded, onRemove, onPicked }: {
  kind: FileKind; value?: FileRef; materialId: string;
  onUploaded: (ref: FileRef, extra: { minutes?: number | null }) => void; onRemove: () => void;
  /** called with the local file before upload (quiz files are parsed here); false = do not upload */
  onPicked?: (file: File) => boolean | Promise<boolean>;
}) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const rules = FILE_RULES[kind];
  const Icon = ICON[kind];

  const handle = async (file?: File | null) => {
    if (!file || progress !== null) return;
    setError(null);
    const bad = validateFile(kind, file);
    if (bad) { setError(t(`files.up_${bad}`, { exts: rules.exts.join(', '), mb: rules.maxMB, size: formatSize(file.size) })); return; }
    if (onPicked && !(await onPicked(file))) { if (input.current) input.current.value = ''; return; }
    const minutes = kind === 'video' ? await videoMinutes(file) : undefined;
    setProgress(0);
    try {
      const ref = await uploadFile(kind, materialId, file, setProgress);
      onUploaded(ref, { minutes });
    } catch (e) {
      const code = (e as Error).message;
      setError(t(`files.up_${['size', 'type', 'denied', 'network', 'storage'].includes(code) ? code : 'unknown'}`, { exts: rules.exts.join(', '), mb: rules.maxMB, size: formatSize(file.size) }));
    } finally {
      setProgress(null);
      if (input.current) input.current.value = '';
    }
  };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); void handle(e.dataTransfer.files?.[0]); };

  return (
    <div data-file-field={kind}>
      <span className="label">{t(`files.field_${kind}`)}</span>
      <input ref={input} type="file" accept={acceptFor(kind)} className="sr-only" onChange={(e) => void handle(e.target.files?.[0])} aria-label={t('files.choose')} data-file-input={kind} />
      {value && progress === null ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-emerald-600/40 bg-emerald-50/60 px-3 py-2.5" data-file-attached>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-700 text-white"><Icon size={20} /></span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate font-semibold text-navy"><CheckCircle2 size={15} className="shrink-0 text-emerald-700" /><span className="truncate">{value.name}</span></p>
            <p className="tnum text-xs text-navy-500">{value.ext.toUpperCase()} · {formatSize(value.size)} · {new Date(value.uploadedAt).toLocaleDateString()} · {t(value.store === 'cloud' ? 'files.inCloud' : 'files.inBrowser')}</p>
          </div>
          <button type="button" className="btn-outline !py-1.5" onClick={() => input.current?.click()}><RefreshCw size={15} />{t('files.replace')}</button>
          <button type="button" className="btn-ghost !py-1.5 text-red-700 hover:bg-red-50" onClick={onRemove}><Trash2 size={15} />{t('files.remove')}</button>
        </div>
      ) : (
        <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}
          className={`rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${over ? 'border-bronze bg-bronze-pale' : 'border-parchment-400 bg-parchment-50'}`}>
          {progress !== null ? (
            <div className="mx-auto max-w-md" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={t('files.uploading')}>
              <p className="mb-2 flex items-center justify-center gap-2 text-sm font-semibold text-navy"><Upload size={16} className="animate-bounce text-bronze" />{t('files.uploading')} <span className="tnum">{Math.round(progress * 100)}%</span></p>
              <div className="h-2.5 overflow-hidden rounded-full bg-parchment-300"><div className="h-full rounded-full bg-bronze transition-all" style={{ width: `${Math.max(3, progress * 100)}%` }} /></div>
            </div>
          ) : (
            <>
              <Icon className="mx-auto text-bronze" size={28} />
              <p className="mt-1 text-sm text-navy">{t('files.dropHere')}</p>
              <button type="button" className="btn-gold mt-2" onClick={() => input.current?.click()}><FileUp size={16} />{t('files.choose')}</button>
              <p className="mt-2 text-xs text-navy-500">{t('files.rules', { exts: rules.exts.map((e) => `.${e}`).join(', '), mb: rules.maxMB })}</p>
              {kind === 'video' && <p className="mt-0.5 text-[11px] text-navy-500">{t('files.videoTip')}</p>}
              {kind === 'slides' && <p className="mt-0.5 text-[11px] text-navy-500">{t('files.slidesTip')}</p>}
            </>
          )}
        </div>
      )}
      {error && <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="alert" data-file-error><TriangleAlert size={16} className="mt-0.5 shrink-0" />{error}</p>}
    </div>
  );
}

/** Test file → preview → add to / replace the questions of the test. */
export function QuizImport({ materialId, file, existing = 0, onFile, onApply }: {
  materialId: string; file?: FileRef; existing?: number; onFile: (ref: FileRef | undefined) => void;
  /** questions in `lang` only; 'translate' writes them into the existing questions in order */
  onApply: (q: MCQ[], mode: QuizApplyMode, lang: Lng) => void;
}) {
  const { t, lang: uiLang } = useI18n();
  // the language of the imported texts: the site language by default, switchable here
  const [qLang, setQLang] = useState<Lng>(uiLang);
  const picked = useRef<File | null>(null);
  const [res, setRes] = useState<ImportResult | null>(null);
  const [applied, setApplied] = useState<{ n: number; mode: QuizApplyMode } | null>(null);
  const changeLang = async (l: Lng) => {
    setQLang(l); setApplied(null);
    if (picked.current) setRes(await parseQuizFile(picked.current, l));
  };
  const apply = (mode: QuizApplyMode) => { if (!res) return; onApply(res.questions, mode, qLang); setApplied({ n: res.questions.length, mode }); };
  const show = (v: Parameters<typeof textIn>[0]) => textIn(v, qLang);
  const [showAll, setShowAll] = useState(false);
  const [help, setHelp] = useState(false);
  const save = (name: string, text: string | Uint8Array, type: string) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  return (
    <div className="space-y-3 rounded-xl border border-parchment-300 bg-parchment-100/60 p-3" data-quiz-import>
      <div className="rounded-lg border border-parchment-300 bg-white p-2.5" data-quiz-lang={qLang}>
        <p className="text-sm font-semibold text-navy">{t('files.quizLang')}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('files.quizLang')}>
          {(['uz', 'kaa', 'ru'] as const).map((l) => (
            <button key={l} type="button" role="radio" aria-checked={qLang === l} data-quiz-lang-btn={l}
              className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${qLang === l ? 'border-navy bg-navy text-parchment' : 'border-parchment-300 bg-parchment-50 text-navy hover:border-bronze'}`}
              onClick={() => void changeLang(l)}>{t(`files.lang_${l}`)} ({LANG_CODE[l]})</button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-navy-500">{t('files.quizLangHint', { code: LANG_CODE[qLang] })}</p>
      </div>
      <FileField kind="quiz" value={file} materialId={materialId}
        onPicked={async (f) => { setApplied(null); setShowAll(false); picked.current = f; const parsed = await parseQuizFile(f, qLang); setRes(parsed); return !parsed.fatal && parsed.questions.length > 0; }}
        onUploaded={(ref) => onFile(ref)} onRemove={() => { onFile(undefined); setRes(null); }} />
      <div className="flex flex-wrap items-center gap-2 text-xs text-navy-500">
        <span>{t('files.quizFormats')}</span>
        <button type="button" className="btn-ghost !px-2 !py-1 text-xs" onClick={() => save('tarixnoma-test-namuna.csv', `﻿${CSV_TEMPLATE}`, 'text/csv')}><Download size={13} />CSV</button>
        <button type="button" className="btn-ghost !px-2 !py-1 text-xs" onClick={() => save('tarixnoma-test-namuna.json', JSON_TEMPLATE, 'application/json')}><Download size={13} />JSON</button>
        <button type="button" className="btn-ghost !px-2 !py-1 text-xs" data-word-template
          onClick={async () => { const { makeDocxTemplate } = await import('@/lib/wordImport'); save('tarixnoma-test-namuna.docx', makeDocxTemplate(), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'); }}><Download size={13} />Word</button>
        <button type="button" className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setHelp((v) => !v)} aria-expanded={help}><FileText size={13} />{t('files.wordHelpBtn')}</button>
      </div>
      {help && (
        <div className="rounded-lg border border-parchment-300 bg-white p-3 text-xs text-ink" data-word-help>
          <p className="font-semibold text-navy">{t('files.wordHelpTitle')}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {['wordHelp1', 'wordHelp2', 'wordHelp3', 'wordHelp4', 'wordHelp5'].map((k) => <li key={k}>{t(`files.${k}`)}</li>)}
          </ul>
          <pre className="mt-2 whitespace-pre-wrap rounded bg-parchment-100 p-2 font-mono text-[11px] leading-relaxed">{t('files.wordExample')}</pre>
        </div>
      )}
      {res && (
        <div className="rounded-lg border border-parchment-300 bg-white p-3" data-quiz-preview>
          {res.fatal ? (
            <p className="flex items-start gap-1.5 text-sm font-medium text-red-700" role="alert"><TriangleAlert size={16} className="mt-0.5 shrink-0" />{t(`files.quiz_${res.fatal}`)}</p>
          ) : (
            <>
              <p className="font-semibold text-navy" data-quiz-found={res.questions.length}>{t('files.quizFound', { n: res.questions.length })}</p>
              {res.errors.length > 0 && (
                <>
                  <p className="mt-1.5 text-xs font-semibold text-red-700">{t('files.quizSkipped', { n: res.errors.length })}</p>
                  <ul className="mt-0.5 max-h-32 space-y-0.5 overflow-y-auto text-xs text-red-700" data-quiz-errors={res.errors.length}>
                    {res.errors.slice(0, 40).map((e, i) => <li key={i}>{t(e.unit === 'question' ? 'files.questionN' : 'files.row', { n: e.row })}: {t(`files.quiz_${e.code}`)}</li>)}
                  </ul>
                </>
              )}
              {(res.warnings?.length ?? 0) > 0 && (
                <ul className="mt-1.5 max-h-24 space-y-0.5 overflow-y-auto text-xs text-amber-800" data-quiz-warnings={res.warnings!.length}>
                  {res.warnings!.slice(0, 40).map((w, i) => <li key={i}>{t(w.unit === 'question' ? 'files.questionN' : 'files.row', { n: w.row })}: {t(`files.warn_${w.code}`)}</li>)}
                </ul>
              )}
              {res.questions.length > 0 && (
                <>
                  <ol className="mt-2 max-h-72 list-decimal space-y-1.5 overflow-y-auto pl-5 text-sm text-ink" data-quiz-list>
                    {(showAll ? res.questions : res.questions.slice(0, 3)).map((q, i) => (
                      <li key={i}>
                        <span>{show(q.q)}</span>
                        <span className="ml-1 text-xs text-navy-500">· {t('files.optionsN', { n: q.options.length })} · </span>
                        <b className="text-emerald-700">{'ABCDEF'[q.answer]}) {show(q.options[q.answer])}</b>
                        {q.explain && <span className="ml-1 rounded bg-bronze-pale px-1 text-[11px] text-bronze-dark">{t('files.hasExplain')}</span>}
                      </li>
                    ))}
                  </ol>
                  {res.questions.length > 3 && <button type="button" className="btn-ghost mt-1 !px-2 !py-0.5 text-xs" onClick={() => setShowAll((v) => !v)}>{showAll ? t('files.showLess') : t('files.showAll', { n: res.questions.length })}</button>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="btn-gold !py-1.5" data-quiz-apply="replace" onClick={() => apply('replace')}>{t('files.quizReplace')}</button>
                    <button type="button" className="btn-outline !py-1.5" data-quiz-apply="append" onClick={() => apply('append')}>{t('files.quizAppend')}</button>
                    {existing > 0 && <button type="button" className="btn-outline !py-1.5" data-quiz-apply="translate" title={t('files.quizTranslateHint')} onClick={() => apply('translate')}>{t('files.quizTranslate')} ({LANG_CODE[qLang]})</button>}
                  </div>
                  {existing > 0 && <p className="mt-1 text-[11px] text-navy-500">{t('files.quizTranslateHint')}</p>}
                </>
              )}
              {applied !== null && <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-emerald-700" role="status"><CheckCircle2 size={15} />{applied.mode === 'translate' ? t('files.quizTranslated', { n: applied.n, code: LANG_CODE[qLang] }) : t('files.quizApplied', { n: applied.n })}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
