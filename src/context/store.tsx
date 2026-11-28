import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { builtinResources, isV3Game } from '@/data/resources';
import { GRADES, RESOURCE_TYPES, type ClassGroup, type Grade, type Resource } from '@/data/types';
import { useI18n } from '@/i18n';
import { useDialog } from './dialog';

/*
 * Local database. On first visit every built-in template material is copied into
 * localStorage together with the teacher's own materials, so all of them can be
 * edited or deleted. "Reset to defaults" restores the shipped templates.
 */
const DB_KEY = 'tarixnoma.db.v2';
const BM_KEY = 'tarixnoma.bookmarks';
const LEGACY_CUSTOM_KEY = 'tarixnoma.custom';
const CLASSES_KEY = 'tarixnoma.classes';
const DB_VERSION = 3;

interface DbFile { app: 'tarixnoma'; version: number; savedAt: number; resources: Resource[]; bookmarks?: string[]; classes?: ClassGroup[] }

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

/** Bring an older saved database up to date without touching the teacher's edits. */
function migrate(list: Resource[], version = 2): Resource[] {
  if (version >= DB_VERSION) return list;
  const have = new Set(list.map((r) => r.id));
  // v3: the four projector games (only added, never overwriting existing records)
  const added = builtinResources().filter((r) => isV3Game(r.id) && !have.has(r.id));
  return [...list, ...added];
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
    }));
}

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
  bookmarks: string[];
  isBookmarked: (id: string) => boolean;
  toggleBookmark: (id: string) => void;
  clearBookmarks: () => void;
  saveResource: (r: Resource) => void;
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
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { confirm, toast } = useDialog();
  const [resources, setResources] = useState<Resource[]>(loadInitial);
  const [bookmarks, setBookmarks] = useState<string[]>(() => readJSON<string[]>(BM_KEY) ?? []);
  const [active, setActive] = useState<Resource | null>(null);
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [classes, setClasses] = useState<ClassGroup[]>(() => validClasses(readJSON(CLASSES_KEY)) ?? []);
  const [draw, setDraw] = useState<{ grade?: Grade } | null>(null);
  const warned = useRef(false);
  useEffect(() => { writeJSON(CLASSES_KEY, classes); }, [classes]);

  useEffect(() => {
    const ok = writeJSON(DB_KEY, { app: 'tarixnoma', version: DB_VERSION, savedAt: Date.now(), resources } satisfies DbFile);
    if (ok) { try { localStorage.removeItem(LEGACY_CUSTOM_KEY); } catch { /* ignore */ } }
    if (!ok && !warned.current) { warned.current = true; toast(t('data.storageFull'), 'error'); }
  }, [resources, toast, t]);
  useEffect(() => { writeJSON(BM_KEY, bookmarks); }, [bookmarks]);

  const bmSet = useMemo(() => new Set(bookmarks), [bookmarks]);
  const toggleBookmark = useCallback((id: string) => setBookmarks((b) => (b.includes(id) ? b.filter((x) => x !== id) : [id, ...b])), []);

  const saveResource = useCallback((r: Resource) => {
    setResources((list) => {
      const i = list.findIndex((x) => x.id === r.id);
      if (i < 0) return [r, ...list];
      const next = [...list];
      next[i] = r;
      return next;
    });
    setActive((a) => (a && a.id === r.id ? r : a));
  }, []);

  const requestDelete = useCallback(async (r: Resource) => {
    const yes = await confirm({
      title: t('confirm.deleteTitle'), message: t('confirm.deleteText'),
      hint: `«${r.title.uz}» — ${r.builtin ? t('confirm.deleteHintBuiltin') : t('confirm.deleteHint')}`,
      confirmLabel: t('common.delete'), danger: true,
    });
    if (!yes) return false;
    setResources((list) => list.filter((x) => x.id !== r.id));
    setBookmarks((b) => b.filter((x) => x !== r.id));
    setActive((a) => (a?.id === r.id ? null : a));
    toast(t('data.deleted'));
    return true;
  }, [confirm, t, toast]);

  const requestReset = useCallback(async () => {
    const yes = await confirm({ title: t('data.reset'), message: t('confirm.resetText'), hint: t('confirm.resetHint'), confirmLabel: t('data.resetShort') });
    if (!yes) return;
    setResources((list) => [...list.filter((x) => !x.builtin), ...builtinResources()]);
    setActive(null);
    toast(t('data.resetDone'));
  }, [confirm, t, toast]);

  const exportDb = useCallback(() => {
    const data: DbFile = { app: 'tarixnoma', version: DB_VERSION, savedAt: Date.now(), resources, bookmarks, classes };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tarixnoma-baza-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(t('data.exported'));
  }, [resources, bookmarks, classes, t, toast]);

  const importDb = useCallback(async (file: File) => {
    let parsed: unknown;
    try { parsed = JSON.parse(await file.text()); } catch { toast(t('data.importError'), 'error'); return; }
    const list = validResources(parsed);
    if (!list || list.length === 0) { toast(t('data.importError'), 'error'); return; }
    const yes = await confirm({ title: t('data.import'), message: t('confirm.importText', { n: list.length }), hint: t('confirm.importHint'), confirmLabel: t('data.importShort') });
    if (!yes) return;
    const ids = new Set(list.map((r) => r.id));
    setResources(list);
    const bm = (parsed as DbFile).bookmarks;
    setBookmarks(Array.isArray(bm) ? bm.filter((x) => ids.has(x)) : (b) => b.filter((x) => ids.has(x)));
    const cls = validClasses((parsed as DbFile).classes);
    if (cls) setClasses(cls);
    setActive(null);
    toast(t('data.imported', { n: list.length }));
  }, [confirm, t, toast]);

  const value: StoreValue = {
    resources, bookmarks,
    isBookmarked: (id) => bmSet.has(id),
    toggleBookmark,
    clearBookmarks: () => setBookmarks([]),
    saveResource, requestDelete, requestReset, exportDb, importDb,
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
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
