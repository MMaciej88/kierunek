// Wpisuje do index.html numer wersji i sumy kontrolne CSP. Uruchom po każdej zmianie strony:
//   node testy/przygotuj.js          (zapisuje)
//   node testy/przygotuj.js --sprawdz (tylko sprawdza, kod wyjścia 1 przy niezgodności)
"use strict";
const fs = require("fs"), path = require("path"), { createHash } = require("crypto");
const PLIK = path.join(__dirname, "..", "index.html");
const RE_CSP = /(<meta http-equiv="Content-Security-Policy" content=")[^"]*(">)/;
const RE_WERSJA = /(<span id="wersja">)([^<]*)(<\/span>)/;

const suma = tekst => `'sha256-${createHash("sha256").update(tekst).digest("base64")}'`;
const bloki = (html, znacznik) => [...html.matchAll(new RegExp(`<${znacznik}>([\\s\\S]*?)</${znacznik}>`, "g"))].map(m => suma(m[1]));

function przygotuj(html, dzien) {
  // media-src: podgląd z kamery; oba schematy są lokalne, nie otwierają żadnego połączenia.
  const csp = [
    "default-src 'none'", "connect-src https://mmaciej88.github.io/kierunek/iss.txt", // jedyne połączenie: orbita ISS z tego repozytorium
   
    `script-src ${bloki(html, "script").join(" ")}`, `style-src ${bloki(html, "style").join(" ")}`,
    "img-src data:", "media-src mediastream: blob:", "base-uri 'none'", "form-action 'none'", "require-trusted-types-for 'script'", "trusted-types 'none'"
  ].join("; ");
  const z = html.replace(RE_CSP, (_, a, b) => a + csp + b);
  const skrot = createHash("sha256").update(z.replace(RE_WERSJA, "")).digest("hex").slice(0, 6);
  const stara = RE_WERSJA.exec(z)[2];
  const wersja = stara.endsWith(skrot) ? stara : `${dzien} ${skrot}`; // bez zmian treści data zostaje
  return { html: z.replace(RE_WERSJA, (_, a, _s, b) => a + wersja + b), wersja };
}

const teraz = fs.readFileSync(PLIK, "utf8");
const wynik = przygotuj(teraz, new Date().toISOString().slice(0, 10));
if (process.argv.includes("--sprawdz")) {
  const ok = wynik.html === teraz;
  console.log(ok ? `✓ wersja i CSP aktualne: ${wynik.wersja}` : "✗ index.html zmieniony bez uruchomienia testy/przygotuj.js");
  process.exit(ok ? 0 : 1);
}
fs.writeFileSync(PLIK, wynik.html);
console.log("wersja", wynik.wersja);
