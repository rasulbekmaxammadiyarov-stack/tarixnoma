import { useEffect, useState } from 'react';
import { supabase } from './supabase';

/*
 * Profile pictures: JPG / PNG / WEBP up to 5 MB, cropped to a square and resized to 512 px JPEG in the
 * browser. Cloud: private bucket "avatars/<user id>/avatar-<time>.jpg" (short signed URLs).
 * Local demo: a small data URL kept with the account.
 */
export const AVATAR_MAX_MB = 5;
const SIDE = 512;
export type AvatarError = 'type' | 'size' | 'empty' | 'broken';

export async function prepareAvatar(file: File): Promise<Blob | AvatarError> {
  const ext = (file.name.match(/\.([a-z0-9]+)$/i)?.[1] ?? '').toLowerCase();
  if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext) || (file.type && !/^image\/(jpeg|png|webp)$/.test(file.type))) return 'type';
  if (file.size === 0) return 'empty';
  if (file.size > AVATAR_MAX_MB * 1024 * 1024) return 'size';
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url; });
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    if (!s) return 'broken';
    const side = Math.min(SIDE, s);
    const c = document.createElement('canvas'); c.width = side; c.height = side;
    const ctx = c.getContext('2d');
    if (!ctx) return 'broken';
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, side, side);
    // centre square crop
    ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, side, side);
    const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/jpeg', 0.86));
    return blob ?? 'broken';
  } catch { return 'broken'; } finally { URL.revokeObjectURL(url); }
}

const blobToDataUrl = (b: Blob) => new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = reject; r.readAsDataURL(b); });

/** Store the picture; returns the value for profiles.avatar_path (cloud) or a data URL (local demo). */
export async function uploadAvatar(userId: string, blob: Blob): Promise<string> {
  if (!supabase) return blobToDataUrl(blob);
  const key = `${userId}/avatar-${Date.now().toString(36)}.jpg`;
  const { error } = await supabase.storage.from('avatars').upload(key, blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '3600' });
  if (error) throw new Error('upload');
  return key;
}
export async function removeAvatarFile(path?: string | null) {
  if (!path || !supabase || path.startsWith('data:')) return;
  urls.delete(path);
  try { await supabase.storage.from('avatars').remove([path]); } catch { /* ignore */ }
}

const urls = new Map<string, { url: string; until: number }>();
async function avatarUrl(path: string): Promise<string | null> {
  if (path.startsWith('data:')) return path;
  if (!supabase) return null;
  const hit = urls.get(path);
  if (hit && hit.until > Date.now() + 60_000) return hit.url;
  const { data, error } = await supabase.storage.from('avatars').createSignedUrl(path, 3600);
  if (error || !data) return null;
  urls.set(path, { url: data.signedUrl, until: Date.now() + 3600_000 });
  return data.signedUrl;
}
/** Displayable URL of a profile picture (null while loading / when there is none). */
export function useAvatarUrl(path?: string | null): string | null {
  const [url, setUrl] = useState<string | null>(() => (path?.startsWith('data:') ? path : null));
  useEffect(() => {
    let live = true;
    if (!path) { setUrl(null); return; }
    void avatarUrl(path).then((u) => { if (live) setUrl(u); });
    return () => { live = false; };
  }, [path]);
  return url;
}
