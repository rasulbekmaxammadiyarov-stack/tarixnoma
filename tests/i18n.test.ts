import { describe, expect, it } from 'vitest';
import uz from '@/i18n/uz.json';
import kaa from '@/i18n/kaa.json';
import ru from '@/i18n/ru.json';

type Dict = { [k: string]: string | Dict };
const flat = (d: Dict, p = ''): Record<string, string> =>
  Object.entries(d).reduce<Record<string, string>>((acc, [k, v]) => Object.assign(acc, typeof v === 'string' ? { [p + k]: v } : flat(v, `${p}${k}.`)), {});
const D = { uz: flat(uz as Dict), kaa: flat(kaa as Dict), ru: flat(ru as Dict) };
const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('dictionaries', () => {
  it('have the same keys in all three languages', () => {
    const keys = Object.keys(D.uz).sort();
    expect(Object.keys(D.kaa).sort()).toEqual(keys);
    expect(Object.keys(D.ru).sort()).toEqual(keys);
  });

  it('use the same {placeholders} for each key', () => {
    for (const k of Object.keys(D.uz)) {
      expect(vars(D.kaa[k]), `kaa ${k}`).toBe(vars(D.uz[k]));
      expect(vars(D.ru[k]), `ru ${k}`).toBe(vars(D.uz[k]));
    }
  });

  it('have no empty values', () => {
    for (const [lg, d] of Object.entries(D)) for (const [k, v] of Object.entries(d)) expect(v.trim(), `${lg} ${k}`).not.toBe('');
  });

  it('Karakalpak uses "Shek" for the draw, not the Uzbek "Qur’a"/"Qura"', () => {
    const bad = Object.entries(D.kaa).filter(([, v]) => /qur[’'ʻ]?a(?![lwń])/i.test(v));
    expect(bad).toEqual([]);
    expect(D.kaa['draw.spin']).toBe('Shek taslaw');
  });

  it('have no untranslated English UI words left in labels', () => {
    const english = /\((?:Export|Import|Cover|reset)\)|\bAdmin panel\b|^Start$/;
    for (const [lg, d] of Object.entries(D)) for (const [k, v] of Object.entries(d)) expect(english.test(v), `${lg} ${k}: ${v}`).toBe(false);
  });
});
