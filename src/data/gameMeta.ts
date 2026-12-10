/*
 * Catalog of the classroom contest games. A game is played by 1 pupil (solo) or by 2–3 pupils / teams on
 * one screen: turn by turn or "who answers first". Points per correct answer depend on the chosen level.
 * Titles / rules are trilingual; Uzbek in the updated alphabet.
 */
import type { GameKind, L } from './types';
import { uzLatin } from '@/lib/uzLatin';

const x = (uz: string, kaa: string, ru: string): L => ({ uz: uzLatin(uz), kaa, ru });

/** Game level: decides the points for a correct answer (a wrong answer always gives 0, nothing is subtracted). */
export type Level = 'easy' | 'medium' | 'hard';
export const LEVELS: Level[] = ['easy', 'medium', 'hard'];
export const LEVEL_POINTS: Record<Level, number> = { easy: 5, medium: 10, hard: 15 };
export const pointsFor = (level: Level) => LEVEL_POINTS[level] ?? LEVEL_POINTS.medium;

export interface GameMeta {
  kind: GameKind;
  title: L;
  rules: L;
  /** which content field the game plays */
  data: 'rounds' | 'statements';
  /** minimum items for a playable game */
  min: number;
}

const m = (kind: GameKind, title: L, rules: L, data: GameMeta['data'] = 'rounds', min = 3): GameMeta => ({ kind, title, rules, data, min });

export const GAME_META: GameMeta[] = [
  m('duel', x('Tezkor duel', 'Tez duel', 'Быстрая дуэль'),
    x('Savol va to‘rtta javob. Navbatdagi o‘quvchi (yoki birinchi bo‘lib qo‘l ko‘targan) javob beradi. To‘g‘ri javob ball keltiradi.',
      'Soraw hám tórt juwap. Gezektegi oqıwshı (yamasa birinshi bolıp qol kótergen) juwap beredi. Durıs juwap ball ákeledi.',
      'Вопрос и четыре варианта. Отвечает ученик, чей ход (или тот, кто первым поднял руку). Верный ответ приносит баллы.')),
  m('tfblitz', x('To‘g‘ri yoki Xato: blits', 'Durıs pa, qáte me: blic', 'Верно или неверно: блиц'),
    x('Gap o‘qiladi — «To‘g‘ri» yoki «Xato»ni tanlang. Har to‘g‘ri javob ball keltiradi, so‘ng qisqa izoh beriladi.',
      'Gáp oqıladı — «Durıs» yamasa «Qáte»ni tańlań. Hár durıs juwap ball ákeledi, keyin qısqasha túsindirme beriledi.',
      'Читается утверждение — выберите «Верно» или «Неверно». Каждый верный ответ приносит баллы, затем — короткое пояснение.'), 'statements'),
  m('chronorace', x('Xronologik poyga', 'Xronologiyalıq jarıs', 'Хронологическая гонка'),
    x('Ikki voqeadan qaysi biri oldin bo‘lganini toping. Har to‘g‘ri javob o‘yinchini marraga bir qadam yaqinlashtiradi va ball keltiradi.',
      'Eki waqıyadan qaysısı aldın bolǵanın tabıń. Hár durıs juwap oyınshını marraǵa bir qádem jaqınlastıradı hám ball ákeledi.',
      'Определите, какое из двух событий произошло раньше. Каждый верный ответ приближает игрока к финишу на шаг и приносит баллы.')),
  m('auction', x('Sana auksioni', 'Sáne auksionı', 'Аукцион дат'),
    x('Voqea «lot» bo‘lib chiqadi. Uning to‘g‘ri sanasini tanlang — «Sotildi!» va ball sizniki.',
      'Waqıya «lot» bolıp shıǵadı. Onıń durıs sánesin tańlań — «Satıldı!» hám ball sizdiki.',
      'Событие выставляется как «лот». Выберите его верную дату — «Продано!» — и баллы ваши.')),
  m('mystery', x('Sirli sandiq', 'Sırlı sandıq', 'Таинственный сундук'),
    x('Sandiqda shaxs yoki atama yashiringan. Ishoralar birin-ketin ochiladi; javobni topsangiz, ball olasiz.',
      'Sandıqta tulǵa yamasa termin jasırınǵan. Belgiler birim-birim ashıladı; juwaptı tapsańız, ball alasız.',
      'В сундуке спрятана личность или термин. Подсказки открываются по одной; угадали — получаете баллы.')),
  m('causes', x('Sabab va oqibat', 'Sebep hám aqıbet', 'Причина и следствие'),
    x('Sabab ko‘rsatiladi — uning oqibatini toping. To‘g‘ri javob ball keltiradi.',
      'Sebep kórsetiledi — onıń aqıbetin tabıń. Durıs juwap ball ákeledi.',
      'Показана причина — найдите её следствие. Верный ответ приносит баллы.')),
  m('place', x('Hudud va markazni top', 'Aymaq hám oraydı tap', 'Найди место и центр'),
    x('Ta’rif o‘qiladi — xaritadagi to‘g‘ri joyni (shahar, mamlakat yoki hudud) tanlang. To‘g‘ri javob ball keltiradi.',
      'Táriyp oqıladı — kartadaǵı durıs orındı (qala, mámleket yamasa aymaq) tańlań. Durıs juwap ball ákeledi.',
      'Читается описание — выберите верное место на карте (город, страну или область). Верный ответ приносит баллы.')),
];

export const META: Record<GameKind, GameMeta> = Object.fromEntries(GAME_META.map((g) => [g.kind, g])) as Record<GameKind, GameMeta>;

/** a material of the removed game system (old kinds) */
export const isOldGame = (r: { type: string; game?: string }) => r.type === 'game' && !!r.game && !(r.game in META);
