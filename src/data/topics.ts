import { l, type Grade, type HistEvent, type MCQ, type Term, type Topic, type Track } from './types';

/* Compact helpers for authoring bilingual content. */
const ev = (year: number, uz: string, kaa: string): HistEvent => ({ year, text: l(uz, kaa) });
const tm = (uzT: string, kaaT: string, uzD: string, kaaD: string): Term => ({ term: l(uzT, kaaT), def: l(uzD, kaaD) });
const q = (uz: string, kaa: string, opts: [string, string][], answer: number): MCQ => ({
  q: l(uz, kaa),
  options: opts.map(([a, b]) => l(a, b)),
  answer,
});
const p = (uz: string, kaa: string) => l(uz, kaa);

function topic(
  id: string, grade: Grade, track: Track, title: [string, string], summary: [string, string],
  points: ReturnType<typeof p>[], events: HistEvent[], terms: Term[], questions: MCQ[], videoMin = 12,
): Topic {
  return { id, grade, track, title: l(...title), summary: l(...summary), points, events, terms, questions, videoMin };
}

export const TOPICS: Topic[] = [
  /* ───────────────────────── 5-sinf: Tarixdan hikoyalar ───────────────────────── */
  topic('g5-sources', 5, 'general',
    ['Tarix fani va tarixiy manbalar', 'Tariyx páni hám tariyxıy deregler'],
    ['Tarix nimani o‘rganadi, manbalar qanday turlarga bo‘linadi va vaqt qanday hisoblanadi.', 'Tariyx neni úyrenedi, deregler qanday túrlerge bólinedi hám waqıt qalay esaplanadı.'],
    [
      p('Tarix — insoniyat o‘tmishini o‘rganuvchi fan', 'Tariyx — adamzat ótmishin úyreniwshi pán'),
      p('Moddiy manbalar: qurollar, idishlar, binolar xarobalari', 'Materiallıq deregler: qurallar, ıdıslar, imaratlar qaldıqları'),
      p('Yozma manbalar: bitiklar, qo‘lyozmalar, solnomalar', 'Jazba deregler: jazıwlar, qoljazbalar, jılnamalar'),
      p('Vaqt hisobi: asr, ming yillik, milodiy va miloddan avvalgi davr', 'Waqıt esabı: ásir, mıń jıllıq, bizdiń eramız hám b.e.sh. dáwir'),
    ],
    [
      ev(-3200, 'Shumerda mixxat yozuvi paydo bo‘ldi', 'Shumerde mıxxat jazıwı payda boldı'),
      ev(-776, 'Birinchi Olimpiya o‘yinlari o‘tkazildi', 'Birinshi Olimpiya oyınları ótkerildi'),
      ev(1822, 'Shampolon Misr iyerogliflarini o‘qidi', 'Shampolon Mısır iyerogliflerin oqıdı'),
    ],
    [
      tm('Arxeologiya', 'Arxeologiya', 'Qazishmalar orqali moddiy manbalarni o‘rganuvchi fan', 'Qazıwlar arqalı materiallıq dereklerdi úyreniwshi pán'),
      tm('Asr', 'Ásir', '100 yillik vaqt davri', '100 jıllıq waqıt dáwiri'),
      tm('Solnoma', 'Jılnama', 'Voqealar yilma-yil yozilgan tarixiy asar', 'Waqıyalar jılma-jıl jazılǵan tariyxıy shıǵarma'),
    ],
    [
      q('Bir asr necha yilga teng?', 'Bir ásir neshe jılǵa teń?', [['10', '10'], ['50', '50'], ['100', '100'], ['1000', '1000']], 2),
      q('Qaysi biri yozma manba hisoblanadi?', 'Qaysısı jazba derek bolıp esaplanadı?', [['Sopol idish', 'Qumıra ıdıs'], ['Qo‘lyozma', 'Qoljazba'], ['Tosh bolta', 'Tas balta'], ['Qal’a devori', 'Qala diywalı']], 1),
    ], 10),

  topic('g5-primitive', 5, 'general',
    ['Ibtidoiy odamlar va O‘zbekiston hududidagi ilk makonlar', 'Dáslepki adamlar hám Ózbekstan aymaǵındaǵı dáslepki mákanlar'],
    ['Selung‘ur va Teshiktosh g‘orlari, tosh qurollar, olovning kashf etilishi va dehqonchilikning boshlanishi.', 'Selunǵur hám Teshiktas úńgirleri, tas qurallar, ottıń ashılıwı hám diyqanshılıqtıń baslanıwı.'],
    [
      p('Farg‘onadagi Selung‘ur g‘ori — eng qadimgi makonlardan biri', 'Ferǵanadaǵı Selunǵur úńgiri — eń áyyemgi mákanlardıń biri'),
      p('Teshiktoshdan neandertal bola qoldiqlari topilgan (1938)', 'Teshiktastan neandertal bala qaldıqları tabılǵan (1938)'),
      p('Olovdan foydalanish hayotni tubdan o‘zgartirdi', 'Ottan paydalanıw turmıstı túpkilikli ózgertti'),
      p('Neolitda dehqonchilik va chorvachilik boshlandi', 'Neolitte diyqanshılıq hám sharwashılıq basladı'),
    ],
    [
      ev(-8000, 'Neolit: ilk dehqonchilik va chorvachilik', 'Neolit: dáslepki diyqanshılıq hám sharwashılıq'),
      ev(-4000, 'Kaltaminor madaniyati (Quyi Amudaryo)', 'Kaltaminar mádeniyatı (Tómengi Ámiwdárya)'),
      ev(1938, 'Teshiktosh g‘orida neandertal bola topildi', 'Teshiktas úńgirinde neandertal bala tabıldı'),
    ],
    [
      tm('Neolit', 'Neolit', 'Yangi tosh davri, ishlab chiqaruvchi xo‘jalik boshlangan davr', 'Jańa tas dáwiri, óndiriwshi xojalıq baslanǵan dáwir'),
      tm('Urug‘', 'Urıw', 'Qon-qarindoshlik asosidagi ibtidoiy jamoa', 'Qan-qarındaslıq tiykarındaǵı dáslepki jámáát'),
      tm('Kaltaminor madaniyati', 'Kaltaminar mádeniyatı', 'Quyi Amudaryo havzasidagi neolit davri ovchi-baliqchilar madaniyati', 'Tómengi Ámiwdárya basseynindegi neolit dáwiri ańshı-balıqshılar mádeniyatı'),
    ],
    [
      q('Teshiktosh g‘ori qaysi viloyatda joylashgan?', 'Teshiktas úńgiri qaysı wálayatta jaylasqan?', [['Surxondaryo', 'Surxandárya'], ['Xorazm', 'Xorezm'], ['Navoiy', 'Nawayı'], ['Andijon', 'Ánjan']], 0),
      q('Dehqonchilik qaysi davrda boshlangan?', 'Diyqanshılıq qaysı dáwirde baslanǵan?', [['Paleolit', 'Paleolit'], ['Neolit', 'Neolit'], ['Temir davri', 'Temir dáwiri'], ['O‘rta asrlar', 'Orta ásirler']], 1),
    ], 11),

  topic('g5-egypt', 5, 'general',
    ['Qadimgi Misr — Nil sovg‘asi', 'Áyyemgi Mısır — Nil sıylıǵı'],
    ['Nil vodiysida davlatning vujudga kelishi, fir’avnlar, piramidalar va iyeroglif yozuvi.', 'Nil oypatında mámlekettiń payda bolıwı, firawınlar, piramidalar hám iyeroglif jazıwı.'],
    [
      p('Nil daryosining toshqinlari dehqonchilik uchun asos bo‘lgan', 'Nil dáryasınıń tasqınları diyqanshılıq ushın tiykar bolǵan'),
      p('Taxminan mil. avv. 3100-yilda Yuqori va Quyi Misr birlashdi', 'Shama menen b.e.sh. 3100-jılı Joqarı hám Tómengi Mısır birlesti'),
      p('Xeops piramidasi — qadimgi dunyoning yetti mo‘jizasidan biri', 'Xeops piramidası — áyyemgi dúnyanıń jeti keremetiniń biri'),
      p('Iyeroglif yozuvi va papirus qog‘ozi', 'Iyeroglif jazıwı hám papirus qaǵazı'),
    ],
    [
      ev(-3100, 'Misr yagona davlatga birlashdi', 'Mısır birden-bir mámleketke birlesti'),
      ev(-2560, 'Xeops piramidasi qurib bitkazildi', 'Xeops piramidası qurıp pitkerildi'),
      ev(-1279, 'Ramzes II hukmronligi boshlandi', 'Ramzes II húkimdarlıǵı basladı'),
    ],
    [
      tm('Fir’avn', 'Firawın', 'Qadimgi Misr hukmdori', 'Áyyemgi Mısır húkimdarı'),
      tm('Iyeroglif', 'Iyeroglif', 'Rasm-belgilardan iborat qadimgi Misr yozuvi', 'Súwret-belgilerden ibarat áyyemgi Mısır jazıwı'),
      tm('Papirus', 'Papirus', 'Nil qamishidan tayyorlangan yozuv materiali', 'Nil qamısınan tayarlanǵan jazıw materialı'),
    ],
    [
      q('Qadimgi Misr qaysi daryo bo‘yida vujudga kelgan?', 'Áyyemgi Mısır qaysı dárya boyında payda bolǵan?', [['Furot', 'Efrat'], ['Hind', 'Ind'], ['Nil', 'Nil'], ['Amudaryo', 'Ámiwdárya']], 2),
      q('Eng katta piramida kimga atab qurilgan?', 'Eń úlken piramida kimge arnap qurılǵan?', [['Xeops', 'Xeops'], ['Tutanxamon', 'Tutanxamon'], ['Kleopatra', 'Kleopatra'], ['Ramzes II', 'Ramzes II']], 0),
    ], 14),

  topic('g5-khorezm', 5, 'general',
    ['«Avesto» va qadimgi Xorazm', '«Avesto» hám áyyemgi Xorezm'],
    ['Zardushtiylik ta’limoti, «Avesto» kitobi va Qoraqalpog‘istondagi qadimgi qal’alar: Qo‘yqirilganqal’a, Tuproqqal’a.', 'Zardushtiylik táliymatı, «Avesto» kitabı hám Qaraqalpaqstandaǵı áyyemgi qalalar: Qoyqırılǵanqala, Topıraqqala.'],
    [
      p('«Avesto» — zardushtiylikning muqaddas kitobi', '«Avesto» — zardushtiyliktiń muqaddes kitabı'),
      p('«Ezgu fikr, ezgu so‘z, ezgu amal» tamoyili', '«Jaqsı oy, jaqsı sóz, jaqsı is» principi'),
      p('Qo‘yqirilganqal’a — aylana shaklidagi ibodatxona-rasadxona', 'Qoyqırılǵanqala — dóńgelek formasındaǵı ibadatxana-observatoriya'),
      p('Tuproqqal’a — Xorazm shohlarining saroyi', 'Topıraqqala — Xorezm patshalarınıń sarayı'),
    ],
    [
      ev(-1000, '«Avesto»ning ilk qismlari shakllandi (taxm.)', '«Avesto»nıń dáslepki bólimleri qáliplesti (shama)'),
      ev(-400, 'Qo‘yqirilganqal’a qurildi (taxm.)', 'Qoyqırılǵanqala qurıldı (shama)'),
      ev(200, 'Tuproqqal’a saroyi gullab-yashnadi (taxm.)', 'Topıraqqala sarayı gúllenip rawajlandı (shama)'),
    ],
    [
      tm('Zardushtiylik', 'Zardushtiylik', 'Olov va ezgulikni ulug‘lagan qadimgi din', 'Ot hám jaqsılıqtı ullılaǵan áyyemgi din'),
      tm('Qal’a', 'Qala', 'Mudofaa devorlari bilan o‘ralgan istehkom', 'Qorǵanıw diywalları menen qorshalǵan bekinis'),
      tm('Tuproqqal’a', 'Topıraqqala', 'Ellikqal’a tumanidagi qadimgi Xorazm poytaxti xarobalari', 'Ellikqala rayonındaǵı áyyemgi Xorezm paytaxtı qaldıqları'),
    ],
    [
      q('Zardushtiylikning muqaddas kitobi qanday nomlanadi?', 'Zardushtiyliktiń muqaddes kitabı qalay ataladı?', [['«Avesto»', '«Avesto»'], ['«Qutadg‘u bilig»', '«Qutadǵu bilig»'], ['«Shohnoma»', '«Shahnama»'], ['«Boburnoma»', '«Baburnama»']], 0),
      q('Tuproqqal’a hozirgi qaysi hududda joylashgan?', 'Topıraqqala házirgi qaysı aymaqta jaylasqan?', [['Farg‘ona', 'Ferǵana'], ['Qoraqalpog‘iston', 'Qaraqalpaqstan'], ['Toshkent', 'Tashkent'], ['Qashqadaryo', 'Qashqadárya']], 1),
    ], 12),

  /* ───────────────────────── 6-sinf: Qadimgi dunyo ───────────────────────── */
  topic('g6-mesopotamia', 6, 'general',
    ['Qadimgi Mesopotamiya va Bobil', 'Áyyemgi Mesopotamiya hám Vavilon'],
    ['Dajla va Furot oralig‘ida shahar-davlatlar, mixxat yozuvi, Hammurapi qonunlari.', 'Tigr hám Efrat aralıǵında qala-mámleketler, mıxxat jazıwı, Xammurapi nızamları.'],
    [
      p('Shumer shahar-davlatlari: Ur, Uruk, Lagash', 'Shumer qala-mámleketleri: Ur, Uruk, Lagash'),
      p('Mixxat yozuvi loy taxtachalarga bitilgan', 'Mıxxat jazıwı palshıq taqtayshalarǵa jazılǵan'),
      p('Hammurapi qonunlari — eng qadimgi qonunlar to‘plamlaridan biri', 'Xammurapi nızamları — eń áyyemgi nızamlar toplamlarınıń biri'),
      p('Bobil osma bog‘lari afsonasi', 'Vavilon asılma baǵları ápsanası'),
    ],
    [
      ev(-3200, 'Shumerda mixxat yozuvi yaratildi', 'Shumerde mıxxat jazıwı jaratıldı'),
      ev(-1754, 'Hammurapi qonunlari tosh ustunga bitildi', 'Xammurapi nızamları tas baǵanaǵa jazıldı'),
      ev(-539, 'Bobilni forslar egalladi', 'Vavilondı parslar iyeledi'),
    ],
    [
      tm('Mixxat', 'Mıxxat', 'Loyga ponasimon belgilar bilan yozish usuli', 'Palshıqqa ponasımaq belgiler menen jazıw usılı'),
      tm('Zikkurat', 'Zikkurat', 'Pog‘onali ibodatxona minorasi', 'Basqıshlı ibadatxana minarası'),
    ],
    [
      q('Hammurapi qaysi davlat hukmdori edi?', 'Xammurapi qaysı mámlekettiń húkimdarı edi?', [['Misr', 'Mısır'], ['Bobil', 'Vavilon'], ['Fors', 'Pars'], ['Rim', 'Rim']], 1),
      q('Mesopotamiya qaysi daryolar oralig‘ida joylashgan?', 'Mesopotamiya qaysı dáryalar aralıǵında jaylasqan?', [['Nil va Hind', 'Nil hám Ind'], ['Amudaryo va Sirdaryo', 'Ámiwdárya hám Sırdárya'], ['Dajla va Furot', 'Tigr hám Efrat'], ['Gang va Yamuna', 'Gang hám Yamuna']], 2),
    ], 13),

  topic('g6-greece', 6, 'general',
    ['Qadimgi Yunoniston', 'Áyyemgi Greciya'],
    ['Polislar, Afina demokratiyasi, Olimpiya o‘yinlari, yunon-fors urushlari va antik madaniyat.', 'Polisler, Afina demokratiyası, Olimpiya oyınları, grek-pars urısları hám antik mádeniyat.'],
    [
      p('Polis — shahar-davlat: Afina va Sparta', 'Polis — qala-mámleket: Afina hám Sparta'),
      p('Afinada demokratiya Perikl davrida gullagan', 'Afinada demokratiya Perikl dáwirinde gúllengen'),
      p('Marafon jangi (mil. avv. 490) va forslar ustidan g‘alaba', 'Marafon sawashı (b.e.sh. 490) hám parslar ústinen jeńis'),
      p('Falsafa, teatr va Olimpiya o‘yinlari vatani', 'Filosofiya, teatr hám Olimpiya oyınlarınıń watanı'),
    ],
    [
      ev(-776, 'Ilk Olimpiya o‘yinlari', 'Dáslepki Olimpiya oyınları'),
      ev(-490, 'Marafon jangi', 'Marafon sawashı'),
      ev(-443, 'Perikl Afinani boshqara boshladi', 'Perikl Afinanı basqara basladı'),
    ],
    [
      tm('Polis', 'Polis', 'Qadimgi Yunonistondagi shahar-davlat', 'Áyyemgi Greciyadaǵı qala-mámleket'),
      tm('Demokratiya', 'Demokratiya', '«Xalq hokimiyati» — fuqarolar qaror qabul qiladigan boshqaruv', '«Xalıq húkimi» — puqaralar sheshim qabıllaytuǵın basqarıw'),
      tm('Akropol', 'Akropol', 'Shaharning tepalikdagi mustahkamlangan qismi', 'Qalanıń tóbeliktegi bekkemlengen bólegi'),
    ],
    [
      q('Ilk Olimpiya o‘yinlari qachon o‘tkazilgan?', 'Dáslepki Olimpiya oyınları qashan ótkerilgen?', [['Mil. avv. 776', 'B.e.sh. 776'], ['Mil. avv. 490', 'B.e.sh. 490'], ['Milodiy 476', 'B.e. 476'], ['Mil. avv. 3100', 'B.e.sh. 3100']], 0),
      q('Qaysi polis harbiy tarbiyasi bilan mashhur bo‘lgan?', 'Qaysı polis áskeriy tárbiyası menen belgili bolǵan?', [['Afina', 'Afina'], ['Korinf', 'Korinf'], ['Sparta', 'Sparta'], ['Milet', 'Milet']], 2),
    ], 15),

  topic('g6-rome', 6, 'general',
    ['Qadimgi Rim', 'Áyyemgi Rim'],
    ['Rimning asos solinishi, respublika, Yuliy Sezar, imperiya va G‘arbiy Rimning qulashi.', 'Rimniń tiykarı salınıwı, respublika, Yuliy Cezar, imperiya hám Batıs Rimniń qulawı.'],
    [
      p('Rivoyatga ko‘ra Rim mil. avv. 753-yilda asos solingan', 'Ańızǵa kóre Rim b.e.sh. 753-jılı tiykarı salınǵan'),
      p('Respublikani senat va konsullar boshqargan', 'Respublikanı senat hám konsullar basqarǵan'),
      p('Yuliy Sezar mil. avv. 44-yilda o‘ldirildi', 'Yuliy Cezar b.e.sh. 44-jılı óltirildi'),
      p('476-yil — G‘arbiy Rim imperiyasining qulashi', '476-jıl — Batıs Rim imperiyasınıń qulawı'),
    ],
    [
      ev(-753, 'Rim shahriga asos solindi (rivoyat)', 'Rim qalasınıń tiykarı salındı (ańız)'),
      ev(-509, 'Rimda respublika o‘rnatildi', 'Rimde respublika ornatıldı'),
      ev(-44, 'Yuliy Sezar o‘ldirildi', 'Yuliy Cezar óltirildi'),
      ev(476, 'G‘arbiy Rim imperiyasi quladi', 'Batıs Rim imperiyası quladı'),
    ],
    [
      tm('Senat', 'Senat', 'Rimdagi oqsoqollar kengashi', 'Rimdegi aqsaqallar keńesi'),
      tm('Gladiator', 'Gladiator', 'Amfiteatrda jang qilgan qul yoki asir', 'Amfiteatrda sawasqan qul yamasa tutqın'),
    ],
    [
      q('G‘arbiy Rim imperiyasi qaysi yilda qulagan?', 'Batıs Rim imperiyası qaysı jılı qulaǵan?', [['395', '395'], ['476', '476'], ['800', '800'], ['1453', '1453']], 1),
      q('Rim respublikasida qonunlarni qaysi organ muhokama qilgan?', 'Rim respublikasında nızamlardı qaysı organ talqılaǵan?', [['Senat', 'Senat'], ['Parlament', 'Parlament'], ['Qurultoy', 'Qurıltay'], ['Divan', 'Diywan']], 0),
    ], 14),

  topic('g6-alexander', 6, 'general',
    ['Iskandar yurishlari va Spitamen qo‘zg‘oloni', 'Iskandar júrisleri hám Spitamen kóterilisi'],
    ['Makedoniyalik Iskandarning Sharqqa yurishi, So‘g‘diyonada Spitamen boshchiligidagi qarshilik.', 'Makedoniyalı Iskandardıń Shıǵısqa júrisi, Soǵdıyanada Spitamen basshılıǵındaǵı qarsılıq.'],
    [
      p('Iskandar mil. avv. 334-yilda Sharqqa yurish boshladi', 'Iskandar b.e.sh. 334-jılı Shıǵısqa júris basladı'),
      p('Mil. avv. 329-yilda Marokandaga (Samarqand) kirdi', 'B.e.sh. 329-jılı Marakandaǵa (Samarqand) kirdi'),
      p('Spitamen 3 yil davomida bosqinchilarga qarshi kurashdi', 'Spitamen 3 jıl dawamında basqınshılarǵa qarsı gúresti'),
      p('Ellinizm — yunon va sharq madaniyatlarining qorishuvi', 'Ellinizm — grek hám shıǵıs mádeniyatlarınıń aralasıwı'),
    ],
    [
      ev(-334, 'Iskandarning Sharqqa yurishi boshlandi', 'Iskandardıń Shıǵısqa júrisi basladı'),
      ev(-329, 'Spitamen qo‘zg‘oloni boshlandi', 'Spitamen kóterilisi basladı'),
      ev(-323, 'Iskandar Bobilda vafot etdi', 'Iskandar Vavilonda qaytıs boldı'),
    ],
    [
      tm('Spitamen', 'Spitamen', 'So‘g‘diyona xalqining Iskandarga qarshi kurash yetakchisi', 'Soǵdıyana xalqınıń Iskandarǵa qarsı gúres basshısı'),
      tm('Ellinizm', 'Ellinizm', 'Yunon va Sharq madaniyatlari uyg‘unlashgan davr', 'Grek hám Shıǵıs mádeniyatları úylesken dáwir'),
      tm('Marokanda', 'Marakanda', 'Samarqandning antik davrdagi nomi', 'Samarqandtıń antik dáwirdegi atı'),
    ],
    [
      q('Iskandarga qarshi So‘g‘diyonada kim qo‘zg‘olon ko‘targan?', 'Iskandarǵa qarsı Soǵdıyanada kim kóteriliske basshılıq etken?', [['Shiroq', 'Shıraq'], ['To‘maris', 'Tomiris'], ['Spitamen', 'Spitamen'], ['Muqanna', 'Muqanna']], 2),
      q('Marokanda — qaysi shaharning qadimgi nomi?', 'Marakanda — qaysı qalanıń áyyemgi atı?', [['Buxoro', 'Buxara'], ['Samarqand', 'Samarqand'], ['Xiva', 'Xiywa'], ['Termiz', 'Termiz']], 1),
    ], 13),

  /* ───────────────────────── 7-sinf ───────────────────────── */
  topic('g7-ancient-states', 7, 'uzbekistan',
    ['Qadimgi davlatlar: Baqtriya, So‘g‘d, Xorazm', 'Áyyemgi mámleketler: Baqtriya, Soǵd, Xorezm'],
    ['O‘zbekiston hududidagi ilk davlat birlashmalari, Yunon-Baqtriya va Qang‘ davlati.', 'Ózbekstan aymaǵındaǵı dáslepki mámleketlik birlespeler, Grek-Baqtriya hám Qanǵ mámleketi.'],
    [
      p('Qadimgi Baqtriya va Katta Xorazm — ilk davlat birlashmalari', 'Áyyemgi Baqtriya hám Úlken Xorezm — dáslepki mámleketlik birlespeler'),
      p('Ahamoniylar davrida hudud satrapliklarga bo‘lingan', 'Ahamaniyler dáwirinde aymaq satraplıqlarǵa bólingen'),
      p('Yunon-Baqtriya podsholigi (mil. avv. III–II asrlar)', 'Grek-Baqtriya patshalıǵı (b.e.sh. III–II ásirler)'),
      p('Qang‘ davlati va Davan (Farg‘ona) davlati', 'Qanǵ mámleketi hám Dawan (Ferǵana) mámleketi'),
    ],
    [
      ev(-530, 'Kir II massagetlar bilan jangda halok bo‘ldi', 'Kir II massagetler menen sawasta qaza taptı'),
      ev(-250, 'Yunon-Baqtriya podsholigi tashkil topdi', 'Grek-Baqtriya patshalıǵı dúzildi'),
      ev(-200, 'Qang‘ davlati kuchaydi (taxm.)', 'Qanǵ mámleketi kúsheydi (shama)'),
    ],
    [
      tm('Satraplik', 'Satraplıq', 'Ahamoniylar davlatidagi viloyat', 'Ahamaniyler mámleketindegi wálayat'),
      tm('To‘maris', 'Tomiris', 'Kir II ga qarshi kurashgan massaget malikasi', 'Kir II ge qarsı gúresken massaget patshayımı'),
    ],
    [
      q('Kir II ga qarshi kurashgan massaget malikasi kim?', 'Kir II ge qarsı gúresken massaget patshayımı kim?', [['To‘maris', 'Tomiris'], ['Kleopatra', 'Kleopatra'], ['Bibixonim', 'Bibixanım'], ['Nodira', 'Nadira']], 0),
      q('Yunon-Baqtriya podsholigi taxminan qachon tashkil topgan?', 'Grek-Baqtriya patshalıǵı shama menen qashan dúzilgen?', [['Mil. avv. 250', 'B.e.sh. 250'], ['Milodiy 250', 'B.e. 250'], ['Mil. avv. 1000', 'B.e.sh. 1000'], ['Milodiy 750', 'B.e. 750']], 0),
    ], 14),

  topic('g7-kushan-silk', 7, 'uzbekistan',
    ['Kushon podsholigi va Buyuk Ipak yo‘li', 'Kushan patshalıǵı hám Ullı Jipek jolı'],
    ['Buyuk Ipak yo‘lining shakllanishi, karvon savdosi va Kushon davrida madaniyat.', 'Ullı Jipek jolınıń qáliplesiwi, kárwan sawdası hám Kushan dáwirinde mádeniyat.'],
    [
      p('Mil. avv. II asrda Chjan Szyan elchiligi Ipak yo‘lini ochdi', 'B.e.sh. II ásirde Chjan Cyan elshiligi Jipek jolın ashtı'),
      p('Yo‘l Xitoydan O‘rta Osiyo orqali O‘rta yer dengizigacha borgan', 'Jol Qıtaydan Orta Aziya arqalı Jer orta teńizine shekem barǵan'),
      p('Kushon hukmdori Kanishka davrida buddaviylik keng tarqalgan', 'Kushan húkimdarı Kanishka dáwirinde buddizm keń tarqalǵan'),
      p('Fayoztepa va Qoratepa — Termiz yaqinidagi budda yodgorliklari', 'Fayaztóbe hám Qaratóbe — Termiz janındaǵı budda estelikleri'),
    ],
    [
      ev(-138, 'Chjan Szyan G‘arbiy o‘lkaga yo‘lga chiqdi', 'Chjan Cyan Batıs ólkege jolǵa shıqtı'),
      ev(50, 'Kushon podsholigi tashkil topdi (taxm.)', 'Kushan patshalıǵı dúzildi (shama)'),
      ev(127, 'Kanishka hukmronligi boshlandi (taxm.)', 'Kanishka húkimdarlıǵı basladı (shama)'),
    ],
    [
      tm('Karvonsaroy', 'Kárwansaray', 'Savdo yo‘llaridagi mehmonxona va omborxona', 'Sawda jollarındaǵı qonaq úy hám qoyma'),
      tm('Buyuk Ipak yo‘li', 'Ullı Jipek jolı', 'Sharq va G‘arbni bog‘lagan xalqaro savdo yo‘llari tarmog‘i', 'Shıǵıs hám Batıstı baylanıstırǵan xalıqaralıq sawda jolları tarmaǵı'),
      tm('Kanishka', 'Kanishka', 'Kushon podsholigining eng mashhur hukmdori', 'Kushan patshalıǵınıń eń belgili húkimdarı'),
    ],
    [
      q('Buyuk Ipak yo‘li qaysi ikki mintaqani bog‘lagan?', 'Ullı Jipek jolı qaysı eki aymaqtı baylanıstırǵan?', [['Afrika va Amerika', 'Afrika hám Amerika'], ['Sharq va G‘arb', 'Shıǵıs hám Batıs'], ['Shimol va Janub qutbi', 'Arqa hám Qubla polyus'], ['Avstraliya va Osiyo', 'Avstraliya hám Aziya']], 1),
      q('Fayoztepa yodgorligi qaysi shahar yaqinida?', 'Fayaztóbe esteligi qaysı qala janında?', [['Termiz', 'Termiz'], ['Nukus', 'Nókis'], ['Qo‘qon', 'Qoqan'], ['Jizzax', 'Jizzax']], 0),
    ], 16),

  topic('g7-franks', 7, 'world',
    ['Ilk o‘rta asrlarda Yevropa: Franklar davlati', 'Erte orta ásirlerde Evropa: Franklar mámleketi'],
    ['Xlodvig, Karl Buyuk imperiyasi, feodal munosabatlar va Verden shartnomasi.', 'Xlodvig, Karl Ullı imperiyası, feodallıq qatnasıqlar hám Verden shártnaması.'],
    [
      p('Xlodvig franklarni birlashtirib, xristianlikni qabul qildi', 'Xlodvig franklardı birlestirip, xristianlıqtı qabılladı'),
      p('800-yilda Karl Buyuk imperator deb e’lon qilindi', '800-jılı Karl Ullı imperator dep járiyalandı'),
      p('Feodalizm: senyor, vassal va dehqonlar', 'Feodalizm: senyor, vassal hám diyqanlar'),
      p('843-yilgi Verden shartnomasi imperiyani uchga bo‘ldi', '843-jılǵı Verden shártnaması imperiyanı úshke bóldi'),
    ],
    [
      ev(481, 'Xlodvig franklar qiroli bo‘ldi', 'Xlodvig franklar koroli boldı'),
      ev(800, 'Karl Buyuk imperatorlik tojini kiydi', 'Karl Ullı imperatorlıq tájin kiydi'),
      ev(843, 'Verden shartnomasi imzolandi', 'Verden shártnaması dúzildi'),
    ],
    [
      tm('Vassal', 'Vassal', 'Senyordan yer olib, unga xizmat qilgan feodal', 'Senyordan jer alıp, oǵan xızmet etken feodal'),
      tm('Feod', 'Feod', 'Harbiy xizmat evaziga beriladigan meros yer-mulk', 'Áskeriy xızmet ushın beriletuǵın miyras jer-múlk'),
    ],
    [
      q('Karl Buyuk qaysi yilda imperator deb e’lon qilingan?', 'Karl Ullı qaysı jılı imperator dep járiyalanǵan?', [['476', '476'], ['622', '622'], ['800', '800'], ['1066', '1066']], 2),
      q('Verden shartnomasi natijasida nima sodir bo‘ldi?', 'Verden shártnaması nátiyjesinde ne júz berdi?', [['Imperiya uchga bo‘lindi', 'Imperiya úshke bólindi'], ['Rim tiklandi', 'Rim tiklendi'], ['Salib yurishi boshlandi', 'Salib júrisi basladı'], ['Amerika ochildi', 'Amerika ashıldı']], 0),
    ], 12),

  topic('g7-caliphate', 7, 'world',
    ['Arab xalifaligi va islom sivilizatsiyasi', 'Arab xalifalıǵı hám islam civilizaciyası'],
    ['Islomning vujudga kelishi, xalifalik, Movarounnahrning Arab xalifaligi tarkibiga kirishi.', 'Islamnıń payda bolıwı, xalifalıq, Máwerennahrdıń Arab xalifalıǵı quramına kiriwi.'],
    [
      p('622-yil — hijrat, musulmon taqvimining boshlanishi', '622-jıl — hijrat, musılman kalendarınıń baslanıwı'),
      p('Umaviylar va Abbosiylar sulolalari', 'Umayyadlar hám Abbasiyler dinastiyaları'),
      p('Qutayba ibn Muslim Movarounnahrni bosib oldi (705–715)', 'Qutayba ibn Muslim Máwerennahrdı basıp aldı (705–715)'),
      p('Bag‘doddagi «Bayt ul-hikma» — ilm markazi', 'Baǵdadtaǵı «Bayt ul-hikma» — ilim orayı'),
    ],
    [
      ev(622, 'Hijrat — Muhammad (s.a.v.) Madinaga ko‘chdi', 'Hijrat — Muhammed (s.a.v.) Mádinege kóshti'),
      ev(705, 'Qutayba ibn Muslimning Movarounnahrga yurishlari', 'Qutayba ibn Muslimniń Máwerennahrǵa júrisleri'),
      ev(750, 'Abbosiylar hokimiyat tepasiga keldi', 'Abbasiyler húkimet basına keldi'),
    ],
    [
      tm('Xalifa', 'Xalifa', 'Musulmon jamoasining diniy va dunyoviy rahbari', 'Musılman jámáátiniń diniy hám dúnyalıq basshısı'),
      tm('Movarounnahr', 'Máwerennahr', 'Amudaryo va Sirdaryo oralig‘idagi hudud', 'Ámiwdárya hám Sırdárya aralıǵındaǵı aymaq'),
      tm('Hijrat', 'Hijrat', 'Makkadan Madinaga ko‘chish (622-yil)', 'Mákkeden Mádinege kóship ótiw (622-jıl)'),
    ],
    [
      q('Hijriy taqvim qaysi yildan boshlanadi?', 'Hijriy kalendar qaysı jıldan baslanadı?', [['570', '570'], ['622', '622'], ['661', '661'], ['750', '750']], 1),
      q('Movarounnahr qaysi daryolar oralig‘ida?', 'Máwerennahr qaysı dáryalar aralıǵında?', [['Nil va Furot', 'Nil hám Efrat'], ['Amudaryo va Sirdaryo', 'Ámiwdárya hám Sırdárya'], ['Volga va Ural', 'Volga hám Ural'], ['Dajla va Furot', 'Tigr hám Efrat']], 1),
    ], 15),

  /* ───────────────────────── 8-sinf ───────────────────────── */
  topic('g8-renaissance-east', 8, 'uzbekistan',
    ['Somoniylar davri va Sharq Uyg‘onishi', 'Samaniyler dáwiri hám Shıǵıs Oyanıwı'],
    ['IX–XII asrlarda ilm-fan yuksalishi: al-Xorazmiy, Beruniy, Ibn Sino, Ma’mun akademiyasi.', 'IX–XII ásirlerde ilim-pánniń rawajlanıwı: al-Xorezmiy, Beruniy, Ibn Sina, Mamun akademiyası.'],
    [
      p('Ismoil Somoniy Buxoroni poytaxt qildi', 'Ismayıl Samaniy Buxaranı paytaxt etti'),
      p('Al-Xorazmiy — algebra va algoritm tushunchasi asoschisi', 'Al-Xorezmiy — algebra hám algoritm túsinigi tiykarlawshısı'),
      p('Ibn Sinoning «Tib qonunlari» Yevropada asrlar davomida o‘qitilgan', 'Ibn Sinanıń «Medicina nızamları» Evropada ásirler dawamında oqıtılǵan'),
      p('Xorazmda Ma’mun akademiyasi (XI asr boshi)', 'Xorezmde Mamun akademiyası (XI ásir bası)'),
    ],
    [
      ev(819, 'Somoniylar hokimiyati shakllana boshladi', 'Samaniyler húkimeti qáliplese basladı'),
      ev(892, 'Ismoil Somoniy hukmronligi boshlandi', 'Ismayıl Samaniy húkimdarlıǵı basladı'),
      ev(973, 'Abu Rayhon Beruniy tavallud topdi', 'Abu Rayhan Beruniy tuwıldı'),
      ev(980, 'Abu Ali ibn Sino tavallud topdi', 'Abu Ali ibn Sina tuwıldı'),
    ],
    [
      tm('Al-Xorazmiy', 'Al-Xorezmiy', '«Algebra» faniga nom bergan buyuk matematik', '«Algebra» pánine at bergen ullı matematik'),
      tm('Ibn Sino', 'Ibn Sina', '«Tib qonunlari» muallifi, buyuk tabib va faylasuf', '«Medicina nızamları» avtorı, ullı shıpaker hám filosof'),
      tm('Beruniy', 'Beruniy', '«Hindiston» asari muallifi, qomusiy olim', '«Hindstan» shıǵarmasınıń avtorı, enciklopedist alım'),
    ],
    [
      q('«Algebra» so‘zi qaysi olim asari bilan bog‘liq?', '«Algebra» sózi qaysı alımnıń shıǵarması menen baylanıslı?', [['Ibn Sino', 'Ibn Sina'], ['Al-Xorazmiy', 'Al-Xorezmiy'], ['Ulug‘bek', 'Ulıǵbek'], ['Farobiy', 'Farabiy']], 1),
      q('Somoniylar davlatining poytaxti qaysi shahar edi?', 'Samaniyler mámleketiniń paytaxtı qaysı qala edi?', [['Samarqand', 'Samarqand'], ['Urganch', 'Úrgenish'], ['Buxoro', 'Buxara'], ['Marv', 'Marv']], 2),
    ], 17),

  topic('g8-timurids', 8, 'uzbekistan',
    ['Amir Temur va Temuriylar davlati', 'Ámir Temur hám Temuriyler mámleketi'],
    ['Markazlashgan davlatning tashkil topishi, Samarqand poytaxti, Ulug‘bek rasadxonasi va Temuriylar Uyg‘onishi.', 'Orayılasqan mámlekettiń dúziliwi, Samarqand paytaxtı, Ulıǵbek observatoriyası hám Temuriyler Oyanıwı.'],
    [
      p('Amir Temur 1336-yilda Kesh yaqinida tug‘ildi', 'Ámir Temur 1336-jılı Kesh janında tuwıldı'),
      p('1370-yil Balx qurultoyida oliy hukmdor deb e’lon qilindi', '1370-jılı Balx qurıltayında joqarı húkimdar dep járiyalandı'),
      p('Samarqand — saltanat poytaxti; Ko‘ksaroy va Bibixonim masjidi', 'Samarqand — saltanat paytaxtı; Kóksaray hám Bibixanım meshiti'),
      p('Mirzo Ulug‘bek rasadxonasi va «Ziji jadidi Ko‘ragoniy»', 'Mirza Ulıǵbek observatoriyası hám «Ziji jadidi Kóragoniy»'),
    ],
    [
      ev(1336, 'Amir Temur tavallud topdi', 'Ámir Temur tuwıldı'),
      ev(1370, 'Balx qurultoyi — Temur oliy hukmdor', 'Balx qurıltayı — Temur joqarı húkimdar'),
      ev(1402, 'Anqara jangi', 'Ankara sawashı'),
      ev(1424, 'Ulug‘bek rasadxonasi qurilishi boshlandi', 'Ulıǵbek observatoriyasınıń qurılısı basladı'),
    ],
    [
      tm('Qurultoy', 'Qurıltay', 'Muhim davlat masalalari hal qilinadigan oliy kengash', 'Áhmiyetli mámleket máseleleri sheshiletuǵın joqarı keńes'),
      tm('«Temur tuzuklari»', '«Temur tuzıkleri»', 'Davlat boshqaruvi va harbiy ish haqidagi asar', 'Mámleket basqarıwı hám áskeriy is haqqındaǵı shıǵarma'),
      tm('Ulug‘bek', 'Ulıǵbek', 'Temurning nabirasi, astronom va hukmdor', 'Temurdıń aqlıǵı, astronom hám húkimdar'),
    ],
    [
      q('Amir Temur qaysi yilda oliy hukmdor deb e’lon qilingan?', 'Ámir Temur qaysı jılı joqarı húkimdar dep járiyalanǵan?', [['1336', '1336'], ['1370', '1370'], ['1402', '1402'], ['1405', '1405']], 1),
      q('Samarqanddagi rasadxonani kim qurdirgan?', 'Samarqandtaǵı observatoriyanı kim qurdırǵan?', [['Bobur', 'Babur'], ['Husayn Boyqaro', 'Husayn Bayqara'], ['Mirzo Ulug‘bek', 'Mirza Ulıǵbek'], ['Shayboniyxon', 'Shaybaniyxan']], 2),
    ], 18),

  topic('g8-discoveries', 8, 'world',
    ['Buyuk geografik kashfiyotlar', 'Ullı geografiyalıq ashılıwlar'],
    ['Kolumb, Vasko da Gama va Magellan sayohatlari hamda ularning jahon tarixiga ta’siri.', 'Kolumb, Vasko da Gama hám Magellan sayaxatları hám olardıń dúnya tariyxına tásiri.'],
    [
      p('Sabablar: Sharq bilan savdo, yangi yo‘llar izlash', 'Sebepler: Shıǵıs penen sawda, jańa jollardı izlew'),
      p('1492-yil — Kolumb Amerika qirg‘oqlariga yetib bordi', '1492-jıl — Kolumb Amerika jaǵalarına jetip bardı'),
      p('1498-yil — Vasko da Gama Hindistonga dengiz yo‘lini ochdi', '1498-jıl — Vasko da Gama Hindstanǵa teńiz jolın ashtı'),
      p('Magellan ekspeditsiyasi — birinchi dunyo bo‘ylab sayohat', 'Magellan ekspediciyası — birinshi dúnya boylap sayaxat'),
    ],
    [
      ev(1492, 'Kolumb Amerikaga yetib bordi', 'Kolumb Amerikaǵa jetip bardı'),
      ev(1498, 'Vasko da Gama Hindistonga yetdi', 'Vasko da Gama Hindstanǵa jetti'),
      ev(1519, 'Magellan ekspeditsiyasi yo‘lga chiqdi', 'Magellan ekspediciyası jolǵa shıqtı'),
    ],
    [
      tm('Karavella', 'Karavella', 'Uzoq dengiz safarlari uchun yengil yelkanli kema', 'Uzaq teńiz saparları ushın jeńil jelkenli keme'),
      tm('Mustamlaka', 'Kolonya', 'Boshqa davlat tomonidan bosib olingan va boshqariladigan hudud', 'Basqa mámleket tárepinen basıp alınǵan hám basqarılatuǵın aymaq'),
    ],
    [
      q('Hindistonga dengiz yo‘lini kim ochgan?', 'Hindstanǵa teńiz jolın kim ashqan?', [['Kolumb', 'Kolumb'], ['Vasko da Gama', 'Vasko da Gama'], ['Magellan', 'Magellan'], ['Kuk', 'Kuk']], 1),
      q('Kolumb Amerikaga qaysi yilda yetib borgan?', 'Kolumb Amerikaǵa qaysı jılı jetip barǵan?', [['1453', '1453'], ['1492', '1492'], ['1519', '1519'], ['1600', '1600']], 1),
    ], 14),

  topic('g8-renaissance-europe', 8, 'world',
    ['Yevropada Uyg‘onish davri va Reformatsiya', 'Evropada Oyanıw dáwiri hám Reformaciya'],
    ['Gumanizm, kitob bosish, Leonardo da Vinchi, Martin Lyuter va cherkov islohoti.', 'Gumanizm, kitap basıw, Leonardo da Vinchi, Martin Lyuter hám shirkew reforması.'],
    [
      p('Uyg‘onish Italiyada XIV asrda boshlangan', 'Oyanıw Italiyada XIV ásirde baslanǵan'),
      p('Gutenberg kitob bosish dastgohini yaratdi (~1450)', 'Gutenberg kitap basıw stanogın jarattı (~1450)'),
      p('Leonardo, Mikelanjelo, Rafael — Uyg‘onish titanlari', 'Leonardo, Mikelanjelo, Rafael — Oyanıw titanları'),
      p('1517-yil — Lyuterning 95 tezisi va Reformatsiya', '1517-jıl — Lyuterdiń 95 tezisi hám Reformaciya'),
    ],
    [
      ev(1450, 'Gutenberg kitob bosishni yo‘lga qo‘ydi (taxm.)', 'Gutenberg kitap basıwdı jolǵa qoydı (shama)'),
      ev(1503, 'Leonardo «Mona Liza» ustida ish boshladi', 'Leonardo «Mona Liza» ústinde jumıs basladı'),
      ev(1517, 'Lyuter 95 tezisni e’lon qildi', 'Lyuter 95 tezisti járiyaladı'),
    ],
    [
      tm('Gumanizm', 'Gumanizm', 'Insonni eng oliy qadriyat deb bilgan dunyoqarash', 'Adamdı eń joqarı qádiriyat dep bilgen dúnyaǵa kózqaras'),
      tm('Reformatsiya', 'Reformaciya', 'Katolik cherkovini isloh qilish harakati', 'Katolik shirkewin reformalaw háreketi'),
    ],
    [
      q('Reformatsiyani kim boshlab bergan?', 'Reformaciyanı kim baslap bergen?', [['Martin Lyuter', 'Martin Lyuter'], ['Kolumb', 'Kolumb'], ['Napoleon', 'Napoleon'], ['Galiley', 'Galiley']], 0),
      q('Uyg‘onish davri qaysi mamlakatda boshlangan?', 'Oyanıw dáwiri qaysı mámlekette baslanǵan?', [['Angliya', 'Angliya'], ['Italiya', 'Italiya'], ['Ispaniya', 'Ispaniya'], ['Rossiya', 'Rossiya']], 1),
    ], 13),

  /* ───────────────────────── 9-sinf ───────────────────────── */
  topic('g9-bukhara', 9, 'uzbekistan',
    ['Shayboniylar va Buxoro xonligi', 'Shaybaniyler hám Buxara xanlıǵı'],
    ['Shayboniyxonning Movarounnahrni egallashi, Abdullaxon II islohotlari va Buxoro xonligi.', 'Shaybaniyxannıń Máwerennahrdı iyelewi, Abdullaxan II reformaları hám Buxara xanlıǵı.'],
    [
      p('Shayboniyxon 1500–1501-yillarda Samarqandni egalladi', 'Shaybaniyxan 1500–1501-jılları Samarqandtı iyeledi'),
      p('Bobur Hindistonda Boburiylar saltanatiga asos soldi (1526)', 'Babur Hindstanda Baburiyler saltanatına tiykar saldı (1526)'),
      p('Abdullaxon II davrida pul va suv islohotlari', 'Abdullaxan II dáwirinde pul hám suw reformaları'),
      p('Ashtarxoniylar (1601) va Mang‘itlar (1756) sulolalari', 'Ashtarxaniyler (1601) hám Mańǵıtlar (1756) dinastiyaları'),
    ],
    [
      ev(1501, 'Shayboniyxon Samarqandni egalladi', 'Shaybaniyxan Samarqandtı iyeledi'),
      ev(1526, 'Panipat jangi — Boburiylar saltanati', 'Panipat sawashı — Baburiyler saltanatı'),
      ev(1601, 'Ashtarxoniylar sulolasi hokimiyatga keldi', 'Ashtarxaniyler dinastiyası húkimetke keldi'),
      ev(1756, 'Buxoroda Mang‘itlar sulolasi', 'Buxarada Mańǵıtlar dinastiyası'),
    ],
    [
      tm('Xonlik', 'Xanlıq', 'Xon boshqaradigan davlat', 'Xan basqaratuǵın mámleket'),
      tm('Bobur', 'Babur', '«Boburnoma» muallifi, Boburiylar saltanati asoschisi', '«Baburnama» avtorı, Baburiyler saltanatınıń tiykarlawshısı'),
    ],
    [
      q('Bobur Hindistonda saltanatga qaysi jangdan so‘ng asos solgan?', 'Babur Hindstanda saltanatqa qaysı sawashtan keyin tiykar salǵan?', [['Anqara', 'Ankara'], ['Panipat', 'Panipat'], ['Marafon', 'Marafon'], ['Kosovo', 'Kosovo']], 1),
      q('Buxoroda 1756-yilda qaysi sulola hokimiyatga kelgan?', 'Buxarada 1756-jılı qaysı dinastiya húkimetke kelgen?', [['Shayboniylar', 'Shaybaniyler'], ['Ashtarxoniylar', 'Ashtarxaniyler'], ['Mang‘itlar', 'Mańǵıtlar'], ['Qo‘ng‘irotlar', 'Qońırattar']], 2),
    ], 15),

  topic('g9-khiva-kokand', 9, 'uzbekistan',
    ['Xiva va Qo‘qon xonliklari, qoraqalpoqlar', 'Xiywa hám Qoqan xanlıqları, qaraqalpaqlar'],
    ['Xiva va Qo‘qon xonliklarining tashkil topishi, Quyi Amudaryodagi qoraqalpoqlar hayoti, Berdaq va Ajiniyoz ijodi.', 'Xiywa hám Qoqan xanlıqlarınıń dúziliwi, Tómengi Ámiwdáryadaǵı qaraqalpaqlar turmısı, Berdaq hám Ájiniyaz dóretiwshiligi.'],
    [
      p('Xiva xonligi 1512-yilda tashkil topdi', 'Xiywa xanlıǵı 1512-jılı dúzildi'),
      p('Qo‘qon xonligi XVIII asr boshida (1709) ajralib chiqdi', 'Qoqan xanlıǵı XVIII ásir basında (1709) bólinip shıqtı'),
      p('Qoraqalpoqlar Amudaryo deltasida dehqonchilik va chorvachilik bilan shug‘ullangan', 'Qaraqalpaqlar Ámiwdárya deltasında diyqanshılıq hám sharwashılıq penen shuǵıllanǵan'),
      p('Berdaq va Ajiniyoz — qoraqalpoq mumtoz adabiyoti namoyandalari', 'Berdaq hám Ájiniyaz — qaraqalpaq klassikalıq ádebiyatınıń wákilleri'),
    ],
    [
      ev(1512, 'Xiva xonligi tashkil topdi', 'Xiywa xanlıǵı dúzildi'),
      ev(1709, 'Qo‘qon xonligi tashkil topdi', 'Qoqan xanlıǵı dúzildi'),
      ev(1827, 'Berdaq shoir tavallud topdi', 'Berdaq shayır tuwıldı'),
      ev(1855, 'Ernazar Alako‘z boshchiligidagi qo‘zg‘olon', 'Ernazar Alakóz basshılıǵındaǵı kóterilis'),
    ],
    [
      tm('Berdaq', 'Berdaq', 'Qoraqalpoq xalqining mumtoz shoiri (1827–1900)', 'Qaraqalpaq xalqınıń klassik shayırı (1827–1900)'),
      tm('Ajiniyoz', 'Ájiniyaz', 'Qoraqalpoq shoiri, «Bozatov» dostoni muallifi', 'Qaraqalpaq shayırı, «Bozataw» dástanınıń avtorı'),
      tm('Ichon qal’a', 'Ishan qala', 'Xivaning devor bilan o‘ralgan ichki shahri', 'Xiywanıń diywal menen qorshalǵan ishki qalası'),
    ],
    [
      q('Xiva xonligi qaysi yilda tashkil topgan?', 'Xiywa xanlıǵı qaysı jılı dúzilgen?', [['1370', '1370'], ['1512', '1512'], ['1709', '1709'], ['1873', '1873']], 1),
      q('«Bozatov» dostonining muallifi kim?', '«Bozataw» dástanınıń avtorı kim?', [['Berdaq', 'Berdaq'], ['Ajiniyoz', 'Ájiniyaz'], ['Navoiy', 'Nawayı'], ['Ogahiy', 'Ógahiy']], 1),
    ], 16),

  topic('g9-french-revolution', 9, 'world',
    ['Buyuk Fransuz inqilobi', 'Ullı Francuz revolyuciyası'],
    ['Inqilob sabablari, Bastiliyaning olinishi, Inson va fuqaro huquqlari deklaratsiyasi, Napoleon.', 'Revolyuciya sebepleri, Bastiliyanıń alınıwı, Adam hám puqara huqıqları deklaraciyası, Napoleon.'],
    [
      p('Sabablar: moliyaviy inqiroz, tabaqaviy tengsizlik', 'Sebepler: finanslıq krizis, tabaqalıq teńsizlik'),
      p('1789-yil 14-iyul — Bastiliya qamoqxonasi olindi', '1789-jıl 14-iyul — Bastiliya qamaqxanası alındı'),
      p('«Erkinlik, tenglik, birodarlik» shiori', '«Erkinlik, teńlik, tuwısqanlıq» uranı'),
      p('1804-yil — Napoleon Bonapart imperator', '1804-jıl — Napoleon Bonapart imperator'),
    ],
    [
      ev(1789, 'Bastiliya olindi', 'Bastiliya alındı'),
      ev(1792, 'Fransiya respublika deb e’lon qilindi', 'Franciya respublika dep járiyalandı'),
      ev(1804, 'Napoleon imperator bo‘ldi', 'Napoleon imperator boldı'),
    ],
    [
      tm('Deklaratsiya', 'Deklaraciya', 'Rasmiy e’lon qilingan asosiy tamoyillar hujjati', 'Rásmiy járiyalanǵan tiykarǵı principler hújjeti'),
      tm('Bastiliya', 'Bastiliya', 'Parijdagi qirollik qamoqxona-qal’asi', 'Parijdegi koroldıq qamaqxana-qalası'),
    ],
    [
      q('Bastiliya qachon olingan?', 'Bastiliya qashan alınǵan?', [['1776-yil 4-iyul', '1776-jıl 4-iyul'], ['1789-yil 14-iyul', '1789-jıl 14-iyul'], ['1804-yil 2-dekabr', '1804-jıl 2-dekabr'], ['1815-yil 18-iyun', '1815-jıl 18-iyun']], 1),
      q('Fransuz inqilobi shiori qaysi?', 'Francuz revolyuciyasınıń uranı qaysı?', [['«Non va tinchlik»', '«Nan hám tınıshlıq»'], ['«Erkinlik, tenglik, birodarlik»', '«Erkinlik, teńlik, tuwısqanlıq»'], ['«Xudo, qirol, vatan»', '«Quday, korol, watan»'], ['«Hamma hokimiyat sovetlarga»', '«Barlıq húkimet sovetlerge»']], 1),
    ], 14),

  topic('g9-industrial', 9, 'world',
    ['Sanoat to‘ntarishi', 'Sanaat tóńkerisi'],
    ['Angliyada mashinalashgan ishlab chiqarish, bug‘ mashinasi, temir yo‘l va jamiyatdagi o‘zgarishlar.', 'Angliyada mashinalasqan óndiris, puw mashinası, temir jol hám jámiyettegi ózgerisler.'],
    [
      p('Sanoat to‘ntarishi XVIII asr o‘rtalarida Angliyada boshlandi', 'Sanaat tóńkerisi XVIII ásir ortalarında Angliyada basladı'),
      p('Jeyms Uatt bug‘ mashinasini takomillashtirdi (1769)', 'Djeyms Uatt puw mashinasın jetilistirdi (1769)'),
      p('Fabrikalar va shaharlarning tez o‘sishi', 'Fabrikalar hám qalalardıń tez ósiwi'),
      p('Ishchilar sinfi va yangi ijtimoiy muammolar', 'Jumısshılar klası hám jańa sociallıq mashqalalar'),
    ],
    [
      ev(1764, 'Xargrivs «Jenni» yigiruv mashinasini yaratdi', 'Xargrivs «Djenni» iyiriw mashinasın jarattı'),
      ev(1769, 'Uattning bug‘ mashinasi patenti', 'Uatttıń puw mashinası patenti'),
      ev(1830, 'Liverpul–Manchester temir yo‘li ochildi', 'Liverpul–Manchester temir jolı ashıldı'),
    ],
    [
      tm('Fabrika', 'Fabrika', 'Mashinalar yordamida mahsulot ishlab chiqaradigan korxona', 'Mashinalar járdeminde ónim óndiretuǵın kárxana'),
      tm('Urbanizatsiya', 'Urbanizaciya', 'Shaharlar va shahar aholisining o‘sishi', 'Qalalar hám qala xalqınıń ósiwi'),
    ],
    [
      q('Sanoat to‘ntarishi qaysi mamlakatda boshlangan?', 'Sanaat tóńkerisi qaysı mámlekette baslanǵan?', [['Fransiya', 'Franciya'], ['Angliya', 'Angliya'], ['AQSH', 'AQSH'], ['Germaniya', 'Germaniya']], 1),
      q('Bug‘ mashinasini takomillashtirgan ixtirochi kim?', 'Puw mashinasın jetilistirgen oylap tabıwshı kim?', [['Jeyms Uatt', 'Djeyms Uatt'], ['Tomas Edison', 'Tomas Edison'], ['Isaak Nyuton', 'Isaak Nyuton'], ['Aleksandr Bell', 'Aleksandr Bell']], 0),
    ], 12),

  /* ───────────────────────── 10-sinf ───────────────────────── */
  topic('g10-russian-conquest', 10, 'uzbekistan',
    ['Rossiya imperiyasining O‘rta Osiyoni bosib olishi', 'Rossiya imperiyasınıń Orta Aziyanı basıp alıwı'],
    ['Toshkentning olinishi, Turkiston general-gubernatorligi, Xiva va Qo‘qon taqdiri, Amudaryo bo‘limi.', 'Tashkenttiń alınıwı, Túrkstan general-gubernatorlıǵı, Xiywa hám Qoqan táǵdiri, Ámiwdárya bólimi.'],
    [
      p('1865-yil — Toshkent qamal qilinib egallandi', '1865-jıl — Tashkent qamalıp iyelendi'),
      p('1867-yil — Turkiston general-gubernatorligi tuzildi', '1867-jıl — Túrkstan general-gubernatorlıǵı dúzildi'),
      p('1873-yil — Xiva xonligi Rossiya protektoratiga aylandi; Amudaryo bo‘limi tashkil etildi', '1873-jıl — Xiywa xanlıǵı Rossiya protektoratına aylandı; Ámiwdárya bólimi dúzildi'),
      p('1876-yil — Qo‘qon xonligi tugatildi', '1876-jıl — Qoqan xanlıǵı saplastırıldı'),
    ],
    [
      ev(1865, 'Toshkent egallandi', 'Tashkent iyelendi'),
      ev(1867, 'Turkiston general-gubernatorligi tuzildi', 'Túrkstan general-gubernatorlıǵı dúzildi'),
      ev(1873, 'Xiva yurishi va Gandimiyon shartnomasi', 'Xiywa júrisi hám Gandimiyan shártnaması'),
      ev(1876, 'Qo‘qon xonligi tugatildi', 'Qoqan xanlıǵı saplastırıldı'),
    ],
    [
      tm('Protektorat', 'Protektorat', 'Ichki boshqaruvi saqlangan, ammo boshqa davlatga qaram hudud', 'Ishki basqarıwı saqlanǵan, biraq basqa mámleketke ǵárezli aymaq'),
      tm('Amudaryo bo‘limi', 'Ámiwdárya bólimi', '1873-yilda Amudaryoning o‘ng sohilida tuzilgan ma’muriy birlik', '1873-jılı Ámiwdáryanıń oń jaǵasında dúzilgen basqarıw birligi'),
    ],
    [
      q('Toshkent qaysi yilda Rossiya imperiyasi tomonidan egallangan?', 'Tashkent qaysı jılı Rossiya imperiyası tárepinen iyelengen?', [['1853', '1853'], ['1865', '1865'], ['1873', '1873'], ['1917', '1917']], 1),
      q('Qo‘qon xonligi qaysi yilda tugatilgan?', 'Qoqan xanlıǵı qaysı jılı saplastırılǵan?', [['1868', '1868'], ['1873', '1873'], ['1876', '1876'], ['1920', '1920']], 2),
    ], 16),

  topic('g10-jadids', 10, 'uzbekistan',
    ['Jadidchilik harakati', 'Jadidshilik háreketi'],
    ['Yangi usul maktablari, matbuot va teatr: Behbudiy, Munavvar qori, Avloniy, Fitrat.', 'Jańa usıl mektepleri, baspasóz hám teatr: Behbudiy, Munawwar qarı, Awloniy, Fitrat.'],
    [
      p('Jadidlar ta’lim orqali millatni taraqqiy ettirishni maqsad qilgan', 'Jadidler tálim arqalı milletti rawajlandırıwdı maqset etken'),
      p('Yangi usul maktablari — tovush usulida savod o‘rgatish', 'Jańa usıl mektepleri — dawıs usılında sawat úyretiw'),
      p('Behbudiyning «Padarkush» dramasi — ilk o‘zbek dramasi', 'Behbudiydiń «Padarkush» draması — dáslepki ózbek draması'),
      p('Gazeta va jurnallar: «Taraqqiy», «Oyna», «Sadoi Turkiston»', 'Gazeta hám jurnallar: «Taraqqiy», «Oyna», «Sadoi Túrkstan»'),
    ],
    [
      ev(1901, 'Munavvar qori Toshkentda yangi usul maktabini ochdi', 'Munawwar qarı Tashkentte jańa usıl mektebin ashtı'),
      ev(1906, '«Taraqqiy» gazetasi chiqa boshladi', '«Taraqqiy» gazetası shıǵa basladı'),
      ev(1913, '«Padarkush» dramasi nashr etildi', '«Padarkush» draması baspadan shıqtı'),
    ],
    [
      tm('Jadid', 'Jadid', '«Yangi» — ma’rifatparvar islohotchi', '«Jańa» — aǵartıwshı reformator'),
      tm('Mahmudxo‘ja Behbudiy', 'Mahmudxoja Behbudiy', 'Turkiston jadidlarining otasi, «Padarkush» muallifi', 'Túrkstan jadidleriniń atası, «Padarkush» avtorı'),
    ],
    [
      q('«Padarkush» dramasining muallifi kim?', '«Padarkush» dramasınıń avtorı kim?', [['Fitrat', 'Fitrat'], ['Behbudiy', 'Behbudiy'], ['Cho‘lpon', 'Shólpan'], ['Avloniy', 'Awloniy']], 1),
      q('Jadidlar asosiy e’tiborni nimaga qaratgan?', 'Jadidler tiykarǵı itibardı neǵe qaratqan?', [['Harbiy yurishlarga', 'Áskeriy júrislerge'], ['Ta’lim va ma’rifatga', 'Tálim hám aǵartıwǵa'], ['Savdoni taqiqlashga', 'Sawdanı qadaǵan etiwge'], ['Qishloq xo‘jaligini tugatishga', 'Awıl xojalıǵın saplastırıwǵa']], 1),
    ], 15),

  topic('g10-ww1', 10, 'world',
    ['Birinchi jahon urushi', 'Birinshi jáhán urısı'],
    ['Urush sabablari, Antanta va Uchlar ittifoqi, asosiy janglar va Versal tinchlik shartnomasi.', 'Urıs sebepleri, Antanta hám Úshler awqamı, tiykarǵı sawashlar hám Versal tınıshlıq shártnaması.'],
    [
      p('Sabab: buyuk davlatlarning mustamlakalar uchun raqobati', 'Sebep: ullı mámleketlerdiń koloniyalar ushın básekisi'),
      p('Bahona: 1914-yil 28-iyun, Sarayevo qotilligi', 'Bahana: 1914-jıl 28-iyun, Sarayevo qastanlıǵı'),
      p('1916-yil — Turkistonda mardikorlikka qarshi qo‘zg‘olon', '1916-jıl — Túrkstanda mardikarlıqqa qarsı kóterilis'),
      p('1918-yil 11-noyabr — Kompyen sulhi, 1919 — Versal', '1918-jıl 11-noyabr — Kompyen bitimi, 1919 — Versal'),
    ],
    [
      ev(1914, 'Birinchi jahon urushi boshlandi', 'Birinshi jáhán urısı basladı'),
      ev(1916, 'Turkistonda xalq qo‘zg‘oloni', 'Túrkstanda xalıq kóterilisi'),
      ev(1918, 'Urush yakunlandi (Kompyen sulhi)', 'Urıs juwmaqlandı (Kompyen bitimi)'),
      ev(1919, 'Versal tinchlik shartnomasi', 'Versal tınıshlıq shártnaması'),
    ],
    [
      tm('Antanta', 'Antanta', 'Angliya, Fransiya va Rossiya harbiy ittifoqi', 'Angliya, Franciya hám Rossiya áskeriy awqamı'),
      tm('Mardikorlik', 'Mardikarlıq', 'Front orti ishlariga majburiy safarbarlik (1916)', 'Front artı jumıslarına májbúriy jumılıs (1916)'),
    ],
    [
      q('Birinchi jahon urushiga bahona bo‘lgan voqea qaysi shaharda sodir bo‘lgan?', 'Birinshi jáhán urısına bahana bolǵan waqıya qaysı qalada júz bergen?', [['Parij', 'Parij'], ['Sarayevo', 'Sarayevo'], ['Berlin', 'Berlin'], ['Vena', 'Vena']], 1),
      q('Antanta tarkibiga qaysi davlat kirmagan?', 'Antanta quramına qaysı mámleket kirmegen?', [['Angliya', 'Angliya'], ['Fransiya', 'Franciya'], ['Germaniya', 'Germaniya'], ['Rossiya', 'Rossiya']], 2),
    ], 18),

  topic('g10-ww2', 10, 'world',
    ['Ikkinchi jahon urushi', 'Ekinshi jáhán urısı'],
    ['Urushning boshlanishi, asosiy bosqichlari, O‘zbekiston va Qoraqalpog‘istonning g‘alabaga qo‘shgan hissasi.', 'Urıstıń baslanıwı, tiykarǵı basqıshları, Ózbekstan hám Qaraqalpaqstannıń jeńiske qosqan úlesi.'],
    [
      p('1939-yil 1-sentyabr — Germaniya Polshaga hujum qildi', '1939-jıl 1-sentyabr — Germaniya Polshaǵa hújim etti'),
      p('Stalingrad jangi — urushdagi burilish nuqtasi', 'Stalingrad sawashı — urıstaǵı burılıs noqatı'),
      p('O‘zbekiston evakuatsiya qilingan zavodlar va bolalarni qabul qildi', 'Ózbekstan evakuaciya etilgen zavodlar hám balalardı qabılladı'),
      p('1945-yil 9-may va 2-sentyabr — urushning yakuni', '1945-jıl 9-may hám 2-sentyabr — urıstıń juwmaǵı'),
    ],
    [
      ev(1939, 'Germaniya Polshaga hujum qildi', 'Germaniya Polshaǵa hújim etti'),
      ev(1941, 'Germaniya SSSRga hujum qildi', 'Germaniya SSSRge hújim etti'),
      ev(1943, 'Stalingrad jangi yakunlandi', 'Stalingrad sawashı juwmaqlandı'),
      ev(1945, 'Ikkinchi jahon urushi tugadi', 'Ekinshi jáhán urısı tamamlandı'),
    ],
    [
      tm('Evakuatsiya', 'Evakuaciya', 'Aholi va korxonalarni xavfsiz hududga ko‘chirish', 'Xalıq hám kárxanalardı qáwipsiz aymaqqa kóshiriw'),
      tm('Antigitler koalitsiyasi', 'Antigitler koaliciyası', 'Fashistlar Germaniyasiga qarshi davlatlar ittifoqi', 'Fashistlik Germaniyaǵa qarsı mámleketler awqamı'),
    ],
    [
      q('Ikkinchi jahon urushi qachon boshlangan?', 'Ekinshi jáhán urısı qashan baslanǵan?', [['1914-yil', '1914-jıl'], ['1939-yil', '1939-jıl'], ['1941-yil', '1941-jıl'], ['1945-yil', '1945-jıl']], 1),
      q('Urushda burilish yasagan jang qaysi?', 'Urısta burılıs jasaǵan sawash qaysı?', [['Stalingrad jangi', 'Stalingrad sawashı'], ['Marafon jangi', 'Marafon sawashı'], ['Panipat jangi', 'Panipat sawashı'], ['Anqara jangi', 'Ankara sawashı']], 0),
    ], 20),

  /* ───────────────────────── 11-sinf ───────────────────────── */
  topic('g11-independence', 11, 'uzbekistan',
    ['O‘zbekiston Respublikasi mustaqilligi', 'Ózbekstan Respublikası ǵárezsizligi'],
    ['Mustaqillikning e’lon qilinishi, Konstitutsiya, milliy valyuta va xalqaro e’tirof.', 'Ǵárezsizliktiń járiyalanıwı, Konstituciya, milliy valyuta hám xalıqaralıq tán alınıw.'],
    [
      p('1991-yil 31-avgust — Davlat mustaqilligi e’lon qilindi', '1991-jıl 31-avgust — Mámleketlik ǵárezsizlik járiyalandı'),
      p('1992-yil 2-mart — O‘zbekiston BMT a’zosi bo‘ldi', '1992-jıl 2-mart — Ózbekstan BMShqa aǵza boldı'),
      p('1992-yil 8-dekabr — Konstitutsiya qabul qilindi', '1992-jıl 8-dekabr — Konstituciya qabıllandı'),
      p('1994-yil 1-iyul — so‘m milliy valyuta sifatida muomalaga kiritildi', '1994-jıl 1-iyul — swm milliy valyuta retinde aylanısqa kirgizildi'),
    ],
    [
      ev(1991, 'Mustaqillik e’lon qilindi', 'Ǵárezsizlik járiyalandı'),
      ev(1992, 'O‘zbekiston Konstitutsiyasi qabul qilindi', 'Ózbekstan Konstituciyası qabıllandı'),
      ev(1994, 'Milliy valyuta — so‘m muomalaga kiritildi', 'Milliy valyuta — swm aylanısqa kirgizildi'),
    ],
    [
      tm('Suverenitet', 'Suverenitet', 'Davlatning ichki va tashqi ishlarda mustaqilligi', 'Mámlekettiń ishki hám sırtqı islerde ǵárezsizligi'),
      tm('Konstitutsiya', 'Konstituciya', 'Davlatning asosiy qonuni', 'Mámlekettiń tiykarǵı nızamı'),
    ],
    [
      q('O‘zbekiston Konstitutsiyasi qachon qabul qilingan?', 'Ózbekstan Konstituciyası qashan qabıllanǵan?', [['1991-yil 31-avgust', '1991-jıl 31-avgust'], ['1992-yil 8-dekabr', '1992-jıl 8-dekabr'], ['1994-yil 1-iyul', '1994-jıl 1-iyul'], ['1992-yil 2-mart', '1992-jıl 2-mart']], 1),
      q('O‘zbekiston qachon BMT a’zosi bo‘lgan?', 'Ózbekstan qashan BMShqa aǵza bolǵan?', [['1991', '1991'], ['1992', '1992'], ['1995', '1995'], ['2000', '2000']], 1),
    ], 18),

  topic('g11-karakalpakstan', 11, 'uzbekistan',
    ['Qoraqalpog‘iston Respublikasi tarixi (XX–XXI asrlar)', 'Qaraqalpaqstan Respublikası tariyxı (XX–XXI ásirler)'],
    ['Qoraqalpoq muxtoriyatining shakllanishi, O‘zbekiston tarkibiga kirishi, suverenitet va Orol muammosi.', 'Qaraqalpaq avtonomiyasınıń qáliplesiwi, Ózbekstan quramına kiriwi, suverenitet hám Aral mashqalası.'],
    [
      p('1925-yil — Qoraqalpoq muxtor viloyati tuzildi', '1925-jıl — Qaraqalpaq avtonomiyalı oblastı dúzildi'),
      p('1932-yil — Qoraqalpoq ASSR', '1932-jıl — Qaraqalpaq ASSR'),
      p('1936-yil — O‘zbekiston SSR tarkibiga kirdi', '1936-jıl — Ózbekstan SSR quramına kirdi'),
      p('1990-yil 14-dekabr — Davlat suvereniteti deklaratsiyasi; Orol fojiasi va uni yumshatish choralari', '1990-jıl 14-dekabr — Mámleketlik suverenitet deklaraciyası; Aral apatı hám onı jumsartıw ilajları'),
    ],
    [
      ev(1925, 'Qoraqalpoq muxtor viloyati tuzildi', 'Qaraqalpaq avtonomiyalı oblastı dúzildi'),
      ev(1932, 'Qoraqalpoq ASSR tashkil topdi', 'Qaraqalpaq ASSR dúzildi'),
      ev(1936, 'O‘zbekiston SSR tarkibiga kirdi', 'Ózbekstan SSR quramına kirdi'),
      ev(1990, 'Suverenitet deklaratsiyasi qabul qilindi', 'Suverenitet deklaraciyası qabıllandı'),
    ],
    [
      tm('Muxtoriyat', 'Avtonomiya', 'Davlat tarkibidagi o‘zini o‘zi boshqarish huquqi', 'Mámleket quramındaǵı ózin-ózi basqarıw huqıqı'),
      tm('Nukus', 'Nókis', 'Qoraqalpog‘iston Respublikasi poytaxti (1932-yildan)', 'Qaraqalpaqstan Respublikası paytaxtı (1932-jıldan)'),
      tm('Orol fojiasi', 'Aral apatı', 'Orol dengizining qurishi bilan bog‘liq ekologik ofat', 'Aral teńiziniń qurıwı menen baylanıslı ekologiyalıq apat'),
    ],
    [
      q('Qoraqalpog‘iston qaysi yilda O‘zbekiston tarkibiga kirgan?', 'Qaraqalpaqstan qaysı jılı Ózbekstan quramına kirgen?', [['1925', '1925'], ['1932', '1932'], ['1936', '1936'], ['1991', '1991']], 2),
      q('Qoraqalpog‘iston Respublikasining poytaxti qaysi shahar?', 'Qaraqalpaqstan Respublikasınıń paytaxtı qaysı qala?', [['Xo‘jayli', 'Xojeli'], ['To‘rtko‘l', 'Tórtkúl'], ['Nukus', 'Nókis'], ['Mo‘ynoq', 'Moynaq']], 2),
    ], 17),

  topic('g11-cold-war', 11, 'world',
    ['Sovuq urush', 'Suwıq urıs'],
    ['Ikki qutbli dunyo, NATO va Varshava shartnomasi, Karib inqirozi, Berlin devorining qulashi.', 'Eki polyuslı dúnya, NATO hám Varshava shártnaması, Karib krizisi, Berlin diywalınıń qulawı.'],
    [
      p('AQSH va SSSR o‘rtasidagi siyosiy, harbiy va mafkuraviy qarama-qarshilik', 'AQSH hám SSSR arasındaǵı siyasiy, áskeriy hám ideologiyalıq qarama-qarsılıq'),
      p('1949 — NATO, 1955 — Varshava shartnomasi tashkiloti', '1949 — NATO, 1955 — Varshava shártnaması shólkemi'),
      p('1962-yil — Karib inqirozi: dunyo yadro urushi yoqasida', '1962-jıl — Karib krizisi: dúnya yadro urısı qáwipinde'),
      p('1989 — Berlin devori qulashi, 1991 — SSSR tarqalishi', '1989 — Berlin diywalınıń qulawı, 1991 — SSSR ıdırawı'),
    ],
    [
      ev(1949, 'NATO tuzildi', 'NATO dúzildi'),
      ev(1961, 'Berlin devori qurildi', 'Berlin diywalı qurıldı'),
      ev(1962, 'Karib inqirozi', 'Karib krizisi'),
      ev(1989, 'Berlin devori qulatildi', 'Berlin diywalı qulatıldı'),
    ],
    [
      tm('NATO', 'NATO', 'Shimoliy Atlantika shartnomasi tashkiloti (1949)', 'Arqa Atlantika shártnaması shólkemi (1949)'),
      tm('Temir parda', 'Temir perde', 'G‘arb va Sharq bloklari orasidagi bo‘linishning ramzi', 'Batıs hám Shıǵıs blokları arasındaǵı bóliniwdiń simvolı'),
    ],
    [
      q('Karib inqirozi qaysi yilda sodir bo‘lgan?', 'Karib krizisi qaysı jılı júz bergen?', [['1949', '1949'], ['1956', '1956'], ['1962', '1962'], ['1989', '1989']], 2),
      q('Berlin devori qaysi yilda qulatilgan?', 'Berlin diywalı qaysı jılı qulatılǵan?', [['1961', '1961'], ['1985', '1985'], ['1989', '1989'], ['1991', '1991']], 2),
    ], 16),

  topic('g11-modern-world', 11, 'world',
    ['Zamonaviy dunyo: BMT va globallashuv', 'Zamanagóy dúnya: BMSh hám globallasıw'],
    ['BMTning tashkil topishi, Yevropa Ittifoqi, raqamli inqilob va global muammolar.', 'BMShnıń dúziliwi, Evropa Awqamı, cifrlı revolyuciya hám global mashqalalar.'],
    [
      p('1945-yil 24-oktyabr — BMT tashkil topdi', '1945-jıl 24-oktyabr — BMSh dúzildi'),
      p('1993-yil — Maastrixt shartnomasi asosida Yevropa Ittifoqi', '1993-jıl — Maastrixt shártnaması tiykarında Evropa Awqamı'),
      p('Internet va raqamli texnologiyalar dunyoni bog‘ladi', 'Internet hám cifrlı texnologiyalar dúnyanı baylanıstırdı'),
      p('Global muammolar: iqlim o‘zgarishi, suv tanqisligi, Orol', 'Global mashqalalar: klimat ózgerisi, suw tanqıslıǵı, Aral'),
    ],
    [
      ev(1945, 'BMT tashkil topdi', 'BMSh dúzildi'),
      ev(1993, 'Yevropa Ittifoqi tuzildi', 'Evropa Awqamı dúzildi'),
      ev(2001, 'Shanxay hamkorlik tashkiloti tuzildi', 'Shanxay birge islesiw shólkemi dúzildi'),
    ],
    [
      tm('Globallashuv', 'Globallasıw', 'Dunyo mamlakatlari iqtisodiyoti va madaniyatining o‘zaro bog‘lanishi', 'Dúnya mámleketleri ekonomikası hám mádeniyatınıń óz-ara baylanısıwı'),
      tm('BMT', 'BMSh', 'Birlashgan Millatlar Tashkiloti — tinchlik va hamkorlik uchun xalqaro tashkilot', 'Birlesken Milletler Shólkemi — tınıshlıq hám birge islesiw ushın xalıqaralıq shólkem'),
    ],
    [
      q('BMT qachon tashkil topgan?', 'BMSh qashan dúzilgen?', [['1919', '1919'], ['1945', '1945'], ['1949', '1949'], ['1991', '1991']], 1),
      q('Yevropa Ittifoqi qaysi shartnoma asosida tuzilgan?', 'Evropa Awqamı qaysı shártnama tiykarında dúzilgen?', [['Versal', 'Versal'], ['Maastrixt', 'Maastrixt'], ['Verden', 'Verden'], ['Vestfaliya', 'Vestfaliya']], 1),
    ], 14),
];

export const topicById = (id: string) => TOPICS.find((t) => t.id === id);
