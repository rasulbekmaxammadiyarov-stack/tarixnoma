import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { overlayUz, uzLatinDeep, uzStrings } from '@/lib/uzLatin';
import { builtinResources, isV3Game, isV4Game, normalize } from '@/data/resources';
import { GRADES, RESOURCE_TYPES, type ClassGroup, type Grade, type LessonPack, type Resource, type RosterSnapshot, type ScoreEntry, type TopicEntry, type Scoreboard } from '@/data/types';
import { debounce, mergeStable, useLiveTable } from '@/lib/liveSync';
import { visibleIn } from '@/lib/langFilter';
import { useI18n } from '@/i18n';
import { useDialog } from './dialog';
import { useAuth } from '@/auth/AuthContext';
import { remoteMaterials } from '@/lib/remoteMaterials';
import { deleteFile } from '@/lib/files';
import { useTopics } from './topics';
import { validTopics } from '@/data/topicList';

/*
 * Local database. On first visit every built-in template material is copied into
 * localStorage together with the teacher's own materials, so all of them can be
 * edited or deleted. "Reset to defaults" restores the shipped templates.
 */
const DB_KEY = 'tarixnoma.db.v2';
const BM_KEY = 'tarixnoma.bookmarks';
const LEGACY_CUSTOM_KEY = 'tarixnoma.custom';
const CLASSES_KEY = 'tarixnoma.classes';
const PACKS_KEY = 'tarixnoma.packs';
const SCORE_KEY = 'tarixnoma.score';
const EXPORT_KEY = 'tarixnoma.lastExport';
const ARCHIVE_KEY = 'tarixnoma.rosterArchive';
/** cloud mode: last copy of the Supabase curriculum (never mixed with local defaults) */
export const CLOUD_CACHE_KEY = 'tarixnoma.cloud.cache';
const ARCHIVE_MAX = 60;
const DB_VERSION = 7;
const builtinCount = builtinResources().length;

interface DbFile { app: 'tarixnoma'; version: number; savedAt: number; resources: Resource[]; bookmarks?: string[]; classes?: ClassGroup[]; packs?: LessonPack[]; rosterArchive?: RosterSnapshot[]; topics?: TopicEntry[] }

function readJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeJSON(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

function loadInitial(): Resource[] {
  const db = readJSON<DbFile>(DB_KEY);
  if (db && Array.isArray(db.resources)) return migrate(db.resources, db.version);
  // first visit (or upgrade from v1): seed templates + migrate earlier custom materials
  const legacy = readJSON<Resource[]>(LEGACY_CUSTOM_KEY) ?? [];
  return [...legacy.map((r) => ({ ...r, custom: true })), ...builtinResources()];
}

/**
 * Lesson plans and slides are uploaded files now (Word / PowerPoint). The old in-site samples — built-in
 * lesson plans and slide decks without a file — are removed; materials somebody created stay.
 */
export const isOldSample = (r: Resource) => (r.type === 'lesson' || r.type === 'slides') && !!r.builtin && !r.file;

/** Bring an older saved database up to date without touching the teacher's edits. */
function migrate(list: Resource[], version = 2): Resource[] {
  if (version >= DB_VERSION) return list;
  // v7: built-in lesson / slide samples go (files only from now on)
  if (version < 7) list = list.filter((r) => !isOldSample(r));
  // v5/v6: untouched built-in materials get the Uzbek texts in the updated alphabet (v6: ng kept as ng)
  if (version < 6) list = upgradeUz(list).list;
  const have = new Set(list.map((r) => r.id));
  // v3: the four projector games; v4: 24 new game types per grade
  // (only added, never overwriting existing records)
  const added = builtinResources().filter((r) => !have.has(r.id) && ((version < 3 && isV3Game(r.id)) || (version < 4 && isV4Game(r.id))));
  return [...list, ...added];
}

/** Built-in materials nobody edited → Uzbek in the updated alphabet; teachers' own text is never changed. */
function upgradeUz(list: Resource[]): { list: Resource[]; changed: Resource[] } {
  const changed: Resource[] = [];
  let fresh: Map<string, Resource> | null = null;
  const loose = (v: unknown) => normalize(uzStrings(v).join('\u0001'));
  const out = list.map((r) => {
    if (!r.builtin || r.edited || r.custom) return r;
    let next = uzLatinDeep(r);
    if (JSON.stringify(next) === JSON.stringify(r)) return r;
    // same text as the shipped one apart from the spelling → take the shipped Uzbek exactly
    fresh ??= new Map(builtinResources().map((x) => [x.id, x]));
    const f = fresh.get(r.id);
    if (f && loose(r) === loose(f)) next = overlayUz(r, f) ?? next;
    if (JSON.stringify(next) === JSON.stringify(r)) return r;
    changed.push(next);
    return next;
  });
  return { list: changed.length ? out : list, changed };
}

/** Validate imported class lists. */
function validClasses(data: unknown): ClassGroup[] | null {
  if (!Array.isArray(data)) return null;
  return data
    .filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string' && GRADES.includes(c.grade) && Array.isArray(c.students))
    .map((c) => ({
      id: c.id, name: c.name, grade: c.grade,
      students: c.students.filter((x: { id?: unknown; name?: unknown }) => typeof x?.id === 'string' && typeof x?.name === 'string'),
      called: Array.isArray(c.called) ? c.called.filter((x: unknown) => typeof x === 'string') : [],
      history: Array.isArray(c.history) ? c.history.filter((h: { at?: unknown; names?: unknown }) => typeof h?.at === 'number' && Array.isArray(h?.names)).slice(0, 30) : [],
    }));
}

function validPacks(data: unknown): LessonPack[] | null {
  if (!Array.isArray(data)) return null;
  return data
    .filter((p) => p && typeof p.id === 'string' && typeof p.title === 'string' && GRADES.includes(p.grade) && Array.isArray(p.items))
    .map((p) => ({ ...p, items: p.items.filter((x: unknown) => typeof x === 'string'), createdAt: p.createdAt ?? Date.now(), updatedAt: p.updatedAt ?? Date.now() }));
}

function validArchive(data: unknown): RosterSnapshot[] | null {
  if (!Array.isArray(data)) return null;
  return data.filter((a) => a && typeof a.id === 'string' && Array.isArray(a.students) && GRADES.includes(a.grade))
    .map((a) => ({ ...a, students: a.students.filter((x: unknown) => typeof x === 'string'), label: String(a.label ?? ''), groupName: String(a.groupName ?? '') }))
    .slice(0, ARCHIVE_MAX);
}

const SCORE_DEFAULT: Scoreboard = { open: false, collapsed: false, title: '', entries: [] };

/** Light validation for imported files: keeps only records that look like materials. */
export function validResources(data: unknown): Resource[] | null {
  const list = Array.isArray(data) ? data : data && typeof data === 'object' && Array.isArray((data as DbFile).resources) ? (data as DbFile).resources : null;
  if (!list) return null;
  const version = data && typeof data === 'object' && !Array.isArray(data) ? (data as DbFile).version : 2;
  const ok = list.filter((r): r is Resource =>
    !!r && typeof r === 'object' && typeof r.id === 'string' && RESOURCE_TYPES.includes(r.type) &&
    GRADES.includes(r.grade) && !!r.title && typeof r.title.uz === 'string');
  return migrate(ok.map((r) => ({
    ...r,
    track: r.track ?? 'general',
    description: r.description ?? { uz: '', kaa: '' },
    tags: Array.isArray(r.tags) ? r.tags : [],
  })), version);
}

export type EditTarget = { mode: 'new'; defaults?: Partial<Resource> } | { mode: 'edit'; resource: Resource };

interface StoreValue {
  resources: Resource[];
  /** materials of the site language only (strict: no other language instead) */
  visible: Resource[];
  bookmarks: string[];
  isBookmarked: (id: string) => boolean;
  toggleBookmark: (id: string) => void;
  clearBookmarks: () => void;
  saveResource: (r: Resource) => void;
  /** re-read one material from the cloud (no write); true when it changed */
  refreshResource: (id: string) => Promise<boolean>;
  requestDelete: (r: Resource) => Promise<boolean>;
  requestReset: () => Promise<void>;
  exportDb: () => void;
  importDb: (file: File) => Promise<void>;
  /** currently opened resource (viewer modal) */
  active: Resource | null;
  open: (r: Resource | null) => void;
  editing: EditTarget | null;
  startEdit: (r: Resource) => void;
  startNew: (defaults?: Partial<Resource>) => void;
  closeEditor: () => void;
  /* class rosters & random draw */
  classes: ClassGroup[];
  saveClass: (c: ClassGroup) => void;
  deleteClass: (id: string) => void;
  /** open the draw window, optionally for a grade */
  draw: { grade?: Grade } | null;
  openDraw: (grade?: Grade) => void;
  closeDraw: () => void;
  /* saved rosters archive */
  rosterArchive: RosterSnapshot[];
  /** store a copy of a class list; returns the snapshot (null when the list is empty) */
  archiveRoster: (c: ClassGroup, reason: RosterSnapshot['reason'], label?: string) => RosterSnapshot | null;
  deleteSnapshot: (id: string) => void;
  /* lesson packs */
  packs: LessonPack[];
  savePack: (p: LessonPack) => void;
  requestDeletePack: (p: LessonPack) => Promise<void>;
  packRun: { packId: string; index: number } | null;
  startPack: (packId: string, index?: number) => void;
  stopPack: () => void;
  packDialog: { resourceId?: string; packId?: string; mode: 'add' | 'edit' | 'new' } | null;
  setPackDialog: (v: StoreValue['packDialog']) => void;
  /* scoreboard */
  score: Scoreboard;
  setScore: (fn: (s: Scoreboard) => Scoreboard) => void;
  openScore: (names?: string[]) => void;
  /* persistence status */
  lastSaved: number | null;
  lastExport: number | null;
  /** true when there are teacher changes newer than the last export */
  needsBackup: boolean;
  /** Supabase materials sync state */
  cloud: 'local' | 'loading' | 'synced' | 'error';
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { t, lang } = useI18n();
  const { confirm, toast } = useDialog();
  const { isAdmin, sub, user } = useAuth();
  const hasPro = sub.pro;
  const { topics, replaceTopics } = useTopics();
  const [resources, setResources] = useState<Resource[]>(() => (remoteMaterials ? upgradeUz((readJSON<Resource[]>(CLOUD_CACHE_KEY) ?? []).filter((r) => !isOldSample(r))).list : loadInitial()));
  /** 'local' (no cloud), 'loading', 'synced' or 'error' — state of the Supabase materials table */
  const [cloud, setCloud] = useState<'local' | 'loading' | 'synced' | 'error'>(remoteMaterials ? 'loading' : 'local');
  /** run a cloud write; failures are reported (RLS refuses writes from non-admins) */
  const pushCloud = useCallback((job: () => Promise<void>) => {
    if (!remoteMaterials) return;
    job().then(() => setCloud('synced')).catch(() => { setCloud('error'); toast(t('remote.saveError'), 'error'); });
  }, [t, toast]);

  // Cloud is the source of truth: load the curriculum; the first admin seeds an empty table.
  useEffect(() => {
    if (!remoteMaterials) return;
    let cancelled = false;
    (async () => {
      try {
        let rows = await remoteMaterials.fetchAll();
        if (cancelled) return;
        // without Pro the PRO rows are hidden by the database: show their names as locked cards
        if (!isAdmin) {
          const have = new Set(rows.map((r) => r.id));
          rows = [...rows, ...(await remoteMaterials.catalog()).filter((r) => !have.has(r.id))];
          if (cancelled) return;
        }
        if (rows.length) {
          // v4 games: the first admin login after the update adds them (once — never re-adds deleted ones)
          if (isAdmin && !rows.some((r) => isV4Game(r.id))) {
            const add = builtinResources().filter((r) => isV4Game(r.id));
            const up = upgradeUz(rows);
            await remoteMaterials.upsert([...up.changed, ...add]);
            if (cancelled) return;
            setResources([...up.list, ...add]); setCloud('synced'); toast(t('remote.seeded', { n: add.length }));
            return;
          }
          // old built-in lesson / slide samples: hidden for everyone, the first admin visit deletes them
          const old = rows.filter(isOldSample);
          if (old.length) {
            rows = rows.filter((r) => !isOldSample(r));
            if (isAdmin) await remoteMaterials.removeMany(old.map((r) => r.id));
            if (cancelled) return;
          }
          // untouched built-ins → updated Uzbek alphabet; the first admin visit saves it for everyone
          const up = upgradeUz(rows);
          if (isAdmin && up.changed.length) await remoteMaterials.upsert(up.changed);
          if (cancelled) return;
          setResources(up.list); setCloud('synced'); return;
        }
        if (isAdmin) {
          const seed = builtinResources();
          await remoteMaterials.upsert(seed);
          if (!cancelled) { setResources(seed); setCloud('synced'); toast(t('remote.seeded', { n: seed.length })); }
        } else setCloud('synced');
      } catch { if (!cancelled) { setCloud('error'); toast(t('remote.loadError'), 'error'); } }
    })();
    return () => { cancelled = true; };
  }, [isAdmin, hasPro]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live updates: apply each realtime change in place; refetch silently when data may have drifted.
  // `active` (the opened slide / video / test) is never touched, so an open viewer stays open.
  const silentRefetch = useMemo(() => debounce(() => {
    if (!remoteMaterials) return;
    (async () => {
      let rows = await remoteMaterials.fetchAll();
      if (!isAdmin) { const have = new Set(rows.map((r) => r.id)); rows = [...rows, ...(await remoteMaterials.catalog()).filter((r) => !have.has(r.id))]; }
      const list = upgradeUz(rows.filter((r) => !isOldSample(r))).list;
      setResources((old) => mergeStable(old, list));
    })().catch(() => undefined);
  }), [isAdmin, hasPro]); // eslint-disable-line react-hooks/exhaustive-deps
  useLiveTable('materials', !!remoteMaterials && !!user, `${user?.id}-${isAdmin}-${hasPro}`, (p) => {
    if (p.eventType === 'DELETE') {
      const id = (p.old as { id?: unknown }).id;
      if (typeof id === 'string') setResources((l) => (l.some((x) => x.id === id) ? l.filter((x) => x.id !== id) : l));
      else silentRefetch();
      return;
    }
    const data = (p.new as { data?: Resource }).data;
    if (!data || typeof data.id !== 'string') { silentRefetch(); return; }
    const r = upgradeUz([data]).list[0];
    setResources((l) => {
      if (isOldSample(r)) return l.some((x) => x.id === r.id) ? l.filter((x) => x.id !== r.id) : l;
      const i = l.findIndex((x) => x.id === r.id);
      if (i < 0) return [...l, r];
      if (JSON.stringify(l[i]) === JSON.stringify(r)) return l;
      const next = l.slice(); next[i] = r; return next; // replaces a locked stub too
    });
  }, silentRefetch);
  const [bookmarks, setBookmarks] = useState<string[]>(() => readJSON<string[]>(BM_KEY) ?? []);
  const [active, setActive] = useState<Resource | null>(null);
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [classes, setClasses] = useState<ClassGroup[]>(() => validClasses(readJSON(CLASSES_KEY)) ?? []);
  const [draw, setDraw] = useState<{ grade?: Grade } | null>(null);
  const [packs, setPacks] = useState<LessonPack[]>(() => validPacks(readJSON(PACKS_KEY)) ?? []);
  const [rosterArchive, setRosterArchive] = useState<RosterSnapshot[]>(() => validArchive(readJSON(ARCHIVE_KEY)) ?? []);
  const [packRun, setPackRun] = useState<{ packId: string; index: number } | null>(null);
  const [packDialog, setPackDialog] = useState<StoreValue['packDialog']>(null);
  const [score, setScoreState] = useState<Scoreboard>(() => ({ ...SCORE_DEFAULT, ...(readJSON<Scoreboard>(SCORE_KEY) ?? {}), open: false, min: false }));
  const [lastSaved, setLastSaved] = useState<number | null>(() => readJSON<DbFile>(DB_KEY)?.savedAt ?? null);
  const [lastExport, setLastExport] = useState<number | null>(() => readJSON<number>(EXPORT_KEY));
  const [changedAt, setChangedAt] = useState<number>(() => readJSON<DbFile>(DB_KEY)?.savedAt ?? 0);
  const warned = useRef(false);
  const firstRun = useRef(true);
  const stamp = () => { const now = Date.now(); setLastSaved(now); if (!firstRun.current) setChangedAt(now); };
  useEffect(() => { if (writeJSON(CLASSES_KEY, classes)) stamp(); }, [classes]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (writeJSON(PACKS_KEY, packs)) stamp(); }, [packs]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { writeJSON(SCORE_KEY, score); }, [score]);
  useEffect(() => { if (writeJSON(ARCHIVE_KEY, rosterArchive)) stamp(); }, [rosterArchive]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = setTimeout(() => { firstRun.current = false; }, 0); return () => clearTimeout(id); }, []);

  useEffect(() => {
    const ok = remoteMaterials
      ? writeJSON(CLOUD_CACHE_KEY, resources)
      : writeJSON(DB_KEY, { app: 'tarixnoma', version: DB_VERSION, savedAt: Date.now(), resources } satisfies DbFile);
    if (ok) { stamp(); try { localStorage.removeItem(LEGACY_CUSTOM_KEY); } catch { /* ignore */ } }
    if (!ok && !warned.current) { warned.current = true; toast(t('data.storageFull'), 'error'); }
  }, [resources, toast, t]);
  useEffect(() => { if (writeJSON(BM_KEY, bookmarks)) stamp(); }, [bookmarks]); // eslint-disable-line react-hooks/exhaustive-deps

  const bmSet = useMemo(() => new Set(bookmarks), [bookmarks]);
  const toggleBookmark = useCallback((id: string) => setBookmarks((b) => (b.includes(id) ? b.filter((x) => x !== id) : [id, ...b])), []);

  const refreshResource = useCallback(async (id: string) => {
    const fresh = await remoteMaterials?.fetchOne(id).catch(() => null);
    if (!fresh) return false;
    let changed = false;
    setResources((list) => list.map((x) => { if (x.id !== id) return x; changed = JSON.stringify(x) !== JSON.stringify(fresh); return changed ? fresh : x; }));
    setActive((a) => (a?.id === id && JSON.stringify(a) !== JSON.stringify(fresh) ? fresh : a));
    return changed;
  }, []);
  const saveResource = useCallback((r: Resource) => {
    setResources((list) => {
      const i = list.findIndex((x) => x.id === r.id);
      if (i < 0) return [r, ...list];
      const next = [...list];
      next[i] = r;
      return next;
    });
    setActive((a) => (a && a.id === r.id ? r : a));
    pushCloud(() => remoteMaterials!.upsert([r]));
  }, [pushCloud]);

  const requestDelete = useCallback(async (r: Resource) => {
    const yes = await confirm({
      title: t('confirm.deleteTitle'), message: t('confirm.deleteText'),
      hint: `«${r.title.uz}» — ${r.builtin ? t('confirm.deleteHintBuiltin') : t('confirm.deleteHint')}`,
      confirmLabel: t('common.delete'), danger: true,
    });
    if (!yes) return false;
    setResources((list) => list.filter((x) => x.id !== r.id));
    setBookmarks((b) => b.filter((x) => x !== r.id));
    // keep lesson packs consistent: drop the deleted material from every pack
    setPacks((ps) => ps.some((p) => p.items.includes(r.id)) ? ps.map((p) => ({ ...p, items: p.items.filter((x) => x !== r.id) })) : ps);
    setActive((a) => (a?.id === r.id ? null : a));
    pushCloud(() => remoteMaterials!.remove(r.id));
    // the uploaded file goes with the material
    if (r.file) void deleteFile(r.file);
    toast(t('data.deleted'));
    return true;
  }, [confirm, t, toast, pushCloud]);

  const requestReset = useCallback(async () => {
    const yes = await confirm({ title: t('data.reset'), message: t('confirm.resetText'), hint: t('confirm.resetHint'), confirmLabel: t('data.resetShort') });
    if (!yes) return;
    const fresh = builtinResources();
    setResources((list) => [...list.filter((x) => !x.builtin), ...fresh]);
    setActive(null);
    pushCloud(() => remoteMaterials!.upsert(fresh));
    toast(t('data.resetDone'));
  }, [confirm, t, toast, pushCloud]);

  const exportDb = useCallback(() => {
    const data: DbFile = { app: 'tarixnoma', version: DB_VERSION, savedAt: Date.now(), resources, bookmarks, classes, packs, rosterArchive, topics };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tarixnoma-baza-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    const now = Date.now();
    writeJSON(EXPORT_KEY, now); setLastExport(now);
    toast(t('data.exported'));
  }, [resources, bookmarks, classes, packs, rosterArchive, topics, t, toast]);

  const importDb = useCallback(async (file: File) => {
    let parsed: unknown;
    try { parsed = JSON.parse(await file.text()); } catch { toast(t('data.importError'), 'error'); return; }
    const list = validResources(parsed);
    if (!list || list.length === 0) { toast(t('data.importError'), 'error'); return; }
    const yes = await confirm({ title: t('data.import'), message: t('confirm.importText', { n: list.length }), hint: t('confirm.importHint'), confirmLabel: t('data.importShort') });
    if (!yes) return;
    const ids = new Set(list.map((r) => r.id));
    setResources(list);
    pushCloud(() => remoteMaterials!.replaceAll(list));
    const bm = (parsed as DbFile).bookmarks;
    setBookmarks(Array.isArray(bm) ? bm.filter((x) => ids.has(x)) : (b) => b.filter((x) => ids.has(x)));
    const cls = validClasses((parsed as DbFile).classes);
    if (cls) setClasses(cls);
    const pk = validPacks((parsed as DbFile).packs);
    if (pk) setPacks(pk);
    const ar = validArchive((parsed as DbFile).rosterArchive);
    if (ar) setRosterArchive(ar);
    const tp = validTopics((parsed as DbFile).topics);
    if (tp && tp.length) replaceTopics(tp);
    setPackRun(null);
    setActive(null);
    toast(t('data.imported', { n: list.length }));
  }, [confirm, t, toast, pushCloud, replaceTopics]);

  const visible = useMemo(() => resources.filter((r) => visibleIn(r, lang)), [resources, lang]);
  const value: StoreValue = {
    resources, visible, bookmarks,
    isBookmarked: (id) => bmSet.has(id),
    toggleBookmark,
    clearBookmarks: () => setBookmarks([]),
    saveResource, refreshResource, requestDelete, requestReset, exportDb, importDb,
    active, open: setActive,
    editing,
    startEdit: (r) => { setActive(null); setEditing({ mode: 'edit', resource: r }); },
    startNew: (defaults) => setEditing({ mode: 'new', defaults }),
    closeEditor: () => setEditing(null),
    classes,
    saveClass: (c) => setClasses((list) => (list.some((x) => x.id === c.id) ? list.map((x) => (x.id === c.id ? c : x)) : [...list, c])),
    deleteClass: (id) => setClasses((list) => list.filter((x) => x.id !== id)),
    draw,
    openDraw: (grade) => setDraw({ grade }),
    closeDraw: () => setDraw(null),
    rosterArchive,
    archiveRoster: (c, reason, label) => {
      const names = c.students.map((x) => x.name.trim()).filter(Boolean);
      if (!names.length) return null;
      const snap: RosterSnapshot = { id: `arc-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, label: label?.trim() || c.name, grade: c.grade, groupName: c.name, students: names, savedAt: Date.now(), reason };
      setRosterArchive((a) => [snap, ...a].slice(0, ARCHIVE_MAX));
      return snap;
    },
    deleteSnapshot: (id) => setRosterArchive((a) => a.filter((x) => x.id !== id)),
    packs,
    savePack: (p) => setPacks((list) => (list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [p, ...list])),
    requestDeletePack: async (p) => {
      if (!(await confirm({ title: t('packs.deleteTitle'), message: t('packs.deleteText', { name: p.title }), hint: t('packs.deleteHint'), confirmLabel: t('common.delete'), danger: true }))) return;
      setPacks((list) => list.filter((x) => x.id !== p.id));
      setPackRun((r) => (r?.packId === p.id ? null : r));
      toast(t('packs.deleted'));
    },
    packRun,
    startPack: (packId, index = 0) => {
      setPacks((list) => list.map((x) => (x.id === packId ? { ...x, lastUsed: Date.now() } : x)));
      setPackRun({ packId, index });
    },
    stopPack: () => { setPackRun(null); setActive(null); },
    packDialog, setPackDialog,
    score,
    setScore: (fn) => setScoreState(fn),
    openScore: (names) => setScoreState((s) => {
      const have = new Set(s.entries.map((e) => e.name));
      const added: ScoreEntry[] = (names ?? []).filter((n) => !have.has(n)).map((n) => ({ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: n, score: 0 }));
      return { ...s, open: true, collapsed: false, min: false, entries: [...s.entries, ...added] };
    }),
    lastSaved, lastExport, cloud,
    // cloud mode: Supabase holds the data — no local backup reminder
    needsBackup: !remoteMaterials && changedAt > (lastExport ?? 0) && (resources.some((r) => r.custom || r.edited) || packs.length > 0 || classes.length > 0 || resources.length < builtinCount),
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
