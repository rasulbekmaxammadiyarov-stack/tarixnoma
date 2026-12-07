import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { changedTables, mergeStable } from '../src/lib/liveSync';

describe('liveSync', () => {
  it('reports only changed tables, nothing on the first signature', () => {
    expect(changedTables(null, { materials: '1:1', topics: '2:2', books: '3:3' })).toEqual([]);
    expect(changedTables({ materials: '1:1', topics: '2:2', books: '3:3' }, { materials: '2:5', topics: '2:2', books: '2:9' })).toEqual(['materials', 'books']);
  });
  it('keeps unchanged objects and the same array when nothing changed', () => {
    const a = { id: 'a', v: 1 }, b = { id: 'b', v: 2 };
    const old = [a, b];
    expect(mergeStable(old, [{ id: 'a', v: 1 }, { id: 'b', v: 2 }])).toBe(old);
    const next = mergeStable(old, [{ id: 'a', v: 1 }, { id: 'b', v: 3 }, { id: 'c', v: 0 }]);
    expect(next[0]).toBe(a);
    expect(next[1]).toEqual({ id: 'b', v: 3 });
    expect(next).toHaveLength(3);
    expect(mergeStable(old, [b])).toEqual([b]);
  });
  it('every content provider subscribes and cleans its channel up', () => {
    const lib = readFileSync(join(__dirname, '..', 'src', 'lib', 'liveSync.ts'), 'utf8');
    expect(lib).toMatch(/removeChannel\(ch\)/);
    expect(lib).toMatch(/visibilitychange/);
    for (const [file, table] of [['store', 'materials'], ['topics', 'topics'], ['books', 'books']]) {
      const src = readFileSync(join(__dirname, '..', 'src', 'context', `${file}.tsx`), 'utf8');
      expect(src).toContain(`useLiveTable('${table}'`);
    }
  });
});
