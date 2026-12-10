import { useEffect, useState } from 'react';
import type { BookCover, BookFile } from '@/data/types';
import { SUPABASE_KEY, SUPABASE_URL, supabase } from './supabase';

/*
 * PDF books up to 300 MB. Cloud mode: private bucket "books"; a book is uploaded as 40 MB parts
 * (each under the storage per-object limit), each part retried on network errors, the whole upload
 * cancellable. Reading uses HTTP range requests on short-lived signed URLs, so the reader never needs
 * the whole file. Local mode: one Blob in IndexedDB, read with Blob.slice.
 */
export const BOOK_BUCKET = 'books';
export const BOOK_MAX_MB = 300;
export const PART_SIZE = 40 * 1024 * 1024;

export type BookError = 'type' | 'size' | 'empty' | 'notPdf' | 'network' | 'denied' | 'storage' | 'cancelled' | 'unknown';

/** Blob → bytes (FileReader fallback where Blob lacks arrayBuffer). */
function bytesOf(b: Blob): Promise<ArrayBuffer> {
  if (typeof b.arrayBuffer === 'function') return b.arrayBuffer();
  return new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(fr.result as ArrayBuffer); fr.onerror = () => reject(fr.error); fr.readAsArrayBuffer(b); });
}

export async function validateBook(file: File): Promise<BookError | null> {
  if (!/\.pdf$/i.test(file.name)) return 'type';
  if (file.size === 0) return 'empty';
  if (file.size > BOOK_MAX_MB * 1024 * 1024) return 'size';
  const head = new Uint8Array(await bytesOf(file.slice(0, 1024)));
  // "%PDF-" must appear in the first KB
  for (let i = 0; i + 4 < head.length; i++) if (head[i] === 0x25 && head[i + 1] === 0x50 && head[i + 2] === 0x44 && head[i + 3] === 0x46 && head[i + 4] === 0x2d) return null;
  return 'notPdf';
}

/* ── IndexedDB (local mode) ── */
const DB = 'tarixnoma-books', STORE = 'books';
function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (e) { reject(e); }
  });
}
async function idbDo<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await idb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const safe = (name: string) => name.replace(/\.[^.]+$/, '').normalize('NFKD').replace(/[^\w-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, 50) || 'book';

function putPart(key: string, body: Blob, token: string, onProgress: (loaded: number) => void, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/${BOOK_BUCKET}/${key.split('/').map(encodeURIComponent).join('/')}`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('apikey', SUPABASE_KEY);
    xhr.setRequestHeader('Content-Type', 'application/pdf');
    xhr.setRequestHeader('x-upsert', 'true');
    xhr.setRequestHeader('cache-control', '86400');
    const onAbort = () => xhr.abort();
    signal.addEventListener('abort', onAbort, { once: true });
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded); };
    xhr.onload = () => {
      signal.removeEventListener('abort', onAbort);
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      const body = xhr.responseText || '';
      reject(new Error(xhr.status === 413 || /maximum allowed size|too large/i.test(body) ? 'size'
        : xhr.status === 401 || xhr.status === 403 || /row-level security|Unauthorized/i.test(body) ? 'denied' : xhr.status >= 500 ? 'network' : 'unknown'));
    };
    xhr.onerror = () => { signal.removeEventListener('abort', onAbort); reject(new Error('network')); };
    xhr.onabort = () => reject(new Error('cancelled'));
    xhr.send(body);
  });
}

/** Upload a validated PDF; onProgress gets 0..1 and the current part (1-based) / part count. */
export async function uploadBook(bookId: string, file: File, onProgress: (p: number, part: number, parts: number) => void, signal: AbortSignal): Promise<BookFile> {
  const base: Omit<BookFile, 'parts' | 'store' | 'partSize'> = { name: file.name.slice(0, 160), size: file.size, uploadedAt: Date.now() };
  if (!supabase) {
    const key = `${bookId}/${Date.now().toString(36)}`;
    try {
      onProgress(0.2, 1, 1);
      await idbDo('readwrite', (s) => s.put(new Blob([file], { type: 'application/pdf' }), key));
      onProgress(1, 1, 1);
      return { ...base, store: 'local', parts: [key], partSize: file.size };
    } catch { throw new Error('storage'); }
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('denied');
  const stamp = Date.now().toString(36);
  const count = Math.max(1, Math.ceil(file.size / PART_SIZE));
  const keys: string[] = [];
  try {
    for (let i = 0; i < count; i++) {
      if (signal.aborted) throw new Error('cancelled');
      const key = `${bookId.replace(/[^\w-]/g, '_')}/${stamp}-${safe(file.name)}.part${String(i + 1).padStart(2, '0')}.pdf`;
      const blob = file.slice(i * PART_SIZE, Math.min(file.size, (i + 1) * PART_SIZE));
      for (let attempt = 1; ; attempt++) {
        try {
          await putPart(key, blob, token, (loaded) => onProgress(Math.min(0.999, (i * PART_SIZE + loaded) / file.size), i + 1, count), signal);
          break;
        } catch (e) {
          const code = (e as Error).message;
          if (code !== 'network' || attempt >= 3) throw e;
          await new Promise((r) => setTimeout(r, 1500 * attempt));
        }
      }
      keys.push(key);
    }
  } catch (e) {
    // never leave half a book behind
    if (keys.length) void supabase.storage.from(BOOK_BUCKET).remove(keys);
    throw e;
  }
  onProgress(1, count, count);
  return { ...base, store: 'cloud', parts: keys, partSize: PART_SIZE };
}

export async function deleteBookFile(f?: BookFile | null) {
  if (!f) return;
  urls.delete(f.parts.join('|'));
  persisted.delete(fileKey(f));
  if (hasCaches()) void caches.open(CACHE_NAME).then(async (c) => { for (const r of await c.keys()) if (r.url.includes(`/__tarixnoma-book/${encodeURIComponent(fileKey(f))}/`)) await c.delete(r); }).catch(() => {});
  try {
    if (f.store === 'cloud') await supabase?.storage.from(BOOK_BUCKET).remove(f.parts);
    else await idbDo('readwrite', (s) => s.delete(f.parts[0]));
  } catch { /* ignore */ }
}

/* ── reading by byte range ── */
const urls = new Map<string, { list: string[]; until: number }>();
async function partUrls(f: BookFile): Promise<string[]> {
  const k = f.parts.join('|');
  const hit = urls.get(k);
  if (hit && hit.until > Date.now() + 120_000) return hit.list;
  if (!supabase) throw new Error('storage');
  const { data, error } = await supabase.storage.from(BOOK_BUCKET).createSignedUrls(f.parts, 600);
  if (error || !data || data.some((d) => !d.signedUrl)) throw new Error('denied');
  const list = data.map((d) => d.signedUrl!);
  urls.set(k, { list, until: Date.now() + 600_000 });
  return list;
}
const blobs = new Map<string, Blob>();

/** One HTTP range request for [begin, end) across the 40 MB parts (no cache). */
async function fetchRange(f: BookFile, begin: number, end: number): Promise<Uint8Array> {
  const list = await partUrls(f);
  const out = new Uint8Array(end - begin);
  const jobs: Promise<void>[] = [];
  for (let i = Math.floor(begin / f.partSize); i * f.partSize < end && i < list.length; i++) {
    const ps = i * f.partSize;
    const a = Math.max(begin, ps) - ps, b = Math.min(end, ps + f.partSize) - ps; // within the part
    jobs.push(fetch(list[i], { headers: { Range: `bytes=${a}-${b - 1}` } }).then(async (res) => {
      if (!res.ok) throw new Error(res.status === 400 || res.status === 403 ? 'denied' : 'network');
      const buf = new Uint8Array(await res.arrayBuffer());
      // a server that ignores Range returns the whole part
      out.set(res.status === 206 ? buf.subarray(0, b - a) : buf.subarray(a, b), ps + a - begin);
    }));
  }
  await Promise.all(jobs);
  return out;
}

/*
 * Block cache for cloud books: the file is read in aligned 512 KB blocks (the reader's chunk size). Blocks stay
 * in memory (LRU, up to 96 MB) for the session and are also kept in the browser's Cache Storage (up to 60 MB per
 * book), so a book opened once reopens on any page in a moment — even after a reload. Textbooks may be saved on
 * the device anyway (CLAUDE.md), so keeping their bytes in the browser cache breaks no rule.
 */
export const BLOCK = 512 * 1024;
const MEM_MAX = 96 * 1024 * 1024;
const PERSIST_MAX = 120; // blocks per book in Cache Storage
const CACHE_NAME = 'tarixnoma-book-blocks-v1';
const mem = new Map<string, Uint8Array>();
let memBytes = 0;
const inflight = new Map<string, Promise<void>>();
const persisted = new Map<string, Promise<Set<number>>>();
const fileKey = (f: BookFile) => f.parts[0] ?? f.name;
const cacheUrl = (fk: string, i: number) => `${location.origin}/__tarixnoma-book/${encodeURIComponent(fk)}/${i}`;
const hasCaches = () => typeof caches !== 'undefined' && typeof location !== 'undefined';

function remember(k: string, bytes: Uint8Array) {
  const old = mem.get(k); if (old) { memBytes -= old.byteLength; mem.delete(k); }
  mem.set(k, bytes); memBytes += bytes.byteLength;
  for (const [key, v] of mem) { if (memBytes <= MEM_MAX) break; mem.delete(key); memBytes -= v.byteLength; }
}
function stored(fk: string): Promise<Set<number>> {
  let p = persisted.get(fk);
  if (!p) {
    p = (async () => {
      const set = new Set<number>();
      if (!hasCaches()) return set;
      try {
        const prefix = cacheUrl(fk, 0).slice(0, -1);
        for (const req of await (await caches.open(CACHE_NAME)).keys()) if (req.url.startsWith(prefix)) set.add(Number(req.url.slice(prefix.length)));
      } catch { /* storage blocked */ }
      return set;
    })();
    persisted.set(fk, p);
  }
  return p;
}
async function fromDisk(fk: string, i: number): Promise<Uint8Array | null> {
  if (!hasCaches() || !(await stored(fk)).has(i)) return null;
  try { const r = await (await caches.open(CACHE_NAME)).match(cacheUrl(fk, i)); return r ? new Uint8Array(await r.arrayBuffer()) : null; } catch { return null; }
}
async function toDisk(fk: string, i: number, bytes: Uint8Array) {
  if (!hasCaches()) return;
  try {
    const set = await stored(fk);
    if (set.has(i) || set.size >= PERSIST_MAX) return;
    set.add(i);
    await (await caches.open(CACHE_NAME)).put(cacheUrl(fk, i), new Response(bytes.slice().buffer, { headers: { 'Content-Type': 'application/octet-stream' } }));
  } catch { /* quota / private mode: memory cache still works */ }
}

/** make sure blocks [from, to] are in memory: disk first, then one network request per missing run */
async function loadBlocks(f: BookFile, from: number, to: number): Promise<void> {
  const fk = fileKey(f);
  const waits: Promise<void>[] = [];
  const missing: number[] = [];
  for (let i = from; i <= to; i++) {
    const k = `${fk}:${i}`;
    if (mem.has(k)) continue;
    const w = inflight.get(k); if (w) { waits.push(w); continue; }
    missing.push(i);
  }
  if (missing.length) {
    // registered at once, so parallel reads of the same blocks wait for this one job instead of fetching again
    const job = (async () => {
      const disk = await Promise.all(missing.map((i) => fromDisk(fk, i)));
      const net: number[] = [];
      missing.forEach((i, j) => { const d = disk[j]; if (d) remember(`${fk}:${i}`, d); else net.push(i); });
      // consecutive blocks → one request
      const runs: Promise<void>[] = [];
      for (let j = 0; j < net.length;) {
        let e = j; while (e + 1 < net.length && net[e + 1] === net[e] + 1) e++;
        const a = net[j], z = net[e];
        runs.push(fetchRange(f, a * BLOCK, Math.min(f.size, (z + 1) * BLOCK)).then((bytes) => {
          for (let i = a; i <= z; i++) {
            const part = bytes.slice((i - a) * BLOCK, Math.min(bytes.length, (i - a + 1) * BLOCK));
            remember(`${fk}:${i}`, part); void toDisk(fk, i, part);
          }
        }));
        j = e + 1;
      }
      await Promise.all(runs);
    })();
    for (const i of missing) inflight.set(`${fk}:${i}`, job);
    void job.catch(() => {}).finally(() => { for (const i of missing) if (inflight.get(`${fk}:${i}`) === job) inflight.delete(`${fk}:${i}`); });
    waits.push(job);
  }
  await Promise.all(waits);
}

/** A reader for [begin, end) byte ranges of the book (cloud reads go through the block cache). */
export function bookSource(f: BookFile) {
  return async function read(begin: number, end: number): Promise<Uint8Array> {
    end = Math.min(end, f.size);
    if (f.store === 'local') {
      let blob = blobs.get(f.parts[0]);
      if (!blob) {
        blob = await idbDo<Blob | undefined>('readonly', (s) => s.get(f.parts[0]) as IDBRequest<Blob | undefined>);
        if (!blob) throw new Error('missing');
        blobs.set(f.parts[0], blob);
      }
      return new Uint8Array(await blob.slice(begin, end).arrayBuffer());
    }
    if (end <= begin) return new Uint8Array(0);
    const from = Math.floor(begin / BLOCK), to = Math.floor((end - 1) / BLOCK);
    const fk = fileKey(f);
    for (let attempt = 0; attempt < 2; attempt++) {
      await loadBlocks(f, from, to);
      const out = new Uint8Array(end - begin);
      let ok = true;
      for (let i = from; i <= to && ok; i++) {
        const b = mem.get(`${fk}:${i}`);
        if (!b) { ok = false; break; }
        const bs = i * BLOCK;
        const a = Math.max(begin, bs), z = Math.min(end, bs + b.length);
        out.set(b.subarray(a - bs, z - bs), a - begin);
      }
      if (ok) return out;
    }
    return fetchRange(f, begin, end); // evicted under memory pressure: read straight
  };
}

/** Whole file. */
export async function bookBlob(f: BookFile): Promise<Blob> {
  // a download reads past the reader's block cache, so it neither floods nor evicts it
  const read = f.store === 'cloud' ? (s: number, e: number) => fetchRange(f, s, e) : bookSource(f);
  const chunks: BlobPart[] = [];
  for (let s = 0; s < f.size; s += f.partSize) chunks.push((await read(s, Math.min(f.size, s + f.partSize))) as unknown as BlobPart);
  return new Blob(chunks, { type: 'application/pdf' });
}

/** Save a textbook PDF on the device under its original name (textbooks may be downloaded — see CLAUDE.md). */
export async function downloadBook(f: BookFile): Promise<void> {
  const blob = await bookBlob(f);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = /\.pdf$/i.test(f.name) ? f.name : `${f.name || 'darslik'}.pdf`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ── cover images ── */
export const COVER_MAX_MB = 8;
export const COVER_EXTS = ['jpg', 'jpeg', 'png', 'webp'];
const COVER_MAX_SIDE = 1000;
export type CoverError = 'type' | 'size' | 'empty' | 'broken' | 'network' | 'denied' | 'storage' | 'unknown';

/** Check the picture and shrink it (longest side 1000 px) so cards load fast; returns the new image. */
export async function prepareCover(file: File): Promise<{ blob: Blob; width: number; height: number } | CoverError> {
  const ext = (file.name.match(/\.([a-z0-9]+)$/i)?.[1] ?? '').toLowerCase();
  if (!COVER_EXTS.includes(ext) || (file.type && !/^image\/(jpeg|png|webp)$/.test(file.type))) return 'type';
  if (file.size === 0) return 'empty';
  if (file.size > COVER_MAX_MB * 1024 * 1024) return 'size';
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url; });
    const k = Math.min(1, COVER_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * k)), height = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement('canvas'); c.width = width; c.height = height;
    const ctx = c.getContext('2d');
    if (!ctx) return 'broken';
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); // transparent PNGs get a white page
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/jpeg', 0.86));
    return blob ? { blob, width, height } : 'broken';
  } catch { return 'broken'; } finally { URL.revokeObjectURL(url); }
}

export async function uploadCover(bookId: string, img: { blob: Blob; width: number; height: number }): Promise<BookCover> {
  const key = `${bookId.replace(/[^\w-]/g, '_')}/cover-${Date.now().toString(36)}.jpg`;
  const base = { key, mime: 'image/jpeg', size: img.blob.size, width: img.width, height: img.height, uploadedAt: Date.now() };
  if (!supabase) {
    try { await idbDo('readwrite', (s) => s.put(img.blob, key)); return { ...base, store: 'local' }; } catch { throw new Error('storage'); }
  }
  const { error } = await supabase.storage.from(BOOK_BUCKET).upload(key, img.blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '86400' });
  if (error) throw new Error(/row-level|security|unauthor|403/i.test(error.message) ? 'denied' : /fetch|network/i.test(error.message) ? 'network' : 'unknown');
  return { ...base, store: 'cloud' };
}

export async function deleteCover(c?: BookCover | null) {
  if (!c) return;
  coverUrls.delete(c.key);
  try {
    if (c.store === 'cloud') await supabase?.storage.from(BOOK_BUCKET).remove([c.key]);
    else await idbDo('readwrite', (s) => s.delete(c.key));
  } catch { /* ignore */ }
}

const coverUrls = new Map<string, { url: string; until: number }>();
export async function coverUrl(c: BookCover): Promise<string> {
  const hit = coverUrls.get(c.key);
  if (hit && hit.until > Date.now() + 60_000) return hit.url;
  let url: string;
  if (c.store === 'cloud') {
    if (!supabase) throw new Error('storage');
    const { data, error } = await supabase.storage.from(BOOK_BUCKET).createSignedUrl(c.key, 600);
    if (error || !data) throw new Error('denied');
    url = data.signedUrl;
    coverUrls.set(c.key, { url, until: Date.now() + 600_000 });
  } else {
    const blob = await idbDo<Blob | undefined>('readonly', (s) => s.get(c.key) as IDBRequest<Blob | undefined>);
    if (!blob) throw new Error('missing');
    url = URL.createObjectURL(blob);
    coverUrls.set(c.key, { url, until: Number.MAX_SAFE_INTEGER });
  }
  return url;
}
/** Cover URL for a card (null while loading or when unavailable → default cover). */
export function useCoverUrl(c?: BookCover) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(null);
    if (!c) return;
    let live = true;
    coverUrl(c).then((u) => live && setUrl(u)).catch(() => live && setUrl(null));
    return () => { live = false; };
  }, [c?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  return url;
}
