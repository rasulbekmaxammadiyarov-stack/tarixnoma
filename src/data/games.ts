import { uzLatinDeep } from '@/lib/uzLatin';
import { l, type EraItem, type Grade, type L, type MapQuestion } from './types';

/* ─────────────── Era / empire identification ─────────────── */
export interface Era extends EraItem { minGrade: Grade }

export const ERAS: Era[] = [
  { id: 'egypt', name: l('Qadimgi Misr', 'Áyyemgi Mısır'), period: 'mil. avv. 3100–30', minGrade: 5, clues: [
    l('Fir’avnlar va piramidalar', 'Firawınlar hám piramidalar'), l('Iyeroglif yozuvi', 'Iyeroglif jazıwı'), l('Nil daryosi toshqinlari', 'Nil dáryasınıń tasqınları')] },
  { id: 'babylon', name: l('Qadimgi Bobil', 'Áyyemgi Vavilon'), period: 'mil. avv. XIX–VI asrlar', minGrade: 5, clues: [
    l('Hammurapi qonunlari', 'Xammurapi nızamları'), l('Zikkuratlar', 'Zikkuratlar'), l('Mixxat yozuvi', 'Mıxxat jazıwı')] },
  { id: 'khorezm', name: l('Qadimgi Xorazm', 'Áyyemgi Xorezm'), period: 'mil. avv. VI – milodiy IV asrlar', minGrade: 5, clues: [
    l('Tuproqqal’a saroyi', 'Topıraqqala sarayı'), l('Qo‘yqirilganqal’a', 'Qoyqırılǵanqala'), l('Amudaryo quyi oqimi', 'Ámiwdáryanıń tómengi aǵısı')] },
  { id: 'greece', name: l('Qadimgi Yunoniston', 'Áyyemgi Greciya'), period: 'mil. avv. VIII–II asrlar', minGrade: 6, clues: [
    l('Polislar: Afina va Sparta', 'Polisler: Afina hám Sparta'), l('Olimpiya o‘yinlari', 'Olimpiya oyınları'), l('Akropol', 'Akropol')] },
  { id: 'rome', name: l('Rim imperiyasi', 'Rim imperiyası'), period: 'mil. avv. 27 – milodiy 476', minGrade: 6, clues: [
    l('Senat va legionlar', 'Senat hám legionlar'), l('Kolizey va gladiatorlar', 'Kolizey hám gladiatorlar'), l('476-yilda G‘arbiy qismi quladi', '476-jılı Batıs bólegi quladı')] },
  { id: 'kushan', name: l('Kushon podsholigi', 'Kushan patshalıǵı'), period: 'I–IV asrlar', minGrade: 7, clues: [
    l('Kanishka hukmdor', 'Kanishka húkimdar'), l('Buddaviylik va Fayoztepa', 'Buddizm hám Fayaztóbe'), l('Ipak yo‘lining markaziy bo‘g‘ini', 'Jipek jolınıń orayı bólegi')] },
  { id: 'caliphate', name: l('Arab xalifaligi', 'Arab xalifalıǵı'), period: 'VII–XIII asrlar', minGrade: 7, clues: [
    l('Hijrat (622)', 'Hijrat (622)'), l('Bag‘doddagi «Bayt ul-hikma»', 'Baǵdadtaǵı «Bayt ul-hikma»'), l('Umaviylar va Abbosiylar', 'Umayyadlar hám Abbasiyler')] },
  { id: 'franks', name: l('Franklar imperiyasi', 'Franklar imperiyası'), period: 'V–IX asrlar', minGrade: 7, clues: [
    l('Karl Buyuk', 'Karl Ullı'), l('800-yilgi tojdorlik', '800-jılǵı tájge miniw'), l('Verden shartnomasi', 'Verden shártnaması')] },
  { id: 'samanids', name: l('Somoniylar davlati', 'Samaniyler mámleketi'), period: '819–999', minGrade: 8, clues: [
    l('Poytaxt — Buxoro', 'Paytaxt — Buxara'), l('Ismoil Somoniy maqbarasi', 'Ismayıl Samaniy maqbarası'), l('Ibn Sino yoshligi', 'Ibn Sinanıń jaslıǵı')] },
  { id: 'mongols', name: l('Mo‘g‘ullar imperiyasi', 'Mońǵollar imperiyası'), period: '1206–1368', minGrade: 8, clues: [
    l('1206-yilgi qurultoy', '1206-jılǵı qurıltay'), l('O‘tror mudofaasi (1219)', 'Otrar qorǵanıwı (1219)'), l('Jaloliddin Manguberdi kurashi', 'Jalaladdin Mańguberdi gúresi')] },
  { id: 'timurids', name: l('Temuriylar saltanati', 'Temuriyler saltanatı'), period: '1370–1507', minGrade: 8, clues: [
    l('Poytaxt — Samarqand', 'Paytaxt — Samarqand'), l('Ulug‘bek rasadxonasi', 'Ulıǵbek observatoriyası'), l('Anqara jangi (1402)', 'Ankara sawashı (1402)')] },
  { id: 'shaybanids', name: l('Shayboniylar davlati', 'Shaybaniyler mámleketi'), period: '1500–1601', minGrade: 9, clues: [
    l('Abdullaxon II islohotlari', 'Abdullaxan II reformaları'), l('Poytaxt Buxoroga ko‘chirildi', 'Paytaxt Buxaraǵa kóshirildi'), l('Dashti Qipchoqdan kelgan sulola', 'Dashti Qıpshaqtan kelgen dinastiya')] },
  { id: 'khiva', name: l('Xiva xonligi', 'Xiywa xanlıǵı'), period: '1512–1920', minGrade: 9, clues: [
    l('Ichon qal’a', 'Ishan qala'), l('Kalta minor', 'Kalta minar'), l('Gandimiyon shartnomasi (1873)', 'Gandimiyan shártnaması (1873)')] },
  { id: 'kokand', name: l('Qo‘qon xonligi', 'Qoqan xanlıǵı'), period: '1709–1876', minGrade: 9, clues: [
    l('Farg‘ona vodiysi markazi', 'Ferǵana oypatınıń orayı'), l('Xudoyorxon O‘rdasi', 'Xudayarxan Ordası'), l('1876-yilda tugatilgan', '1876-jılı saplastırılǵan')] },
  { id: 'russia-turkestan', name: l('Turkiston general-gubernatorligi', 'Túrkstan general-gubernatorlıǵı'), period: '1867–1917', minGrade: 10, clues: [
    l('Markazi — Toshkent', 'Orayı — Tashkent'), l('Fon Kaufman', 'Fon Kaufman'), l('Jadidlar harakati', 'Jadidler háreketi')] },
  { id: 'cold-war', name: l('Sovuq urush davri', 'Suwıq urıs dáwiri'), period: '1947–1991', minGrade: 11, clues: [
    l('NATO va Varshava shartnomasi', 'NATO hám Varshava shártnaması'), l('Berlin devori', 'Berlin diywalı'), l('Karib inqirozi', 'Karib krizisi')] },
];

export const erasForGrade = (g: Grade) => ERAS.filter((e) => e.minGrade <= g);

/* ─────────────── Schematic map of Uzbekistan ─────────────── */
export interface City { id: string; name: L; lat: number; lon: number }

export const CITIES: City[] = uzLatinDeep<City[]>([
  { id: 'nukus', name: l('Nukus', 'Nókis'), lat: 42.46, lon: 59.6 },
  { id: 'moynaq', name: l('Mo‘ynoq', 'Moynaq'), lat: 43.77, lon: 59.02 },
  { id: 'khiva', name: l('Xiva', 'Xiywa'), lat: 41.38, lon: 60.36 },
  { id: 'bukhara', name: l('Buxoro', 'Buxara'), lat: 39.77, lon: 64.42 },
  { id: 'samarkand', name: l('Samarqand', 'Samarqand'), lat: 39.65, lon: 66.96 },
  { id: 'shahrisabz', name: l('Shahrisabz', 'Shahrisabz'), lat: 39.05, lon: 66.83 },
  { id: 'termez', name: l('Termiz', 'Termiz'), lat: 37.22, lon: 67.28 },
  { id: 'tashkent', name: l('Toshkent', 'Tashkent'), lat: 41.3, lon: 69.24 },
  { id: 'kokand', name: l('Qo‘qon', 'Qoqan'), lat: 40.53, lon: 70.94 },
  { id: 'andijan', name: l('Andijon', 'Ánjan'), lat: 40.78, lon: 72.34 },
]);

export const MAP_QUESTIONS: MapQuestion[] = [
  { city: 'samarkand', prompt: l('Amir Temur saltanatining poytaxti', 'Ámir Temur saltanatınıń paytaxtı') },
  { city: 'bukhara', prompt: l('Somoniylar davlatining poytaxti', 'Samaniyler mámleketiniń paytaxtı') },
  { city: 'khiva', prompt: l('Ichon qal’a joylashgan shahar', 'Ishan qala jaylasqan qala') },
  { city: 'nukus', prompt: l('Qoraqalpog‘iston Respublikasi poytaxti', 'Qaraqalpaqstan Respublikasınıń paytaxtı') },
  { city: 'shahrisabz', prompt: l('Amir Temur tug‘ilgan joy (qadimgi Kesh)', 'Ámir Temur tuwılǵan jer (áyyemgi Kesh)') },
  { city: 'kokand', prompt: l('Qo‘qon xonligining poytaxti', 'Qoqan xanlıǵınıń paytaxtı') },
  { city: 'termez', prompt: l('Fayoztepa budda ibodatxonasi yaqinidagi shahar', 'Fayaztóbe budda ibadatxanası janındaǵı qala') },
  { city: 'tashkent', prompt: l('1865-yilda Rossiya imperiyasi egallagan shahar', '1865-jılı Rossiya imperiyası iyelegen qala') },
  { city: 'moynaq', prompt: l('Orol dengizi bo‘yidagi «kemalar qabristoni» bilan mashhur shahar', 'Aral teńizi boyındaǵı «kemeler qábirstanı» menen belgili qala') },
  { city: 'andijan', prompt: l('Zahiriddin Muhammad Bobur tug‘ilgan shahar', 'Zahiriddin Muhammed Babur tuwılǵan qala') },
];

/** Simplified outline of Uzbekistan (lon, lat). Schematic, for classroom use only. */
export const UZ_OUTLINE: [number, number][] = [
  [56.0, 45.0], [58.6, 45.6], [59.4, 44.8], [61.0, 44.4], [62.0, 43.5], [64.4, 43.6], [65.5, 43.3], [66.1, 42.9],
  [66.0, 42.0], [66.5, 41.9], [67.9, 41.1], [68.6, 40.6], [69.0, 41.4], [70.0, 42.2], [71.0, 42.2], [70.4, 41.4],
  [71.4, 41.1], [72.2, 41.0], [73.1, 40.8], [72.4, 40.4], [71.0, 40.2], [70.5, 40.3], [70.6, 40.0], [69.5, 40.1],
  [68.6, 39.5], [67.4, 39.5], [68.2, 38.9], [68.0, 38.0], [67.4, 37.2], [66.5, 37.4], [66.6, 38.0], [65.6, 38.3],
  [64.2, 38.9], [62.6, 39.6], [61.9, 41.0], [60.5, 41.2], [60.0, 41.9], [59.0, 42.3], [58.3, 42.6], [57.9, 42.3],
  [57.0, 41.3], [56.0, 41.3],
];
export const ARAL_SEA: [number, number][] = [
  [58.3, 45.9], [59.4, 46.4], [60.6, 46.3], [61.6, 45.6], [61.4, 44.6], [60.6, 43.8], [59.6, 43.6], [58.8, 44.0], [58.2, 44.9],
];
export const AMU_DARYA: [number, number][] = [
  [67.4, 37.2], [66.4, 37.4], [65.2, 37.8], [64.0, 38.8], [63.2, 39.5], [62.2, 40.4], [61.2, 41.2], [60.6, 41.8], [59.8, 42.4], [59.4, 43.2], [59.2, 43.8],
];
export const SYR_DARYA: [number, number][] = [
  [72.6, 40.9], [71.6, 40.9], [70.6, 40.6], [69.6, 40.3], [68.8, 40.6], [68.6, 41.2], [68.2, 42.0], [67.4, 43.0], [66.2, 44.2], [64.6, 45.0], [62.6, 46.0],
];
