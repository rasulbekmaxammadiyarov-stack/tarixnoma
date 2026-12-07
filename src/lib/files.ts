import { useEffect, useState } from 'react';
import type { FileKind, FileRef } from '@/data/types';
import { SUPABASE_KEY, SUPABASE_URL, supabase } from './supabase';

/*
 * Uploaded material files. Cloud mode: private Supabase Storage bucket "materials" (read access
 * follows the material's own access rules, writes are admin-only); files are shown through
 * short-lived signed URLs. Local mode: the browser's IndexedDB. Material records keep only a FileRef.
 */
export const BUCKET = 'materials';

/** Allowed extensions and maximum size per kind (the bucket enforces 50 MB as well). */
export const FILE_RULES: Record<FileKind, { exts: string[]; maxMB: number }> = {
  lesson: { exts: ['docx', 'doc'], maxMB: 30 },
  video: { exts: ['mp4', 'webm', 'mov'], maxMB: 50 },
  slides: { exts: ['pptx', 'ppt', 'pdf'], maxMB: 50 },
  quiz: { exts: ['json', 'csv', 'xlsx', 'docx', 'doc'], maxMB: 10 },
};
const MIME: Record<string, string> = {
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', pdf: 'application/pdf',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ppt: 'application/vnd.ms-powerpoint',
  json: 'application/json', csv: 'text/csv', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword',
};
export const acceptFor = (kind: FileKind) => FILE_RULES[kind].exts.map((e) => `.${e}`).join(',');
export const extOf = (name: string) => (name.match(/\.([a-z0-9]+)$/i)?.[1] ?? '').toLowerCase();

export type FileError = 'type' | 'size' | 'empty' | 'storage' | 'network' | 'denied' | 'unknown';
export function validateFile(kind: FileKind, file: File): FileError | null {
  const ext = extOf(file.name);
  if (!FILE_RULES[kind].exts.includes(ext)) return 'type';
  if (file.size === 0) return 'empty';
  if (file.size > FILE_RULES[kind].maxMB * 1024 * 1024) return 'size';
  return null;
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Storage-safe key: "<material id>/<time>-<ascii name>.<ext>". */
function makeKey(materialId: string, name: string, ext: string) {
  const base = name.replace(/\.[^.]+$/, '').normalize('NFKD').replace(/[^\w-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, 60) || 'file';
  return `${materialId.replace(/[^\w-]/g, '_')}/${Date.now().toString(36)}-${base}.${ext}`;
}

/* ── IndexedDB (local mode) ── */
const DB = 'tarixnoma-files', STORE = 'files';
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

/** Upload a validated file; `onProgress` receives 0..1. */
export async function uploadFile(kind: FileKind, materialId: string, file: File, onProgress: (p: number) => void): Promise<FileRef> {
  const ext = extOf(file.name);
  const mime = MIME[ext] ?? 'application/octet-stream';
  const key = makeKey(materialId, file.name, ext);
  const ref: FileRef = { key, name: file.name.slice(0, 160), size: file.size, mime, ext, kind, store: supabase ? 'cloud' : 'local', uploadedAt: Date.now() };
  if (!supabase) {
    try {
      onProgress(0.3);
      await idbDo('readwrite', (s) => s.put(new Blob([file], { type: mime }), key));
      onProgress(1);
      return ref;
    } catch { throw new Error('storage'); }
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('denied');
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${key.split('/').map(encodeURIComponent).join('/')}`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('apikey', SUPABASE_KEY);
    xhr.setRequestHeader('Content-Type', mime);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.setRequestHeader('cache-control', '3600');
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.min(0.99, e.loaded / e.total)); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) { onProgress(1); resolve(); return; }
      const body = xhr.responseText || '';
      reject(new Error(xhr.status === 413 || /maximum allowed size|too large/i.test(body) ? 'size'
        : xhr.status === 401 || xhr.status === 403 || /row-level security|Unauthorized/i.test(body) ? 'denied'
          : /mime type/i.test(body) ? 'type' : 'unknown'));
    };
    xhr.onerror = () => reject(new Error('network'));
    xhr.send(file);
  });
  return ref;
}

/** Remove a stored file (errors are ignored: a missing file is already gone). */
export async function deleteFile(ref?: FileRef | null) {
  if (!ref) return;
  urlCache.delete(ref.key);
  try {
    if (ref.store === 'cloud') await supabase?.storage.from(BUCKET).remove([ref.key]);
    else await idbDo('readwrite', (s) => s.delete(ref.key));
  } catch { /* ignore */ }
}

/* ── reading ── */
const urlCache = new Map<string, { url: string; until: number }>();
/**
 * A URL the browser can load: a short-lived signed URL for cloud files (10 min; 2 h for videos so a long
 * lesson video keeps seeking), an object URL for local ones. Signing needs the account's active device (RLS).
 */
export async function fileUrl(ref: FileRef): Promise<string> {
  const hit = urlCache.get(ref.key);
  if (hit && hit.until > Date.now() + 60_000) return hit.url;
  if (ref.store === 'cloud') {
    if (!supabase) throw new Error('storage');
    const ttl = ref.kind === 'video' ? 7200 : 600;
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(ref.key, ttl);
    if (error || !data) throw new Error(/not.?found|denied|permission/i.test(error?.message ?? '') ? 'denied' : 'network');
    urlCache.set(ref.key, { url: data.signedUrl, until: Date.now() + ttl * 1000 });
    return data.signedUrl;
  }
  const blob = await idbDo<Blob | undefined>('readonly', (s) => s.get(ref.key) as IDBRequest<Blob | undefined>);
  if (!blob) throw new Error('missing');
  const url = URL.createObjectURL(blob);
  urlCache.set(ref.key, { url, until: Number.MAX_SAFE_INTEGER });
  return url;
}
export async function fileBytes(ref: FileRef): Promise<ArrayBuffer> {
  const res = await fetch(await fileUrl(ref));
  if (!res.ok) throw new Error(res.status === 400 || res.status === 403 ? 'denied' : 'network');
  return res.arrayBuffer();
}

/** React hook: resolve a FileRef to a loadable URL. */
export function useFileUrl(ref?: FileRef | null) {
  const [state, setState] = useState<{ url: string | null; error: string | null; loading: boolean }>({ url: null, error: null, loading: !!ref });
  useEffect(() => {
    if (!ref) { setState({ url: null, error: null, loading: false }); return; }
    let live = true;
    setState({ url: null, error: null, loading: true });
    fileUrl(ref).then((url) => live && setState({ url, error: null, loading: false }))
      .catch((e: Error) => live && setState({ url: null, error: e.message || 'unknown', loading: false }));
    return () => { live = false; };
  }, [ref?.key, ref?.store]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

/**
 * A link straight to a file (presentation, video, PDF, archive…). Only lesson plans and textbooks may be saved
 * (CLAUDE.md), so view-only materials never show such a link as an "open" button.
 */
export const isFileLink = (url?: string) => !!url && /\.(pptx?|ppsx?|key|odp|pdf|docx?|xlsx?|csv|mp4|webm|mov|m4v|avi|mkv|mp3|zip|rar|7z|png|jpe?g)(\?|#|$)/i.test(url);

/** Save a material file on the device under its original name (lesson plans only — see LessonViewer). */
export async function downloadFile(ref: FileRef): Promise<void> {
  const blob = new Blob([await fileBytes(ref)], { type: ref.mime || 'application/octet-stream' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = ref.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
