import { describe, expect, it } from 'vitest';
import { builtinResources } from '@/data/resources';
import { FILE_RULES } from '@/lib/files';

describe('lesson plans and slides are uploaded files', () => {
  it('no built-in lesson / slide samples are generated any more', () => {
    const list = builtinResources();
    expect(list.filter((r) => r.type === 'lesson' || r.type === 'slides')).toEqual([]);
    expect(list.some((r) => r.type === 'video')).toBe(true);
  });
  it('lesson = Word, slides = PowerPoint or PDF', () => {
    expect(FILE_RULES.lesson.exts).toEqual(['docx', 'doc']);
    expect(FILE_RULES.slides.exts).toEqual(['pptx', 'ppt', 'pdf']);
  });
});
