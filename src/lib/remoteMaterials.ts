import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Resource } from '@/data/types';

/*
 * Curriculum database in Supabase (`public.materials`). Every approved user reads it
 * (RLS hides PRO rows from free users while paid mode is on); only admins can write.
 */
const CHUNK = 40;
// every material is PRO unless an admin marks it free (a sample)
const row = (r: Resource) => ({ id: r.id, grade: r.grade, type: r.type, tier: r.tier === 'free' ? 'free' : 'pro', data: r, updated_at: new Date().toISOString() });
const L3 = (v: unknown) => { const o = (v ?? {}) as Record<string, unknown>; return { uz: String(o.uz ?? ''), kaa: String(o.kaa ?? ''), ...(o.ru ? { ru: String(o.ru) } : {}) }; };
/** a locked card: the name of a PRO material without its content (material_catalog() for users without Pro) */
export function lockedStub(m: Record<string, unknown>): Resource | null {
  const grade = Number(m.grade);
  if (typeof m.id !== 'string' || !(grade >= 5 && grade <= 11) || typeof m.type !== 'string') return null;
  return {
    id: m.id, type: m.type as Resource['type'], grade: grade as Resource['grade'], track: (m.track ?? 'uzbekistan') as Resource['track'],
    ...(typeof m.topicId === 'string' ? { topicId: m.topicId } : {}),
    title: L3(m.title) as Resource['title'], description: L3(m.description) as Resource['description'], tags: [],
    ...(m.era ? { era: L3(m.era) as Resource['era'] } : {}),
    ...(typeof m.game === 'string' ? { game: m.game as Resource['game'] } : {}),
    ...(typeof m.lang === 'string' ? { lang: m.lang as Resource['lang'] } : {}),
    ...(m.builtin ? { builtin: true } : {}),
    ...(Number(m.durationMin) ? { durationMin: Number(m.durationMin) } : {}),
    tier: 'pro', locked: true,
  };
}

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
  /** one material as stored now (e.g. to see a slide preview that the server made meanwhile) */
  async fetchOne(id: string): Promise<Resource | null> {
    const { data } = await db.from('materials').select('data').eq('id', id).maybeSingle<{ data: Resource }>();
    return data?.data ?? null;
  },
  /** names of the PRO materials this user cannot open (empty with Pro / for admins / while paid mode is off) */
  async catalog(): Promise<Resource[]> {
    const { data, error } = await db.rpc('material_catalog');
    if (error) return [];
    return ((data ?? []) as { meta: Record<string, unknown> }[]).flatMap((x) => { const r = lockedStub(x.meta ?? {}); return r ? [r] : []; });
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
