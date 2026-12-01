import { useState } from 'react';
import { Download, ExternalLink, Film, Loader2, Search } from 'lucide-react';
import type { FileRef } from '@/data/types';
import { useAuth } from '@/auth/AuthContext';
import { formatSize, useFileUrl } from '@/lib/files';
import FileProblem from './FileProblem';
import type { Resource } from '@/data/types';
import { useI18n } from '@/i18n';
import { yearLabel } from '@/data/resources';
import Modal from '../Modal';
import ResourceActions from '../ResourceActions';

export function youtubeId(url?: string): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}
const isDirectVideo = (url?: string) => !!url && /\.(mp4|webm|ogg)(\?|$)/i.test(url);

/**
 * Uploaded video in the site's own player. Any aspect ratio is kept (letterboxed in the 16:9 frame),
 * there is no download button for viewers and the link is a short-lived signed URL.
 */
function FileVideo({ file, title }: { file: FileRef; title: string }) {
  const { t } = useI18n();
  const { canSave } = useAuth();
  const { url, error, loading } = useFileUrl(file);
  const [bad, setBad] = useState(false);
  if (loading) return <div className="absolute inset-0 grid place-items-center"><Loader2 className="animate-spin text-bronze-light" size={36} aria-label={t('files.loading')} /></div>;
  if (error || bad || !url) return <div className="absolute inset-0 grid place-items-center bg-parchment p-4"><FileProblem code={bad ? 'play' : error ?? 'network'} /></div>;
  return (
    <>
      <video className="absolute inset-0 h-full w-full bg-black object-contain" src={url} controls playsInline preload="metadata" title={title} data-file-video
        // non-admins: no download / speed / cast / picture-in-picture, no context menu, no dragging
        controlsList={canSave ? undefined : 'nodownload noplaybackrate noremoteplayback'} disablePictureInPicture={!canSave} disableRemotePlayback={!canSave}
        draggable={false} onContextMenu={(e) => { if (!canSave) e.preventDefault(); }} onError={() => setBad(true)} />
      <span className="pointer-events-none absolute left-3 top-3 rounded bg-black/55 px-2 py-0.5 font-crest text-[11px] text-parchment/90">{file.ext.toUpperCase()} · {formatSize(file.size)}</span>
      {canSave && <a className="absolute right-3 top-3 rounded-lg bg-black/55 p-2 text-parchment hover:bg-black/75" href={url} download={file.name} title={t('files.download')} aria-label={t('files.download')}><Download size={16} /></a>}
    </>
  );
}

export default function VideoViewer({ r, onClose }: { r: Resource; onClose: () => void }) {
  const { t, tr, lang } = useI18n();
  const yt = youtubeId(r.url);
  const events = r.events ?? [];
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${tr(r.title)} tarix`)}`;

  return (
    <Modal title={tr(r.title)} subtitle={`${t('grade.label', { n: r.grade })} · ${r.durationMin ? `${r.durationMin} ${t('common.minutes')}` : t('typeSingle.video')}`} onClose={onClose} size="xl" dark allowFullscreen actions={<ResourceActions r={r} dark />}>
      <div className="p-3 sm:p-5">
        <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
          {r.file?.kind === 'video' ? <FileVideo file={r.file} title={tr(r.title)} /> : yt ? (
            <iframe className="absolute inset-0 h-full w-full" src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0`} title={tr(r.title)}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
          ) : isDirectVideo(r.url) ? (
            <video className="absolute inset-0 h-full w-full" src={r.url} controls controlsList="nodownload noplaybackrate noremoteplayback" disablePictureInPicture disableRemotePlayback onContextMenu={(e) => e.preventDefault()} draggable={false} />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#431407] via-navy-900 to-navy p-6 text-center">
              <div className="meander-light absolute inset-x-0 top-4 opacity-50" />
              <div className="meander-light absolute inset-x-0 bottom-4 rotate-180 opacity-50" />
              <Film size={44} className="mb-3 text-bronze-light" />
              <p className="font-display text-xl text-parchment sm:text-2xl">{t('video.demoTitle')}</p>
              <p className="mt-2 max-w-lg text-sm text-parchment/70">{t('video.demoText')}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <a href={searchUrl} target="_blank" rel="noopener noreferrer" className="btn-gold"><Search size={16} />{t('video.searchYoutube')}</a>
                {r.url && <a href={r.url} target="_blank" rel="noopener noreferrer" className="btn border border-white/20 text-parchment hover:bg-white/10"><ExternalLink size={16} />{t('common.open')}</a>}
              </div>
            </div>
          )}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto]">
          <div>
            <p className="text-parchment/80">{tr(r.description)}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{r.tags.map((x, i) => <span key={i} className="chip border-white/15 bg-white/5 text-parchment/80">{tr(x)}</span>)}</div>
          </div>
          {events.length > 0 && (
            <ul className="space-y-1 text-sm text-parchment/70 sm:w-72">
              {events.map((e, i) => <li key={i}><b className="font-crest text-bronze-light">{yearLabel(e.year, lang)}</b> — {tr(e.text)}</li>)}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
