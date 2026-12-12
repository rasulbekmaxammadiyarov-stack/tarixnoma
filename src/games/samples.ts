import type { Format } from '@/data/gameMeta';
import type { Lang } from '@/data/types';

/** Ready-made example lines for each quick-entry format, one set per language. */
export const SAMPLES: Record<Format, Record<Lang, string>> = {
  choice: {
    uz: 'Amir Temur qaysi yili tuğilgan? | *1336 | 1370 | 1405 || Keş yaqinidagi Xöja Ilğor qişloğida\nTemuriylar davlati poytaxti qaysi şahar? | *Samarqand | Buxoro | Xiva\nUluğbek rasadxonasi qaysi şaharda? | *Samarqand | Hirot | Toşkent\n«Temur tuzuklari» qanday asar? | *Davlat boşqaruvi qoidalari | Şe’rlar töplami | Tibbiyot kitobi',
    kaa: 'Ámir Temur qaysı jılı tuwılǵan? | *1336 | 1370 | 1405\nTemuriyler mámleketiniń paytaxtı qaysı qala? | *Samarqand | Buxara | Xiywa\nUlıǵbek observatoriyası qaysı qalada? | *Samarqand | Hirat | Tashkent\n«Temur tuzıkleri» qanday shıǵarma? | *Mámleket basqarıw qaǵıydaları | Qosıqlar toplamı | Medicina kitabı',
    ru: 'В каком году родился Амир Темур? | *1336 | 1370 | 1405 || В селении Ходжа-Ильгар близ Кеша\nСтолица государства Темуридов? | *Самарканд | Бухара | Хива\nВ каком городе обсерватория Улугбека? | *Самарканд | Герат | Ташкент\nЧто такое «Уложение Темура»? | *Правила управления государством | Сборник стихов | Медицинская книга',
  },
  clues: {
    uz: 'Astronom va hukmdor ; Samarqandda rasadxona qurdirgan ; Amir Temurning nevarasi | *Mirzo Uluğbek | Bobur | Navoiy\n«Xamsa» muallifi ; Hirotda yaşagan ; Özbek mumtoz adabiyotining asosçisi | *Alişer Navoiy | Jomiy | Lutfiy\n«Boburnoma» muallifi ; Andijonda tuğilgan ; Hindistonda saltanat asos solgan | *Zahiriddin Muhammad Bobur | Humoyun | Akbar',
    kaa: 'Astronom hám húkimdar ; Samarqandta observatoriya saldırǵan ; Ámir Temurdıń aqlıǵı | *Mırza Ulıǵbek | Babur | Nawayı\n«Xamsa» avtorı ; Hiratta jasaǵan ; Ózbek klassikalıq ádebiyatınıń tiykarın salıwshı | *Álisher Nawayı | Jamiy | Lutfiy\n«Baburnama» avtorı ; Ándijanda tuwılǵan ; Hindstanda saltanat dúzgen | *Zahiriddin Muhammed Babur | Humayun | Akbar',
    ru: 'Астроном и правитель ; построил обсерваторию в Самарканде ; внук Амира Темура | *Мирзо Улугбек | Бабур | Навои\nАвтор «Хамсы» ; жил в Герате ; основоположник узбекской классической литературы | *Алишер Навои | Джами | Лутфи\nАвтор «Бабур-наме» ; родился в Андижане ; основал державу в Индии | *Захириддин Мухаммад Бабур | Хумаюн | Акбар',
  },
  cloze: {
    uz: 'Amir Temur ___ yili Movarounnahr hukmdori böldi | *1370 | 1336 | 1405\nUluğbek rasadxonasi ___ şahrida qurilgan | *Samarqand | Buxoro | Hirot\nTemuriylar davlati poytaxti ___ edi | *Samarqand | Termiz | Urganç',
    kaa: 'Ámir Temur ___ jılı Máwerennahr húkimdarı boldı | *1370 | 1336 | 1405\nUlıǵbek observatoriyası ___ qalasında salınǵan | *Samarqand | Buxara | Hirat\nTemuriyler mámleketiniń paytaxtı ___ edi | *Samarqand | Termiz | Úrgenish',
    ru: 'Амир Темур стал правителем Мавераннахра в ___ году | *1370 | 1336 | 1405\nОбсерватория Улугбека построена в городе ___ | *Самарканд | Бухара | Герат\nСтолицей государства Темуридов был ___ | *Самарканд | Термез | Ургенч',
  },
  tf: {
    uz: '+ Amir Temur 1336 yili tuğilgan\n- Uluğbek rasadxonasi Buxoroda qurilgan || U Samarqandda qurilgan\n+ «Boburnoma» özbek tilida yozilgan\n- Alişer Navoiy Samarqandda hukmdor bölgan || U Hirotda yaşagan şoir va davlat arbobi',
    kaa: '+ Ámir Temur 1336-jılı tuwılǵan\n- Ulıǵbek observatoriyası Buxarada salınǵan || Ol Samarqandta salınǵan\n+ «Baburnama» ózbek tilinde jazılǵan\n- Álisher Nawayı Samarqandta húkimdar bolǵan || Ol Hiratta jasaǵan shayır hám mámleket ǵayratkeri',
    ru: '+ Амир Темур родился в 1336 году\n- Обсерватория Улугбека построена в Бухаре || Она построена в Самарканде\n+ «Бабур-наме» написана на тюркском (староузбекском) языке\n- Алишер Навои был правителем Самарканда || Он жил в Герате, поэт и государственный деятель',
  },
  pairs: {
    uz: 'Amir Temur = Temuriylar davlati asosçisi\nUluğbek = Samarqand rasadxonasi\nAlişer Navoiy = «Xamsa»\nBobur = «Boburnoma»\nIbn Sino = «Tib qonunlari»',
    kaa: 'Ámir Temur = Temuriyler mámleketiniń tiykarın salıwshı\nUlıǵbek = Samarqand observatoriyası\nÁlisher Nawayı = «Xamsa»\nBabur = «Baburnama»\nIbn Sina = «Medicina nızamları»',
    ru: 'Амир Темур = основатель государства Темуридов\nУлугбек = Самаркандская обсерватория\nАлишер Навои = «Хамса»\nБабур = «Бабур-наме»\nИбн Сина = «Канон врачебной науки»',
  },
  columns: {
    uz: 'Amir Temur = Temuriylar\nUluğbek = Temuriylar\nHusayn Boyqaro = Temuriylar\nŞayboniyxon = Şayboniylar\nAbdullaxon II = Şayboniylar\nUbaydullaxon = Şayboniylar',
    kaa: 'Ámir Temur = Temuriyler\nUlıǵbek = Temuriyler\nHusayn Bayqara = Temuriyler\nShaybaniyxan = Shaybaniyler\nAbdullaxan II = Shaybaniyler\nUbaydullaxan = Shaybaniyler',
    ru: 'Амир Темур = Темуриды\nУлугбек = Темуриды\nХусейн Байкара = Темуриды\nШейбани-хан = Шейбаниды\nАбдулла-хан II = Шейбаниды\nУбайдулла-хан = Шейбаниды',
  },
  years: {
    uz: '-329 | Aleksandr Makedonskiy Marokandani egalladi\n1220 | Mögullar Buxoro va Samarqandni bosib oldi\n1370 | Amir Temur Movarounnahr hukmdori böldi\n1428 | Uluğbek rasadxonasi qurib bitkazildi\n1526 | Bobur Panipat jangida ğalaba qozondi',
    kaa: '-329 | Aleksandr Makedonskiy Marakandanı iyeledi\n1220 | Monǵollar Buxara hám Samarqandtı basıp aldı\n1370 | Ámir Temur Máwerennahr húkimdarı boldı\n1428 | Ulıǵbek observatoriyası salınıp pitti\n1526 | Babur Panipat urısında jeńiske eristi',
    ru: '-329 | Александр Македонский захватил Мараканду\n1220 | Монголы захватили Бухару и Самарканд\n1370 | Амир Темур стал правителем Мавераннахра\n1428 | Завершено строительство обсерватории Улугбека\n1526 | Бабур победил в битве при Панипате',
  },
  sentences: {
    uz: 'Amir Temur 1370 yili Movarounnahr hukmdori böldi\nUluğbek Samarqandda rasadxona qurdirdi\nBobur «Boburnoma» asarini yozdi',
    kaa: 'Ámir Temur 1370-jılı Máwerennahr húkimdarı boldı\nUlıǵbek Samarqandta observatoriya saldırdı\nBabur «Baburnama» shıǵarmasın jazdı',
    ru: 'Амир Темур стал правителем Мавераннахра в 1370 году\nУлугбек построил обсерваторию в Самарканде\nБабур написал книгу «Бабур-наме»',
  },
  short: {
    uz: 'Temuriylar davlati poytaxti? | Samarqand\n«Xamsa» muallifi kim? | Alişer Navoiy | Navoiy\nAmir Temur qaysi yili tuğilgan? | 1336\n«Boburnoma» muallifi? | Bobur | Zahiriddin Muhammad Bobur',
    kaa: 'Temuriyler mámleketiniń paytaxtı? | Samarqand\n«Xamsa» avtorı kim? | Álisher Nawayı | Nawayı\nÁmir Temur qaysı jılı tuwılǵan? | 1336\n«Baburnama» avtorı? | Babur | Zahiriddin Muhammed Babur',
    ru: 'Столица государства Темуридов? | Самарканд\nКто автор «Хамсы»? | Алишер Навои | Навои\nВ каком году родился Амир Темур? | 1336\nАвтор «Бабур-наме»? | Бабур | Захириддин Мухаммад Бабур',
  },
  mixed: {
    uz: 'Temuriylar davlati poytaxti? | *Samarqand | Buxoro | Xiva\n+ Amir Temur 1336 yili tuğilgan\n«Xamsa» muallifi kim? | *Alişer Navoiy | Bobur | Uluğbek\n- Uluğbek rasadxonasi Hirotda qurilgan || U Samarqandda',
    kaa: 'Temuriyler mámleketiniń paytaxtı? | *Samarqand | Buxara | Xiywa\n+ Ámir Temur 1336-jılı tuwılǵan\n«Xamsa» avtorı kim? | *Álisher Nawayı | Babur | Ulıǵbek\n- Ulıǵbek observatoriyası Hiratta salınǵan || Ol Samarqandta',
    ru: 'Столица государства Темуридов? | *Самарканд | Бухара | Хива\n+ Амир Темур родился в 1336 году\nКто автор «Хамсы»? | *Алишер Навои | Бабур | Улугбек\n- Обсерватория Улугбека построена в Герате || Она в Самарканде',
  },
};
