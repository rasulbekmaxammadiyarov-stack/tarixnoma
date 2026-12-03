import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Resource } from '@/data/types';

/*
 * Curriculum database in Supabase (`public.materials`). Every approved user reads it
 * (RLS hides PRO rows from free users while paid mode is on); only admins can write.
 */
const CHUNK = 40;
const row = (r: Resource) => ({ id: r.id, grade: r.grade, type: r.type, tier: r.tier ?? 'free', data: r, updated_at: new Date().toISOString() });

function make(db: SupabaseClient) { return {
  async fetchAll(): Promise<Resource[]> {
    const out: Resource[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from('materials').select('data').order('id').range(from, from + 999);
      if (error) throw error;
      out.push(...(data as { data: Resource }[]).map((x) => x.data));
      if (data.length < 1000) break;
    }
    return out;
  },
  async upsert(list: Resource[]) {
    for (let i = 0; i < list.length; i += CHUNK) {
      const { error } = await db.from('materials').upsert(list.slice(i, i + CHUNK).map(row));
      if (error) throw error;
    }
  },
  async removeMany(ids: string[]) {
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await db.from('materials').delete().in('id', ids.slice(i, i + 100));
      if (error) throw error;
    }
  },
  async remove(id: string) {
    const { error } = await db.from('materials').delete().eq('id', id);
    if (error) throw error;
  },
  /** Make the cloud table exactly equal to `list` (import). */
  async replaceAll(list: Resource[]) {
    const keep = new Set(list.map((r) => r.id));
    const { data, error } = await db.from('materials').select('id');
    if (error) throw error;
    const stale = (data as { id: string }[]).map((x) => x.id).filter((id) => !keep.has(id));
    for (let i = 0; i < stale.length; i += 100) {
      const { error: e } = await db.from('materials').delete().in('id', stale.slice(i, i + 100));
      if (e) throw e;
    }
    await this.upsert(list);
  },
}; }

export const remoteMaterials = supabase ? make(supabase) : null;
