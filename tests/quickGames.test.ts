import { describe, expect, it } from 'vitest';
import { META } from '@/data/gameMeta';
import { GAME_ICON } from '@/games/icons';
import { orderDeck, QUICK_POINTS } from '@/games/QuickGames';

describe('simple topic games', () => {
  it('three quick kinds: one engine, no timer, strict +10', () => {
    for (const k of ['quickpair', 'quicktf', 'quickorder'] as const) {
      expect(META[k].engine).toBe('quick');
      expect(META[k].timer.mode).toBe('off');
      expect(META[k].points).toBe(10);
      expect(GAME_ICON[k]).toBeTruthy();
      for (const l of ['uz', 'kaa', 'ru'] as const) expect(META[k].title[l]).toBeTruthy();
    }
    expect(QUICK_POINTS).toBe(10);
  });
  it('order deck is chronological with distinct years', () => {
    const e = (year: number) => ({ year, text: { uz: String(year), kaa: '', ru: '' } });
    expect(orderDeck([e(1453), e(1337), e(1429), e(1346), e(1337)]).map((x) => x.year)).toEqual([1337, 1346, 1429, 1453]);
  });
});
