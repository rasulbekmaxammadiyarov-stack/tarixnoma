import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, ExternalLink, FileText, FileWarning, Loader2, Pencil } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useStore } from '@/context/store';
import { useDialog } from '@/context/dialog';
import type { Resource } from '@/data/types';
import { useI18n } from '@/i18n';
import { downloadFile, fileBytes, formatSize } from '@/lib/files';
import type { WordBlock } from '@/lib/wordImport';
import Modal from '../Modal';
import ResourceActions from '../ResourceActions';
import FileProblem from './FileProblem';

/**
 * Lesson plan = a ready-made Word file (.docx / .doc). Everyone who may open the material (Pro / trial,
 * or a free material) can save it on the device under its original name; a read-only preview is shown in the site.
 * Lesson plans and textbooks are the only downloadable content (CLAUDE.md).
 */
export default function LessonViewer({ r, onClose }: { r: Resource; onClose: () => void }) {
  const { t, tr } = useI18n();
  const { canManage, canAccess } = useAuth();
  const { startEdit } = useStore();
  const { toast } = useDialog();
  const navigate = useNavigate();
  const file = r.file?.kind === 'lesson' ? r.file : undefined;
  const [blocks, setBlocks] = useState<{ list: WordBlock[] | null; err: string | null }>({ list: null, err: null });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!file) return;
    let live = true;
    (async () => {
      const buf = await fileBytes(file);
      const w = await import('@/lib/wordImport');
      return file.ext === 'docx' ? w.readDocx(buf) : w.docTextToBlocks(w.readDocText(buf));
    })().then((list) => live && setBlocks({ list, err: null }))
      .catch((e: Error) => live && setBlocks({ list: null, err: e?.message === 'denied' || e?.message === 'missing' ? e.message : 'preview' }));
    return () => { live = false; };
  }, [file?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!file || saving) return;
    // the viewer is already locked without access; checked again here (trial / Pro ended while it was open)
    if (!canAccess(r.tier, r.locked)) { onClose(); navigate('/subscription'); return; }
    setSaving(true);
    try { await downloadFile(file); toast(t('lesson.saved')); } catch { toast(t('files.up_network'), 'error'); } finally { setSaving(false); }
  };

  return (
    <Modal title={tr(r.title)} subtitle={`${t('grade.label', { n: r.grade })} · ${t(`track.${r.track}`)} · ${t('typeSingle.lesson')}`} onClose={onClose} actions={<ResourceActions r={r} />}>
      <div className="space-y-5 p-4 sm:p-6">
        {file ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-parchment-300 bg-parchment-50 p-4" data-lesson-file>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#2B579A] text-white"><FileText size={24} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-navy">{file.name}</p>
              <p className="tnum text-xs text-navy-500">{t('lesson.wordFile')} · {file.ext.toUpperCase()} · {formatSize(file.size)}</p>
            </div>
            <button className="btn-gold" onClick={() => void save()} disabled={saving} data-lesson-download>
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}{t('lesson.download')}
            </button>
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-dashed border-bronze/40 bg-bronze-pale/40 px-5 py-8 text-center" data-lesson-nofile>
            <FileWarning className="mx-auto text-bronze" size={32} />
            <p className="mt-2 font-display text-lg text-navy">{t('lesson.noFile')}</p>
            <p className="mt-1 text-sm text-navy-500">{t(canManage ? 'lesson.noFileAdmin' : 'lesson.noFileUser')}</p>
            {canManage && <button className="btn-primary mt-4" onClick={() => startEdit(r)}><Pencil size={16} />{t('lesson.attach')}</button>}
          </div>
        )}
        {tr(r.description) && <p className="text-navy-700">{tr(r.description)}</p>}
        {r.url && <a className="btn-outline" href={r.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />{t('common.open')}</a>}

        {file && (
          <section>
            <p className="label">{t('lesson.preview')}</p>
            <div className="frame max-h-[60vh] overflow-y-auto p-5 sm:p-8" data-lesson-preview>
              {blocks.err ? (blocks.err === 'preview' ? <p className="text-sm text-navy-500">{t('lesson.noPreview')}</p> : <FileProblem code={blocks.err} />)
                : !blocks.list ? <div className="grid min-h-[20vh] place-items-center"><Loader2 className="animate-spin text-bronze" size={28} /></div>
                  : blocks.list.length === 0 ? <p className="text-sm text-navy-500">{t('lesson.noPreview')}</p>
                    : <WordPreview blocks={blocks.list} />}
            </div>
          </section>
        )}
      </div>
    </Modal>
  );
}

function WordPreview({ blocks }: { blocks: WordBlock[] }) {
  return (
    <div className="space-y-2 text-[15px] leading-relaxed text-ink">
      {blocks.slice(0, 600).map((b, i) => b.kind === 'p'
        ? <p key={i} className={b.marked ? 'font-semibold text-navy' : ''}>{b.text}</p>
        : (
          <div key={i} className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <tbody>{b.rows.map((row, j) => <tr key={j}>{row.map((c, k) => <td key={k} className="border border-parchment-300 px-2 py-1 align-top">{c}</td>)}</tr>)}</tbody>
            </table>
          </div>
        ))}
    </div>
  );
}
