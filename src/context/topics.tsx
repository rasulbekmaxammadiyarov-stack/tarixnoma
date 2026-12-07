import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Book, Grade, TopicEntry } from '@/data/types';
import { builtinTopics, sortTopics, topicsOf, upgradeTopicsUz, validTopics } from '@/data/topicList';
import { remoteTopics } from '@/lib/remoteTopics';
import { useAuth } from '@/auth/AuthContext';
import { debounce, mergeStable, useLiveTable } from '@/lib/liveSync';
import { useI18n } from '@/i18n';
import { useDialog } from './dialog';

/*
 * Managed topic lists ("Mavzular ro‘yxati") per grade and textbook.
 * Local mode: localStorage. Cloud mode: Supabase `topics` (the first admin seeds it from the
 * curriculum; until then everyone sees the shipped list). Only admins change it.
 */
const KEY = 'tarixnoma.topics';
const CLOUD_KEY = 'tarixnoma.cloud.topics';

function read(key: string): TopicEntry[] | null {
  try { return validTopics(JSON.parse(localStorage.getItem(key) ?? 'null')); } catch { return null; }
}
function write(key: string, v: TopicEntry[]) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } }

interface TopicsValue {
  topics: TopicEntry[];
  topicsOf: (grade: Grade, book?: Book) => TopicEntry[];
  byId: (id?: string) => TopicEntry | undefined;
  /** create (no id) or update; returns the saved entry */
  saveTopic: (t: Omit<TopicEntry, 'id' | 'position'> & { id?: string; position?: number }) => TopicEntry;
  moveTopic: (t: TopicEntry, dir: -1 | 1) => void;
  deleteTopic: (t: TopicEntry, linked: number) => Promise<boolean>;
  replaceTopics: (list: TopicEntry[]) => void;
  syncing: boolean;
}
const Ctx = createContext<TopicsValue | null>(null);
export function useTopics() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTopics outside TopicsProvider');
  return v;
}

export function TopicsProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { isAdmin, user } = useAuth();
  const { confirm, toast } = useDialog();
  const cloud = !!remoteTopics;
  const [topics, setTopics] = useState<TopicEntry[]>(() => { const saved = cloud ? read(CLOUD_KEY) : read(KEY); return saved ? upgradeTopicsUz(saved).list : builtinTopics(); });
  const [syncing, setSyncing] = useState(cloud);

  useEffect(() => { write(cloud ? CLOUD_KEY : KEY, topics); }, [topics, cloud]);

  // cloud: load; the first admin seeds an empty table with the shipped lists
  useEffect(() => {
    if (!remoteTopics || !user) return;
    let live = true;
    (async () => {
      try {
        const rows = await remoteTopics.fetchAll();
        if (!live) return;
        if (rows.length) {
          // untouched shipped topics → updated Uzbek alphabet (an admin saves that once for everyone)
          const { list, changed } = upgradeTopicsUz(rows);
          setTopics(list);
          if (isAdmin && changed.length) await remoteTopics.upsert(changed);
        }
        else if (isAdmin) { const seed = builtinTopics(); await remoteTopics.upsert(seed); if (live) setTopics(seed); }
      } catch { if (live) toast(t('remote.loadError'), 'error'); }
      finally { if (live) setSyncing(false); }
    })();
    return () => { live = false; };
  }, [isAdmin, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const push = useCallback((job: () => Promise<unknown>) => {
    if (!remoteTopics) return;
    job().catch(() => toast(t('remote.saveError'), 'error'));
  }, [t, toast]);

  // the latest list, so actions can compute the next state synchronously and push exactly that
  const ref = useRef(topics); ref.current = topics;
  const commit = (next: TopicEntry[]) => { ref.current = next; setTopics(next); };

  // live: any change on public.topics (or a drift seen by the version check) → silent refetch
  const refetch = useMemo(() => debounce(() => {
    remoteTopics?.fetchAll().then((rows) => { if (rows.length) setTopics((old) => { const next = mergeStable(old, upgradeTopicsUz(rows).list); ref.current = next; return next; }); }).catch(() => undefined);
  }), []);
  useLiveTable('topics', cloud && !!user, `${user?.id}-${isAdmin}`, refetch, refetch);

  const saveTopic = useCallback<TopicsValue['saveTopic']>((input) => {
    const list = ref.current;
    const old = input.id ? list.find((x) => x.id === input.id) : undefined;
    const sameGroup = (x: TopicEntry) => x.grade === input.grade && x.book === input.book;
    // moving to another grade / textbook puts it at the end of that list
    const position = old && old.grade === input.grade && old.book === input.book ? old.position
      : Math.max(-1, ...list.filter((x) => sameGroup(x) && x.id !== input.id).map((x) => x.position)) + 1;
    const saved = {
      ...(old ?? {}), ...input, position,
      id: input.id ?? `topic-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      updatedAt: Date.now(),
    } as TopicEntry;
    commit(old ? list.map((x) => (x.id === saved.id ? saved : x)) : [...list, saved]);
    push(() => remoteTopics!.upsert([saved]));
    return saved;
  }, [push]);

  const moveTopic = useCallback((tp: TopicEntry, dir: -1 | 1) => {
    const list = ref.current;
    const group = topicsOf(list, tp.grade, tp.book);
    const i = group.findIndex((x) => x.id === tp.id), j = i + dir;
    if (i < 0 || j < 0 || j >= group.length) return;
    // renumber the whole group so positions stay 0..n-1
    const order = [...group]; [order[i], order[j]] = [order[j], order[i]];
    const changed: TopicEntry[] = [];
    order.forEach((x, k) => { if (x.position !== k) changed.push({ ...x, position: k, updatedAt: Date.now() }); });
    const byId = new Map(changed.map((x) => [x.id, x]));
    commit(list.map((x) => byId.get(x.id) ?? x));
    if (changed.length) push(() => remoteTopics!.upsert(changed));
  }, [push]);

  const deleteTopic = useCallback(async (tp: TopicEntry, linked: number) => {
    const yes = await confirm({ title: t('topics.deleteTitle'), message: t('topics.deleteText'), hint: linked ? t('topics.deleteLinked', { n: linked }) : undefined, confirmLabel: t('common.delete'), danger: true });
    if (!yes) return false;
    // remove it and close the gap in the order
    const rest = ref.current.filter((x) => x.id !== tp.id);
    const shifted = rest.filter((x) => x.grade === tp.grade && x.book === tp.book && x.position > tp.position).map((x) => ({ ...x, position: x.position - 1 }));
    const byId = new Map(shifted.map((x) => [x.id, x]));
    commit(rest.map((x) => byId.get(x.id) ?? x));
    push(async () => { await remoteTopics!.remove(tp.id); if (shifted.length) await remoteTopics!.upsert(shifted); });
    toast(t('topics.deleted'));
    return true;
  }, [confirm, push, t, toast]);

  const replaceTopics = useCallback((list: TopicEntry[]) => {
    commit(sortTopics(list));
    push(() => remoteTopics!.replaceAll(list));
  }, [push]);

  const value = useMemo<TopicsValue>(() => ({
    topics,
    topicsOf: (grade, book) => topicsOf(topics, grade, book),
    byId: (id) => (id ? topics.find((x) => x.id === id) : undefined),
    saveTopic, moveTopic, deleteTopic, replaceTopics, syncing,
  }), [topics, saveTopic, moveTopic, deleteTopic, replaceTopics, syncing]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
