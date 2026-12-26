// Dopisuje do index.html miasta z GeoNames: świat od 200 tys., Polska od 10 tys. mieszkańców.
// Już obecnych nie rusza. Bez --zapisz tylko pokazuje, co by doszło.
//   node narzedzia/miasta.js <all-the-cities/index.js> <cities5000.json> [--zapisz] [--plik inny.html]
// Dane pobierz do osobnego katalogu poza repozytorium:
//   npm install all-the-cities@3.1.0                        (rodzaj miejsca: miasto czy dzielnica)
//   pip download geonamescache==3.0.2 --no-deps, rozpakuj   (geonamescache/data/cities5000.json)
// Po zapisie: przejrzyj nowe miejsca ręcznie, potem testy z CLAUDE.md i narzedzia/plynnosc.js.
"use strict";
const fs = require("fs"), path = require("path");
const [ATC, G5000, ...opcje] = process.argv.slice(2);
if (!G5000) { console.error("Użycie: node narzedzia/miasta.js <all-the-cities/index.js> <cities5000.json> [--zapisz] [--plik inny.html]"); process.exit(1); }
const PLIK = opcje.includes("--plik") ? opcje[opcje.indexOf("--plik") + 1] : path.join(__dirname, "..", "index.html");
const SWIAT = 200000, POLSKA = 10000;

/* ---- Decyzje podjęte ręcznie ---- */

// Dzielnice, przedmieścia i miejsca z błędną liczbą mieszkańców: kraj:nazwa GeoNames,...
const USUN = `AO:Ramiros;AR:Merlo,José C. Paz;BD:Nagar Naluākot,Karnaphuli;BR:Cotia,Itaquaquecetuba;CD:Mwene;CF:Bimbo,Bégoua;CN:Qingpu,Jinshan,Chéngguān Qū,Tongchuanshi,Hangu,Beibei,Longgang,Tantou;ET:Warder;GT:Villa Nueva,Mixco;ID:Pasarkemis,Rengasdengklok;IN:Rasapūdipalem,Punāsa,Mulugu,Kushinagar;IR:Golestān,Kāshān;JP:Aihara,Suginami,Shinagawa;KP:Changam-ch’on;MX:Ojo de Agua,Xico;MY:Kampung Baru Subang,Mukim Pulai,Kapar,Paya Terubong,Sepang;NG:Chakwama;PH:Taguig,Budta,Iligan City;PK:Battagram;SO:El Dibir;SS:Winejok;TR:Beylikdüzü,Sultanbeyli;TW:Bade;UA:Pravyi Bereh;US:Meads,Tri-Cities,Cypress;VN:Ba Vì;ZA:Thembisa,Vanderbijlpark,Somerset West,Mdantsane
PL:Mokotów,Praga Południe,Ursynów,Wola,Bielany,Białołeka,Targówek,Bemowo,Śródmieście,Praga Północ,Ochota,Wawer,Fordon,Żoliborz,Ursus,Włochy,Gierłoż,Rembertów,Wesoła,Cieplice Śląskie Zdrój,Wilanów,Wielki Kack`;
// Nazwy po polsku: kraj:nazwa GeoNames=nazwa polska,...
const NAZWY = `PL:Jelcz Laskowice=Jelcz-Laskowice
AE:Ras Al Khaimah=Ras al-Chajma
AF:Jalālābād=Dżalalabad
AO:Mossamedes=Moçâmedes
AZ:Sumgayit=Sumgait,Ganja=Gandża
BD:Cox’s Bāzār=Cox's Bazar
BE:Gent=Gandawa
BG:Plovdiv=Płowdiw,Varna=Warna
BY:Vitebsk=Witebsk,Mahilyow=Mohylew,Bobruysk=Bobrujsk
CD:Bandundu Province=Bandundu
CH:Geneva=Genewa
CN:Gujangbagh=Chotan,Suicheng=Suining,Chengzhong=Yingcheng,Nianbo=Haidong,Basuo=Dongfang,Nada=Danzhou,Bachuan=Tongliang,Jingling=Tianmen,Gunan=Qijiang,Zitong=Tongnan,Lhoka=Shannan,Turpan=Turfan,Ghulja=Kuldża,Karamay=Karamaj,Linxia Chengguanzhen=Linxia,Longling County=Longling,Hulunbuir=Hulun Buir
DE:Aachen=Akwizgran,Kiel=Kilonia,Braunschweig=Brunszwik,Freiburg=Fryburg Bryzgowijski,Mainz=Moguncja
DK:Århus=Aarhus
DZ:Constantine=Konstantyna,Annaba=Annaba,Sétif=Satif
EC:Santo Domingo de los Colorados=Santo Domingo
EG:Al Maḩallah al Kubrá=Al-Mahalla al-Kubra,Esna=Isna,Zagazig=Az-Zakazik,Luxor=Luksor,Aswān=Asuan,6th of October City=6 Października,Damietta=Damietta,Minya=Al-Minja,Banī Suwayf=Bani Suwajf,Shibīn al Kawm=Szibin al-Kaum,Sohag=Sauhadż,Qina=Kina,Al ‘Āshir min Ramaḑān=10 Ramadana,Mallawī=Mallawi
ES:Murcia=Murcja,Palma=Palma de Mallorca,Las Palmas de Gran Canaria=Las Palmas,Córdoba=Kordoba,Gasteiz / Vitoria=Vitoria,A Coruña=La Coruña,Granada=Grenada,Cartagena=Kartagena,Pamplona=Pampeluna
ET:Jijiga=Dżidżiga,Mek'ele=Mekele,Nazrēt=Adama,Awasa=Auasa,Bahir Dar=Bahyr Dar,Dire Dawa=Dire Daua,Dessie=Dese,Jimma=Dżimma,Shashamane=Szaszemenie,Bishoftu=Debre Zeyit
FR:Nice=Nicea,Strasbourg=Strasburg
GB:Kingston upon Hull=Hull,Newcastle upon Tyne=Newcastle
IL:Haifa=Hajfa,Rishon LeTsiyyon=Riszon le-Cijjon,Petaẖ Tiqva=Petach Tikwa,Netanya=Netanja,Ashdod=Aszdod
IQ:Najaf=Nadżaf,Al Hillah=Al-Hilla,Al Maḩmūdīyah=Al-Mahmudijja,Dihok=Dahuk,Al ‘Amārah=Al-Amara,Al Diwaniyah=Ad-Diwanijja,Al Madīnah=Al-Madina,Kelar=Kalar,Ramadi=Ar-Ramadi
IR:Yazd=Jazd,Ardabīl=Ardabil,Zanjan=Zandżan,Sanandaj=Sanandadż,Qazvin=Kazwin,Khorramshahr=Chorramszahr,Khorramabad=Chorramabad,Kashan=Kaszan,Marāgheh=Maraghe,Borūjerd=Borudżerd,Qarchak=Karczak,Sabzevar=Sabzewar,Pākdasht=Pakdaszt,Najafābād=Nadżafabad,Varāmīn=Waramin,Neyshābūr=Niszapur,Sāveh=Sawe,Qā’em Shahr=Ghaemszahr
IT:Bologna=Bolonia,Florence=Florencja,Catania=Katania,Verona=Werona,Messina=Mesyna,Trieste=Triest,Padua=Padwa
JO:Zarqa=Az-Zarka
JP:Nara-shi=Nara,Kakogawachō-honmachi=Kakogawa,Fukui-shi=Fukui,Minato=Wakayama
KG:Osh=Osz
KP:Namp’o=Nampo,Sunch’ŏn=Sunchon,Hŭngnam=Hungnam,Kaesŏng=Kaesong,Wŏnsan=Wonsan,Chongjin=Chongjin,Kaech’ŏn=Kaechon,Sariwŏn-si=Sariwon,Tŏkch’ŏn=Tokchon
KR:Hwaseong-si=Hwaseong,Jeju City=Jeju,Wŏnju=Wonju,Chinju=Jinju
KZ:Karagandy=Karaganda,Kyzylorda=Kyzyłorda,Oral=Uralsk,Pavlodar=Pawłodar,Ust-Kamenogorsk=Ust-Kamienogorsk,Semey=Semej,Turkistan=Turkiestan,Kostanay=Kustanaj,Petropavl=Petropawłowsk
LB:Tripoli=Trypolis
LK:Dehiwala-Mount Lavinia=Dehiwala
LY:Misratah=Misrata,Al Khums=Al-Chums,Az Zāwīyah=Az-Zawija
MA:Tétouan=Tetuan
MX:Xalapa de Enríquez=Xalapa,Pachuca de Soto=Pachuca,San Cristóbal de las Casas=San Cristóbal
NL:The Hague=Haga
NP:Birgañj=Birgandż,Dhangaḍhi̇̄=Dhangadhi
OM:Seeb=As-Sib
PE:Cusco=Cuzco
PH:Bacolod City=Bacolod,Tarlac City=Tarlac,Cabanatuan City=Cabanatuan,Marawi City=Marawi,Lipa City=Lipa,Magugpo Poblacion=Tagum,NIA Valencia=Valencia
QA:Ar Rayyān=Ar-Rajjan
RO:Iaşi=Jassy,Constanţa=Konstanca,Braşov=Braszów,Timişoara=Timișoara,Galaţi=Gałacz,Craiova=Krajowa,Târgu Mureş=Târgu Mureș
RS:Niš=Nisz,Novi Sad=Nowy Sad
RU:Cheboksary=Czeboksary,Tula=Tuła,Stavropol=Stawropol,Bryansk=Briańsk,Tver=Twer,Ivanovo=Iwanowo,Nizhny Tagil=Niżny Tagił,Ulan-Ude=Ułan Ude,Vladimir=Włodzimierz,Arkhangel’sk=Archangielsk,Chita=Czyta,Belgorod=Biełgorod,Kaluga=Kaługa,Smolensk=Smoleńsk,Sochi=Soczi,Saransk=Sarańsk,Cherepovets=Czerepowiec,Vologda=Wołogda,Vladikavkaz=Władykaukaz,Orël=Orzeł,Tambov=Tambow,Petrozavodsk=Pietrozawodsk,Komsomolsk-on-Amur=Komsomolsk nad Amurem,Yoshkar-Ola=Joszkar-Oła,Bratsk=Brack,Syktyvkar=Syktywkar,Nizhnevartovsk=Niżniewartowsk,Novorossiysk=Noworosyjsk,Nalchik=Nalczyk,Nizhnekamsk=Niżniekamsk,Dzerzhinsk=Dzierżyńsk,Staryy Oskol=Stary Oskoł,Blagoveshchensk=Błagowieszczeńsk,Velikiy Novgorod=Nowogród Wielki,Shakhty=Szachty,Prokop’yevsk=Prokopjewsk,Rybinsk=Rybińsk,Zelenograd=Zielenograd,Biysk=Bijsk,Pskov=Psków
SA:Al Kharj=Al-Chardż,Khamis Mushait=Chamis Muszajt,Al Hufūf=Al-Hufuf,Hafar Al-Batin=Hafar al-Batin,Al Jubayl=Al-Dżubajl,Şabyā=Sabja,Yanbu=Janbu
SD:El Obeid=Al-Ubajjid,Al Qadarif=Al-Kadarif,Kosti=Kusti,Wad Medani=Wad Madani,El Daein=Ad-Du'ajn,El Fasher=Al-Faszir,Singa=Sindża
SO:Hargeysa=Hargejsa,Kismayo=Kismaju
SY:Ḩamāh=Hama,Ţarţūs=Tartus,Al Ḩasakah=Al-Hasaka,Deir ez-Zor=Dajr az-Zaur
TJ:Istaravshan=Istarawszan,Kŭlob=Kulab,Konibodom=Konibodom
TM:Daşoguz=Daszoguz
TN:Sousse=Susa
UA:Mykolayiv=Mikołajów,Vinnytsya=Winnica,Luhansk=Ługańsk,Simferopol=Symferopol,Chernihiv=Czernihów,Poltava=Połtawa,Khmelnytskyi=Chmielnicki,Cherkasy=Czerkasy,Chernivtsi=Czerniowce,Zhytomyr=Żytomierz,Horlivka=Horliwka,Kamyanske=Kamieńskie,Kremenchuk=Krzemieńczuk,Kropyvnytskyi=Kropywnycki,Bila Tserkva=Biała Cerkiew
UZ:Bukhara=Buchara,Qarshi=Karszy,Qo‘qon=Kokand,Marg‘ilon=Margilan
VN:Thị Trấn Đông Triều=Đông Triều,Thành Phố Bà Rịa=Bà Rịa,Ðà Lạt=Đà Lạt,Phu Quoc=Phú Quốc`;
// Dwa miejsca o tej samej nazwie, z których jedno jest błędne: kraj|nazwa|szerokość.
const BLEDNE = ["IR|Marāgheh|35.8"];

const usun = new Set(USUN.split(/[;\n]/).flatMap(w => { const [k, l] = w.split(":"); return l.split(",").map(n => k + n); }));
const nazwy = new Map(NAZWY.split("\n").flatMap(w => {
  const i = w.indexOf(":"), k = w.slice(0, i);
  return w.slice(i + 1).split(",").map(s => { const [a, b] = s.split("="); return [k + a, b]; });
}));
const BEZ_KRESEK = /^(IN|BD|PK|JP|IR|IQ|SA|EG|TW)$/; // tu kreski nad literami to tylko transkrypcja
function poPolsku(x) {
  const n = nazwy.get(x.kraj + x.n) || x.n.replace(/[’‘]/g, "'");
  return !nazwy.has(x.kraj + x.n) && BEZ_KRESEK.test(x.kraj) ? n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC") : n;
}

/* ---- Dane ---- */
const RAD = Math.PI / 180;
const km = (a, b) => 12742 * Math.asin(Math.sqrt(Math.sin((a.lat - b.lat) * RAD / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin((a.lon - b.lon) * RAD / 2) ** 2));
const rodzaje = new Map(require(path.resolve(ATC)).map(x => [x.cityId, x.featureCode]));
const geo = Object.values(JSON.parse(fs.readFileSync(G5000, "utf8"))).map(x => ({
  id: x.geonameid, n: x.name, kraj: x.countrycode, lat: x.latitude, lon: x.longitude, p: x.population, inne: x.alternatenames, rodzaj: rodzaje.get(x.geonameid) || "?"
}));
let html = fs.readFileSync(PLIK, "utf8");
const wczytaj = nazwa => html.split(`const ${nazwa} = \``)[1].split("`")[0].split(/[;\n]/).map(s => s.trim()).filter(Boolean)
  .map(s => { const [n, kraj, lat, lon, mln] = s.split("|"); return { nazwa: n, kraj, lat: +lat, lon: +lon, p: Math.max(mln * 1e6, 1) }; });
const istniejace = [...wczytaj("MIASTA"), ...wczytaj("MIASTA_LOKALNE")];

// Które miejsca z GeoNames już mamy: blisko, z podobną nazwą i liczbą mieszkańców.
const mamy = new Set();
for (const m of istniejace) {
  let naj = null, ocena = Infinity;
  for (const x of geo) {
    if (Math.abs(x.lat - m.lat) >= 0.12 || Math.abs(x.lon - m.lon) >= 0.2) continue;
    const o = km(x, m) + (x.n === m.nazwa || x.inne.includes(m.nazwa) ? 0 : 8) + (x.rodzaj === "PPLX" ? 5 : 0) + 3 * Math.abs(Math.log((x.p + 1000) / (m.p + 1000)));
    if (o < ocena) { ocena = o; naj = x; }
  }
  if (naj) mamy.add(naj.id);
}

/* ---- Wybór ---- */
const zgodne = x => !mamy.has(x.id) && !usun.has(x.kraj + x.n) && !BLEDNE.some(b => `${x.kraj}|${x.n}|${x.lat}`.startsWith(b));
const wynik = x => ({ nazwa: poPolsku(x), kraj: x.kraj, lat: x.lat, lon: x.lon, p: x.p, rodzaj: x.rodzaj });
// Przedmieście: tuż przy większym mieście albo w pobliżu dużo większego.
const przedmiescie = (x, y) => { const d = km(x, y), r = y.p / x.p; return d < 10 && r >= 1 || d < 25 && r >= 2.5 && y.p >= 1e6 || d < 16 && r >= 4; };
const przyjete = [...istniejace], swiat = [];
for (const x of geo.filter(x => x.kraj !== "PL" && x.p >= SWIAT && !mamy.has(x.id) && !/^PPL[XQWH]$/.test(x.rodzaj)).sort((a, b) => b.p - a.p)) {
  if (przyjete.some(y => przedmiescie(x, y))) continue;
  przyjete.push(x); // także odrzucone niżej ręcznie, bo ich przedmieść też nie chcemy
  if (!zgodne(x)) continue;
  const m = wynik(x);
  if (![...istniejace, ...swiat].some(y => y.nazwa === m.nazwa && y.kraj === m.kraj && km(m, y) < 80)) swiat.push(m);
}
const polska = geo.filter(x => x.kraj === "PL" && x.p >= POLSKA && x.rodzaj !== "PPLX" && x.rodzaj !== "?" && zgodne(x)).map(wynik).sort((a, b) => b.p - a.p);

for (const [opis, l] of [["Świat", swiat], ["Polska", polska]]) {
  console.log(`${opis}: ${l.length} nowych`);
  if (l.length) console.log("  " + l.map(m => `${m.nazwa} ${m.kraj} ${Math.round(m.p / 1000)} tys.${m.rodzaj === "?" ? " (rodzaj nieznany, sprawdź)" : ""}`).join(", "));
}

/* ---- Zapis ---- */
if (opcje.includes("--zapisz")) {
  const dopisz = (nazwa, l, miejsc) => {
    if (!l.length) return;
    const wiersze = [];
    for (let i = 0; i < l.length; i += 5) wiersze.push(l.slice(i, i + 5).map(m => `${m.nazwa}|${m.kraj}|${m.lat.toFixed(miejsc)}|${m.lon.toFixed(miejsc)}|${(m.p / 1e6).toFixed(3)}`).join("; "));
    const koniec = html.indexOf("`;", html.indexOf(`const ${nazwa} = \``));
    html = html.slice(0, koniec) + "\n" + wiersze.join("\n") + html.slice(koniec);
  };
  dopisz("MIASTA", swiat, 2);
  dopisz("MIASTA_LOKALNE", polska, 3);
  fs.writeFileSync(PLIK, html);
  console.log("zapisano", PLIK);
}
