import { describe, expect, it } from 'vitest';
import { GAME_META, META, POINTS, isOldGame } from '@/data/gameMeta';
import { GAME_KINDS, type Resource } from '@/data/types';
import { GAME_ICON } from '@/games/icons';
import { buildDeck, placesOf } from '@/games/Contest';
import { builtinResources } from '@/data/resources';

const base = { id: 'g', type: 'game', grade: 8, track: 'world', title: { uz: 'a', kaa: 'a' }, description: { uz: '', kaa: '' }, tags: [] } as unknown as Resource;
const L = (s: string) => ({ uz: s, kaa: s, ru: s });

describe('contest games', () => {
  it('seven different mechanics, all trilingual, strict +10', () => {
    expect(GAME_KINDS.length).toBe(7);
    expect(POINTS).toBe(10);
    for (const g of GAME_META) {
      expect(GAME_ICON[g.kind]).toBeTruthy();
      for (const l of ['uz', 'kaa', 'ru'] as const) { expect(g.title[l]).toBeTruthy(); expect(g.rules[l]).toContain('+10'); }
    }
  });
  it('no built-in (hardcoded) games are shipped any more', () => {
    expect(builtinResources().filter((r) => r.type === 'game')).toEqual([]);
  });
  it('old game kinds are recognised for removal', () => {
    expect(isOldGame({ type: 'game', game: 'matching' })).toBe(true);
    expect(isOldGame({ type: 'game', game: 'duel' })).toBe(false);
    expect(isOldGame({ type: 'quiz' })).toBe(false);
  });
  it('deck keeps the right answer when options are shuffled', () => {
    const r = { ...base, game: 'duel', rounds: Array.from({ length: 12 }, (_, i) => ({ q: L(`q${i}`), options: [L(`ok${i}`), L('b'), L('c'), L('d')], answer: 0 })) } as Resource;
    const deck = buildDeck(r);
    expect(deck).toHaveLength(12);
    for (const it of deck) expect(it.options[it.answer].uz.startsWith('ok')).toBe(true);
    const tf = buildDeck({ ...base, game: 'tfblitz', statements: [{ text: L('s'), isTrue: false, explain: L('e') }] } as Resource);
    expect(tf[0]).toMatchObject({ answer: 1, tf: true });
    expect(META.tfblitz.data).toBe('statements');
  });
  it('ranking: ties share a place', () => {
    expect(placesOf([30, 50, 30]).map((x) => [x.player, x.place])).toEqual([[1, 1], [0, 2], [2, 2]]);
    expect(placesOf([10, 20]).map((x) => x.place)).toEqual([1, 2]);
  });
});
