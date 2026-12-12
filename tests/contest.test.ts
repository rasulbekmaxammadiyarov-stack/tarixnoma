import { describe, expect, it } from 'vitest';
import { GAME_META, META, POINTS, isOldGame, scoreRule, pointsFor } from '@/data/gameMeta';
import { GAME_KINDS, type Resource } from '@/data/types';
import { GAME_ICON } from '@/games/icons';
import { buildDeck, easier, placesOf, verdictOf } from '@/games/Contest';
import { contentCount, parseLines, shortOk, toLines } from '@/games/deck';
import { SAMPLES } from '@/games/samples';
import { builtinResources } from '@/data/resources';

const base = { id: 'g', type: 'game', grade: 8, track: 'world', title: { uz: 'a', kaa: 'a' }, description: { uz: '', kaa: '' }, tags: [] } as unknown as Resource;
const L = (s: string) => ({ uz: s, kaa: s, ru: s });

describe('contest games', () => {
  it('32 different game kinds, all trilingual, no ×2 or level points in the rules', () => {
    expect(GAME_KINDS.length).toBeGreaterThanOrEqual(30);
    expect(GAME_META.map((g) => g.kind).sort()).toEqual([...GAME_KINDS].sort());
    for (const g of GAME_META) {
      expect(GAME_ICON[g.kind]).toBeTruthy();
      for (const l of ['uz', 'kaa', 'ru'] as const) { expect(g.title[l]).toBeTruthy(); expect(g.rules[l]).not.toMatch(/×2|\+5|\+15|ikki barobar|двойн/); }
    }
  });
  it('every correct answer gives the same +10, whatever the difficulty', () => {
    expect(POINTS).toBe(10);
  });
  it('a mixed game has easy, medium and hard turns', () => {
    const r = { id: 'm', type: 'game', grade: 8, track: 'world', game: 'whichyear', lang: 'uz', title: { uz: 'x', kaa: '' }, description: { uz: '', kaa: '' }, tags: [],
      rounds: Array.from({ length: 6 }, (_, i) => ({ q: { uz: `S${i}`, kaa: '' }, options: ['a', 'b', 'c', 'd'].map((o) => ({ uz: o + i, kaa: '' })), answer: 0 })) } as unknown as Resource;
    const sizes = buildDeck(r, 'mixed', true, 'uz').map((it) => (it.t === 'choice' ? it.options.length : 0));
    expect(sizes).toHaveLength(6);
    expect(sizes.filter((n) => n === 3).length).toBe(2); // easy turns lose one wrong option
    expect(sizes.filter((n) => n === 4).length).toBe(4);
  });
  it('easy level removes one wrong option and keeps the answer', () => {
    for (let k = 0; k < 20; k++) {
      const x = easier({ q: L('q'), options: [L('a'), L('ok'), L('c'), L('d')], answer: 1 });
      expect(x.options).toHaveLength(3);
      expect(x.options[x.answer].uz).toBe('ok');
    }
    const two = { q: L('q'), options: [L('a'), L('b')], answer: 0 };
    expect(easier(two)).toBe(two);
  });
  it('solo verdict by share of right answers', () => {
    expect(verdictOf(9, 10)).toBe('great');
    expect(verdictOf(6, 10)).toBe('good');
    expect(verdictOf(2, 10)).toBe('try');
  });
  it('no built-in (hardcoded) games are shipped any more', () => {
    expect(builtinResources().filter((r) => r.type === 'game')).toEqual([]);
  });
  it('old game kinds are recognised for removal', () => {
    expect(isOldGame({ type: 'game', game: 'matching' })).toBe(true);
    expect(isOldGame({ type: 'game', game: 'duel' })).toBe(true);
    expect(isOldGame({ type: 'game', game: 'whichyear' })).toBe(false);
    expect(isOldGame({ type: 'quiz' })).toBe(false);
  });
  it('deck keeps the right answer when options are shuffled', () => {
    const r = { ...base, game: 'whichyear', rounds: Array.from({ length: 12 }, (_, i) => ({ q: L(`q${i}`), options: [L(`ok${i}`), L('b'), L('c'), L('d')], answer: 0 })) } as Resource;
    const deck = buildDeck(r);
    expect(deck).toHaveLength(12);
    for (const it of deck) { if (it.t !== 'choice') throw new Error(it.t); expect(it.options[it.answer].uz.startsWith('ok')).toBe(true); }
    const tf = buildDeck({ ...base, game: 'truefalse', statements: [{ text: L('s'), isTrue: false, explain: L('e') }] } as Resource);
    expect(tf[0]).toMatchObject({ t: 'tf', answer: 1 });
    expect(META.truefalse.data).toBe('statements');
  });
  it('every sample parses without errors and gives a playable game in each language', () => {
    for (const g of GAME_META) {
      for (const lang of ['uz', 'kaa', 'ru'] as const) {
        const p = parseLines(g.format, SAMPLES[g.format][lang], lang);
        expect(p.errors, `${g.kind} ${lang}`).toEqual([]);
        const r = { ...base, game: g.kind, lang, ...p } as Resource;
        expect(contentCount(r, g), `${g.kind} ${lang}`).toBeGreaterThanOrEqual(g.min);
        for (const level of ['easy', 'medium', 'hard'] as const) expect(buildDeck(r, level, true, lang).length, `${g.kind} ${level}`).toBeGreaterThan(0);
      }
    }
  });
  it('quick entry fills only the chosen language and round-trips', () => {
    const p = parseLines('choice', 'Savol? | xato | *töğri | xato || izoh\nbuzuq qator', 'uz');
    expect(p.errors).toEqual([2]);
    expect(p.rounds![0]).toMatchObject({ answer: 1, q: { uz: 'Savol?', kaa: '', ru: '' } });
    const r = { ...base, game: 'whichyear', ...p } as Resource;
    expect(toLines('choice', r, 'uz')).toBe('Savol? | xato | *töğri | xato || izoh');
    const y = parseLines('years', '-330 | A\n1370 | B', 'ru');
    expect(y.events!.map((e) => e.year)).toEqual([-330, 1370]);
    expect(y.events![0].text).toEqual({ uz: '', kaa: '', ru: 'A' });
    expect(parseLines('tf', '+ ha\n- yöq || izoh', 'kaa').statements!.map((x) => x.isTrue)).toEqual([true, false]);
    expect(shortOk('  samarqand ', ['Samarqand'])).toBe(true);
  });
  it('ranking: ties share a place', () => {
    expect(placesOf([30, 50, 30]).map((x) => [x.player, x.place])).toEqual([[1, 1], [0, 2], [2, 2]]);
    expect(placesOf([10, 20]).map((x) => x.place)).toEqual([1, 2]);
  });
});

import { duelWinner, styled } from '@/games/Contest';
describe('contest styles: solo / duel / team', () => {
  it('count and who follow the style', () => {
    const base = { names: [], mode: 'turn' } as const;
    expect(styled({ ...base, style: 'solo', count: 3, who: 'team' })).toMatchObject({ count: 1, who: 'pupil' });
    expect(styled({ ...base, style: 'duel', count: 3, who: 'team' })).toMatchObject({ count: 2, who: 'pupil' });
    expect(styled({ ...base, style: 'team', count: 1, who: 'pupil' })).toMatchObject({ count: 2, who: 'team' });
    expect(styled({ ...base, style: 'team', count: 3, who: 'pupil' })).toMatchObject({ count: 3, who: 'team' });
  });
  it('the duel winner keeps lives first, then points; equal = draw', () => {
    expect(duelWinner([50, 10], [0, 1])).toEqual({ winner: 1, by: 'lives' });
    expect(duelWinner([20, 30], [2, 1])).toEqual({ winner: 1, by: 'score' });
    expect(duelWinner([30, 30], [1, 2])).toEqual({ winner: -1, by: 'tie' });
  });
});

describe('QQ (kaa) and RU type-based points', () => {
  it('keeps the flat +10 for UZ and untagged materials', () => {
    for (const lang of ['uz', undefined]) {
      for (const st of ['solo', 'duel', 'team'] as const) {
        const rule = scoreRule(lang, META.clues, st);
        expect(rule.typed).toBe(false);
        expect(pointsFor(rule, 3, 9)).toBe(POINTS);
      }
    }
  });
  it('quick rounds: +10 and +5 from the 3rd correct answer in a row (solo)', () => {
    const rule = scoreRule('kaa', META.blitz, 'solo');
    expect([1, 2, 3, 4].map((k) => pointsFor(rule, 0, k))).toEqual([10, 10, 15, 15]);
    expect(pointsFor(scoreRule('kaa', META.truefalse, 'solo'), 0, 1)).toBe(10);
  });
  it('RU uses the same type-based points as QQ', () => {
    expect([1, 2, 3].map((k) => pointsFor(scoreRule('ru', META.blitz, 'solo'), 0, k))).toEqual([10, 10, 15]);
    expect(pointsFor(scoreRule('ru', META.chronology, 'solo'), 0, 5)).toBe(15);
    expect([0, 1, 2].map((h) => pointsFor(scoreRule('ru', META.clues, 'solo'), h))).toEqual([15, 12, 10]);
    for (const st of ['duel', 'team'] as const) expect(pointsFor(scoreRule('ru', META.blitz, st), 0, 5)).toBe(15);
  });
  it('deeper tasks: +15; clues: 15 / 12 / 10 by extra hints', () => {
    for (const k of ['chronology', 'compare', 'termdef', 'whichyear', 'sentence', 'chest'] as const) expect(pointsFor(scoreRule('kaa', META[k], 'solo'))).toBe(15);
    const clues = scoreRule('kaa', META.clues, 'solo');
    expect([0, 1, 2, 5].map((h) => pointsFor(clues, h))).toEqual([15, 12, 10, 10]);
  });
  it('duel and team: +15 per correct answer, no streak bonus', () => {
    for (const st of ['duel', 'team'] as const) {
      expect(pointsFor(scoreRule('kaa', META.blitz, st), 0, 5)).toBe(15);
      expect(pointsFor(scoreRule('kaa', META.teamduel, st), 0, 1)).toBe(15);
    }
  });
});

