import { useState, type FormEvent } from 'react';
import { BookOpen, Languages, ListPlus, Pencil, Save } from 'lucide-react';
import { booksFor, GRADES, type Book, type Grade, type Lang, type Text3, type TopicEntry } from '@/data/types';
import { missingLangs } from '@/data/topicList';
import { useI18n } from '@/i18n';
import { useDialog } from '@/context/dialog';
import { useTopics } from '@/context/topics';
import Modal from '../Modal';

const ORDER: Lang[] = ['kaa', 'uz', 'ru'];
const BADGE: Record<Lang, string> = { kaa: 'bg-bronze text-white', uz: 'bg-navy text-parchment', ru: 'bg-[#1F4E8C] text-white' };
const CODE: Record<Lang, string> = { kaa: 'QQ', uz: 'UZ', ru: 'RU' };
const empty = (): Text3 => ({ uz: '', kaa: '', ru: '' });

/**
 * Add / edit a topic. Title and description are typed separately for each language — nothing is
 * copied or translated from one language to another.
 */
export default function TopicEditor({ initial, defaults, onClose }: { initial?: TopicEntry; defaults: { grade: Grade; book: Book }; onClose: () => void }) {
  const { t } = useI18n();
  const { toast } = useDialog();
  const { saveTopic } = useTopics();
  const [grade, setGrade] = useState<Grade>(initial?.grade ?? defaults.grade);
  const [book, setBook] = useState<Book>(initial?.book ?? defaults.book);
  const [title, setTitle] = useState<Text3>(initial ? { ...initial.title } : empty());
  const [desc, setDesc] = useState<Text3>(initial ? { ...initial.description } : empty());
  const [page, setPage] = useState(initial?.bookPage ? String(initial.bookPage) : '');
  const [error, setError] = useState(false);
  const books = booksFor(grade);
  const missing = missingLangs(title);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (missing.length === 3) { setError(true); return; }
    const trim = (v: Text3): Text3 => ({ uz: v.uz.trim(), kaa: v.kaa.trim(), ru: v.ru.trim() });
    saveTopic({ id: initial?.id, grade, book: books.includes(book) ? book : books[0], title: trim(title), description: trim(desc), bookPage: Number(page) >= 1 ? Number(page) : undefined, ...(initial?.builtin ? { builtin: true } : {}) });
    toast(t(initial ? 'topics.saved' : 'topics.added'));
    onClose();
  };

  return (
    <Modal title={<span className="flex items-center gap-2">{initial ? <Pencil size={20} className="text-bronze" /> : <ListPlus size={20} className="text-bronze" />}{t(initial ? 'topics.editTitle' : 'topics.newTitle')}</span>}
      subtitle={t('topics.editorHint')} onClose={onClose} size="lg">
      <form onSubmit={submit} className="space-y-5 p-4 sm:p-6" noValidate data-topic-editor>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">{t('upload.grade')}</span>
            <select className="input" value={grade} onChange={(e) => { const g = Number(e.target.value) as Grade; setGrade(g); if (!booksFor(g).includes(book)) setBook(booksFor(g)[0]); }} data-topic-grade>
              {GRADES.map((g) => <option key={g} value={g}>{t('grade.label', { n: g })}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">{t('topics.book')}</span>
            <select className="input" value={books.includes(book) ? book : books[0]} onChange={(e) => setBook(e.target.value as Book)} data-topic-book>
              {books.map((b) => <option key={b} value={b}>{t(`topics.book_${b}`)}</option>)}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="label flex items-center gap-1.5"><BookOpen size={14} className="text-bronze" />{t('topics.bookPage')}</span>
          <input className="input tnum !w-32" inputMode="numeric" placeholder="14" value={page} onChange={(e) => setPage(e.target.value.replace(/\D/g, '').slice(0, 4))} data-topic-page />
          <span className="mt-1 block text-xs text-navy-500">{t('topics.bookPageHint')}</span>
        </label>

        <fieldset>
          <legend className="label">{t('topics.titleField')} *</legend>
          <p className="mb-2 flex items-start gap-1.5 text-xs text-navy-500"><Languages size={14} className="mt-0.5 shrink-0" />{t('topics.separateLangs')}</p>
          <div className="space-y-2">
            {ORDER.map((k) => (
              <label key={k} className="relative block">
                <span className={`absolute left-2 top-2.5 z-10 rounded px-1 text-[10px] font-bold ${BADGE[k]}`}>{CODE[k]}</span>
                <input className="input !pl-11" value={title[k]} onChange={(e) => { setTitle({ ...title, [k]: e.target.value }); setError(false); }}
                  placeholder={t(`topics.placeholder_${k}`)} aria-label={`${t('topics.titleField')} — ${t(`files.lang_${k}`)}`} lang={k} data-title-lang={k} />
              </label>
            ))}
          </div>
          {error && <p className="mt-1 text-xs font-medium text-red-600" role="alert">{t('topics.titleRequired')}</p>}
          {!error && missing.length > 0 && missing.length < 3 && <p className="mt-1 text-xs text-amber-700" data-missing-langs>{t('topics.missingLangs', { langs: missing.map((l) => t(`files.lang_${l}`)).join(', ') })}</p>}
        </fieldset>

        <fieldset>
          <legend className="label">{t('topics.descField')}</legend>
          <div className="space-y-2">
            {ORDER.map((k) => (
              <label key={k} className="relative block">
                <span className={`absolute left-2 top-2.5 z-10 rounded px-1 text-[10px] font-bold ${BADGE[k]}`}>{CODE[k]}</span>
                <textarea className="input !pl-11 resize-y" rows={2} value={desc[k]} onChange={(e) => setDesc({ ...desc, [k]: e.target.value })}
                  aria-label={`${t('topics.descField')} — ${t(`files.lang_${k}`)}`} lang={k} data-desc-lang={k} />
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex justify-end gap-2 border-t border-parchment-300 pt-4">
          <button type="button" className="btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" className="btn-gold"><Save size={16} />{t(initial ? 'editor.save' : 'topics.add')}</button>
        </div>
      </form>
    </Modal>
  );
}
