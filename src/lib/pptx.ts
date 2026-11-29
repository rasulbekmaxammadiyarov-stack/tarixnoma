import { unzipSync, strFromU8 } from 'fflate';

/**
 * Safe text view of a .pptx presentation: slide titles and bullet text, read in the browser
 * (no external service). The original design is not reproduced — PDF keeps it intact.
 */
export interface PptxSlide { title: string; bullets: string[] }

export function readPptx(buf: ArrayBuffer): PptxSlide[] {
  const files = unzipSync(new Uint8Array(buf), { filter: (f) => /^ppt\/slides\/slide\d+\.xml$/.test(f.name) && f.originalSize < 10 * 1024 * 1024 });
  const names = Object.keys(files).sort((a, b) => Number(a.match(/(\d+)\.xml$/)![1]) - Number(b.match(/(\d+)\.xml$/)![1]));
  return names.map((name) => {
    const doc = new DOMParser().parseFromString(strFromU8(files[name]), 'application/xml');
    let title = '';
    const bullets: string[] = [];
    for (const sp of [...doc.getElementsByTagNameNS('*', 'sp')]) {
      const ph = sp.getElementsByTagNameNS('*', 'ph')[0]?.getAttribute('type') ?? '';
      const paras = [...sp.getElementsByTagNameNS('*', 'p')]
        .map((p) => [...p.getElementsByTagNameNS('*', 't')].map((t) => t.textContent ?? '').join('').trim())
        .filter(Boolean);
      if (!paras.length) continue;
      if (!title && /title/i.test(ph)) title = paras.join(' ');
      else bullets.push(...paras);
    }
    if (!title && bullets.length) title = bullets.shift()!;
    return { title, bullets: bullets.slice(0, 14) };
  });
}
