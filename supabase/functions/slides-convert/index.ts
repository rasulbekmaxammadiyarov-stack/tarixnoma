// Edge Function "slides-convert" (deploy with --no-verify-jwt). Callers prove themselves with a GitHub Actions
// OIDC token: signed by GitHub, for audience "tarixnoma-slides", from the slides-convert workflow of this
// repository on main. No shared secret is stored anywhere.
// Used only by the GitHub Action .github/workflows/slides-convert.yml, which turns uploaded PowerPoint files
// (pptx / ppt) into a PDF with LibreOffice so the site can show every slide exactly as designed (pictures,
// backgrounds, fonts, layout). The PDF is stored next to the original in the private "materials" bucket
// ("<material id>/preview-….pdf"), so it is readable exactly by those who may read the material.
//
//   { action: 'pending' }                         → slides whose preview is missing or older than the file
//   { action: 'upload', id, src }                 → signed upload URL for the new PDF
//   { action: 'done', id, src, path, pages, size } → file.preview set on the material (old previews removed)
//   { action: 'fail', id, src, error }            → file.previewError set (not retried for this file)
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5.9.6';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const REPO = 'rasulbekmaxammadiyarov-stack/tarixnoma';
const GITHUB = createRemoteJWKSet(new URL('https://token.actions.githubusercontent.com/.well-known/jwks'));
async function fromWorkflow(token: string) {
  try {
    const { payload: p } = await jwtVerify(token, GITHUB, { issuer: 'https://token.actions.githubusercontent.com', audience: 'tarixnoma-slides' });
    return p.repository === REPO && p.ref === 'refs/heads/main'
      && String(p.job_workflow_ref ?? p.workflow_ref ?? '').startsWith(`${REPO}/.github/workflows/slides-convert.yml@`);
  } catch { return false; }
}
const BUCKET = 'materials';
/** raise to convert every deck again (better fonts / LibreOffice); the old preview stays visible meanwhile */
const VERSION = 2;

type FileRef = { key: string; ext: string; store: string; preview?: { src: string; key: string; v?: number }; previewError?: { src: string; v?: number } };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function material(id: string) {
  const { data } = await admin.from('materials').select('id,data').eq('id', id).maybeSingle();
  return data as { id: string; data: { file?: FileRef } } | null;
}
async function setFile(id: string, src: string, patch: (f: FileRef) => FileRef) {
  const m = await material(id);
  const f = m?.data.file;
  if (!m || !f || f.key !== src) return false; // the file was replaced meanwhile: drop this result
  const { error } = await admin.from('materials').update({ data: { ...m.data, file: patch(f) } }).eq('id', id);
  return !error;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const auth = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!auth || !(await fromWorkflow(auth))) return json({ error: 'forbidden' }, 403);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { /* empty */ }
  const id = typeof b.id === 'string' ? b.id : '';
  const src = typeof b.src === 'string' ? b.src : '';

  if (b.action === 'pending') {
    const { data, error } = await admin.from('materials').select('id,data').eq('type', 'slides').limit(500);
    if (error) return json({ error: error.message }, 500);
    const todo = (data ?? []).flatMap((m: { id: string; data: { file?: FileRef } }) => {
      const f = m.data?.file;
      if (!f || f.store !== 'cloud' || !['pptx', 'ppt'].includes(f.ext)) return [];
      if (f.preview?.src === f.key && (f.preview.v ?? 1) >= VERSION) return [];
      if (f.previewError?.src === f.key && (f.previewError.v ?? 1) >= VERSION) return [];
      return [{ id: m.id, src: f.key, ext: f.ext }];
    }).slice(0, 20);
    const out = [];
    for (const t of todo) {
      const { data: s } = await admin.storage.from(BUCKET).createSignedUrl(t.src, 1800);
      if (s?.signedUrl) out.push({ ...t, url: s.signedUrl });
    }
    return json({ items: out });
  }

  if (!/^[\w-]{1,80}$/.test(id) || !src.startsWith(`${id}/`)) return json({ error: 'bad' }, 400);

  if (b.action === 'upload') {
    const m = await material(id);
    if (m?.data.file?.key !== src) return json({ error: 'stale' }, 409);
    const path = `${id}/preview-${Date.now().toString(36)}.pdf`;
    const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !data) return json({ error: error?.message ?? 'upload' }, 500);
    const url = data.signedUrl.startsWith('http') ? data.signedUrl : `${SUPABASE_URL}/storage/v1${data.signedUrl.replace(/^\/storage\/v1/, '')}`;
    return json({ path, url });
  }

  if (b.action === 'done') {
    const path = typeof b.path === 'string' ? b.path : '';
    const pages = Number(b.pages), size = Number(b.size);
    if (!path.startsWith(`${id}/preview-`) || !path.endsWith('.pdf') || !(pages > 0) || !(size > 0)) return json({ error: 'bad' }, 400);
    let old = '';
    const ok = await setFile(id, src, (f) => {
      old = f.preview?.key ?? '';
      const { previewError: _e, ...rest } = f;
      return { ...rest, preview: { key: path, src, pages, size, at: Date.now(), v: VERSION } } as FileRef;
    });
    if (!ok) { await admin.storage.from(BUCKET).remove([path]); return json({ error: 'stale' }, 409); }
    // earlier previews of this material (the previous one, or ones left behind when a file was replaced)
    const { data: list } = await admin.storage.from(BUCKET).list(id, { limit: 100 });
    const stale = (list ?? []).map((o: { name: string }) => `${id}/${o.name}`).filter((k: string) => k !== path && /\/preview-[\w]+\.pdf$/.test(k));
    if (old && old !== path && !stale.includes(old)) stale.push(old);
    if (stale.length) await admin.storage.from(BUCKET).remove(stale);
    return json({ ok: true });
  }

  if (b.action === 'fail') {
    const reason = String(b.error ?? 'convert').slice(0, 200);
    const ok = await setFile(id, src, (f) => ({ ...f, previewError: { src, error: reason, at: Date.now(), v: VERSION } } as FileRef));
    return json({ ok });
  }
  return json({ error: 'unknown' }, 400);
});
