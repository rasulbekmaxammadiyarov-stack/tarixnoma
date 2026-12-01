import { describe, expect, it, vi } from 'vitest';
import { CURRENT_BUILD, MAX_ATTEMPTS, attemptsFor, fetchLatestBuild, isBusy, mayAutoReload } from '@/lib/appVersion';

describe('version check', () => {
  it('build id is compiled in', () => expect(CURRENT_BUILD).toBe('test-build'));

  it('reads version.json past every cache', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ buildId: '20261202-120000-abc1234' }), { status: 200 }));
    expect(await fetchLatestBuild(f as unknown as typeof fetch)).toBe('20261202-120000-abc1234');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/^version\.json\?t=\d+$/);
    expect(init.cache).toBe('no-store');
  });

  it('unknown when offline, missing or malformed', async () => {
    expect(await fetchLatestBuild((async () => { throw new Error('offline'); }) as unknown as typeof fetch)).toBeNull();
    expect(await fetchLatestBuild((async () => new Response('', { status: 404 })) as unknown as typeof fetch)).toBeNull();
    expect(await fetchLatestBuild((async () => new Response('{"x":1}')) as unknown as typeof fetch)).toBeNull();
  });

  it('reload loop guard: at most MAX_ATTEMPTS automatic reloads per new build', () => {
    const store = new Map<string, string>();
    const s = { getItem: (k: string) => store.get(k) ?? null };
    expect(mayAutoReload('B2', s)).toBe(true);
    store.set('tarixnoma.updateAttempts', JSON.stringify({ build: 'B2', n: MAX_ATTEMPTS }));
    expect(attemptsFor('B2', s)).toBe(MAX_ATTEMPTS);
    expect(mayAutoReload('B2', s)).toBe(false);
    // a newer build starts a fresh count
    expect(mayAutoReload('B3', s)).toBe(true);
  });

  it('busy while a game / test / book / form is open or someone is typing', () => {
    expect(isBusy(0)).toBe(false);
    expect(isBusy(1)).toBe(true);
    const d = document.createElement('div'); d.setAttribute('role', 'dialog'); document.body.appendChild(d);
    expect(isBusy(0)).toBe(true);
    d.remove();
    const inp = document.createElement('input'); document.body.appendChild(inp); inp.value = 'Amir Temur'; inp.focus();
    expect(isBusy(0)).toBe(true);
    inp.remove();
  });
});
