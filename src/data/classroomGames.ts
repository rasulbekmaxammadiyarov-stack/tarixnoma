/*
 * Sample content for the four projector games:
 *  - "Kim menman?"        (persons: 4 facts, most vague first)
 *  - "Manba egasini top!"  (quotes / excerpts / works and their author or period)
 * "Haqiqatmi yoki Afsona?" and "Tarixiy Sandiq" are generated from the curriculum topics.
 */
import type { Grade, L } from './types';

type P = [string, string];
export type SetKey = 'a' | 'b' | 'uzbekistan' | 'world';
const L2 = ([uz, kaa]: P): L => ({ uz, kaa });

interface PersonSrc { grade: Grade; set: SetKey; name: P; facts: [P, P, P, P] }
interface QuoteSrc { grade: Grade; set: SetKey; text: P; answer: P; note: P }

const PERSONS: PersonSrc[] = [
  /* 5-sinf */
  { grade: 5, set: 'a', name: ['Zardusht', 'Zardusht'], facts: [
    ['Men qadimgi Sharqda yashaganman va odamlarni ezgulikka chaqirganman.', 'Men áyyemgi Shıǵısta jasaǵanman hám adamlardı jaqsılıqqa shaqırǵanman.'],
    ['Olov men asos solgan ta’limotda muqaddas hisoblanadi.', 'Ot men tiykar salǵan táliymatta muqaddes esaplanadı.'],
    ['«Ezgu fikr, ezgu so‘z, ezgu amal» — mening asosiy o‘gitim.', '«Jaqsı oy, jaqsı sóz, jaqsı is» — meniń tiykarǵı násiyatım.'],
    ['Mening ta’limotim «Avesto» kitobida jamlangan.', 'Meniń táliymatım «Avesto» kitabında jámlengen.']] },
  { grade: 5, set: 'a', name: ['Xeops (Xufu)', 'Xeops (Xufu)'], facts: [
    ['Men Nil bo‘yida hukmronlik qilganman.', 'Men Nil boyında húkimdarlıq etkenman.'],
    ['Xalqim meni xudolarning o‘g‘li — fir’avn deb bilgan.', 'Xalqım meni qudaylardıń ulı — firawın dep bilgen.'],
    ['Men uchun qurilgan inshoot 4500 yildan beri turibdi.', 'Men ushın qurılǵan imarat 4500 jıldan beri tur.'],
    ['Gizadagi eng katta piramida mening nomim bilan ataladi.', 'Gizadaǵı eń úlken piramida meniń atım menen ataladı.']] },
  { grade: 5, set: 'a', name: ['Jan-Fransua Shampolon', 'Jan-Fransua Shampolon'], facts: [
    ['Men XIX asrda Fransiyada yashagan olimman.', 'Men XIX ásirde Franciyada jasaǵan alımman.'],
    ['Bolaligimdan qadimgi tillarni o‘rganishni yaxshi ko‘rganman.', 'Balalıǵımnan áyyemgi tillerdi úyreniwdi jaqsı kórgenmen.'],
    ['Rozetta toshidagi yozuvlar menga kalit bo‘ldi.', 'Rozetta tasındaǵı jazıwlar maǵan gilt boldı.'],
    ['1822-yilda Misr iyerogliflarini birinchi bo‘lib o‘qiganman.', '1822-jılı Mısır iyerogliflerin birinshi bolıp oqıǵanman.']] },
  { grade: 5, set: 'b', name: ['Aleksey Okladnikov', 'Aleksey Okladnikov'], facts: [
    ['Men yerni qazib, o‘tmish sirlarini ochadigan olimman.', 'Men jerdi qazıp, ótmish sırların ashatuǵın alımman.'],
    ['Men O‘rta Osiyo va Sibirda ko‘plab ekspeditsiyalar o‘tkazganman.', 'Men Orta Aziya hám Sibirde kóp ekspediciyalar ótkergenmen.'],
    ['Mening eng mashhur topilmam Surxondaryodagi g‘ordan chiqqan.', 'Meniń eń belgili tabılmam Surxandáryadaǵı úńgirden shıqqan.'],
    ['1938-yilda Teshiktoshda neandertal bola qoldiqlarini topganman.', '1938-jılı Teshiktasta neandertal bala qaldıqların tapqanman.']] },
  { grade: 5, set: 'b', name: ['Gerodot', 'Gerodot'], facts: [
    ['Men mil. avv. V asrda yashaganman va ko‘p sayohat qilganman.', 'Men b.e.sh. V ásirde jasaǵanman hám kóp sayaxat etkenmen.'],
    ['Men Misr, Bobil va skiflar haqida yozganman.', 'Men Mısır, Vavilon hám skifler haqqında jazǵanman.'],
    ['«Misr — Nil sovg‘asi» degan so‘zlar menga tegishli.', '«Mısır — Nil sıylıǵı» degen sózler maǵan tiyisli.'],
    ['Meni «tarix otasi» deb atashadi.', 'Meni «tariyx atası» dep ataydı.']] },
  { grade: 5, set: 'b', name: ['To‘maris', 'Tomiris'], facts: [
    ['Men qadimgi ko‘chmanchi qabilalar hukmdori bo‘lganman.', 'Men áyyemgi kóshpeli qáwimler húkimdarı bolǵanman.'],
    ['Men ayol bo‘lsam-da, qo‘shinni o‘zim boshqarganman.', 'Men hayal bolsam da, áskerdi ózim basqarǵanman.'],
    ['Mening xalqim — massagetlar.', 'Meniń xalqım — massagetler.'],
    ['Mil. avv. 530-yilda Fors shohi Kir II ni yenganman.', 'B.e.sh. 530-jılı Pars patshası Kir II ni jeńgenmen.']] },
  /* 6-sinf */
  { grade: 6, set: 'a', name: ['Iskandar Zulqarnayn', 'Iskandar Zulqarnayn'], facts: [
    ['Men juda yosh bo‘lsam ham taxtga o‘tirganman.', 'Men júdá jas bolsam da taxtqa otırǵanman.'],
    ['Ustozim mashhur faylasuf Aristotel bo‘lgan.', 'Ustazım belgili filosof Aristotel bolǵan.'],
    ['Men Misrdan Hindistongacha bo‘lgan yerlarni bosib olganman.', 'Men Mısırdan Hindstanǵa shekemgi jerlerdi basıp alǵanman.'],
    ['Men Makedoniya shohi edim va mil. avv. 323-yilda Bobilda vafot etdim.', 'Men Makedoniya patshası edim hám b.e.sh. 323-jılı Vavilonda qaytıs boldım.']] },
  { grade: 6, set: 'a', name: ['Spitamen', 'Spitamen'], facts: [
    ['Men vatanimni bosqinchilardan himoya qilganman.', 'Men watanımdı basqınshılardan qorǵaǵanman.'],
    ['Men yengilmas deb hisoblangan qo‘shinga qarshi uch yil kurashganman.', 'Men jeńilmes dep esaplanǵan áskerge qarsı úsh jıl gúreskenmen.'],
    ['Men Marokanda atrofida dushmanni tor-mor qilganman.', 'Men Marakanda átirapında dushpandı tas-talqan etkenmen.'],
    ['Men So‘g‘diyonada Iskandarga qarshi qo‘zg‘olonga boshchilik qilganman.', 'Men Soǵdıyanada Iskandarǵa qarsı kóteriliske basshılıq etkenmen.']] },
  { grade: 6, set: 'a', name: ['Yuliy Sezar', 'Yuliy Cezar'], facts: [
    ['Men mohir sarkarda va siyosatchi bo‘lganman.', 'Men sheber sárdar hám siyasatshı bolǵanman.'],
    ['Men Galliyani (hozirgi Fransiya) bosib olganman.', 'Men Galliyanı (házirgi Franciya) basıp alǵanman.'],
    ['«Keldim, ko‘rdim, yengdim» — mening so‘zlarim.', '«Keldim, kórdim, jeńdim» — meniń sózlerim.'],
    ['Mil. avv. 44-yilda Rimda senatda o‘ldirilganman.', 'B.e.sh. 44-jılı Rimde senatta óltirilgenmen.']] },
  { grade: 6, set: 'b', name: ['Perikl', 'Perikl'], facts: [
    ['Men notiqligim bilan mashhur bo‘lganman.', 'Men sheshenligim menen belgili bolǵanman.'],
    ['Mening davrimda Akropolda Parfenon qurilgan.', 'Meniń dáwirimde Akropolda Parfenon qurılǵan.'],
    ['Mening shahrim demokratiya beshigi hisoblanadi.', 'Meniń qalam demokratiya besigi esaplanadı.'],
    ['Men mil. avv. V asrda Afinani boshqarganman.', 'Men b.e.sh. V ásirde Afinanı basqarǵanman.']] },
  { grade: 6, set: 'b', name: ['Hammurapi', 'Xammurapi'], facts: [
    ['Men Dajla va Furot oralig‘idagi yerlarda hukmronlik qilganman.', 'Men Tigr hám Efrat aralıǵındaǵı jerlerde húkimdarlıq etkenmen.'],
    ['Men tarqoq shaharlarni yagona davlatga birlashtirganman.', 'Men tarqaq qalalardı birden-bir mámleketke birlestirgenmen.'],
    ['Mening buyrug‘im bilan qonunlar tosh ustunga o‘yib yozilgan.', 'Meniń buyrıǵım menen nızamlar tas baǵanaǵa oyıp jazılǵan.'],
    ['Men Bobil shohi edim, mening qonunlarim dunyoga mashhur.', 'Men Vavilon patshası edim, meniń nızamlarım dúnyaǵa belgili.']] },
  { grade: 6, set: 'b', name: ['Sin Shixuandi', 'Cin Shixuandi'], facts: [
    ['Men Sharqiy Osiyoda hukmronlik qilganman.', 'Men Shıǵıs Aziyada húkimdarlıq etkenmen.'],
    ['Men yozuv, o‘lchov va pul birligini yagona qildim.', 'Men jazıw, ólshem hám pul birligin birdey ettim.'],
    ['Mening qabrimni minglab sopol askarlar qo‘riqlaydi.', 'Meniń qábirimdi mıńlap topıraq áskerler qorǵaydı.'],
    ['Mil. avv. 221-yilda Xitoyni birlashtirgan birinchi imperatorman.', 'B.e.sh. 221-jılı Qıtaydı birlestirgen birinshi imperatorman.']] },
  /* 7-sinf */
  { grade: 7, set: 'uzbekistan', name: ['To‘maris', 'Tomiris'], facts: [
    ['Men ko‘chmanchi xalq hukmdori bo‘lganman.', 'Men kóshpeli xalıq húkimdarı bolǵanman.'],
    ['Dushman o‘g‘limni hiyla bilan asir olgan.', 'Dushpan ulımdı hiyle menen tutqın etken.'],
    ['Mening xalqim massagetlar deb atalgan.', 'Meniń xalqım massagetler dep atalǵan.'],
    ['Mil. avv. 530-yilda Fors shohi Kir II qo‘shinini yenganman.', 'B.e.sh. 530-jılı Pars patshası Kir II áskerin jeńgenmen.']] },
  { grade: 7, set: 'uzbekistan', name: ['Kanishka', 'Kanishka'], facts: [
    ['Men milodiy II asrda yashaganman.', 'Men b.e. II ásirde jasaǵanman.'],
    ['Mening davrimda tangalarda turli xalqlarning xudolari tasvirlangan.', 'Meniń dáwirimde teńgelerde hár qıylı xalıqlardıń qudayları súwretlengen.'],
    ['Men buddaviylikni qo‘llab-quvvatlaganman.', 'Men buddizmdi qollap-quwatlaǵanman.'],
    ['Men Kushon podsholigining eng qudratli hukmdoriman.', 'Men Kushan patshalıǵınıń eń qúdiretli húkimdarıman.']] },
  { grade: 7, set: 'uzbekistan', name: ['Chjan Szyan', 'Chjan Cyan'], facts: [
    ['Men elchi va sayyoh bo‘lganman.', 'Men elshi hám sayaxatshı bolǵanman.'],
    ['Yo‘lda hunlar meni o‘n yil asirlikda ushlab turgan.', 'Jolda hunlar meni on jıl tutqında uslap turǵan.'],
    ['Men Davan (Farg‘ona)ning «samoviy otlari» haqida xabar berganman.', 'Men Dawan (Ferǵana)nıń «aspan atları» haqqında xabar bergenmen.'],
    ['Mil. avv. 138-yilda Xitoy imperatori meni G‘arbga yuborgan; mening safarim Ipak yo‘lini ochdi.', 'B.e.sh. 138-jılı Qıtay imperatorı meni Batısqa jibergen; meniń saparım Jipek jolın ashtı.']] },
  { grade: 7, set: 'world', name: ['Karl Buyuk', 'Karl Ullı'], facts: [
    ['Men Yevropada hukmronlik qilganman.', 'Men Evropada húkimdarlıq etkenmen.'],
    ['Men maktablar ochib, olimlarni saroyimga to‘plaganman.', 'Men mektepler ashıp, alımlardı sarayıma jıynaǵanman.'],
    ['Men franklar qiroli bo‘lganman.', 'Men franklar koroli bolǵanman.'],
    ['800-yilda Rimda imperator tojini kiyganman.', '800-jılı Rimde imperator tájin kiygenmen.']] },
  { grade: 7, set: 'world', name: ['Xlodvig', 'Xlodvig'], facts: [
    ['Men V asr oxirida yashaganman.', 'Men V ásir aqırında jasaǵanman.'],
    ['Men tarqoq german qabilalarini birlashtirganman.', 'Men tarqaq german qáwimlerin birlestirgenmen.'],
    ['Men xristianlikni qabul qilib, cherkov madadini olganman.', 'Men xristianlıqtı qabıllap, shirkew járdemin alǵanman.'],
    ['Men Franklar davlatining asoschisiman, 481-yilda qirol bo‘lganman.', 'Men Franklar mámleketiniń tiykarlawshısıman, 481-jılı korol bolǵanman.']] },
  { grade: 7, set: 'world', name: ['Qutayba ibn Muslim', 'Qutayba ibn Muslim'], facts: [
    ['Men arab sarkardasi bo‘lganman.', 'Men arab sárdarı bolǵanman.'],
    ['Men Xurosonda noib bo‘lib xizmat qilganman.', 'Men Xorasanda noyıp bolıp xızmet etkenmen.'],
    ['Men Buxoro, Samarqand va Xorazmga yurishlar qilganman.', 'Men Buxara, Samarqand hám Xorezmge júrisler etkenmen.'],
    ['705–715-yillarda Movarounnahrni Arab xalifaligiga bo‘ysundirganman.', '705–715-jılları Máwerennahrdı Arab xalifalıǵına boysındırǵanman.']] },
  /* 8-sinf */
  { grade: 8, set: 'uzbekistan', name: ['Amir Temur', 'Ámir Temur'], facts: [
    ['Men XIV asrda Kesh yaqinida tug‘ilganman.', 'Men XIV ásirde Kesh janında tuwılǵanman.'],
    ['Mening shiorim — «Kuch — adolatdadir».', 'Meniń uranım — «Kúsh — ádillikte».'],
    ['1402-yilda Anqara jangida Boyazidni yenganman.', '1402-jılı Ankara sawashında Boyazidti jeńgenmen.'],
    ['Samarqandni poytaxt qilib, buyuk saltanat qurganman; 1370-yilda oliy hukmdor bo‘lganman.', 'Samarqandtı paytaxt etip, ullı saltanat qurǵanman; 1370-jılı joqarı húkimdar bolǵanman.']] },
  { grade: 8, set: 'uzbekistan', name: ['Mirzo Ulug‘bek', 'Mirza Ulıǵbek'], facts: [
    ['Men hukmdor bo‘lsam ham, ilmni hammasidan ustun qo‘yganman.', 'Men húkimdar bolsam da, ilimdi hámmesinen joqarı qoyǵanman.'],
    ['Buxoro, Samarqand va G‘ijduvonda madrasalar qurdirganman.', 'Buxara, Samarqand hám Ǵijduwanda medreseler qurdırǵanman.'],
    ['Mening yulduzlar jadvalim — «Ziji jadidi Ko‘ragoniy».', 'Meniń juldızlar kestem — «Ziji jadidi Kóragoniy».'],
    ['Men Amir Temurning nabirasi bo‘lib, Samarqandda rasadxona qurdirganman.', 'Men Ámir Temurdıń aqlıǵı bolıp, Samarqandta observatoriya qurdırǵanman.']] },
  { grade: 8, set: 'uzbekistan', name: ['Abu Ali ibn Sino', 'Abu Ali ibn Sina'], facts: [
    ['Men 980-yilda Buxoro yaqinida tug‘ilganman.', 'Men 980-jılı Buxara janında tuwılǵanman.'],
    ['17 yoshimda amirni davolaganim uchun saroy kutubxonasiga kirish huquqini olganman.', '17 jasımda ámirdi emlegenim ushın saray kitapxanasına kiriw huqıqın alǵanman.'],
    ['G‘arbda meni Avitsenna deb atashadi.', 'Batısta meni Avicenna dep ataydı.'],
    ['Mening «Tib qonunlari» kitobim asrlar davomida tabiblar uchun asosiy qo‘llanma bo‘lgan.', 'Meniń «Medicina nızamları» kitabım ásirler dawamında shıpakerler ushın tiykarǵı qollanba bolǵan.']] },
  { grade: 8, set: 'world', name: ['Xristofor Kolumb', 'Xristofor Kolumb'], facts: [
    ['Men dengizchi bo‘lganman va G‘arb orqali Sharqqa borishni orzu qilganman.', 'Men teńizshi bolǵanman hám Batıs arqalı Shıǵısqa barıwdı ármanlaǵanman.'],
    ['Mening safarimni Ispaniya qiroli va qirolichasi moliyalashtirgan.', 'Meniń saparımdı Ispaniya koroli hám korolevası qarjılandırǵan.'],
    ['Mening kemalarim — «Santa Mariya», «Pinta» va «Ninya».', 'Meniń kemelerim — «Santa Mariya», «Pinta» hám «Ninya».'],
    ['1492-yilda Amerika qirg‘oqlariga yetib borganman.', '1492-jılı Amerika jaǵalarına jetip barǵanman.']] },
  { grade: 8, set: 'world', name: ['Leonardo da Vinchi', 'Leonardo da Vinchi'], facts: [
    ['Men rassom, muhandis va ixtirochi bo‘lganman.', 'Men súwretshi, injener hám oylap tabıwshı bolǵanman.'],
    ['Daftarlarimda uchuvchi mashinalar chizmalarini chizganman.', 'Dápterlerimde ushıwshı mashinalar sızılmaların sızǵanman.'],
    ['Men Uyg‘onish davrida Italiyada yashaganman.', 'Men Oyanıw dáwirinde Italiyada jasaǵanman.'],
    ['«Mona Liza» va «Sirli kechlik» — mening asarlarim.', '«Mona Liza» hám «Sırlı keshki as» — meniń shıǵarmalarım.']] },
  { grade: 8, set: 'world', name: ['Martin Lyuter', 'Martin Lyuter'], facts: [
    ['Men Germaniyada ilohiyot professori bo‘lganman.', 'Men Germaniyada teologiya professorı bolǵanman.'],
    ['Men Injilni nemis tiliga tarjima qilganman.', 'Men Injildi nemis tiline awdarǵanman.'],
    ['Men indulgensiyalar sotilishiga qarshi chiqqanman.', 'Men indulgenciyalar satılıwına qarsı shıqqanman.'],
    ['1517-yilda 95 tezisimni e’lon qilib, Reformatsiyani boshlaganman.', '1517-jılı 95 tezisimdi járiyalap, Reformaciyanı baslaǵanman.']] },
  /* 9-sinf */
  { grade: 9, set: 'uzbekistan', name: ['Zahiriddin Muhammad Bobur', 'Zahiriddin Muhammed Babur'], facts: [
    ['Men 12 yoshimda taxtga o‘tirganman.', 'Men 12 jasımda taxtqa otırǵanman.'],
    ['Men shoir ham bo‘lganman, g‘azallarim bugun ham o‘qiladi.', 'Men shayır da bolǵanman, ǵázzellerim búgin de oqıladı.'],
    ['Mening xotiralarim «Boburnoma» deb ataladi.', 'Meniń estelikerim «Baburnama» dep ataladı.'],
    ['1526-yilda Panipat jangidan so‘ng Hindistonda saltanat asos solganman; Andijonda tug‘ilganman.', '1526-jılı Panipat sawashınan keyin Hindstanda saltanatqa tiykar salǵanman; Ánjanda tuwılǵanman.']] },
  { grade: 9, set: 'uzbekistan', name: ['Abdullaxon II', 'Abdullaxan II'], facts: [
    ['Men XVI asrda hukmronlik qilganman.', 'Men XVI ásirde húkimdarlıq etkenmen.'],
    ['Mening davrimda ko‘plab karvonsaroy, ko‘prik va sardobalar qurilgan.', 'Meniń dáwirimde kóp kárwansaray, kópir hám sardobalar qurılǵan.'],
    ['Men pul va suv islohotlarini o‘tkazganman.', 'Men pul hám suw reformaların ótkergenmen.'],
    ['Men Shayboniylar sulolasining eng qudratli hukmdori bo‘lib, Buxoroda taxtda o‘tirganman.', 'Men Shaybaniyler dinastiyasınıń eń qúdiretli húkimdarı bolıp, Buxarada taxtta otırǵanman.']] },
  { grade: 9, set: 'uzbekistan', name: ['Berdaq', 'Berdaq'], facts: [
    ['Men XIX asrda Amudaryo bo‘yida yashaganman.', 'Men XIX ásirde Ámiwdárya boyında jasaǵanman.'],
    ['Men xalqimning og‘ir hayoti va adolat haqida kuylaganman.', 'Men xalqımnıń awır turmısı hám ádillik haqqında jırlaǵanman.'],
    ['«Shajara» asarimda xalqim tarixini yozganman.', '«Shejire» shıǵarmamda xalqımnıń tariyxın jazǵanman.'],
    ['Men qoraqalpoq mumtoz adabiyotining eng buyuk shoiriman (1827–1900).', 'Men qaraqalpaq klassikalıq ádebiyatınıń eń ullı shayırıman (1827–1900).']] },
  { grade: 9, set: 'world', name: ['Napoleon Bonapart', 'Napoleon Bonapart'], facts: [
    ['Men Korsika orolida tug‘ilganman.', 'Men Korsika atawında tuwılǵanman.'],
    ['Men oddiy ofitserlikdan imperatorlikkacha ko‘tarilganman.', 'Men ápiwayı ofitserlikten imperatorlıqqa shekem kóterilgenmen.'],
    ['1815-yilda Vaterloo jangida yengilganman.', '1815-jılı Vaterloo sawashında jeńilgenmen.'],
    ['1804-yilda Fransiya imperatori bo‘lganman, Fuqarolik kodeksi mening nomim bilan ataladi.', '1804-jılı Franciya imperatorı bolǵanman, Puqaralıq kodeksi meniń atım menen ataladı.']] },
  { grade: 9, set: 'world', name: ['Jeyms Uatt', 'Djeyms Uatt'], facts: [
    ['Men Shotlandiyada tug‘ilgan muhandisman.', 'Men Shotlandiyada tuwılǵan injenerman.'],
    ['Men universitet ustaxonasida asboblarni ta’mirlaganman.', 'Men universitet ustaxanasında ásbaplardı ońlaǵanman.'],
    ['Quvvat birligi — vatt mening nomim bilan atalgan.', 'Quwat birligi — vatt meniń atım menen atalǵan.'],
    ['1769-yilda bug‘ mashinasini takomillashtirib, Sanoat to‘ntarishiga turtki berganman.', '1769-jılı puw mashinasın jetilistirip, Sanaat tóńkerisine túrtki bergenmen.']] },
  { grade: 9, set: 'world', name: ['Maksimilian Robespyer', 'Maksimilian Robespyer'], facts: [
    ['Men advokat bo‘lganman.', 'Men advokat bolǵanman.'],
    ['Meni tarafdorlarim «Poraxo‘r bo‘lmagan» deb atashgan.', 'Meni tárepdarlarım «Paraxor emes» dep ataǵan.'],
    ['Men yakobinchilar yetakchisi bo‘lganman.', 'Men yakobinshiler basshısı bolǵanman.'],
    ['Fransuz inqilobidagi «terror» davri mening nomim bilan bog‘liq; 1794-yilda qatl etilganman.', 'Francuz revolyuciyasındaǵı «terror» dáwiri meniń atım menen baylanıslı; 1794-jılı ólim jazasına tartılǵanman.']] },
  /* 10-sinf */
  { grade: 10, set: 'uzbekistan', name: ['Mahmudxo‘ja Behbudiy', 'Mahmudxoja Behbudiy'], facts: [
    ['Men Samarqandda yashaganman va ko‘p sayohat qilganman.', 'Men Samarqandta jasaǵanman hám kóp sayaxat etkenmen.'],
    ['Men gazeta va jurnallar chiqarganman.', 'Men gazeta hám jurnallar shıǵarǵanman.'],
    ['Meni Turkiston jadidlarining otasi deb atashadi.', 'Meni Túrkstan jadidleriniń atası dep ataydı.'],
    ['Birinchi o‘zbek dramasi — «Padarkush» mening qalamimga mansub.', 'Birinshi ózbek draması — «Padarkush» meniń qálemime tiyisli.']] },
  { grade: 10, set: 'uzbekistan', name: ['Abdulla Avloniy', 'Abdulla Awloniy'], facts: [
    ['Men Toshkentda tug‘ilganman.', 'Men Tashkentte tuwılǵanman.'],
    ['Men yangi usul maktabi ochib, darsliklar yozganman.', 'Men jańa usıl mektebin ashıp, sabaqlıqlar jazǵanman.'],
    ['Men teatr truppasi tuzib, sahnada ham chiqqanman.', 'Men teatr truppasın dúzip, sahnaǵa da shıqqanman.'],
    ['«Turkiy Guliston yoxud axloq» kitobim tarbiya haqida.', '«Túrkiy Gúlistan yamasa ádep» kitabım tárbiya haqqında.']] },
  { grade: 10, set: 'uzbekistan', name: ['Konstantin fon Kaufman', 'Konstantin fon Kaufman'], facts: [
    ['Men Rossiya imperiyasi generali bo‘lganman.', 'Men Rossiya imperiyası generalı bolǵanman.'],
    ['1873-yilgi Xiva yurishiga men qo‘mondonlik qilganman.', '1873-jılǵı Xiywa júrisine men komandirlik etkenmen.'],
    ['Men Toshkentda o‘lkani boshqarganman.', 'Men Tashkentte ólkeni basqarǵanman.'],
    ['1867-yilda Turkistonning birinchi general-gubernatori etib tayinlanganman.', '1867-jılı Túrkstannıń birinshi general-gubernatorı etip tayınlanǵanman.']] },
  { grade: 10, set: 'world', name: ['Gavrilo Prinsip', 'Gavrilo Princip'], facts: [
    ['Men yosh serb talabasi bo‘lganman.', 'Men jas serb studenti bolǵanman.'],
    ['Men «Yosh Bosniya» guruhi a’zosi edim.', 'Men «Jas Bosniya» toparınıń aǵzası edim.'],
    ['Mening otgan o‘qim butun dunyoni urushga tortdi.', 'Meniń atqan oǵım pútkil dúnyanı urısqa tarttı.'],
    ['1914-yil 28-iyunda Sarayevoda archgertsog Frans Ferdinandni o‘ldirganman.', '1914-jıl 28-iyunda Sarayevoda erttsgercog Franc Ferdinandtı óltirgenmen.']] },
  { grade: 10, set: 'world', name: ['Uinston Cherchill', 'Uinston Cherchill'], facts: [
    ['Men jurnalist, yozuvchi va siyosatchi bo‘lganman.', 'Men jurnalist, jazıwshı hám siyasatshı bolǵanman.'],
    ['Men adabiyot bo‘yicha Nobel mukofotini olganman.', 'Men ádebiyat boyınsha Nobel sıylıǵın alǵanman.'],
    ['Men «Qon, mehnat, ko‘z yosh va ter»dan boshqa hech narsa va’da qilmaganman.', 'Men «Qan, miynet, kóz jas hám ter»den basqa hesh nárse wáde etpegenmen.'],
    ['Ikkinchi jahon urushi yillarida Buyuk Britaniya bosh vaziri bo‘lganman.', 'Ekinshi jáhán urısı jıllarında Ullı Britaniya bas ministri bolǵanman.']] },
  { grade: 10, set: 'world', name: ['Franklin Ruzvelt', 'Franklin Ruzvelt'], facts: [
    ['Men nogironlar aravachasida bo‘lsam ham, mamlakatni boshqarganman.', 'Men mayıplar arbashasında bolsam da, mámleketti basqarǵanman.'],
    ['«Yangi kurs» siyosatim bilan Buyuk depressiyaga qarshi kurashganman.', '«Jańa baǵdar» siyasatım menen Ullı depressiyaǵa qarsı gúreskenmen.'],
    ['Men to‘rt marta prezident etib saylanganman.', 'Men tórt ret prezident etip saylanǵanman.'],
    ['Men Ikkinchi jahon urushi yillarida AQSH prezidenti bo‘lganman.', 'Men Ekinshi jáhán urısı jıllarında AQSH prezidenti bolǵanman.']] },
  /* 11-sinf */
  { grade: 11, set: 'uzbekistan', name: ['Abdulla Oripov', 'Abdulla Aripov'], facts: [
    ['Men Qashqadaryoda tug‘ilganman.', 'Men Qashqadáryada tuwılǵanman.'],
    ['Men Dantening «Ilohiy komediya»sini o‘zbek tiliga tarjima qilganman.', 'Men Danteniń «Qudaylıq komediya»sın ózbek tiline awdarǵanman.'],
    ['«O‘zbekiston» she’rim butun xalqqa mashhur.', '«Ózbekstan» qosıǵım pútkil xalıqqa belgili.'],
    ['Men O‘zbekiston Davlat madhiyasi so‘zlarining muallifiman.', 'Men Ózbekstan Mámleketlik gimni sózleriniń avtorıman.']] },
  { grade: 11, set: 'uzbekistan', name: ['Igor Savitskiy', 'Igor Savickiy'], facts: [
    ['Men rassom va kolleksioner bo‘lganman.', 'Men súwretshi hám kollekcioner bolǵanman.'],
    ['Men Xorazm arxeologik ekspeditsiyasida ishlaganman.', 'Men Xorezm arxeologiyalıq ekspediciyasında islegenmen.'],
    ['Men taqiqlangan avangard asarlarni yo‘q bo‘lib ketishdan saqlab qolganman.', 'Men qadaǵan etilgen avangard shıǵarmalardı joq bolıp ketiwden saqlap qalǵanman.'],
    ['Nukusdagi Davlat san’at muzeyi mening nomim bilan ataladi.', 'Nókistegi Mámleketlik kórkem óner muzeyi meniń atım menen ataladı.']] },
  { grade: 11, set: 'uzbekistan', name: ['Islom Karimov', 'Islam Karimov'], facts: [
    ['Men Samarqandda tug‘ilganman.', 'Men Samarqandta tuwılǵanman.'],
    ['Men iqtisodchi va muhandis bo‘lib ishlaganman.', 'Men ekonomist hám injener bolıp islegenmen.'],
    ['1991-yil 31-avgustda mamlakat mustaqilligi e’lon qilinganda rahbar edim.', '1991-jıl 31-avgustta mámleket ǵárezsizligi járiyalanǵanda basshı edim.'],
    ['Men O‘zbekiston Respublikasining birinchi Prezidentiman.', 'Men Ózbekstan Respublikasınıń birinshi Prezidentimen.']] },
  { grade: 11, set: 'world', name: ['Yuriy Gagarin', 'Yuriy Gagarin'], facts: [
    ['Men harbiy uchuvchi bo‘lganman.', 'Men áskeriy ushıwshı bolǵanman.'],
    ['Startda «Poyexali!» («Ketdik!») deganman.', 'Startta «Poyexali!» («Kettik!») degenmen.'],
    ['Mening kemam «Vostok» deb atalgan.', 'Meniń kemem «Vostok» dep atalǵan.'],
    ['1961-yil 12-aprelda koinotga uchgan birinchi insonman.', '1961-jıl 12-aprelde kosmosqa ushqan birinshi adamman.']] },
  { grade: 11, set: 'world', name: ['Mixail Gorbachyov', 'Mixail Gorbachev'], facts: [
    ['Men qishloqda dehqon oilasida tug‘ilganman.', 'Men awılda diyqan shańaraǵında tuwılǵanman.'],
    ['Men «qayta qurish» va «oshkoralik» siyosatini boshlaganman.', 'Men «qayta qurıw» hám «ashıqlıq» siyasatın baslaǵanman.'],
    ['1990-yilda Tinchlik bo‘yicha Nobel mukofotini olganman.', '1990-jılı Tınıshlıq boyınsha Nobel sıylıǵın alǵanman.'],
    ['Men SSSRning birinchi va yagona prezidenti bo‘lganman.', 'Men SSSRdıń birinshi hám jalǵız prezidenti bolǵanman.']] },
  { grade: 11, set: 'world', name: ['Martin Lyuter King', 'Martin Lyuter King'], facts: [
    ['Men AQSHda ruhoniy bo‘lganman.', 'Men AQSHta ruwxaniy bolǵanman.'],
    ['Men zo‘ravonliksiz kurash tarafdori edim.', 'Men zorlıqsız gúres tárepdarı edim.'],
    ['1964-yilda Tinchlik bo‘yicha Nobel mukofotini olganman.', '1964-jılı Tınıshlıq boyınsha Nobel sıylıǵın alǵanman.'],
    ['1963-yilda «Mening orzuim bor» nutqimni so‘zlaganman.', '1963-jılı «Meniń ármanım bar» sózimdi sóylegenmen.']] },
];

const QUOTES: QuoteSrc[] = [
  /* 5 */
  { grade: 5, set: 'a', text: ['«Misr — Nil sovg‘asi».', '«Mısır — Nil sıylıǵı».'], answer: ['Gerodot', 'Gerodot'],
    note: ['Yunon tarixchisi Gerodot «Tarix» asarida Misr dehqonchiligi Nil toshqinlariga bog‘liqligini shunday ta’riflagan.', 'Grek tariyxshısı Gerodot «Tariyx» shıǵarmasında Mısır diyqanshılıǵınıń Nil tasqınlarına baylanıslı ekenin usılay táriyiplegen.'] },
  { grade: 5, set: 'a', text: ['«Ezgu fikr, ezgu so‘z, ezgu amal».', '«Jaqsı oy, jaqsı sóz, jaqsı is».'], answer: ['«Avesto» (zardushtiylik)', '«Avesto» (zardushtiylik)'],
    note: ['Zardushtiylik ta’limotining asosiy axloqiy tamoyili, «Avesto»da bayon etilgan.', 'Zardushtiylik táliymatınıń tiykarǵı ádep principi, «Avesto»da bayan etilgen.'] },
  { grade: 5, set: 'a', text: ['«Tarix — hayot muallimi».', '«Tariyx — turmıs muǵallimi».'], answer: ['Mark Tulliy Sitseron', 'Mark Tulliy Ciceron'],
    note: ['Rim notig‘i Sitseron «Historia magistra vitae» deb yozgan: o‘tmish saboqlari kelajak uchun yo‘l ko‘rsatadi.', 'Rim sheshen Ciceron «Historia magistra vitae» dep jazǵan: ótmish sabaqları keleshek ushın jol kórsetedi.'] },
  { grade: 5, set: 'b', text: ['«Agar kimdir boshqa odamning ko‘zini chiqarsa, uning ham ko‘zini chiqarsinlar».', '«Eger birew basqa adamnıń kózin shıǵarsa, onıń da kózin shıǵarsın».'], answer: ['Hammurapi qonunlari (Bobil)', 'Xammurapi nızamları (Vavilon)'],
    note: ['Mil. avv. XVIII asrda tosh ustunga yozilgan qonunlar «ko‘zga ko‘z» tamoyiliga asoslangan.', 'B.e.sh. XVIII ásirde tas baǵanaǵa jazılǵan nızamlar «kózge kóz» principine tiykarlanǵan.'] },
  { grade: 5, set: 'b', text: ['Bir xil farmon uch xil yozuvda bitilgan tosh: iyeroglif, demotik va yunon yozuvi.', 'Bir pármen úsh túrli jazıwda jazılǵan tas: iyeroglif, demotik hám grek jazıwı.'], answer: ['Rozetta toshi (Qadimgi Misr)', 'Rozetta tası (Áyyemgi Mısır)'],
    note: ['1799-yilda topilgan; uning yordamida Shampolon 1822-yilda iyerogliflarni o‘qidi.', '1799-jılı tabılǵan; onıń járdeminde Shampolon 1822-jılı iyerogliflerdi oqıdı.'] },
  { grade: 5, set: 'b', text: ['Abadiy hayot izlab yo‘lga chiqqan Uruk shohi haqidagi loy taxtachalardagi doston.', 'Máńgilik ómir izlep jolǵa shıqqan Uruk patshası haqqındaǵı palshıq taqtayshalardaǵı dástan.'], answer: ['«Gilgamish dostoni» (Mesopotamiya)', '«Gilgamish dástanı» (Mesopotamiya)'],
    note: ['Dunyodagi eng qadimgi yozma dostonlardan biri, mixxat yozuvida bitilgan.', 'Dúnyadaǵı eń áyyemgi jazba dástanlardıń biri, mıxxat jazıwında jazılǵan.'] },
  /* 6 */
  { grade: 6, set: 'a', text: ['«Keldim, ko‘rdim, yengdim».', '«Keldim, kórdim, jeńdim».'], answer: ['Yuliy Sezar', 'Yuliy Cezar'],
    note: ['Mil. avv. 47-yilda Zela yaqinidagi tezkor g‘alabadan so‘ng Rimga yozilgan xabar («Veni, vidi, vici»).', 'B.e.sh. 47-jılı Zela janındaǵı tez jeńisten keyin Rimge jazılǵan xabar («Veni, vidi, vici»).'] },
  { grade: 6, set: 'a', text: ['«Menga tayanch nuqtasini beringlar, Yerni ag‘darib tashlayman».', '«Maǵan tayanısh noqatın beriń, Jerdi awdarıp taslayman».'], answer: ['Arximed', 'Arximed'],
    note: ['Sirakuzalik olim richag qonunining kuchini shunday ta’riflagan.', 'Sirakuzalı alım ırǵaq nızamınıń kúshin usılay táriyiplegen.'] },
  { grade: 6, set: 'a', text: ['«Men hech narsa bilmasligimni bilaman».', '«Men hesh nárse bilmeytuǵınımdı bilemen».'], answer: ['Suqrot (Sokrat)', 'Sokrat'],
    note: ['Afinalik faylasuf; uning fikrlari shogirdi Aflotun asarlari orqali bizgacha yetib kelgan.', 'Afinalı filosof; onıń pikirleri shákirti Platon shıǵarmaları arqalı bizge shekem jetip kelgen.'] },
  { grade: 6, set: 'b', text: ['Troya urushi va Axillesning g‘azabi haqidagi qadimgi yunon dostoni.', 'Troya urısı hám Axillestiń ǵázebi haqqındaǵı áyyemgi grek dástanı.'], answer: ['Gomer («Iliada»)', 'Gomer («Iliada»)'],
    note: ['Mil. avv. VIII asrga oid; «Odisseya» bilan birga yunon adabiyotining asosi.', 'B.e.sh. VIII ásirge tiyisli; «Odisseya» menen birge grek ádebiyatınıń tiykarı.'] },
  { grade: 6, set: 'b', text: ['«Bizning davlat tuzumimiz demokratiya deb ataladi, chunki hokimiyat ozchilik emas, ko‘pchilik qo‘lida».', '«Biziń mámleket dúzimimiz demokratiya dep ataladı, sebebi húkimet azshılıq emes, kópshilik qolında».'], answer: ['Perikl', 'Perikl'],
    note: ['Fukidid yozib qoldirgan Periklning mil. avv. 431-yildagi mashhur nutqidan.', 'Fukidid jazıp qaldırǵan Perikldiń b.e.sh. 431-jılǵı belgili sózinen.'] },
  { grade: 6, set: 'b', text: ['Yunonlar va «varvarlar» o‘rtasidagi urushlar, skiflar va massagetlar haqida hikoya qiluvchi 9 kitob.', 'Grekler hám «varvarlar» arasındaǵı urıslar, skifler hám massagetler haqqında gúrriń etiwshi 9 kitap.'], answer: ['Gerodot («Tarix»)', 'Gerodot («Tariyx»)'],
    note: ['Unda To‘maris malikaning Kir II ga qarshi kurashi ham hikoya qilinadi.', 'Onda Tomiris patshayımnıń Kir II ge qarsı gúresi de gúrriń etiledi.'] },
  /* 7 */
  { grade: 7, set: 'uzbekistan', text: ['«Sen qonga to‘ymagan eding — men seni qonga to‘yg‘azaman».', '«Sen qanǵa toymaǵan ediń — men seni qanǵa toyǵızaman».'], answer: ['To‘maris (Gerodot yozib qoldirgan)', 'Tomiris (Gerodot jazıp qaldırǵan)'],
    note: ['Massaget malikasi Kir II ustidan g‘alabadan so‘ng aytgan so‘zlar, Gerodot «Tarix»ida keltirilgan.', 'Massaget patshayımı Kir II ústinen jeńisten keyin aytqan sózler, Gerodot «Tariyx»ında keltirilgen.'] },
  { grade: 7, set: 'uzbekistan', text: ['Davan (Farg‘ona)ning qon terlaydigan «samoviy otlari» va uzumdan may tayyorlovchi aholisi haqidagi xitoy solnomasi.', 'Dawan (Ferǵana)nıń qan terleytuǵın «aspan atları» hám júzimnen may tayarlawshı xalqı haqqındaǵı qıtay jılnaması.'], answer: ['Sima Szyan («Tarixiy yozuvlar»)', 'Sima Cyan («Tariyxıy jazıwlar»)'],
    note: ['Mil. avv. I asrda yozilgan; Chjan Szyan safari ma’lumotlariga asoslangan.', 'B.e.sh. I ásirde jazılǵan; Chjan Cyan saparı maǵlıwmatlarına tiykarlanǵan.'] },
  { grade: 7, set: 'uzbekistan', text: ['Afg‘onistondagi Rabatakdan topilgan, baqtriy tilida yunon harflari bilan yozilgan shoh bitigi.', 'Awǵanstandaǵı Rabataktan tabılǵan, baqtriy tilinde grek háripleri menen jazılǵan patsha jazıwı.'], answer: ['Kanishka (Kushon podsholigi)', 'Kanishka (Kushan patshalıǵı)'],
    note: ['Bitikda Kanishka o‘z ajdodlari va hukmronligi haqida so‘zlaydi.', 'Jazıwda Kanishka óz ata-babaları hám húkimdarlıǵı haqqında sóyleydi.'] },
  { grade: 7, set: 'world', text: ['Franklar imperatori hayoti, uning yurishlari va saroy maktabi haqidagi asar.', 'Franklar imperatorınıń ómiri, onıń júrisleri hám saray mektebi haqqındaǵı shıǵarma.'], answer: ['Eynhard («Karl Buyukning hayoti»)', 'Eynhard («Karl Ullınıń ómiri»)'],
    note: ['IX asrda Karl Buyukning saroy olimi tomonidan yozilgan.', 'IX ásirde Karl Ullınıń saray alımı tárepinen jazılǵan.'] },
  { grade: 7, set: 'world', text: ['«Al-jabr va al-muqobala hisobi haqida qisqacha kitob».', '«Al-jabr hám al-muqabala esabı haqqında qısqasha kitap».'], answer: ['Muhammad al-Xorazmiy', 'Muhammed al-Xorezmiy'],
    note: ['Bag‘doddagi «Bayt ul-hikma»da yozilgan; «algebra» so‘zi shu asar nomidan kelib chiqqan.', 'Baǵdadtaǵı «Bayt ul-hikma»da jazılǵan; «algebra» sózi usı shıǵarma atınan kelip shıqqan.'] },
  { grade: 7, set: 'world', text: ['Britaniyaga xristianlik kirib kelishini hikoya qiluvchi «Ingliz xalqining cherkov tarixi» (731).', 'Britaniyaǵa xristianlıqtıń kirip keliwin gúrriń etiwshi «Ingliz xalqınıń shirkew tariyxı» (731).'], answer: ['Beda Muhtaram', 'Beda Húrmetli'],
    note: ['Ilk o‘rta asrlar Angliyasining eng muhim tarixiy manbasi.', 'Erte orta ásirler Angliyasınıń eń áhmiyetli tariyxıy deregi.'] },
  /* 8 */
  { grade: 8, set: 'uzbekistan', text: ['«Kuch — adolatdadir».', '«Kúsh — ádillikte».'], answer: ['Amir Temur', 'Ámir Temur'],
    note: ['Amir Temurga nisbat beriladigan shior; adolat davlat qudratining asosi ekanini ifodalaydi.', 'Ámir Temurǵa tiyisli dep esaplanatuǵın uran; ádillik mámleket qúdiretiniń tiykarı ekenin ańlatadı.'] },
  { grade: 8, set: 'uzbekistan', text: ['«Dinlar tarqalib ketadi, saltanatlar yemiriladi, ammo olimlarning asarlari abadiy qoladi».', '«Dinler tarqalıp ketedi, saltanatlar qıyraydı, biraq alımlardıń shıǵarmaları máńgi qaladı».'], answer: ['Mirzo Ulug‘bek', 'Mirza Ulıǵbek'],
    note: ['Olim-hukmdorga nisbat beriladigan so‘zlar; uning yulduzlar jadvali bugun ham qadrlanadi.', 'Alım-húkimdarǵa tiyisli dep esaplanatuǵın sózler; onıń juldızlar kestesi búgin de qádirlenedi.'] },
  { grade: 8, set: 'uzbekistan', text: ['Besh dostondan iborat asar: «Hayrat ul-abror», «Farhod va Shirin», «Layli va Majnun», «Sab’ai sayyor», «Saddi Iskandariy».', 'Bes dástannan ibarat shıǵarma: «Hayrat ul-abror», «Farhad hám Shirin», «Láyli hám Májnún», «Sab’ai sayyar», «Saddi Iskandariy».'], answer: ['Alisher Navoiy («Xamsa»)', 'Álisher Nawayı («Xamsa»)'],
    note: ['Temuriylar davrida (XV asr) eski o‘zbek tilida yaratilgan buyuk asar.', 'Temuriyler dáwirinde (XV ásir) eski ózbek tilinde jaratılǵan ullı shıǵarma.'] },
  { grade: 8, set: 'world', text: ['Indulgensiyalar savdosiga qarshi Vittenbergda e’lon qilingan 95 band.', 'Indulgenciyalar sawdasına qarsı Vittenbergte járiyalanǵan 95 bánt.'], answer: ['Martin Lyuter (1517)', 'Martin Lyuter (1517)'],
    note: ['Shu hujjat bilan Yevropada Reformatsiya boshlangan.', 'Usı hújjet penen Evropada Reformaciya baslanǵan.'] },
  { grade: 8, set: 'world', text: ['Hukmdor qanday qilib hokimiyatni qo‘lga kiritishi va saqlab qolishi haqidagi risola (1513).', 'Húkimdar qalay etip húkimetti qolǵa kirgiziwi hám saqlap qalıwı haqqındaǵı risala (1513).'], answer: ['Nikkolo Makiavelli («Hukmdor»)', 'Nikkolo Makiavelli («Húkimdar»)'],
    note: ['Uyg‘onish davri Italiyasida yozilgan siyosiy asar.', 'Oyanıw dáwiri Italiyasında jazılǵan siyasiy shıǵarma.'] },
  { grade: 8, set: 'world', text: ['O‘z davri jamiyati va cherkov illatlarini kulgi orqali tanqid qilgan «Ahmoqlikni madh etish» asari.', 'Óz dáwiri jámiyeti hám shirkew illetlerin kúlki arqalı sınǵa alǵan «Aqmaqlıqtı maqtaw» shıǵarması.'], answer: ['Erazm Rotterdamskiy', 'Erazm Rotterdamskiy'],
    note: ['1509–1511-yillarda yozilgan; gumanizmning yorqin namunasi.', '1509–1511-jılları jazılǵan; gumanizmniń jarqın úlgisi.'] },
  /* 9 */
  { grade: 9, set: 'uzbekistan', text: ['«Farg‘ona viloyati beshinchi iqlimdindur, ma’muraning kanorasida voqe’ bo‘lubtur».', '«Ferǵana wálayatı besinshi ıqlımdandur, abadan jerdiń shetinde jaylasqan».'], answer: ['Zahiriddin Muhammad Bobur («Boburnoma»)', 'Zahiriddin Muhammed Babur («Baburnama»)'],
    note: ['«Boburnoma»ning boshlanishi; asar XVI asr tarixi va geografiyasi uchun noyob manba.', '«Baburnama»nıń baslanıwı; shıǵarma XVI ásir tariyxı hám geografiyası ushın siyrek derek.'] },
  { grade: 9, set: 'uzbekistan', text: ['Turkiy xalqlar va o‘zbek urug‘larining kelib chiqishini bayon qiluvchi «Shajarayi turk».', 'Túrkiy xalıqlar hám ózbek urıwlarınıń kelip shıǵıwın bayan etiwshi «Shejireyi túrk».'], answer: ['Abulg‘ozi Bahodirxon', 'Abılǵazı Bahadırxan'],
    note: ['Xiva xoni XVII asrda yozgan tarixiy asar.', 'Xiywa xanı XVII ásirde jazǵan tariyxıy shıǵarma.'] },
  { grade: 9, set: 'uzbekistan', text: ['Xiva xonligi tarixini bayon etuvchi «Firdavs ul-iqbol» solnomasi.', 'Xiywa xanlıǵınıń tariyxın bayan etiwshi «Firdavs ul-iqbal» jılnaması.'], answer: ['Shermuhammad Munis va Muhammad Rizo Ogahiy', 'Shermuhammed Munis hám Muhammed Riza Ógahiy'],
    note: ['Munis boshlagan asarni jiyani Ogahiy XIX asrda davom ettirgan.', 'Munis baslaǵan shıǵarmanı jiyeni Ógahiy XIX ásirde dawam ettirgen.'] },
  { grade: 9, set: 'world', text: ['«Odamlar erkin va huquqlarda teng bo‘lib tug‘iladilar va shunday bo‘lib qoladilar».', '«Adamlar erkin hám huqıqlarda teń bolıp tuwıladı hám solay bolıp qaladı».'], answer: ['Inson va fuqaro huquqlari deklaratsiyasi (1789)', 'Adam hám puqara huqıqları deklaraciyası (1789)'],
    note: ['Fransuz inqilobi davrida qabul qilingan hujjatning 1-moddasi.', 'Francuz revolyuciyası dáwirinde qabıllanǵan hújjettiń 1-statyası.'] },
  { grade: 9, set: 'world', text: ['Mehnat taqsimoti va erkin bozorni «ko‘rinmas qo‘l» orqali tushuntirgan «Xalqlar boyligi» (1776).', 'Miynet bóliniwi hám erkin bazardı «kórinbeytuǵın qol» arqalı túsindirgen «Xalıqlar baylıǵı» (1776).'], answer: ['Adam Smit', 'Adam Smit'],
    note: ['Shotlandiyalik iqtisodchi; asar Sanoat to‘ntarishi davrida iqtisod faniga asos soldi.', 'Shotlandiyalı ekonomist; shıǵarma Sanaat tóńkerisi dáwirinde ekonomika pánine tiykar saldı.'] },
  { grade: 9, set: 'world', text: ['1804-yilda qabul qilingan va ko‘plab davlatlar qonunchiligiga ta’sir qilgan Fransiya Fuqarolik kodeksi.', '1804-jılı qabıllanǵan hám kóp mámleketler nızamshılıǵına tásir etken Franciya Puqaralıq kodeksi.'], answer: ['Napoleon Bonapart', 'Napoleon Bonapart'],
    note: ['«Napoleon kodeksi» deb ham ataladi; qonun oldida tenglikni mustahkamlagan.', '«Napoleon kodeksi» dep te ataladı; nızam aldında teńlikti bekkemlegen.'] },
  /* 10 */
  { grade: 10, set: 'uzbekistan', text: ['«Tarbiya biz uchun yo hayot — yo mamot, yo najot — yo halokat, yo saodat — yo falokat masalasidur».', '«Tárbiya biz ushın ya ómir — ya ólim, ya qutılıw — ya qırılıw, ya baxıt — ya apat máselesidur».'], answer: ['Abdulla Avloniy', 'Abdulla Awloniy'],
    note: ['«Turkiy Guliston yoxud axloq» (1913) kitobidan; jadidlarning ma’rifat g‘oyasi.', '«Túrkiy Gúlistan yamasa ádep» (1913) kitabınan; jadidlerdiń aǵartıwshılıq ideyası.'] },
  { grade: 10, set: 'uzbekistan', text: ['O‘qimagan yigitning yomon yo‘lga kirib, otasini o‘ldirishi haqidagi uch pardali fojia (1913).', 'Oqımaǵan jigittiń jaman jolǵa kirip, ákesin óltiriwi haqqındaǵı úsh perdeli tragediya (1913).'], answer: ['Mahmudxo‘ja Behbudiy («Padarkush»)', 'Mahmudxoja Behbudiy («Padarkush»)'],
    note: ['Birinchi o‘zbek dramasi; 1914-yilda Samarqand va Toshkentda sahnalashtirilgan.', 'Birinshi ózbek draması; 1914-jılı Samarqand hám Tashkentte sahnalastırılǵan.'] },
  { grade: 10, set: 'uzbekistan', text: ['Otabek va Kumushning fojiali sevgisi tasvirlangan, XIX asr Toshkent va Marg‘ilonida kechgan roman.', 'Otabek hám Kumushtıń tragediyalı súyispenshiligi súwretlengen, XIX ásir Tashkent hám Marǵılanında ótken roman.'], answer: ['Abdulla Qodiriy («O‘tkan kunlar»)', 'Abdulla Qadiriy («Ótken kúnler»)'],
    note: ['Birinchi o‘zbek romani, 1920-yillarda nashr etilgan.', 'Birinshi ózbek romanı, 1920-jılları baspadan shıqqan.'] },
  { grade: 10, set: 'world', text: ['Tinchlik dasturi: «ochiq diplomatiya», dengizlarda erkin suzish va Millatlar Ligasini tuzish (1918).', 'Tınıshlıq baǵdarlaması: «ashıq diplomatiya», teńizlerde erkin júziw hám Milletler Ligasın dúziw (1918).'], answer: ['Vudro Vilson («14 band»)', 'Vudro Vilson («14 bánt»)'],
    note: ['AQSH prezidenti Birinchi jahon urushidan keyingi dunyo tartibini shunday taklif qilgan.', 'AQSH prezidenti Birinshi jáhán urısınan keyingi dúnya tártibin usılay usınǵan.'] },
  { grade: 10, set: 'world', text: ['1941-yil avgustda okeandagi kemada imzolangan, urushdan keyingi dunyo tamoyillari bayon etilgan hujjat.', '1941-jıl avgustta okeandaǵı kemede qol qoyılǵan, urıstan keyingi dúnya principleri bayan etilgen hújjet.'], answer: ['Atlantika xartiyasi (Ruzvelt va Cherchill)', 'Atlantika xartiyası (Ruzvelt hám Cherchill)'],
    note: ['Keyinchalik BMT ning asosiy g‘oyalariga zamin bo‘ldi.', 'Keyinirek BMShnıń tiykarǵı ideyalarına tiykar boldı.'] },
  { grade: 10, set: 'world', text: ['Birinchi jahon urushi okoplaridagi yosh askarlar haqidagi «G‘arbiy frontda o‘zgarish yo‘q» romani (1929).', 'Birinshi jáhán urısı okoplarındaǵı jas áskerler haqqındaǵı «Batıs frontta ózgeris joq» romanı (1929).'], answer: ['Erix Mariya Remark', 'Erix Mariya Remark'],
    note: ['Urushning dahshatini ko‘rsatgan asar; muallif o‘zi frontda bo‘lgan.', 'Urıstıń qorqınıshın kórsetken shıǵarma; avtor ózi frontta bolǵan.'] },
  /* 11 */
  { grade: 11, set: 'uzbekistan', text: ['«O‘zbekiston — suveren demokratik respublika».', '«Ózbekstan — suveren demokratiyalıq respublika».'], answer: ['O‘zbekiston Konstitutsiyasi, 1-modda', 'Ózbekstan Konstituciyası, 1-statya'],
    note: ['Konstitutsiya 1992-yil 8-dekabrda qabul qilingan.', 'Konstituciya 1992-jıl 8-dekabrde qabıllanǵan.'] },
  { grade: 11, set: 'uzbekistan', text: ['«Suveren Qoraqalpog‘iston Respublikasi O‘zbekiston Respublikasi tarkibiga kiradi».', '«Suveren Qaraqalpaqstan Respublikası Ózbekstan Respublikası quramına kiredi».'], answer: ['O‘zbekiston Konstitutsiyasi (1992), 70-modda', 'Ózbekstan Konstituciyası (1992), 70-statya'],
    note: ['Qoraqalpog‘iston Respublikasining maqomi Konstitutsiyaning alohida bobida belgilangan.', 'Qaraqalpaqstan Respublikasınıń statusı Konstituciyanıń ayrıqsha babında belgilengen.'] },
  { grade: 11, set: 'uzbekistan', text: ['«Serquyosh, hur o‘lkam, elga baxt, najot…»', '«Serquyosh, hur o‘lkam, elga baxt, najot…» (Ózbekstan gimni)'], answer: ['Abdulla Oripov (O‘zbekiston madhiyasi)', 'Abdulla Aripov (Ózbekstan gimni)'],
    note: ['Davlat madhiyasi 1992-yil 10-dekabrda tasdiqlangan; musiqasi Mutal Burhonovniki.', 'Mámleketlik gimn 1992-jıl 10-dekabrde tastıyıqlanǵan; muzıkası Mutal Burhanovtiki.'] },
  { grade: 11, set: 'world', text: ['«Boltiqbo‘yidagi Shtettindan Adriatikadagi Triestgacha qit’a bo‘ylab temir parda tushdi».', '«Baltıq boyındaǵı Shtettinnen Adriatikadaǵı Triestke shekem qıta boylap temir perde tústi».'], answer: ['Uinston Cherchill (Fulton nutqi, 1946)', 'Uinston Cherchill (Fulton sózi, 1946)'],
    note: ['Bu nutq Sovuq urushning ramziy boshlanishi hisoblanadi.', 'Bul sóz Suwıq urıstıń simvollıq baslanıwı esaplanadı.'] },
  { grade: 11, set: 'world', text: ['«Biz, Birlashgan Millatlar xalqlari, kelajak avlodlarni urush balosidan xalos etishga qaror qilib…»', '«Biz, Birlesken Milletler xalıqları, keleshek áwladlardı urıs apatınan qutqarıwǵa qarar etip…»'], answer: ['BMT Ustavi (1945)', 'BMSh Ustavı (1945)'],
    note: ['Ustav 1945-yil 26-iyunda San-Fransiskoda imzolangan, 24-oktyabrda kuchga kirgan.', 'Ustav 1945-jıl 26-iyunda San-Francisko qalasında qol qoyılǵan, 24-oktyabrde kúshke kirgen.'] },
  { grade: 11, set: 'world', text: ['«Mening orzuim bor: bir kun to‘rt farzandim terisining rangiga qarab emas, fe’l-atvoriga qarab baholanadigan mamlakatda yashaydi».', '«Meniń ármanım bar: bir kúni tórt perzentim teriniń reńine qarap emes, minez-qulqına qarap bahalanatuǵın mámlekette jasaydı».'], answer: ['Martin Lyuter King (1963)', 'Martin Lyuter King (1963)'],
    note: ['Vashingtondagi yurish chog‘ida aytilgan nutq; fuqarolik huquqlari harakatining ramzi.', 'Vashingtondaǵı júris waqtında aytılǵan sóz; puqaralıq huqıqları háreketiniń simvolı.'] },
];

/** Pick n other answers from the same grade (deterministic) as wrong options. */
function distractorsFor(pool: L[], answer: L, seed: number, n = 3): L[] {
  const others = pool.filter((x) => x.uz !== answer.uz);
  const out: L[] = [];
  for (let i = 0; out.length < Math.min(n, others.length); i++) {
    const c = others[(seed * 7 + i * 3) % others.length];
    if (!out.some((o) => o.uz === c.uz)) out.push(c);
  }
  return out;
}

export function personSets(grade: Grade) {
  const all = PERSONS.filter((p) => p.grade === grade);
  const names = all.map((p) => L2(p.name));
  const sets = [...new Set(all.map((p) => p.set))];
  return sets.map((set) => ({
    set,
    items: all.filter((p) => p.set === set).map((p, i) => ({
      answer: L2(p.name), facts: p.facts.map(L2), distractors: distractorsFor(names, L2(p.name), i + grade),
    })),
  }));
}

export function quoteSets(grade: Grade) {
  const all = QUOTES.filter((q) => q.grade === grade);
  const answers = all.map((q) => L2(q.answer));
  const sets = [...new Set(all.map((q) => q.set))];
  return sets.map((set) => ({
    set,
    items: all.filter((q) => q.set === set).map((q, i) => ({
      text: L2(q.text), answer: L2(q.answer), note: L2(q.note), distractors: distractorsFor(answers, L2(q.answer), i + grade),
    })),
  }));
}
