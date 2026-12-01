/*
 * Version check & cache busting.
 * GitHub Pages serves every file (index.html too) with a 10-minute browser cache, so after a deploy a
 * browser could keep the old page. The build writes version.json with its id; the page compares it with
 * the id compiled into itself (__BUILD_ID__) and, when they differ, clears Cache Storage / old service
 * workers and reloads through a fresh URL (?v=<new id>) that no cache holds. Sign-in, settings and saved
 * data (localStorage, IndexedDB) are never touched. A reload is tried at most twice per new version.
 */
declare const __BUILD_ID__: string;

export const CURRENT_BUILD: string = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';
const PARAM = 'v';
const ATTEMPTS_KEY = 'tarixnoma.updateAttempts';
export const MAX_ATTEMPTS = 2;

/** The deployed build id, read past every cache; null when unknown (offline, dev server). */
export async function fetchLatestBuild(fetcher: typeof fetch = fetch): Promise<string | null> {
  if (CURRENT_BUILD === 'dev') return null;
  try {
    const res = await fetcher(`version.json?t=${Date.now()}`, { cache: 'no-store', headers: { 'Cache-Control': 'no-cache' } });
    if (!res.ok) return null;
    const data = (await res.json()) as { buildId?: unknown };
    return typeof data.buildId === 'string' && data.buildId ? data.buildId : null;
  } catch { return null; }
}

/** How many automatic reloads were already tried for this new build (this tab). */
export function attemptsFor(build: string, store: Pick<Storage, 'getItem'> = sessionStorage): number {
  try {
    const v = JSON.parse(store.getItem(ATTEMPTS_KEY) ?? 'null') as { build?: string; n?: number } | null;
    return v?.build === build ? v.n ?? 0 : 0;
  } catch { return 0; }
}
/** A reload may be tried while fewer than MAX_ATTEMPTS were made for this build. */
export const mayAutoReload = (build: string, store?: Pick<Storage, 'getItem'>) => attemptsFor(build, store) < MAX_ATTEMPTS;

/** Clear only caches that could serve old files: Cache Storage and service workers. */
export async function clearAppCaches() {
  try { if ('caches' in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k))); } catch { /* ignore */ }
  try { if ('serviceWorker' in navigator) await Promise.all((await navigator.serviceWorker.getRegistrations()).map((r) => r.unregister())); } catch { /* ignore */ }
}

/** Load the new version: caches cleared, the HTML re-fetched, then a URL no cache holds. */
export async function reloadTo(build: string) {
  try {
    sessionStorage.setItem(ATTEMPTS_KEY, JSON.stringify({ build, n: attemptsFor(build) + 1 }));
  } catch { /* private mode: the attempt limit then relies on the ?v= check below */ }
  await clearAppCaches();
  // refresh the cached copy of the page itself, so a later plain reload is current too
  try { await fetch(location.pathname, { cache: 'reload' }); } catch { /* ignore */ }
  const url = new URL(location.href);
  url.searchParams.set(PARAM, build);
  location.replace(url.toString());
}

/** After loading through ?v=…: tidy the address bar (the hash route stays as it was). */
export function cleanVersionParam() {
  try {
    const url = new URL(location.href);
    if (!url.searchParams.has(PARAM)) return;
    url.searchParams.delete(PARAM);
    history.replaceState(history.state, '', url.toString());
  } catch { /* ignore */ }
}

/** Something on screen that a reload would interrupt: a game, test, book or form, full screen, typing. */
export function isBusy(protectedViews: number): boolean {
  if (protectedViews > 0 || document.fullscreenElement) return true;
  if (document.querySelector('[role="dialog"], [role="alertdialog"], [data-busy]')) return true;
  const a = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null;
  return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && !!a.value;
}
