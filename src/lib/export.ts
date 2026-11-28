import { topicById } from '@/data/topics';
import { yearLabel } from '@/data/resources';
import type { L, Lang, Resource } from '@/data/types';

type T = (key: string, vars?: Record<string, string | number>) => string;
type Tr = (v: L | string | undefined) => string;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const DOC_STYLE = `
  body{font-family:Georgia,'Times New Roman',serif;color:#2B2118;max-width:780px;margin:24px auto;padding:0 24px;line-height:1.5}
  h1{font-size:24px;color:#1E293B;border-bottom:3px double #B45309;padding-bottom:8px;margin-bottom:4px}
  h2{font-size:16px;color:#B45309;text-transform:uppercase;letter-spacing:.08em;margin-top:22px}
  .meta{color:#475569;font-size:13px;margin-bottom:16px}
  table{border-collapse:collapse;width:100%;font-size:14px}
  td,th{border:1px solid #D6C3A1;padding:6px 8px;vertical-align:top;text-align:left}
  th{background:#F2EADD}
  .q{margin:12px 0;page-break-inside:avoid}
  .opt{margin-left:18px}
  .slide{border:2px solid #1E293B;border-radius:8px;padding:28px;margin:0 0 18px;min-height:300px;page-break-after:always;position:relative}
  .slide h3{font-size:26px;color:#1E293B;margin:0 0 14px}
  .slide li{font-size:18px;margin:6px 0}
  .slide .n{position:absolute;right:14px;bottom:10px;color:#B45309;font-size:12px}
  .note{background:#FDF3E1;border-left:4px solid #D97706;padding:8px 12px;font-size:14px}
  @media print{body{margin:0}}
`;

function wrap(title: string, body: string, lang: Lang) {
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${DOC_STYLE}</style></head><body>${body}</body></html>`;
}

export const LESSON_STAGES: { key: string; min: number }[] = [
  { key: 'org', min: 2 }, { key: 'check', min: 5 }, { key: 'new', min: 18 },
  { key: 'practice', min: 12 }, { key: 'assess', min: 5 }, { key: 'home', min: 3 },
];

export function lessonPlanHtml(r: Resource, t: T, tr: Tr, lang: Lang) {
  const topic = r.topicId ? topicById(r.topicId) : undefined;
  const objectives = (r.objectives ?? []).map((o) => `<li>${esc(tr(o))}</li>`).join('');
  const stageDetail = (key: string) => {
    if (!topic) return '';
    if (key === 'new') return topic.points.map((p) => esc(tr(p))).join('; ');
    if (key === 'practice') return topic.terms.map((x) => esc(tr(x.term))).join(', ');
    if (key === 'assess') return topic.questions.map((q) => esc(tr(q.q))).join(' ');
    if (key === 'home') return esc(t('lesson.homeworkText'));
    return '';
  };
  const rows = LESSON_STAGES.map((s) => `<tr><td>${esc(t(`lesson.stages.${s.key}`))}</td><td>${s.min} ${t('common.minutes')}</td><td>${stageDetail(s.key)}</td></tr>`).join('');
  const dates = topic ? `<h2>${t('lesson.keyDates')}</h2><ul>${topic.events.map((e) => `<li><b>${yearLabel(e.year, lang)}</b> — ${esc(tr(e.text))}</li>`).join('')}</ul>` : '';
  const terms = topic ? `<h2>${t('lesson.keyTerms')}</h2><ul>${topic.terms.map((x) => `<li><b>${esc(tr(x.term))}</b> — ${esc(tr(x.def))}</li>`).join('')}</ul>` : '';
  const body = `
    <h1>${esc(tr(r.title))}</h1>
    <div class="meta">${t('grade.label', { n: r.grade })} · ${t(`track.${r.track}`)} · ${t('typeSingle.lesson')}</div>
    <p>${esc(tr(r.description))}</p>
    ${objectives ? `<h2>${t('lesson.objectives')}</h2><ol>${objectives}</ol>` : ''}
    <h2>${t('lesson.equipment')}</h2><p>${esc(t('lesson.equipmentText'))}</p>
    <h2>${t('lesson.timeline')}</h2><table><tr><th>${t('lesson.template')}</th><th>${t('common.duration')}</th><th></th></tr>${rows}</table>
    ${dates}${terms}
    <h2>${t('lesson.notes')}</h2><p class="note">${esc(t('lesson.noteText'))}</p>
    <h2>${t('lesson.homework')}</h2><p>${esc(t('lesson.homeworkText'))}</p>
    ${r.url ? `<p>🔗 ${esc(r.url)}</p>` : ''}`;
  return wrap(tr(r.title), body, lang);
}

export function quizHtml(r: Resource, t: T, tr: Tr, lang: Lang, withKey: boolean) {
  const mcq = r.quiz?.mcq ?? [];
  const letters = 'ABCD';
  const qs = mcq.map((q, i) => `<div class="q"><b>${i + 1}. ${esc(tr(q.q))}</b>${q.options.map((o, j) => `<div class="opt">${letters[j]}) ${esc(tr(o))}</div>`).join('')}</div>`).join('');
  const chrono = r.quiz?.chrono?.length
    ? `<div class="q"><b>${mcq.length + 1}. ${t('quiz.order')}</b>${shuffleStable(r.quiz.chrono).map((e) => `<div class="opt">☐ ${esc(tr(e.text))}</div>`).join('')}</div>` : '';
  const key = withKey
    ? `<h2>${t('quiz.answerKey')}</h2><p>${mcq.map((q, i) => `${i + 1}-${letters[q.answer]}`).join(', ')}${r.quiz?.chrono?.length ? `<br>${mcq.length + 1}: ${[...r.quiz.chrono].sort((a, b) => a.year - b.year).map((e) => `${yearLabel(e.year, lang)} ${esc(tr(e.text))}`).join(' → ')}` : ''}</p>` : '';
  const body = `<h1>${esc(tr(r.title))}</h1><div class="meta">${t('grade.label', { n: r.grade })} · ${t(`track.${r.track}`)}</div><p>${t('quiz.studentName')}</p>${qs}${chrono}${key}`;
  return wrap(tr(r.title), body, lang);
}

export function slidesHtml(r: Resource, tr: Tr, lang: Lang) {
  const slides = r.slides ?? [];
  const body = slides.map((s, i) => `<div class="slide"><h3>${esc(tr(s.title))}</h3><ul>${s.bullets.map((b) => `<li>${esc(tr(b))}</li>`).join('')}</ul><div class="n">${i + 1} / ${slides.length} · TarixNoma</div></div>`).join('');
  return wrap(tr(r.title), body, lang);
}

/** Deterministic shuffle so printed copies match on-screen order. */
export function shuffleStable<X>(arr: X[]): X[] {
  return arr.map((x, i) => ({ x, k: (i * 7919 + 13) % 31 })).sort((a, b) => a.k - b.k).map((o) => o.x);
}

export function openPrint(html: string) {
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 350);
}

/** Word opens HTML with this MIME type as an editable document. */
export function downloadDoc(html: string, filename: string) {
  const blob = new Blob(['﻿', html], { type: 'application/msword' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename.replace(/[^\p{L}\p{N}\-_ ]+/gu, '').trim().replace(/\s+/g, '_') + '.doc';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function shuffle<X>(arr: X[]): X[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
