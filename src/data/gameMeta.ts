/*
 * Catalog of the classroom games: 32 kinds in 6 groups. A game is played by 1 pupil (solo) or by 2–3 pupils / teams
 * on one screen; points per correct answer depend on the chosen level. Each kind names the board that plays it,
 * the data shape it reads and the quick-entry format of its editor. Titles / rules are trilingual (Uzbek is written
 * in the old spelling here and converted to the updated alphabet by uzLatin).
 */
import type { GameKind, L } from './types';
import { uzLatin } from '@/lib/uzLatin';

const x = (uz: string, kaa: string, ru: string): L => ({ uz: uzLatin(uz), kaa, ru });

/** Game level: decides the points for a correct answer (a wrong answer always gives 0, nothing is subtracted). */
export type Level = 'easy' | 'medium' | 'hard';
export const LEVELS: Level[] = ['easy', 'medium', 'hard'];
/** every correct answer gives the same points, whatever the question's difficulty; a wrong answer gives 0 */
export const POINTS = 10;

/* ── QQ (kaa) games: points by the kind of task ──
 * UZ / RU materials keep the flat +POINTS for every correct answer.
 * QQ: quick rounds (blitz, true / false, myth, short answer) +10 and a +5 streak bonus
 * from the 3rd correct answer in a row; deeper tasks (clues, chronology, matching, choice…) +15,
 * clues: 15 with no extra hint, 12 with one, 10 with two or more; duel and team: +15 per correct answer.
 * A wrong answer always gives 0 — points are never taken away. */
export const QUICK_POINTS = 10;
export const DEEP_POINTS = 15;
export const STREAK_BONUS = 5;
export const STREAK_FROM = 3;
export const HINT_POINTS = [15, 12, 10] as const;

export interface ScoreRule {
  /** false: the flat +POINTS rule */
  typed: boolean;
  base: number;
  streak: boolean;
  hintCut: boolean;
  /** duel or team play */
  versus: boolean;
}
export function scoreRule(lang: string | undefined, meta: Pick<GameMeta, 'group' | 'hints'>, style: 'solo' | 'duel' | 'team'): ScoreRule {
  if (lang !== 'kaa' && lang !== 'ru') return { typed: false, base: POINTS, streak: false, hintCut: false, versus: style !== 'solo' };
  const hintCut = !!meta.hints;
  if (style !== 'solo') return { typed: true, base: DEEP_POINTS, streak: false, hintCut, versus: true };
  return meta.group === 'quick'
    ? { typed: true, base: QUICK_POINTS, streak: true, hintCut: false, versus: false }
    : { typed: true, base: DEEP_POINTS, streak: false, hintCut, versus: false };
}
/** points for one correct answer; `streak` counts this answer too, `extraHints` = hints opened beyond the default */
export function pointsFor(rule: ScoreRule, extraHints = 0, streak = 1): number {
  let p = rule.hintCut ? HINT_POINTS[Math.min(Math.max(extraHints, 0), HINT_POINTS.length - 1)] : rule.base;
  if (rule.streak && streak >= STREAK_FROM) p += STREAK_BONUS;
  return p;
}

export type GameGroup = 'memory' | 'dates' | 'quick' | 'people' | 'contest' | 'analysis';
export const GAME_GROUPS: GameGroup[] = ['memory', 'dates', 'quick', 'people', 'contest', 'analysis'];

/** how one turn is played */
export type Board = 'choice' | 'tf' | 'short' | 'match' | 'columns' | 'memory' | 'flash' | 'order';
/** what the editor's quick-entry box reads (one item per line) */
export type Format = 'choice' | 'clues' | 'cloze' | 'tf' | 'pairs' | 'columns' | 'years' | 'sentences' | 'short' | 'mixed';
/** which field of the material holds the content */
export type DataField = 'rounds' | 'statements' | 'terms' | 'events' | 'mixed';

export interface GameMeta {
  kind: GameKind;
  group: GameGroup;
  title: L;
  rules: L;
  board: Board;
  format: Format;
  data: DataField;
  /** minimum lines for a playable game */
  min: number;
  /** a fixed question shown for every item (contest.* key), e.g. "Which happened earlier?" */
  qKey?: string;
  /** default question when a line gives none (e.g. "Who am I?") */
  ask?: string;
  hints?: boolean;
  cloze?: boolean;
  auction?: boolean;
  chest?: boolean;
  chain?: boolean;
  /** true / false buttons say "Fact" / "Myth" */
  myth?: boolean;
  /** seconds per player (blitz) */
  timer?: number;
  /** earlier / later: generated from dated events */
  pairOf?: 'earlier' | 'later';
  /** starts in "who answers first" mode and needs 2–3 sides */
  team?: boolean;
}

type Extra = Partial<Pick<GameMeta, 'qKey' | 'ask' | 'hints' | 'cloze' | 'auction' | 'chest' | 'chain' | 'myth' | 'timer' | 'pairOf' | 'team'>>;
const DATA: Record<Format, DataField> = { choice: 'rounds', clues: 'rounds', cloze: 'rounds', short: 'rounds', tf: 'statements', pairs: 'terms', columns: 'terms', years: 'events', sentences: 'events', mixed: 'mixed' };
const m = (kind: GameKind, group: GameGroup, board: Board, format: Format, title: L, rules: L, extra: Extra = {}, min = 3): GameMeta =>
  ({ kind, group, board, format, data: DATA[format], title, rules, min, ...extra });

export const GAME_META: GameMeta[] = [
  /* ── Xotira va juftliklar ── */
  m('match', 'memory', 'match', 'pairs', x('Juftini top: shaxs — voqea', 'Juptı tap: tulǵa — waqıya', 'Найди пару: личность — событие'),
    x('Chapdagi shaxsni bosing, so‘ng unga mos voqea yoki sanani tanlang. Barcha juftlar to‘g‘ri bo‘lsa — to‘liq ball.',
      'Shep tárepdegi tulǵanı basıń, keyin oǵan sáykes waqıyanı yamasa sánesin tańlań. Barlıq juplar durıs bolsa — tolıq ball.',
      'Нажмите на личность слева, затем выберите подходящее событие или дату. Все пары верны — полный балл.')),
  m('termdef', 'memory', 'match', 'pairs', x('Atama va ta’rif', 'Termin hám táriyp', 'Термин и определение'),
    x('Har bir atamani to‘g‘ri ta’rifi bilan bog‘lang.', 'Hár bir termindi durıs táriypi menen baylanıstırıń.', 'Соедините каждый термин с его определением.')),
  m('flashcards', 'memory', 'flash', 'pairs', x('Kartochkani ag‘dar', 'Kartochkanı awdar', 'Переверни карточку'),
    x('Kartochkadagi so‘zni o‘qing, javobni ayting, so‘ng ag‘daring. O‘qituvchi «Bildi» yoki «Bilmadi»ni bosadi.',
      'Kartochkadaǵı sózdi oqıń, juwaptı aytıń, keyin awdarıń. Muǵallim «Bildi» yamasa «Bilmedi»ni basadı.',
      'Прочитайте карточку, назовите ответ и переверните её. Учитель отмечает «Знает» или «Не знает».')),
  m('memory', 'memory', 'memory', 'pairs', x('Xotira kartochkalari', 'Yad kartochkaları', 'Карточки на память'),
    x('Kartochkalar yopiq. Ikkitasini oching: juft bo‘lsa ochiq qoladi. Kam urinishda topsangiz — ko‘proq ball.',
      'Kartochkalar jabıq. Ekewin ashıń: jup bolsa ashıq qaladı. Barlıq juplardı tapsańız — tolıq ball.',
      'Карточки закрыты. Откройте две: пара остаётся открытой. Меньше попыток — больше баллов.')),
  m('compare', 'analysis', 'columns', 'columns', x('Ikki ustunni solishtir', 'Eki baǵananı salıstır', 'Сравни два столбца'),
    x('Har bir belgini to‘g‘ri ustunga joylang (masalan, ikki davlat yoki ikki davrni taqqoslang).',
      'Hár bir belgini durıs baǵanaǵa jaylastırıń (mısalı, eki mámleketti yamasa eki dáwirdi salıstırıń).',
      'Распределите признаки по двум столбцам (например, сравните два государства или две эпохи).')),
  /* ── Sana va xronologiya ── */
  m('chronology', 'dates', 'order', 'years', x('Ketma-ketlikni joyla', 'Izbe-izlikti jaylastır', 'Расставь по порядку'),
    x('Voqealarni sodir bo‘lgan tartibda bosing: eng avvalgisidan keyingisigacha.', 'Waqıyalardı bolǵan tártibinde basıń: eń aldınǵısınan keyingisine shekem.', 'Нажимайте на события в хронологическом порядке: от самого раннего к позднему.')),
  m('whichyear', 'dates', 'choice', 'choice', x('Qaysi yil?', 'Qaysı jıl?', 'Какой год?'),
    x('Voqea qaysi yilda bo‘lganini toping.', 'Waqıya qaysı jılı bolǵanın tabıń.', 'Определите, в каком году произошло событие.')),
  m('century', 'dates', 'choice', 'choice', x('Qaysi asr?', 'Qaysı ásir?', 'Какой век?'),
    x('Voqea yoki shaxs qaysi asrga tegishli ekanini aniqlang.', 'Waqıya yamasa tulǵa qaysı ásirge tiyisli ekenin anıqlań.', 'Определите, к какому веку относится событие или личность.')),
  m('earlier', 'dates', 'choice', 'years', x('Qaysi voqea oldinroq?', 'Qaysı waqıya aldınıraq?', 'Что было раньше?'),
    x('Ikki voqeadan qaysi biri oldinroq bo‘lganini tanlang.', 'Eki waqıyadan qaysısı aldınıraq bolǵanın tańlań.', 'Выберите, какое из двух событий произошло раньше.'), { qKey: 'contest.whichEarlier', pairOf: 'earlier' }),
  m('later', 'dates', 'choice', 'years', x('Qaysi voqea keyinroq?', 'Qaysı waqıya keyinirek?', 'Что было позже?'),
    x('Ikki voqeadan qaysi biri keyinroq bo‘lganini tanlang.', 'Eki waqıyadan qaysısı keyinirek bolǵanın tańlań.', 'Выберите, какое из двух событий произошло позже.'), { qKey: 'contest.whichLater', pairOf: 'later' }),
  m('howmany', 'dates', 'choice', 'choice', x('Kim ko‘proq? Yillar farqi', 'Kim kóbirek? Jıllar parqı', 'Кто больше? Разница лет'),
    x('Tezkor hisob: yillar farqi, davomiylik yoki son bo‘yicha savolga to‘g‘ri sonni tanlang.', 'Tez esap: jıllar parqı, dawamlılıq yamasa san boyınsha sorawǵa durıs sandı tańlań.', 'Быстрый счёт: выберите верное число — разницу лет, длительность или количество.')),
  m('chain', 'dates', 'choice', 'choice', x('Zanjir o‘yini', 'Shınjır oyını', 'Цепочка'),
    x('Savollar zanjir bo‘lib keladi: har bir javob keyingi savolga ulanadi. Tartib o‘zgarmaydi.', 'Sorawlar shınjır bolıp keledi: hár juwap keyingi sorawǵa baylanısadı. Tártip ózgermeydi.', 'Вопросы идут цепочкой: каждый ответ ведёт к следующему вопросу. Порядок не меняется.'), { chain: true }),
  /* ── To‘g‘ri/Xato va tezkor qaror ── */
  m('truefalse', 'quick', 'tf', 'tf', x('To‘g‘rimi yoki xato?', 'Durıs pa yamasa qáte me?', 'Верно или неверно?'),
    x('Gapni o‘qing va «To‘g‘ri» yoki «Xato»ni tanlang; so‘ng qisqa izoh.', 'Gápti oqıń hám «Durıs» yamasa «Qáte»ni tańlań; keyin qısqasha túsinik beriledi.', 'Прочитайте утверждение и выберите «Верно» или «Неверно»; затем короткое пояснение.')),
  m('myth', 'quick', 'tf', 'tf', x('Haqiqat yoki afsona?', 'Haqıyqat pa yamasa ápsana ma?', 'Правда или миф?'),
    x('Bu tarixiy haqiqatmi yoki afsona (mif)? To‘g‘ri tanlang.', 'Bul tariyxıy haqıyqat pa yamasa ápsana (mif) ma? Durıs juwaptı tańlań.', 'Это исторический факт или миф? Сделайте верный выбор.'), { myth: true }),
  m('blitz', 'quick', 'tf', 'tf', x('Blits: 60 soniya', 'Blic: 60 sekund', 'Блиц: 60 секунд'),
    x('Har bir o‘yinchiga 60 soniya: iloji boricha ko‘p gapga «To‘g‘ri» yoki «Xato» deb javob bering.', 'Hár oyınshıǵa 60 sekund: múmkinshilik bolǵansha kóp gápke «Durıs» yamasa «Qáte» dep juwap beriń.', 'У каждого игрока 60 секунд: ответьте «Верно» или «Неверно» на как можно больше утверждений.'), { timer: 60 }),
  m('finderror', 'analysis', 'choice', 'choice', x('Xatoni top', 'Qáteni tap', 'Найди ошибку'),
    x('Matnda bitta tarixiy xato bor. Qaysi qism noto‘g‘ri ekanini tanlang.', 'Tekstte bir tariyxıy qáte bar. Qaysı bólimi qáte ekenin tańlań.', 'В тексте одна историческая ошибка. Выберите неверную часть.'), { qKey: 'contest.findErrorQ' }),
  m('quickquiz', 'quick', 'short', 'short', x('Qisqa javobli viktorina', 'Qısqa juwaplı viktorina', 'Викторина с коротким ответом'),
    x('Javobni o‘zingiz yozing (bir-ikki so‘z). Sayt tekshiradi; o‘qituvchi ham qabul qilishi mumkin.', 'Juwaptı ózińiz jazıń (bir-eki sóz). Sayt tekseredi; muǵallim de qabıl ete aladı.', 'Напишите ответ сами (одно-два слова). Сайт проверит; учитель тоже может засчитать.')),
  /* ── Shaxs, atama va ishoralar ── */
  m('clues', 'people', 'choice', 'clues', x('3 ishoradan top', '3 belgiden tap', 'Угадай по 3 подсказкам'),
    x('Ishoralar birin-ketin ochiladi. Shaxs yoki atamani imkon qadar erta toping.', 'Belgiler birinen soń biri ashıladı. Tulǵanı yamasa termindi múmkinshiligi bolǵansha erte tabıń.', 'Подсказки открываются по одной. Угадайте личность или термин как можно раньше.'), { hints: true, ask: 'contest.whoAmI' }),
  m('whois', 'people', 'choice', 'choice', x('Kim bu tarixiy shaxs?', 'Bul tariyxıy tulǵa kim?', 'Кто эта историческая личность?'),
    x('Ta’rif bo‘yicha tarixiy shaxsni toping.', 'Táriyp boyınsha tariyxıy tulǵanı tabıń.', 'Узнайте историческую личность по описанию.')),
  m('state', 'people', 'choice', 'choice', x('Qaysi davlat yoki imperiya?', 'Qaysı mámleket yamasa imperiya?', 'Какое государство или империя?'),
    x('Ta’rifga mos davlat yoki imperiyani tanlang.', 'Táriypke sáykes mámleketti yamasa imperiyanı tańlań.', 'Выберите государство или империю по описанию.')),
  m('treaty', 'people', 'choice', 'choice', x('Shartnoma, hujjat yoki qonun', 'Shártnama, hújjet yamasa nızam', 'Договор, документ или закон'),
    x('Ta’rifga mos shartnoma, hujjat yoki qonunni toping.', 'Táriypke sáykes shártnamanı, hújjetti yamasa nızamdı tabıń.', 'Найдите договор, документ или закон по описанию.')),
  m('dynasty', 'people', 'choice', 'choice', x('Qabila, sulola yoki tabaqa', 'Qáwim, dinastiya yamasa qatlam', 'Племя, династия или сословие'),
    x('Ta’rifga mos qabila, sulola yoki ijtimoiy tabaqani aniqlang.', 'Táriypke sáykes qáwimdi, dinastiyanı yamasa sociallıq qatlamdı anıqlań.', 'Определите племя, династию или сословие по описанию.')),
  m('battle', 'people', 'choice', 'choice', x('Harbiy yurish yoki jang', 'Áskeriy júris yamasa sawash', 'Поход или битва'),
    x('Ta’rifga mos harbiy yurish yoki jangni toping.', 'Táriypke sáykes áskeriy júristi yamasa sawashtı tabıń.', 'Найдите военный поход или битву по описанию.')),
  m('culture', 'people', 'choice', 'choice', x('Madaniyat va kashfiyotlar', 'Mádeniyat hám ashılıwlar', 'Культура и открытия'),
    x('Muallif va asar, olim va kashfiyot: to‘g‘ri juftni tanlang.', 'Avtor hám shıǵarma, alım hám ashılıw: durıs juptı tańlań.', 'Автор и произведение, учёный и открытие: выберите верный ответ.')),
  m('cloze', 'people', 'choice', 'cloze', x('Bo‘sh katakni to‘ldir', 'Bos orındı toltır', 'Заполни пропуск'),
    x('Gapdagi bo‘sh joyga (___) mos kalit so‘zni tanlang.', 'Gáptegi bos orınǵa (___) sáykes gilt sózdi tańlań.', 'Выберите ключевое слово для пропуска (___) в предложении.'), { cloze: true }),
  m('sentence', 'people', 'order', 'sentences', x('So‘zlardan gap yig‘', 'Sózlerden gáp qura', 'Собери предложение'),
    x('Aralash so‘zlarni to‘g‘ri tartibda bosib, tarixiy gap yoki qoidani yig‘ing.', 'Aralas sózlerdi durıs tártipte basıp, tariyxıy gápti yamasa qaǵıydanı qurań.', 'Нажимайте на перемешанные слова по порядку и соберите историческое предложение или правило.')),
  m('oddone', 'people', 'choice', 'choice', x('Ortiqchasini top', 'Artıqshasın tap', 'Найди лишнее'),
    x('To‘rttadan bittasi bu guruhga mos emas — o‘shani toping.', 'Tórtewden biri bul toparǵa sáykes emes — sonı tabıń.', 'Одно из четырёх не подходит к остальным — найдите его.'), { ask: 'contest.oddOneQ' }),
  /* ── Jamoaviy va bellashuv ── */
  m('auction', 'contest', 'choice', 'choice', x('Auksion: tavakkal savol', 'Auksion: táwekel soraw', 'Аукцион: вопрос с риском'),
    x('Avval tanlang: variantlar bilan yoki tavakkal — variantsiz, oğzaki javob. Har töğri javob +10 ball, xato javob ball ayirmaydi.',
      'Aldın tańlań: variantlar menen yamasa táwekel — variantsız, awızeki juwap. Hár durıs juwapqa ball beriledi, qáte juwap ball almaydı.',
      'Сначала выберите: с вариантами или риск — устный ответ без вариантов. За каждый верный ответ +10 баллов, ошибка баллы не отнимает.'), { auction: true }),
  m('chest', 'contest', 'choice', 'choice', x('Sirli sandiq: savol tanla', 'Sırlı sandıq: soraw tańla', 'Таинственный сундук: выбери вопрос'),
    x('Raqamli sandiqlardan birini tanlang va savolini oching. Har töğri javob +10 ball.', 'Nomerli sandıqlardan birin tańlań hám sorawın ashıń. Hár durıs juwapqa ball beriledi.', 'Выберите один из пронумерованных сундуков и откройте вопрос. За каждый верный ответ +10 баллов.'), { chest: true }),
  m('teamduel', 'contest', 'choice', 'choice', x('Jamoaviy duel', 'Toparlar bellesiwi', 'Командная дуэль'),
    x('1 ga 1, 2 yoki 3 jamoa: kim birinchi qo‘l ko‘tarsa, o‘sha javob beradi. Xato bo‘lsa, navbat raqibga o‘tadi.',
      '1 ge 1, 2 yamasa 3 topar: kim birinshi qol kóterse, sol juwap beredi. Qáte bolsa, gezek qarsılasqa ótedi.',
      '1 на 1, 2 или 3 команды: отвечает тот, кто первым поднял руку. При ошибке ход переходит к сопернику.'), { team: true }),
  m('tournament', 'contest', 'choice', 'mixed', x('Yakuniy sinf turniri', 'Juwmaqlawshı klass turniri', 'Итоговый классный турнир'),
    x('Aralash savollar: variantli savollar va «To‘g‘ri/Xato» gaplar navbatma-navbat keladi.', 'Aralas sorawlar: variantlı sorawlar hám «Durıs/Qáte» gápler gezekpe-gezek keledi.', 'Смешанные вопросы: с вариантами и «Верно/Неверно» вперемешку.')),
  /* ── Sabab-oqibat va tahlil ── */
  m('causes', 'analysis', 'match', 'pairs', x('Sabab va oqibatni bog‘la', 'Sebep hám aqıbetti baylanıstır', 'Свяжи причину и следствие'),
    x('Har bir sababni uning oqibati bilan bog‘lang.', 'Hár bir sebepti onıń aqıbeti menen baylanıstırıń.', 'Соедините каждую причину с её следствием.')),
];

export const META: Record<GameKind, GameMeta> = Object.fromEntries(GAME_META.map((g) => [g.kind, g])) as Record<GameKind, GameMeta>;

/** a material of a removed game system (old kinds) */
export const isOldGame = (r: { type: string; game?: string }) => r.type === 'game' && !!r.game && !(r.game in META);
