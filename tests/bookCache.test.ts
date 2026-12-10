import { beforeEach, describe, expect, it, vi } from 'vitest';

// a cloud book of 3 MB in two parts; every byte = its offset % 251
vi.mock('@/lib/supabase', () => ({
  SUPABASE_URL: 'https://x.supabase.co', SUPABASE_KEY: 'k',
  supabase: { storage: { from: () => ({ createSignedUrls: async (parts: string[]) => ({ data: parts.map((p) => ({ signedUrl: `https://cdn/${p}` })), error: null }) }) } },
}));
const PART = 2 * 1024 * 1024, SIZE = 3 * 1024 * 1024;
const calls: string[] = [];
beforeEach(() => {
  calls.length = 0;
  vi.stubGlobal('fetch', async (url: string, init: { headers: { Range: string } }) => {
    calls.push(`${url} ${init.headers.Range}`);
    const [a, b] = init.headers.Range.replace('bytes=', '').split('-').map(Number);
    const base = url.endsWith('p2') ? PART : 0;
    const buf = new Uint8Array(b - a + 1).map((_, i) => (base + a + i) % 251);
    return new Response(buf, { status: 206 });
  });
});

describe('textbook block cache', () => {
  it('reads exact bytes across parts, fetches each block once, merges neighbours', async () => {
    const { bookSource, BLOCK } = await import('@/lib/bookFiles');
    const f = { name: 'b.pdf', size: SIZE, uploadedAt: 0, store: 'cloud' as const, parts: ['p1', 'p2'], partSize: PART };
    const read = bookSource(f);
    const got = await read(PART - 100, PART + 100); // crosses the part border
    expect(Array.from(got.slice(0, 3))).toEqual([(PART - 100) % 251, (PART - 99) % 251, (PART - 98) % 251]);
    expect(got[150]).toBe((PART + 50) % 251);
    const first = calls.length;
    expect(first).toBeGreaterThan(0);
    // the same region again (another topic page of the same book): no network at all
    await read(PART - 50, PART + 50);
    await read(PART - BLOCK, PART);
    expect(calls.length).toBe(first);
    // three consecutive new blocks → one request
    calls.length = 0;
    await read(0, 3 * BLOCK);
    expect(calls.length).toBe(1);
    expect(calls[0]).toContain(`bytes=0-${3 * BLOCK - 1}`);
    const all = await read(0, 10);
    expect(Array.from(all)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  it('parallel reads of one block share one request', async () => {
    const { bookSource } = await import('@/lib/bookFiles');
    const f = { name: 'c.pdf', size: SIZE, uploadedAt: 0, store: 'cloud' as const, parts: ['q1', 'q2'], partSize: PART };
    const read = bookSource(f);
    await Promise.all([read(10, 20), read(30, 40), read(100, 200)]);
    expect(calls.length).toBe(1);
  });
});
