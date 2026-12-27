// Wpisuje do index.html gwiazdy i linie gwiazdozbiorów (stałe GWIAZDY i GWIAZDOZBIORY).
//   node narzedzia/gwiazdy.js <d3-celestial/data> [--zapisz]
// Dane pobierz do osobnego katalogu poza repozytorium: npm pack d3-celestial@0.7.35, rozpakuj.
// Licencja BSD-3 (Olaf Frohn), pełny tekst w docs/licencje.md; gwiazdy pochodzą z katalogu XHIP.
"use strict";
const fs = require("fs"), path = require("path");
const [DANE, opcja] = process.argv.slice(2);
if (!DANE) { console.error("Użycie: node narzedzia/gwiazdy.js <d3-celestial/data> [--zapisz]"); process.exit(1); }
const PLIK = path.join(__dirname, "..", "index.html");
const DO_JASNOSCI = 3.5; // słabsze tylko wtedy, gdy leżą na linii gwiazdozbioru

// Polskie nazwy wpisane ręcznie, bo dane ich nie mają. Wąż jest w dwóch częściach, w kolejności z pliku.
const ZBIORY = `And Andromeda;Ant Pompa;Aps Ptak Rajski;Aqr Wodnik;Aql Orzeł;Ara Ołtarz;Ari Baran;Aur Woźnica;Boo Wolarz;Cae Rylec;Cam Żyrafa;Cnc Rak;CVn Psy Gończe;CMa Wielki Pies;CMi Mały Pies;Cap Koziorożec;Car Kil;Cas Kasjopeja;Cen Centaur;Cep Cefeusz;Cet Wieloryb;Cha Kameleon;Cir Cyrkiel;Col Gołąb;Com Warkocz Bereniki;CrA Korona Południowa;CrB Korona Północna;Crv Kruk;Crt Puchar;Cru Krzyż Południa;Cyg Łabędź;Del Delfin;Dor Złota Ryba;Dra Smok;Equ Źrebię;Eri Erydan;For Piec;Gem Bliźnięta;Gru Żuraw;Her Herkules;Hor Zegar;Hya Hydra;Hyi Wąż Wodny;Ind Indianin;Lac Jaszczurka;Leo Lew;LMi Mały Lew;Lep Zając;Lib Waga;Lup Wilk;Lyn Ryś;Lyr Lutnia;Men Góra Stołowa;Mic Mikroskop;Mon Jednorożec;Mus Mucha;Nor Węgielnica;Oct Oktant;Oph Wężownik;Ori Orion;Pav Paw;Peg Pegaz;Per Perseusz;Phe Feniks;Pic Malarz;Psc Ryby;PsA Ryba Południowa;Pup Rufa;Pyx Kompas;Ret Sieć;Sge Strzała;Sgr Strzelec;Sco Skorpion;Scl Rzeźbiarz;Sct Tarcza;Ser Wąż (głowa);Ser Wąż (ogon);Sex Sekstans;Tau Byk;Tel Teleskop;Tri Trójkąt;TrA Trójkąt Południowy;Tuc Tukan;UMa Wielka Niedźwiedzica/Wielki Wóz;UMi Mała Niedźwiedzica/Mały Wóz;Vel Żagiel;Vir Panna;Vol Ryba Latająca;Vul Lis`;
// Numer w katalogu Hipparcos i nazwa.
const NAZWY = `32349 Syriusz;30438 Kanopus;69673 Arktur;71683 Alfa Centauri;91262 Wega;24608 Kapella;24436 Rigel;37279 Procjon;7588 Achernar;27989 Betelgeza;68702 Hadar;97649 Altair;60718 Akruks;21421 Aldebaran;65474 Spika;80763 Antares;37826 Polluks;113368 Fomalhaut;62434 Mimoza;102098 Deneb;49669 Regulus;33579 Adara;36850 Kastor;61084 Gakruks;85927 Szaula;25336 Bellatrix;25428 Elnath;45238 Miaplacidus;26311 Alnilam;109268 Alnair;26727 Alnitak;39953 Regor;62956 Alioth;15863 Mirfak;90185 Kaus Australis;54061 Dubhe;34444 Wezen;67301 Alkaid;41037 Avior;86228 Sargas;28360 Menkalinan;82273 Atria;31681 Alhena;100751 Peacock;11767 Gwiazda Polarna;30324 Mirzam;46390 Alfard;9884 Hamal;50583 Algieba;3419 Deneb Kaitos;92855 Nunki;68933 Menkent;677 Alpheratz;5447 Mirach;27366 Saiph;72607 Kochab;86032 Ras Alhague;14576 Algol;9640 Alamak;57632 Denebola;76267 Gemma;65378 Mizar;100453 Sadr;3179 Szedar;87833 Eltanin;25930 Mintaka;746 Kaf;53910 Merak;72105 Izar;107315 Enif;58001 Phekda;59774 Megrez;113881 Scheat;105199 Alderamin;113963 Markab;95947 Albireo;17702 Plejady`;

const czytaj = f => JSON.parse(fs.readFileSync(path.join(DANE, f), "utf8")).features;
const gwiazdy = czytaj("stars.6.json").map(x => ({ id: x.id, mag: x.properties.mag, p: x.geometry.coordinates }));
// Mira w Wielorybie zmienia jasność (ok. 2-10) i nie ma jej w pliku; dostaje jasność najsłabszych.
gwiazdy.push({ id: "mira", mag: 6, p: [34.84, -2.98] });
const linie = czytaj("constellations.lines.json"), zbiory = ZBIORY.split(";").map(x => [x.slice(0, 3), x.slice(4)]);
const blad = t => { console.error("✗ " + t); process.exit(1); };
if (linie.length !== zbiory.length || linie.some((l, i) => l.id !== zbiory[i][0])) blad("lista gwiazdozbiorów nie pasuje do danych");

const odstep = (a, b) => Math.hypot((((a[0] - b[0] + 540) % 360) - 180) * Math.cos(a[1] * Math.PI / 180), a[1] - b[1]);
function gwiazdaW(p) {
  let n = null, d = 0.03;
  for (const g of gwiazdy) if (Math.abs(g.p[1] - p[1]) < 0.03 && odstep(g.p, p) < d) { d = odstep(g.p, p); n = g; }
  return n || blad(`punkt linii ${p} nie trafia w gwiazdę`);
}
const lamane = linie.map(l => l.geometry.coordinates.map(a => a.map(gwiazdaW)));
const uzyte = [...new Set([...gwiazdy.filter(g => g.mag <= DO_JASNOSCI), ...lamane.flat(2)])].sort((a, b) => a.mag - b.mag);
const nr = new Map(uzyte.map((g, i) => [g, i])), nazwy = new Map(NAZWY.split(";").map(x => [Number(x.split(" ")[0]), x.slice(x.indexOf(" ") + 1)]));
for (const id of nazwy.keys()) if (!uzyte.some(g => g.id === id)) blad(`nie ma gwiazdy ${id} ${nazwy.get(id)}`);

const lam = l => { const w = [""]; for (const x of l) (w.at(-1) + x).length > 200 ? w.push(x) : w[w.length - 1] += (w.at(-1) ? ";" : "") + x; return w.join("\n"); };
const G = lam(uzyte.map(g => [Math.round((g.p[0] + 360) % 360 * 100) % 36000, Math.round(g.p[1] * 100), Math.round(g.mag * 10), nazwy.get(g.id)].filter(x => x !== undefined).join(" ")));
const Z = lam(zbiory.map(([, nazwa], i) => `${nazwa}:${lamane[i].map(a => a.map(g => nr.get(g)).join(" ")).join(",")}`));
console.log(`${uzyte.length} gwiazd, ${zbiory.length} gwiazdozbiorów, ${nazwy.size} nazw, ${((G.length + Z.length) / 1024).toFixed(1)} KB`);
if (opcja === "--zapisz") {
  let html = fs.readFileSync(PLIK, "utf8");
  for (const [n, t] of [["GWIAZDY", G], ["GWIAZDOZBIORY", Z]]) {
    const re = new RegExp(`(const ${n} = \`)[^\`]*(\`)`);
    if (!re.test(html)) blad(`w index.html nie ma stałej ${n}`);
    html = html.replace(re, (_, a, b) => `${a}\n${t}${b}`);
  }
  fs.writeFileSync(PLIK, html);
  console.log("zapisane; teraz testy z CLAUDE.md");
}
