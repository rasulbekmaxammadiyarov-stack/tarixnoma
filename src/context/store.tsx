import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BUILTIN_RESOURCES } from '@/data/resources';
import type { Resource } from '@/data/types';

const BM_KEY = 'tarixnoma.bookmarks';
const CUSTOM_KEY = 'tarixnoma.custom';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}

interface StoreValue {
  resources: Resource[];
  custom: Resource[];
  bookmarks: string[];
  isBookmarked: (id: string) => boolean;
  toggleBookmark: (id: string) => void;
  clearBookmarks: () => void;
  addCustom: (r: Resource) => void;
  removeCustom: (id: string) => void;
  /** Currently opened resource (viewer modal) */
  active: Resource | null;
  open: (r: Resource | null) => void;
  uploadOpen: boolean;
  setUploadOpen: (v: boolean) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [bookmarks, setBookmarks] = useState<string[]>(() => read(BM_KEY, []));
  const [custom, setCustom] = useState<Resource[]>(() => read(CUSTOM_KEY, []));
  const [active, setActive] = useState<Resource | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  useEffect(() => write(BM_KEY, bookmarks), [bookmarks]);
  useEffect(() => write(CUSTOM_KEY, custom), [custom]);

  const resources = useMemo(() => [...custom, ...BUILTIN_RESOURCES], [custom]);
  const bmSet = useMemo(() => new Set(bookmarks), [bookmarks]);

  const toggleBookmark = useCallback((id: string) => {
    setBookmarks((b) => (b.includes(id) ? b.filter((x) => x !== id) : [id, ...b]));
  }, []);

  const value: StoreValue = {
    resources,
    custom,
    bookmarks,
    isBookmarked: (id) => bmSet.has(id),
    toggleBookmark,
    clearBookmarks: () => setBookmarks([]),
    addCustom: (r) => setCustom((c) => [r, ...c]),
    removeCustom: (id) => {
      setCustom((c) => c.filter((x) => x.id !== id));
      setBookmarks((b) => b.filter((x) => x !== id));
    },
    active,
    open: setActive,
    uploadOpen,
    setUploadOpen,
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
