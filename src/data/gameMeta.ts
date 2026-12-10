/*
 * Catalog of the 30 games: title, one-breath rules (read aloud in 15–20 seconds), category,
 * the engine that plays it, default timer and points. Titles/rules are trilingual.
 * Adding a game = add its kind to GAME_KINDS (types.ts), describe it here, and (if it is
 * generated) add a content builder in gameContent.ts.
 */
import type { GameKind, L } from './types';
import { uzLatin } from '@/lib/uzLatin';

/** titles / rules in three languages; Uzbek in the updated alphabet */
const x = (uz: string, kaa: string, ru: string): L => ({ uz: uzLatin(uz), kaa, ru });

export type GameCategory = 'duel' | 'chrono' | 'people' | 'map' | 'team';
export const GAME_CATEGORIES: GameCategory[] = ['duel', 'chrono', 'people', 'map', 'team'];
export const CATEGORY_LABEL: Record<GameCategory, L> = {
  duel: x('Tezkor duel va mantiq', 'Tez duel hám logika', 'Быстрая дуэль и логика'),
  chrono: x('Xronologiya va vaqt chizig‘i', 'Xronologiya hám waqıt sızıǵı', 'Хронология и лента времени'),
  people: x('Shaxslar, manbalar va atamalar', 'Tulǵalar, deregler hám terminler', 'Личности, источники и термины'),
  map: x('Xarita, makon va ramzlar', 'Karta, mákan hám belgiler', 'Карта, места и символы'),
  team: x('Jamoaviy hujum va tezkor raundlar', 'Toparlıq hújim hám tez raundlar', 'Командная атака и быстрые раунды'),
};

export type GameEngine = 'choice' | 'truefalse' | 'timeline' | 'matching' | 'era' | 'map' | 'whoami' | 'chest' | 'source' | 'route' | 'quick';
/** How a choice game plays and scores. */
export type ChoiceStyle = 'standard' | 'duo' | 'list' | 'blitz' | 'auction' | 'chain' | 'final';
export type TimerMode = 'question' | 'round' | 'off';

export interface GameMeta {
  kind: GameKind;
  cat: GameCategory;
  engine: GameEngine;
  style?: ChoiceStyle;
  title: L;
  rules: L;
  /** default timer for the arena panel */
  timer: { mode: TimerMode; sec: number };
  /** points for a correct answer */
  points: number;
  /** rounds per game (taken at random from the content) */
  rounds?: number;
}

const m = (kind: GameKind, cat: GameCategory, engine: GameEngine, title: L, rules: L, timer: GameMeta['timer'], points = 10, extra: Partial<GameMeta> = {}): GameMeta =>
  ({ kind, cat, engine, title, rules, timer, points, ...extra });
const Q = (sec: number) => ({ mode: 'question' as const, sec });
const R = (sec: number) => ({ mode: 'round' as const, sec });
const OFF = { mode: 'off' as const, sec: 30 };

export const GAME_META: GameMeta[] = [
  /* ── 1. Quick duel & logic ── */
  m('truefalse', 'duel', 'truefalse', x('Haqiqatmi yoki Afsona?', 'Haqıyqatpa yamasa Ápsana?', 'Правда или миф?'),
    x('Hukm o‘qiladi. Ikkala guruh bir vaqtda «Haqiqat» yoki «Afsona»ni tanlaydi. To‘g‘ri javob — +10 ball, so‘ng izoh.', 'Pikir oqıladı. Eki topar bir waqıtta «Haqıyqat» yamasa «Ápsana»nı tańlaydı. Durıs juwap — +10 ball, keyin túsinik.', 'Читается утверждение. Обе группы одновременно выбирают «Правда» или «Миф». Верно — +10 баллов, затем пояснение.'), Q(15)),
  m('whoisright', 'duel', 'choice', x('Kim haq? (2 pozitsiya bahsi)', 'Kim haq? (2 poziciya bahsı)', 'Кто прав? (спор двух позиций)'),
    x('Ikki pozitsiya beriladi. Navbatdagi guruh 30 soniyada qaysi biri haq ekanini asoslab aytadi. To‘g‘ri — +10.', 'Eki poziciya beriledi. Gezektegi topar 30 sekundta qaysısı haq ekenin dálillep aytadı. Durıs — +10.', 'Даны две позиции. Группа за 30 секунд объясняет, какая верна. Верно — +10.'), Q(30), 10, { style: 'duo' }),
  m('oddone', 'duel', 'choice', x('Ortiqchasini chiqar', 'Artıqshasın shıǵar', 'Найди лишнее'),
    x('To‘rtta tushuncha: uchtasi bir mavzuga tegishli, bittasi ortiqcha. Ortiqchasini toping — +10.', 'Tórt túsinik: úshewi bir temaǵa tiyisli, birewi artıqsha. Artıqshasın tabıń — +10.', 'Четыре понятия: три из одной темы, одно лишнее. Найдите лишнее — +10.'), Q(30)),
  m('causeeffect', 'duel', 'choice', x('Sabab yoki Natija?', 'Sebep yamasa Nátiyje?', 'Причина или следствие?'),
    x('Ikki hodisa ko‘rsatiladi. Savolga qarab qaysi biri sabab, qaysi biri natija ekanini toping — +10.', 'Eki hádiyse kórsetiledi. Sorawǵa qarap qaysısı sebep, qaysısı nátiyje ekenin tabıń — +10.', 'Показаны два события. Определите, что из них причина, а что — следствие. Верно — +10.'), Q(30), 10, { style: 'duo' }),
  m('whichfirst', 'duel', 'choice', x('Qaysi biri oldin?', 'Qaysısı aldın?', 'Что было раньше?'),
    x('Ikki voqea. Qaysi biri oldinroq sodir bo‘lganini 15 soniyada tanlang — +10.', 'Eki waqıya. Qaysısı aldınıraq júz bergenin 15 sekundta tańlań — +10.', 'Два события. За 15 секунд выберите, какое произошло раньше. Верно — +10.'), Q(15), 10, { style: 'duo' }),
  m('flashfact', 'duel', 'truefalse', x('Bir soniya — bir fakt', 'Bir sekund — bir fakt', 'Секунда — факт'),
    x('Qisqa fakt chiqadi: 10 soniyada «Haqiqat» yoki «Afsona». Tez o‘ylang — har to‘g‘ri javob +10.', 'Qısqa fakt shıǵadı: 10 sekundta «Haqıyqat» yamasa «Ápsana». Tez oylań — hár durıs juwap +10.', 'Короткий факт: за 10 секунд — «Правда» или «Миф». Думайте быстро — каждый верный ответ +10.'), Q(10)),

  /* ── 2. Chronology ── */
  m('timeline', 'chrono', 'timeline', x('Vaqt chizig‘ini tuzish', 'Waqıt sızıǵın dúziw', 'Собери ленту времени'),
    x('Voqealarni vaqt chizig‘iga eng qadimgisidan yangisigacha joylashtiring va «Tekshirish»ni bosing. Hammasi to‘g‘ri — +20.', 'Waqıyalardı waqıt sızıǵına eń áyyemgisinen jańasına shekem jaylastırıń hám «Tekseriw»di basıń. Hámmesi durıs — +20.', 'Расставьте события на ленте от древнейшего к новейшему и нажмите «Проверить». Всё верно — +20.'), R(120), 20),
  m('yearrange', 'chrono', 'choice', x('Yilni top (Diapazon)', 'Jıldı tap (Diapazon)', 'Найди год (диапазон)'),
    x('Voqea qaysi yillar oralig‘ida bo‘lganini to‘rtta diapazondan tanlang — +10.', 'Waqıya qaysı jıllar aralıǵında bolǵanın tórt diapazonnan tańlań — +10.', 'Выберите из четырёх диапазонов, когда произошло событие. Верно — +10.'), Q(20)),
  m('dateduel', 'chrono', 'choice', x('Sanalar dueli', 'Sánneler dueli', 'Дуэль дат'),
    x('Navbatdagi guruh voqeaning aniq yilini 15 soniyada topadi. Xato bo‘lsa, savol raqib guruhga o‘tadi — +10.', 'Gezektegi topar waqıyanıń anıq jılın 15 sekundta tabadı. Qáte bolsa, soraw qarsılas toparǵa ótedi — +10.', 'Группа за 15 секунд называет точный год. При ошибке вопрос переходит соперникам. Верно — +10.'), Q(15)),
  m('centuries', 'chrono', 'choice', x('Asrlar chorrahasi', 'Ásirler sorrahası', 'Перекрёсток веков'),
    x('Voqea qaysi asrda bo‘lganini toping. Eslatma: 1370-yil — XIV asr — +10.', 'Waqıya qaysı ásirde bolǵanın tabıń. Eskertpe: 1370-jıl — XIV ásir — +10.', 'Определите век события. Подсказка: 1370 год — XIV век. Верно — +10.'), Q(20)),
  m('brokenchrono', 'chrono', 'choice', x('O‘zgargan xronologiya', 'Ózgergen xronologiya', 'Сломанная хронология'),
    x('To‘rt voqea tartib bilan berilgan, lekin bitta sana o‘zgartirilgan. Xato sanani toping — +10.', 'Tórt waqıya tártip penen berilgen, biraq bir sáne ózgertilgen. Qáte sáneni tabıń — +10.', 'Четыре события по порядку, но одна дата изменена. Найдите ошибочную дату — +10.'), Q(30), 10, { style: 'list' }),
  m('erakey', 'chrono', 'choice', x('Davr kaliti', 'Dáwir gilti', 'Ключ эпохи'),
    x('Voqea qaysi mavzu yoki davrga tegishli ekanini toping — +10.', 'Waqıya qaysı tema yamasa dáwirge tiyisli ekenin tabıń — +10.', 'Определите, к какой теме или эпохе относится событие. Верно — +10.'), Q(20)),

  /* ── 3. People, sources & terms ── */
  m('whoami', 'people', 'whoami', x('Men kimman? (Detektiv)', 'Men kim? (Detektiv)', 'Кто я? (детектив)'),
    x('Faktlar birin-ketin ochiladi. Birinchi faktda topsangiz +40, keyin +30, +20, +10.', 'Faktler birim-birim ashıladı. Birinshi faktte tapsańız +40, keyin +30, +20, +10.', 'Факты открываются по одному. Угадали по первому — +40, затем +30, +20, +10.'), Q(45), 40),
  m('source', 'people', 'source', x('Manba egasini top', 'Derektiń iyesin tap', 'Найди автора источника'),
    x('Iqtibos yoki farmondan parcha o‘qiladi. Muallifi yoki davrini toping — +10.', 'Citata yamasa pármennen úzindi oqıladı. Avtorın yamasa dáwirin tabıń — +10.', 'Читается цитата или отрывок указа. Определите автора или эпоху. Верно — +10.'), Q(30)),
  m('chest', 'people', 'chest', x('Tarixiy sandiq (So‘z/Termin)', 'Tariyxıy sandıq (Sóz/Termin)', 'Исторический сундук (слово/термин)'),
    x('Ta’rifga qarab atamani harfma-harf toping. 6 ta xatoga haqqingiz bor. Topilsa — +20.', 'Anıqlamaǵa qarap termindi hárip-hárip tabıń. 6 qátege haqıńız bar. Tabılsa — +20.', 'По определению угадайте термин по буквам. Можно ошибиться 6 раз. Угадали — +20.'), OFF, 20),
  m('matching', 'people', 'matching', x('Juftini top (Shaxs — Hissa)', 'Jubın tap (Tulǵa — Úles)', 'Найди пару (личность — вклад)'),
    x('Kartochkalarni ikkitadan oching. Juftlik topilsa +10 va yana navbat sizda; topilmasa navbat raqibga o‘tadi.', 'Kartochkalardı ekewden ashıń. Jup tabılsa +10 hám jáne gezek sizde; tabılmasa gezek qarsılasqa ótedi.', 'Открывайте карточки по две. Нашли пару — +10 и ход снова ваш; нет — ход переходит соперникам.'), OFF),
  m('nickname', 'people', 'choice', x('Laqab va unvon', 'Laqap hám ataq', 'Прозвище и титул'),
    x('Laqab yoki unvon beriladi — u kimga tegishli ekanini toping — +10.', 'Laqap yamasa ataq beriledi — ol kimge tiyisli ekenin tabıń — +10.', 'Дано прозвище или титул — определите, кому он принадлежит. Верно — +10.'), Q(20)),
  m('termdef', 'people', 'choice', x('Atama izohi', 'Termin túsindirmesi', 'Толкование термина'),
    x('Atama beriladi. To‘rtta izohdan to‘g‘risini tanlang — +10.', 'Termin beriledi. Tórt túsindirmeden durısın tańlań — +10.', 'Дан термин. Выберите верное толкование из четырёх. Верно — +10.'), Q(20)),

  /* ── 4. Map, places & symbols ── */
  m('map', 'map', 'map', x('Xaritadan top', 'Kartadan tap', 'Найди на карте'),
    x('Ta’rif o‘qiladi — xaritada shu shaharni bosing. Birinchi urinishda topilsa — +10.', 'Táriyp oqıladı — kartada sol qalanı basıń. Birinshi urınısta tabılsa — +10.', 'Читается описание — нажмите этот город на карте. С первой попытки — +10.'), Q(20)),
  m('era', 'map', 'era', x('Qaysi davlat / Saltanat?', 'Qaysı mámleket / Saltanat?', 'Какое государство / держава?'),
    x('Belgilar birma-bir ochiladi. Qaysi davlat yoki saltanat ekanini toping: kamroq belgi — ko‘proq ball (30/20/10).', 'Belgiler birim-birim ashıladı. Qaysı mámleket yamasa saltanat ekenin tabıń: kemirek belgi — kóbirek ball (30/20/10).', 'Признаки открываются по одному. Определите государство: меньше подсказок — больше баллов (30/20/10).'), Q(30), 30),
  m('route', 'map', 'route', x('Yo‘nalish bo‘ylab sayohat', 'Baǵdar boyınsha sayaxat', 'Путешествие по маршруту'),
    x('Yo‘nalish bekatlari aralashib ketgan. Ularni boshidan oxirigacha to‘g‘ri tartibga keltiring — +20.', 'Baǵdar bekatları aralasıp ketken. Olardı basınan aqırına shekem durıs tártipke keltiriń — +20.', 'Остановки маршрута перепутаны. Расставьте их от начала до конца. Всё верно — +20.'), Q(60), 20),
  m('monument', 'map', 'choice', x('Tarixiy obida', 'Tariyxıy estelik', 'Исторический памятник'),
    x('Obida nomi beriladi — u qayerda joylashganini toping — +10.', 'Estelik atı beriledi — ol qay jerde jaylasqanın tabıń — +10.', 'Назван памятник — определите, где он находится. Верно — +10.'), Q(20)),
  m('neighbors', 'map', 'choice', x('Chegaradosh qo‘shnilar', 'Shegaralas qońsılar', 'Соседи по границе'),
    x('Davlat yoki o‘lkaning qo‘shnilari haqida savol. To‘g‘ri javobni tanlang — +10.', 'Mámleket yamasa ólkeniń qońsıları haqqında soraw. Durıs juwaptı tańlań — +10.', 'Вопрос о соседях государства или края. Выберите верный ответ — +10.'), Q(20)),
  m('mapfact', 'map', 'truefalse', x('Karta vs Fakt', 'Karta vs Fakt', 'Карта против факта'),
    x('Joylashuv haqidagi hukm: ikkala guruh «Haqiqat» yoki «Afsona»ni tanlaydi — +10.', 'Jaylasıw haqqındaǵı pikir: eki topar «Haqıyqat» yamasa «Ápsana»nı tańlaydı — +10.', 'Утверждение о местоположении: обе группы выбирают «Правда» или «Миф». Верно — +10.'), Q(15)),

  /* ── 5. Team attack & fast rounds ── */
  m('blitz', 'team', 'choice', x('Blits-estafeta (60s)', 'Blic-estafeta (60s)', 'Блиц-эстафета (60 с)'),
    x('Har guruhga 60 soniya. Savollarga ketma-ket javob bering: to‘g‘ri — +10, keyingisi darhol chiqadi. So‘ng navbat raqibga.', 'Hár toparǵa 60 sekund. Sorawlarǵa izbe-iz juwap beriń: durıs — +10, keyingisi dárhal shıǵadı. Keyin gezek qarsılasqa.', 'Каждой группе 60 секунд. Отвечайте подряд: верно — +10, сразу следующий вопрос. Затем ход соперникам.'), R(60), 10, { style: 'blitz' }),
  m('auction', 'team', 'choice', x('Auksion (Ball tikish)', 'Auksion (Ball tigiw)', 'Аукцион (ставка баллов)'),
    x('Guruh savolni ko‘rmasdan 10–50 ball tikadi, so‘ng savol ochiladi: to‘g‘ri — tikilgan ball qo‘shiladi, xato — ayiriladi.', 'Topar sorawdı kórmey turıp 10–50 ball tigedi, keyin soraw ashıladı: durıs — tigilgen ball qosıladı, qáte — alınadı.', 'Группа, не видя вопроса, ставит 10–50 баллов, затем вопрос открывается: верно — ставка прибавляется, ошибка — вычитается.'), Q(30), 10, { style: 'auction' }),
  m('threehints', 'team', 'whoami', x('1 ta so‘z — 3 ta ishora', '1 sóz — 3 belgi', '1 слово — 3 подсказки'),
    x('Uch ishora birin-ketin ochiladi. So‘zni 1-ishorada topsangiz +30, 2-da +20, 3-da +10.', 'Úsh belgi birim-birim ashıladı. Sózdi 1-belgide tapsańız +30, 2-de +20, 3-te +10.', 'Три подсказки открываются по очереди. Угадали после 1-й — +30, 2-й — +20, 3-й — +10.'), Q(30), 30),
  m('fixtext', 'team', 'choice', x('Xato matnni tuzat', 'Qáte tekstti dúzet', 'Исправь ошибку в тексте'),
    x('Uch gapdan iborat matnda bitta sana xato. Xato gapni toping va to‘g‘ri sanani ayting — +10.', 'Úsh gápten ibarat tekstte bir sáne qáte. Qáte gápti tabıń hám durıs sáneni aytıń — +10.', 'В тексте из трёх предложений одна дата неверна. Найдите её и назовите верную — +10.'), Q(30), 10, { style: 'list' }),
  m('chain', 'team', 'choice', x('Zanjir reaksiyasi', 'Shınjır reakciyası', 'Цепная реакция'),
    x('Guruhlar navbat bilan javob beradi. Har to‘g‘ri javob zanjirni uzaytiradi: +10, +20, +30… Xato zanjirni uzadi.', 'Toparlar gezek penen juwap beredi. Hár durıs juwap shınjırdı uzaytadı: +10, +20, +30… Qáte shınjırdı úzedi.', 'Группы отвечают по очереди. Каждый верный ответ удлиняет цепь: +10, +20, +30… Ошибка рвёт цепь.'), Q(20), 10, { style: 'chain' }),
  m('superfinal', 'team', 'choice', x('Super-final (Hal qiluvchi bahs)', 'Super-final (Sheshiwshi bahs)', 'Суперфинал (решающий спор)'),
    x('Eng qiyin savollar. Har to‘g‘ri javob — +20, xato — −10. 45 soniya o‘ylash vaqti. G‘olib shu yerda aniqlanadi!', 'Eń qıyın sorawlar. Hár durıs juwap — +20, qáte — −10. 45 sekund oylanıw waqtı. Jeńimpaz usı jerde anıqlanadı!', 'Самые трудные вопросы. Верно — +20, ошибка — −10. 45 секунд на раздумье. Здесь определяется победитель!'), Q(45), 20, { style: 'final' }),

  /* ── 6. Simple topic games (one board, strict +10 per correct item, no deductions) ── */
  m('quickpair', 'people', 'quick', x('Juftini top', 'Jubın tap', 'Найди пару'),
    x('Chap ustundan bittasini, so‘ng o‘ng ustundan uning juftini bosing. Har to‘g‘ri juftlik — +10 ball. Xato uchun ball ayirilmaydi.', 'Shep baǵanadan birewin, keyin oń baǵanadan onıń jubın basıń. Hár durıs juplıq — +10 ball. Qáte ushın ball alınbaydı.', 'Нажмите элемент слева, затем его пару справа. Каждая верная пара — +10 баллов. За ошибку баллы не снимаются.'), OFF),
  m('quicktf', 'duel', 'quick', x('To‘g‘rimi yoki Xato?', 'Durıspa yamasa Qáte?', 'Верно или неверно?'),
    x('Gapni o‘qing va «To‘g‘ri» yoki «Xato» tugmasini bosing. Har to‘g‘ri javob — +10 ball, so‘ng qisqa izoh.', 'Gápti oqıń hám «Durıs» yamasa «Qáte» túymesin basıń. Hár durıs juwap — +10 ball, keyin qısqa túsinik.', 'Прочитайте утверждение и нажмите «Верно» или «Неверно». Каждый верный ответ — +10 баллов, затем короткое пояснение.'), OFF),
  m('quickorder', 'chrono', 'quick', x('Ketma-ketlikni joylashtir', 'Izbe-izlikti jaylastır', 'Расставь по порядку'),
    x('Voqealarni bosib 1, 2, 3, 4 tartib raqamini qo‘ying (yoki sudrang) va «Tekshirish»ni bosing. Har to‘g‘ri joy — +10 ball.', 'Waqıyalardı basıp 1, 2, 3, 4 tártip nomerin qoyıń (yamasa súyreń) hám «Tekseriw»di basıń. Hár durıs orın — +10 ball.', 'Нажимайте события, чтобы пронумеровать их 1, 2, 3, 4 (или перетащите), и нажмите «Проверить». Каждое верное место — +10 баллов.'), OFF),
];

export const META: Record<GameKind, GameMeta> = Object.fromEntries(GAME_META.map((g) => [g.kind, g])) as Record<GameKind, GameMeta>;
