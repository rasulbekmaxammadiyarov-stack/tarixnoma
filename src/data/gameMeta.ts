/*
 * Catalog of the classroom contest games. Every game is played by 2 or 3 pupils (or teams) on one
 * screen: turn by turn or "who answers first". A correct answer is always worth +10 points.
 * Titles / rules are trilingual; Uzbek in the updated alphabet.
 */
import type { GameKind, L } from './types';
import { uzLatin } from '@/lib/uzLatin';

const x = (uz: string, kaa: string, ru: string): L => ({ uz: uzLatin(uz), kaa, ru });

/** points for every correct answer — never more, never less, never subtracted */
export const POINTS = 10;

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
    x('Savol va to‘rtta javob. Navbatdagi o‘quvchi (yoki birinchi bo‘lib qo‘l ko‘targan) javob beradi. To‘g‘ri javob — +10 ball.',
      'Soraw hám tórt juwap. Gezektegi oqıwshı (yamasa birinshi bolıp qol kótergen) juwap beredi. Durıs juwap — +10 ball.',
      'Вопрос и четыре варианта. Отвечает ученик, чей ход (или тот, кто первым поднял руку). Верный ответ — +10 баллов.')),
  m('tfblitz', x('To‘g‘ri yoki Xato: blits', 'Durıs pa, qáte me: blic', 'Верно или неверно: блиц'),
    x('Gap o‘qiladi — «To‘g‘ri» yoki «Xato»ni tanlang. Har to‘g‘ri javob — +10 ball, so‘ng qisqa izoh.',
      'Gáp oqıladı — «Durıs» yamasa «Qáte»ni tańlań. Hár durıs juwap — +10 ball, keyin qısqasha túsindirme.',
      'Читается утверждение — выберите «Верно» или «Неверно». Каждый верный ответ — +10 баллов, затем короткое пояснение.'), 'statements'),
  m('chronorace', x('Xronologik poyga', 'Xronologiyalıq jarıs', 'Хронологическая гонка'),
    x('Ikki voqeadan qaysi biri oldin bo‘lganini toping. Har to‘g‘ri javob o‘yinchini marraga bir qadam yaqinlashtiradi va +10 ball beradi.',
      'Eki waqıyadan qaysısı aldın bolǵanın tabıń. Hár durıs juwap oyınshını marraǵa bir qádem jaqınlastıradı hám +10 ball beredi.',
      'Определите, какое из двух событий произошло раньше. Каждый верный ответ приближает игрока к финишу на шаг и даёт +10 баллов.')),
  m('auction', x('Sana auksioni', 'Sáne auksionı', 'Аукцион дат'),
    x('Voqea «lot» bo‘lib chiqadi. Uning to‘g‘ri sanasini tanlang — «Sotildi!» va +10 ball.',
      'Waqıya «lot» bolıp shıǵadı. Onıń durıs sánesin tańlań — «Satıldı!» hám +10 ball.',
      'Событие выставляется как «лот». Выберите его верную дату — «Продано!» и +10 баллов.')),
  m('mystery', x('Sirli sandiq', 'Sırlı sandıq', 'Таинственный сундук'),
    x('Sandiqda shaxs yoki atama yashiringan. Ishoralar birin-ketin ochiladi; javobni topsangiz — +10 ball.',
      'Sandıqta tulǵa yamasa termin jasırınǵan. Belgiler birim-birim ashıladı; juwaptı tapsańız — +10 ball.',
      'В сундуке спрятана личность или термин. Подсказки открываются по одной; угадали — +10 баллов.')),
  m('causes', x('Sabab va oqibat', 'Sebep hám aqıbet', 'Причина и следствие'),
    x('Sabab ko‘rsatiladi — uning oqibatini toping. To‘g‘ri javob — +10 ball.',
      'Sebep kórsetiledi — onıń aqıbetin tabıń. Durıs juwap — +10 ball.',
      'Показана причина — найдите её следствие. Верный ответ — +10 баллов.')),
  m('place', x('Hudud va markazni top', 'Aymaq hám oraydı tap', 'Найди место и центр'),
    x('Ta’rif o‘qiladi — xaritadagi to‘g‘ri joyni (shahar, mamlakat yoki hudud) tanlang. To‘g‘ri javob — +10 ball.',
      'Táriyp oqıladı — kartadaǵı durıs orındı (qala, mámleket yamasa aymaq) tańlań. Durıs juwap — +10 ball.',
      'Читается описание — выберите верное место на карте (город, страну или область). Верный ответ — +10 баллов.')),
];

export const META: Record<GameKind, GameMeta> = Object.fromEntries(GAME_META.map((g) => [g.kind, g])) as Record<GameKind, GameMeta>;

/** a material of the removed game system (old kinds) */
export const isOldGame = (r: { type: string; game?: string }) => r.type === 'game' && !!r.game && !(r.game in META);
