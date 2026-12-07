import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { isFileLink } from '@/lib/files';

/** CLAUDE.md: only textbooks and lesson plans may be downloaded; everything else is view-only. */
const root = join(__dirname, '..');
const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : [];
});
const src = files(join(root, 'src')).map((f) => ({ f: relative(root, f).replace(/\\/g, '/'), text: readFileSync(join(root, relative(root, f)), 'utf8') }));

/** where a file may be saved on the device */
const SAVE_ALLOWED = new Set([
  'src/lib/files.ts', // downloadFile (lesson plans)
  'src/lib/bookFiles.ts', // downloadBook (textbooks)
  'src/components/viewers/LessonViewer.tsx',
  'src/components/books/BookReader.tsx',
  'src/components/books/BooksPanel.tsx',
  'src/components/editor/FileUpload.tsx', // admin: blank test template, not content
  'src/context/store.tsx', // admin: database backup export
]);

describe('download rules', () => {
  it('files are saved only by the lesson plan / textbook code', () => {
    const hits = src.filter(({ text }) => /\.download\s*=|downloadFile\(|downloadBook\(/.test(text)).map(({ f }) => f);
    expect(hits.filter((f) => !SAVE_ALLOWED.has(f))).toEqual([]);
  });
  it('slides, video, test and game viewers have no download / print', () => {
    for (const { f, text } of src.filter(({ f }) => /viewers\/(Slides|Video|Quiz|Game|PdfDeck|Deck)|src\/games\//.test(f))) {
      expect(text, f).not.toMatch(/downloadFile|downloadBook|\.download\s*=|window\.print|t\('(lesson|files)\.download'\)/);
    }
  });
  it('every <video> is view-only', () => {
    for (const { f, text } of src) {
      for (const tag of text.match(/<video\b[^>]*>/g) ?? []) {
        expect(tag, f).toMatch(/controlsList="[^"]*nodownload/);
        expect(tag, f).toMatch(/disablePictureInPicture/);
      }
    }
  });
  it('no print anywhere', () => {
    expect(src.filter(({ text }) => /window\.print\(/.test(text)).map(({ f }) => f)).toEqual([]);
  });
  it('direct file links are recognised (never shown as "open" on view-only materials)', () => {
    expect(isFileLink('https://x.uz/a/deck.pptx')).toBe(true);
    expect(isFileLink('https://x.uz/v.mp4?t=1')).toBe(true);
    expect(isFileLink('https://x.uz/book.pdf#p=2')).toBe(true);
    expect(isFileLink('https://youtube.com/watch?v=abc')).toBe(false);
    expect(isFileLink('https://kahoot.it/challenge/123')).toBe(false);
  });
});
