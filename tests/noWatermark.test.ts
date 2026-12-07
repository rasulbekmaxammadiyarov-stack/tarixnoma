import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** CLAUDE.md rule: no name / login / email watermark over any content. */
const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? files(p) : /\.(tsx?|css)$/.test(n) ? [p] : [];
});

describe('no watermark overlay', () => {
  it('no source file draws a watermark', () => {
    const hits = files(join(__dirname, '..', 'src')).filter((f) => /watermark/i.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
