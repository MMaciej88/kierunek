// Pobiera dane o orbicie ISS (TLE) i zapisuje je w iss.txt, skąd czyta je strona.
// Uruchamia to raz dziennie .github/workflows/iss.yml. Ręcznie: node narzedzia/iss.js
// Gdy pierwsze źródło nie odpowiada albo ma złe dane, próbuje drugiego. Nie używać tle.ivanstanojevic.me: daje prognozę z przyszłą datą.
"use strict";
const fs = require("fs"), path = require("path");
const PLIK = path.join(__dirname, "..", "iss.txt"), DOBA = 86400000;
const ZRODLA = [
  ["CelesTrak", "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE", t => t],
  ["wheretheiss.at", "https://api.wheretheiss.at/v1/satellites/25544/tles", t => { const o = JSON.parse(t); return `${o.line1}\n${o.line2}`; }]
];

const suma = w => [...w.slice(0, 68)].reduce((s, z) => s + (z === "-" ? 1 : Number(z) || 0), 0) % 10 === Number(w[68]);
/** Dwa wiersze TLE i ich data albo błąd z powodem. Znaki tylko z listy, bo wynik trafia do publicznego pliku. */
function sprawdz(tekst) {
  const w = [1, 2].map(nr => tekst.split(/\r?\n/).map(x => x.trimEnd()).find(x => new RegExp(`^${nr} 25544[ U][-+. 0-9A-Z]{61}$`).test(x)));
  if (!w[0] || !w[1]) throw new Error("nie ma dwóch wierszy TLE stacji");
  if (!w.every(suma)) throw new Error("zła suma kontrolna");
  const epoka = Date.UTC(2000 + Number(w[0].slice(18, 20)), 0, 1) + (Number(w[0].slice(20, 32)) - 1) * DOBA;
  const nachylenie = Number(w[1].slice(8, 16)), obiegi = Number(w[1].slice(52, 63));
  if (!(Math.abs(nachylenie - 51.6) < 1 && obiegi > 15 && obiegi < 16.2)) throw new Error("to nie jest orbita stacji");
  return { tekst: w.join("\n") + "\n", epoka };
}

(async () => {
  let stare = 0;
  try { stare = sprawdz(fs.readFileSync(PLIK, "utf8")).epoka; } catch { /* nie ma pliku albo jest zepsuty: zapisujemy od nowa */ }
  for (const [nazwa, adres, wyjmij] of ZRODLA) {
    try {
      const o = await fetch(adres, { signal: AbortSignal.timeout(30000) });
      if (!o.ok) throw new Error(`odpowiedź ${o.status}`);
      const { tekst, epoka } = sprawdz(wyjmij(await o.text())), wiek = (Date.now() - epoka) / DOBA;
      if (wiek > 3 || wiek < -0.5) throw new Error(`dane sprzed ${wiek.toFixed(1)} dnia`);
      if (epoka <= stare) return console.log(`${nazwa}: nic nowszego niż w iss.txt`);
      fs.writeFileSync(PLIK, tekst);
      return console.log(`${nazwa}: dane sprzed ${wiek.toFixed(1)} dnia`);
    } catch (e) { console.log(`${nazwa}: ${e.message}`); }
  }
  process.exitCode = 1; // GitHub wyśle wtedy właścicielowi powiadomienie
})();
