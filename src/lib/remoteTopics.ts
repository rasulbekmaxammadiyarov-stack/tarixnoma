import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { TopicEntry } from '@/data/types';
import { validTopics } from '@/data/topicList';

/* Managed topic lists in Supabase (`public.topics`): approved users read, admins write. */
const row = (t: TopicEntry) => ({ id: t.id, grade: t.grade, book: t.book, position: t.position, data: t, updated_at: new Date().toISOString() });

function make(db: SupabaseClient) { return {
  async fetchAll(): Promise<TopicEntry[]> {
    const { data, error } = await db.from('topics').select('data').order('grade').order('position').limit(5000);
    if (error) throw error;
    return validTopics((data as { data: unknown }[]).map((x) => x.data)) ?? [];
  },
  async upsert(list: TopicEntry[]) {
    for (let i = 0; i < list.length; i += 100) {
      const { error } = await db.from('topics').upsert(list.slice(i, i + 100).map(row));
      if (error) throw error;
    }
  },
  async remove(id: string) {
    const { error } = await db.from('topics').delete().eq('id', id);
    if (error) throw error;
  },
  async replaceAll(list: TopicEntry[]) {
    const keep = new Set(list.map((t) => t.id));
    const { data, error } = await db.from('topics').select('id');
    if (error) throw error;
    const stale = (data as { id: string }[]).map((x) => x.id).filter((id) => !keep.has(id));
    if (stale.length) { const { error: e } = await db.from('topics').delete().in('id', stale); if (e) throw e; }
    await this.upsert(list);
  },
}; }

export const remoteTopics = supabase ? make(supabase) : null;
