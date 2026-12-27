// Testy strony w przeglądarce, na udawanych, ale niedoskonałych czujnikach:
// telefon leży krzywo, ręka drży, kompas ma własny błąd i szum.
//   node testy/strona.js            plik z dysku
//   node testy/strona.js --na-zywo  opublikowana strona
//   TYLKO=kamera node testy/strona.js   jedna grupa testów, do szukania błędu
// Wymaga Playwrighta z Chromium (w sesji Claude Code jest już zainstalowany).
"use strict";
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const NA_ZYWO = process.argv.includes("--na-zywo");
const ADRES = NA_ZYWO ? `https://mmaciej88.github.io/kierunek/?v=${Date.now()}` : "http://localhost/";
const HTML = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const WARSZAWA = { latitude: 52.23, longitude: 21.01 };
const DEKLINACJA = 7.1;      // Warszawa, przełom 2026 i 2027
const ZYRO_DO_POLNOCY = 40;  // przypadkowy układ żyroskopu
const BEZ_NIEBA = "2027-05-04T01:30Z"; // w Warszawie Słońce, Księżyc i planety są pod horyzontem, więc nie mieszają się do testów miast
const ADRES_ORBITY = "https://mmaciej88.github.io/kierunek/iss.txt";
const ORBITA = "1 25544U 98067A   26360.66968306  .00005637  00000+0  10664-3 0  9991\n2 25544  51.6322  67.3895 0006566 170.3643 189.7473 15.50007816601599\n";
let bledy = 0;
const sprawdz = (opis, ok, szczegoly = "") => { if (!ok) bledy++; console.log(`${ok ? "✓" : "✗ BŁĄD"} ${opis}${szczegoly ? ` (${szczegoly})` : ""}`); };
const roznica = (a, b) => ((a - b + 540) % 360 + 360) % 360 - 180;
const liczba = t => Number(t.replace(",", ".").replace("°", "").replace("−", "-"));

async function strona(b, { zgody = ["geolocation"], czujniki = "granted", hash = "", czas = BEZ_NIEBA, orbita = "", dotyk = false } = {}) {
  const c = await b.newContext({ viewport: { width: 375, height: 667 }, permissions: zgody, geolocation: WARSZAWA, locale: "pl-PL", timezoneId: "Europe/Warsaw", hasTouch: dotyk });
  const p = await c.newPage();
  p.zadania = []; p.problemy = [];
  if (!NA_ZYWO) await c.route("**/*", r => r.fulfill({ contentType: "text/html", body: HTML }));
  // Orbita zawsze udawana, także na żywo: zegar w testach stoi na innym dniu. Domyślnie pusta, żeby ISS nie mieszała się do innych testów.
  p.orbita = orbita;
  await c.route(ADRES_ORBITY, r => p.orbita === null ? r.abort() : r.fulfill({ contentType: "text/plain", headers: { "access-control-allow-origin": "*" }, body: p.orbita }));
  p.on("request", r => p.zadania.push(r.url()));
  p.on("pageerror", e => p.problemy.push(e.message));
  p.on("console", m => { if (m.type() === "error") p.problemy.push(m.text()); });
  await p.addInitScript(([czujniki, zyro, czas]) => {
    window.czas = Date.parse(czas); // stoi, chyba że test go przestawi
    const Prawdziwa = Date;
    window.Date = class extends Prawdziwa { constructor(...a) { a.length ? super(...a) : super(window.czas); } static now() { return window.czas; } };
    window.DeviceOrientationEvent.requestPermission = async () => czujniki;
    // obrot: prawdziwy obrót telefonu, pochylenie: 0 = płasko, 90 = pion, drzenie w stopniach
    window.ruch = async (obrot, pochylenie, ms, { drzenie = 0, kiwanie = 0, kompas = true } = {}) => {
      const start = performance.now();
      for (let t = 0; t < ms; t = performance.now() - start) {
        const d = drzenie * (0.7 * Math.sin(t / 110) + 0.4 * Math.sin(t / 900) + 0.6 * (Math.random() - 0.5));
        const o = obrot + d, mag = o + zyro;
        const e = new DeviceOrientationEvent("deviceorientation", { alpha: ((720 - o) % 360), beta: pochylenie + 0.5 + kiwanie * (0.7 * Math.sin(t / 130) + 0.4 * Math.sin(t / 700)), gamma: 0.7 });
        if (kompas) {
          e.webkitCompassHeading = (mag + 12 * Math.cos((mag - 70) * Math.PI / 180) + 2 * (Math.random() - 0.5) + 720) % 360;
          e.webkitCompassAccuracy = 14;
        }
        dispatchEvent(e);
        await new Promise(r => setTimeout(r, 16));
      }
    };
  }, [czujniki, ZYRO_DO_POLNOCY, czas]);
  await p.goto(ADRES + hash);
  p.ruch = (...a) => p.evaluate(a => window.ruch(...a), a);
  p.tekst = id => p.locator("#" + id).innerText();
  p.pomoc = id => p.locator("#" + id).textContent(); // tekst ze zwiniętej sekcji „Jak to czytać”
  p.stopnie = async () => liczba((await p.tekst((await p.locator("#wizjer").isVisible()) ? "stopnieKamery" : "stopnie")).split(" ")[0]);
  return p;
}
const wPionie = [90, 700];
const cel = obrot => obrot + ZYRO_DO_POLNOCY + DEKLINACJA;

const TESTY = {
  async obliczenia(b) {
    const p = await strona(b, { hash: "#test" }), t = await p.tekst("testy");
    sprawdz("Testy obliczeń (#test)", !t.includes("✗") && t.includes("✓"), `${(t.match(/✓/g) || []).length} przeszło`);
  },
  async bezpieczenstwo(b) {
    const p = await strona(b);
    const w = await p.evaluate(async () => {
      const proby = {};
      try { await fetch("/x"); proby.fetch = true; } catch { proby.fetch = false; }
      try { await fetch("https://mmaciej88.github.io/kierunek/index.html", { mode: "no-cors" }); proby.innyPlik = true; } catch { proby.innyPlik = false; }
      proby.obraz = await new Promise(r => { const i = new Image(); i.onload = () => r(true); i.onerror = () => r(false); i.src = "/x.png"; });
      const s = document.createElement("script");
      try { s.text = "window.obcy = 1"; document.body.append(s); } catch { /* Trusted Types */ }
      try { document.body.insertAdjacentHTML("beforeend", "<b id=obcy2>x</b>"); } catch { /* Trusted Types */ }
      proby.skrypt = !!window.obcy; proby.html = !!document.querySelector("#obcy2");
      return proby;
    });
    sprawdz("CSP blokuje połączenia, obce skrypty i wstawianie HTML", !Object.values(w).some(Boolean), JSON.stringify(w));
    sprawdz("Strona pokazuje wersję", HTML.includes(`<span id="wersja">${await p.tekst("wersja")}</span>`), await p.tekst("wersja"));
  },
  async kalibracjaIPowrot(b) {
    const p = await strona(b);
    await p.click("#start");
    await p.ruch(0, 0, 1700);
    await p.click("#kalStol");
    for (const o of [0, 97, 171, 276]) await p.ruch(o, 0, 2300);
    sprawdz("Kalibracja na stole kończy się", (await p.tekst("wynikKalibracji")).startsWith("Gotowe"));
    await p.ruch(0, 0, 900); const plasko = await p.stopnie();
    for (const poch of [20, 40, 60, 80]) await p.ruch(0, poch, 150);
    await p.ruch(0, ...wPionie); const pion = await p.stopnie();
    sprawdz("Podnoszenie nie zmienia kierunku", Math.abs(roznica(plasko, pion)) <= 3, `${plasko}° i ${pion}°`);
    sprawdz("Kierunek po kalibracji prawdziwy do 3°", Math.abs(roznica(pion, cel(0))) <= 3, `${pion}°, prawda ${cel(0)}°`);
    await p.reload(); await p.click("#start"); await p.ruch(0, 0, 1900); await p.ruch(0, ...wPionie);
    sprawdz("Po odświeżeniu wystarcza chwila na płasko", Math.abs(roznica(await p.stopnie(), cel(0))) <= 4, await p.tekst("stopnie"));
    sprawdz("Brak żądań sieciowych poza stroną i orbitą ISS", p.zadania.every(u => u.startsWith(ADRES) || u === ADRES_ORBITY) && p.zadania.includes(ADRES_ORBITY), `${p.zadania.length}`);
    sprawdz("Brak błędów w konsoli", !p.problemy.length, p.problemy.join("; "));
  },
  async celowanie(b) {
    const p = await strona(b);
    await p.click("#start"); await p.ruch(180, 0, 1700); await p.ruch(180, 90, 1500);
    await p.evaluate(() => { window.zmiany = 0; new MutationObserver(() => window.zmiany++).observe(document.querySelector("#miasto"), { childList: true, characterData: true, subtree: true }); });
    await p.ruch(180, 90, 5000, { drzenie: 0.6 });
    const zmiany = await p.evaluate(() => window.zmiany);
    sprawdz("Drżenie ręki 0,6° nie przełącza miast", zmiany <= 1, `${zmiany} zmian w 5 s`);
    sprawdz("Pod głównym miastem jest kraj", /^\p{Lu}\p{L}/u.test(await p.tekst("kraj")), `${await p.tekst("miasto")}, ${await p.tekst("kraj")}`);
    if (process.env.ZRZUT) await p.screenshot({ path: process.env.ZRZUT });
    const przed = await p.stopnie();
    const szarpniecie = p.ruch(195, 90, 300); await p.waitForTimeout(60); await p.click("#zamroz"); await szarpniecie;
    const po = await p.stopnie();
    sprawdz("Zamrożenie bierze kierunek sprzed stuknięcia", Math.abs(roznica(przed, po)) <= 1, `${przed}° i ${po}°`);
    await p.click('#kroki [data-o="0.1"]');
    sprawdz("Krok 0,1°", Math.abs(roznica(await p.stopnie(), po) - 0.1) < 0.11);
    await p.click('[data-tryb="linia"]'); await p.click("#nastepne");
    sprawdz("Następne miasto leży dokładnie na linii", (await p.tekst("obok")).includes("dokładnie na linii"), await p.tekst("miasto"));
    await p.locator("#do").fill("3");
    sprawdz("Zasięg ogranicza główny wynik", /^\d+ km$/.test(await p.tekst("odleglosc")) ? parseInt(await p.tekst("odleglosc")) <= 250 : (await p.tekst("miasto")) === "Brak miast", `${await p.tekst("miasto")} ${await p.tekst("odleglosc")}`);
    await p.locator("#do").fill("1"); await p.click("#nastepne"); await p.click('#kroki [data-o="1"]');
    sprawdz("Bliskie miasto 1° obok linii nie jest „dokładnie na linii”", /^(poniżej )?\d,\d km w (lewo|prawo) od linii/.test(await p.tekst("obok")), `${await p.tekst("miasto")} ${await p.tekst("odleglosc")}, ${await p.tekst("obok")}`);
    sprawdz("Strona mieści się na szerokość", await p.evaluate(() => document.documentElement.scrollWidth) <= 375);
    sprawdz("Brak błędów w konsoli", !p.problemy.length, p.problemy.join("; "));
  },
  async kamera(b) {
    const p = await strona(b, { zgody: ["geolocation", "camera"] });
    await p.evaluate(() => {
      const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
      window.tory = [];
      // Udawana kamera nie zna facingMode; sprawdzamy, o co strona prosi, i resztę oddajemy przeglądarce.
      md.getUserMedia = async w => {
        window.prosba = JSON.parse(JSON.stringify(w)); delete w.video.facingMode;
        const s = await gum(w); window.tory.push(...s.getTracks()); return s;
      };
    });
    // Bez waitForFunction, bo ono używa eval, a CSP strony go blokuje.
    const jestObraz = async () => {
      for (let i = 0; i < 40; i++) {
        if (await p.evaluate(() => document.querySelector("#obraz").videoWidth > 0)) return;
        await p.waitForTimeout(100);
      }
      throw new Error(`Brak obrazu z kamery: ${await p.tekst("stanKamery")} ${p.problemy.join("; ")}`);
    };
    await p.click("#start"); await p.ruch(180, 0, 1700); await p.ruch(180, ...wPionie);
    sprawdz("Kamera nie włącza się sama", await p.evaluate(() => !window.prosba) && !(await p.locator("#wizjer").isVisible()));
    await p.click("#kamera"); await jestObraz();
    const prosba = await p.evaluate(() => window.prosba);
    sprawdz("Tylko tylna kamera, bez mikrofonu", prosba.audio === false && prosba.video.facingMode.exact === "environment");
    const srodki = () => p.evaluate(() => ["#wizjer", "#obraz", "#celownik"].map(s => {
      const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width];
    }));
    const wSrodku = s => s.every(x => Math.hypot(x[0] - s[0][0], x[1] - s[0][1]) < 0.6);
    const zwykly = await srodki();
    await p.ruch(180, 90, 600);
    if (process.env.ZRZUT_KAMERY) await p.screenshot({ path: process.env.ZRZUT_KAMERY });
    // Na iPhonie użytkownika pasek Safari zasłania wszystko poniżej ok. 585 punktów.
    const dol = await p.evaluate(() => ["#zamroz", "#miasto", "#odleglosc"].map(s => Math.round(document.querySelector(s).getBoundingClientRect().bottom + scrollY)));
    sprawdz("Z kamerą zamrożenie, miasto i odległość są nad paskiem Safari", dol.every(y => y <= 585), dol.join(" i "));
    await p.click("#zblizenie"); const bliski = await srodki();
    sprawdz("Krzyżyk w środku obrazu, także przy 3×", wSrodku(zwykly) && wSrodku(bliski) && Math.abs(bliski[1][2] / zwykly[1][2] - 3) < 0.01);
    sprawdz("Z kamerą kierunek jest na ekranie raz, na obrazie", /^\d+° \p{L}+/u.test(await p.tekst("stopnieKamery")) && !(await p.locator("#stopnie").isVisible()), await p.tekst("stopnieKamery"));
    // Powolny ruch o 1,2° mieści się w progu stabilizatora, a celownik ma go uwzględnić.
    await p.ruch(180, 90, 1500); await p.click("#zamroz"); const a = await p.stopnie(); await p.click("#zamroz");
    await p.ruch(180, 90, 1500); await p.ruch(181.2, 90, 1000, { drzenie: 0.3 }); await p.click("#zamroz"); const c = await p.stopnie();
    sprawdz("Zamrożenie z celownikiem widzi przesunięcie o 1,2°", Math.abs(roznica(c, a) - 1.2) <= 0.4, `${a}° i ${c}°`);
    const stoi = () => p.evaluate(() => document.querySelector("#obraz").paused);
    const zamr = await stoi(); await p.click("#zamroz"); await p.waitForTimeout(100);
    sprawdz("Obraz staje przy zamrożeniu i rusza po nim", zamr && !(await stoi()));
    sprawdz("Strona z kamerą mieści się na szerokość", await p.evaluate(() => document.documentElement.scrollWidth) <= 375);
    const zatrzymane = () => p.evaluate(() => window.tory.length > 0 && window.tory.every(t => t.readyState === "ended") && !document.querySelector("#obraz").srcObject);
    await p.click("#kamera");
    sprawdz("Przycisk wyłącza kamerę", await zatrzymane());
    await p.click("#kamera"); await jestObraz();
    await p.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
    sprawdz("Wyjście ze strony wyłącza kamerę i mówi o tym", await zatrzymane() && (await p.tekst("stanKamery")).includes("zeszła z ekranu"));
    // Zgoda udzielona dopiero po wyjściu ze strony nie może włączyć kamery.
    await p.evaluate(() => { document.querySelector("#kamera").click(); document.dispatchEvent(new Event("visibilitychange")); });
    await p.waitForTimeout(700);
    sprawdz("Spóźniona zgoda nie włącza kamery", await zatrzymane() && !(await p.locator("#wizjer").isVisible()));
    sprawdz("Kamera: brak żądań i błędów", p.zadania.every(u => u.startsWith(ADRES) || u.startsWith("blob:") || u === ADRES_ORBITY) && !p.problemy.length, p.problemy.join("; "));

    const odmowa = await strona(b);
    await odmowa.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("", "NotAllowedError"); }; });
    await odmowa.click("#start"); await odmowa.ruch(0, 0, 1700); await odmowa.click("#kamera");
    sprawdz("Komunikat: odmowa kamery, kierunek działa", (await odmowa.tekst("stanKamery")).includes("Nie ma zgody") && (await odmowa.tekst("stopnie")) !== "—");
  },
  async miastaNaObrazie(b) {
    const p = await strona(b, { zgody: ["geolocation", "camera"] });
    await p.evaluate(() => {
      const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
      md.getUserMedia = w => { delete w.video.facingMode; return gum(w); };
    });
    const nazwy = () => p.evaluate(() => {
      const w = document.querySelector("#wizjer").getBoundingClientRect();
      return [...document.querySelectorAll("#naObrazie [data-nr]")].map(g => {
        const r = g.querySelector("rect").getBoundingClientRect(), t = g.querySelector("text").textContent;
        return { nr: g.dataset.nr, tekst: t, glowne: g.classList.contains("glowne"), km: Number(/([\d\s]+) km$/.exec(t)[1].replace(/\s/g, "")),
          x: r.x + r.width / 2 - w.x - w.width / 2, y: r.y + r.height / 2 - w.y, l: r.x - w.x, p: r.right - w.x, g: r.y - w.y, d: r.bottom - w.y, szer: w.width, wys: w.height };
      }).sort((a, b) => a.y - b.y);
    });
    // Punkty na horyzoncie: tylko one nie są przesuwane, żeby zmieścić napis.
    const punkty = () => p.evaluate(() => [...document.querySelectorAll("#naObrazie .punkt")].map(c => Number(c.getAttribute("cx"))).sort((a, b) => a - b));
    await p.click("#start"); await p.ruch(180, 0, 1700); await p.ruch(180, ...wPionie);
    await p.click("#kamera");
    await p.ruch(180, 90, 2500, { drzenie: 0.3 });
    const n = await nazwy();
    sprawdz("Obraz: 4-10 nazw, jedna wyróżniona i ta sama co pod obrazem", n.length >= 4 && n.length <= 10 && n.filter(x => x.glowne).length === 1 && n.find(x => x.glowne).tekst.startsWith(await p.tekst("miasto")), n.map(x => x.tekst).join(", "));
    // Główne może stać w wierszu zarezerwowanym pod środkiem, poza kolejnością.
    const reszta = n.filter(x => !x.glowne);
    sprawdz("Obraz: wyraźnie dalsze nie są niżej", reszta.every(x => reszta.every(y => x.km <= y.km * 1.6 || x.y <= y.y + 0.1)));
    sprawdz("Obraz: nazwy mieszczą się, nie zachodzą i nie zasłaniają środka", n.every((x, i) => x.l >= 0 && x.p <= x.szer && x.g >= 0 && x.d <= x.wys - 36 && n.every(y => y === x || y.d <= x.g + 0.1 || x.d <= y.g + 0.1 || y.p <= x.l || x.p <= y.l) && (x.d < x.wys / 2 - 8 || x.g > x.wys / 2 + 8)));
    sprawdz("Obraz: opis mówi, ile miast pominięto", /Podpisane miasta: \d+ z \d+ w kadrze, głównie największe/.test(await p.pomoc("opisObrazu")), (await p.pomoc("opisObrazu")).split(".")[0]);

    // Drżenie ręki, 5 s: podpisy nie mogą znikać i wracać ani zmieniać wyróżnienia.
    await p.evaluate(() => {
      window.zestawy = []; window.glowne = [];
      new MutationObserver(() => {
        const g = [...document.querySelectorAll("#naObrazie [data-nr]")], z = g.map(x => x.dataset.nr).sort().join(), m = g.filter(x => x.classList.contains("glowne")).map(x => x.dataset.nr).join();
        if (window.zestawy.at(-1) !== z) window.zestawy.push(z);
        if (window.glowne.at(-1) !== m) window.glowne.push(m);
      }).observe(document.querySelector("#naObrazie"), { childList: true });
    });
    await p.ruch(180, 90, 5000, { drzenie: 0.6 });
    const [zest, gl] = await p.evaluate(() => [window.zestawy.length, window.glowne.length]);
    sprawdz("Obraz: drżenie ręki 0,6° nie miga nazwami", zest <= 3 && gl <= 2, `${zest} zestawów, ${gl} wyróżnień w 5 s`);

    // Powolny obrót o 50° przy pełnym zasięgu: nazwa nie zmienia wiersza, a tekst zgadza się z punktem.
    await p.evaluate(() => {
      window.wiersze = {}; window.skoki = 0; window.zlaStrona = []; window.zgodne = 0;
      const srodek = document.querySelector("#naObrazie").clientWidth / 2;
      window.obs = new MutationObserver(() => {
        for (const g of document.querySelectorAll("#naObrazie [data-nr]")) {
          if (g.classList.contains("glowne")) continue; // zarezerwowany wiersz sprawdza test nazw
          const nr = g.dataset.nr, y = g.querySelector("rect").getAttribute("y");
          if (window.wiersze[nr] !== undefined && window.wiersze[nr] !== y) window.skoki++;
          window.wiersze[nr] = y;
        }
      });
      window.obs.observe(document.querySelector("#naObrazie"), { childList: true });
      window.zegar = setInterval(() => {
        const t = document.querySelector("#obok").textContent, punkty = [...document.querySelectorAll("#naObrazie .punkt")];
        const x = punkty.length && Number(punkty.at(-1).getAttribute("cx")) - srodek; // główne jest rysowane ostatnie
        if (!/od krzyżyka/.test(t)) return;
        (t.includes("na lewo") ? x < 1 : x > -1) ? window.zgodne++ : window.zlaStrona.push(`${t} / ${x.toFixed(1)} px`);
      }, 50);
    });
    for (let k = 180; k < 230; k += 0.5) await p.ruch(k, 90, 80, { drzenie: 0.2 });
    const obr = await p.evaluate(() => { window.obs.disconnect(); clearInterval(window.zegar); return [window.skoki, Object.keys(window.wiersze).length, window.zlaStrona, window.zgodne]; });
    sprawdz("Obraz: przy powolnym obrocie nazwy nie zmieniają wierszy", obr[0] === 0 && obr[1] > 8, `${obr[0]} zmian, ${obr[1]} miast`);
    sprawdz("Obraz: „na lewo/prawo” zgadza się z punktem na obrazie", obr[2].length === 0 && obr[3] > 20, `${obr[3]} zgodnych; ${obr[2].slice(0, 3).join("; ")}`);

    await p.ruch(180, 90, 1200); await p.click("#zamroz"); await p.waitForTimeout(500);
    if (process.env.ZRZUT_OBRAZU) await p.screenshot({ path: process.env.ZRZUT_OBRAZU + "1.png" });
    const x1 = await punkty(), cele = () => p.locator("#naObrazie .cel").count();
    sprawdz("Obraz: po zamrożeniu jest kreska celu", await cele() === 2);
    await p.ruch(200, 60, 700);
    sprawdz("Obraz: po zamrożeniu nazwy stoją mimo ruchu telefonu", JSON.stringify(await punkty()) === JSON.stringify(x1), `${x1.length} punktów`);
    // Ta sama kreska co 1°, więc wiadomo, ile punktów ekranu ma stopień.
    const xCelu = () => p.evaluate(() => { const l = document.querySelector("#naObrazie .cel"); return Number(l.getAttribute("x2")); });
    const c0 = await xCelu(); await p.click('#kroki [data-o="1"]'); await p.waitForTimeout(100);
    const stopien = await xCelu() - c0;
    await p.click("#zblizenie"); await p.waitForTimeout(500);
    const d0 = await xCelu(); await p.click('#kroki [data-o="1"]'); await p.waitForTimeout(100);
    const stopien3 = await xCelu() - d0;
    sprawdz("Obraz: kreska przesuwa się w prawo, przy 3× trzy razy dalej", stopien > 3 && Math.abs(stopien3 / stopien - 3) < 0.05, `${stopien.toFixed(1)} i ${stopien3.toFixed(1)} px na stopień`);
    if (process.env.ZRZUT_OBRAZU) await p.screenshot({ path: process.env.ZRZUT_OBRAZU + "2.png" });
    await p.click("#zblizenie");
    for (let i = 0; i < 40; i++) await p.click('#kroki [data-o="-1"]');
    await p.waitForTimeout(200);
    const poza = await p.locator("#naObrazie .poza").allTextContents();
    sprawdz("Obraz: kreska poza kadrem zamienia się w strzałkę", await cele() === 0 && poza.length === 1 && /^← 3[789]°$/.test(poza[0]), poza.join());
    if (process.env.ZRZUT_OBRAZU) await p.screenshot({ path: process.env.ZRZUT_OBRAZU + "3.png" });

    // Kamera włączona dopiero po zamrożeniu pokazuje obraz na żywo i nazwy na żywo.
    await p.click("#kamera"); await p.click("#kamera"); await p.waitForTimeout(700);
    await p.ruch(180, 90, 900); const [y1, t1] = [await punkty(), await p.tekst("wskazowka")];
    sprawdz("Obraz: kamera włączona po zamrożeniu jest na żywo i to pisze", t1.includes("obraz na żywo") && !(await p.evaluate(() => document.querySelector("#obraz").paused)) && y1.length > 0);
    await p.click("#zamroz");

    // Obrót o 2° w prawo przesuwa wspólne nazwy w lewo o dwa stopnie.
    const poNr = async () => new Map((await nazwy()).map(x => [x.nr, x]));
    await p.click("#zblizenie"); await p.ruch(180, 90, 1200); const a = await poNr(); await p.ruch(182, 90, 1200); const c = await poNr();
    const wspolne = [...a].filter(([nr, x]) => c.has(nr) && [x, c.get(nr)].every(v => v.l > 3 && v.p < v.szer - 3)).map(([nr, x]) => c.get(nr).x - x.x);
    sprawdz("Obraz: obrót o 2° w prawo przesuwa nazwy w lewo o 2°", wspolne.length > 0 && wspolne.every(d => Math.abs(d + 2 * stopien3) < stopien3 * 0.35), `${wspolne.map(d => d.toFixed(0)).join(", ")} px`);
    await p.click("#zblizenie");
    await p.ruch(180, 30, 600);
    sprawdz("Obraz: telefon pochylony do ziemi, nazw nie ma, jest wskazówka", (await nazwy()).length === 0 && (await p.tekst("wskazowka")).includes("Podnieś telefon"));
    await p.ruch(180, 90, 900); await p.locator("#do").fill("1"); await p.waitForTimeout(300);
    sprawdz("Obraz: bez miast w zasięgu mówi o tym", (await nazwy()).length > 0 || (await p.tekst("wskazowka")).startsWith("W kadrze nie ma miast"), await p.tekst("wskazowka"));
    sprawdz("Obraz: brak zepsutych kształtów i błędów", !/NaN|undefined|Infinity/.test(await p.evaluate(() => document.querySelector("#naObrazie").outerHTML)) && !p.problemy.length, p.problemy.join("; "));
  },
  async niebo(b) {
    const p = await strona(b, { zgody: ["geolocation", "camera"], czas: "2026-12-26T22:00Z" }); // Księżyc 111,4°, 35,5° nad horyzontem
    await p.evaluate(() => {
      const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
      md.getUserMedia = w => { delete w.video.facingMode; return gum(w); };
    });
    const kolko = id => p.evaluate(id => {
      const k = document.querySelector(`#naObrazie .${id} .kolko`), w = document.querySelector("#wizjer");
      return k && { x: Number(k.getAttribute("cx")) - w.clientWidth / 2, y: w.clientHeight / 2 - Number(k.getAttribute("cy")) };
    }, id);
    const miast = () => p.locator("#naObrazie [data-nr]").count(), poziom = 111.4 - ZYRO_DO_POLNOCY - DEKLINACJA;
    await p.click("#start"); await p.ruch(poziom, 0, 1700);
    await p.click("#kalStol");
    for (const o of [0, 90, 180, 270]) await p.ruch(poziom + o, 0, 2300);
    await p.ruch(poziom, 90, 500);
    await p.click("#kamera"); await p.ruch(poziom, 90, 1200, { drzenie: 0.3 });
    sprawdz("Niebo: poza kadrem nie ma kółka, są miasta", !(await kolko("ksiezyc")) && await miast() > 0);
    await p.ruch(poziom, 125, 1200, { drzenie: 0.2 });
    const k1 = await kolko("ksiezyc");
    sprawdz("Niebo: po wycelowaniu Księżyc jest przy krzyżyku (do 3°)", k1 && Math.hypot(k1.x, k1.y) < 30, JSON.stringify(k1));
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "1.png" });
    await p.ruch(poziom + 5, 125, 900); const k2 = await kolko("ksiezyc");
    sprawdz("Niebo: obrót w prawo przesuwa Księżyc w lewo", k2 && k1.x - k2.x > 15 && k1.x - k2.x < 45, JSON.stringify(k2));
    await p.ruch(poziom, 149, 900);
    sprawdz("Niebo: powyżej 50° nie ma miast, jest wskazówka", await miast() === 0 && (await p.tekst("wskazowka")).includes("wysoko w niebo"), await p.tekst("wskazowka"));
    // Zatrzymany obraz zatrzymuje też niebo; po odmrożeniu Księżyc jest godzinę dalej.
    await p.ruch(poziom, 125, 1200); await p.click("#zamroz"); await p.waitForTimeout(300); const z1 = await kolko("ksiezyc");
    await p.evaluate(() => { window.czas += 3600e3; }); await p.ruch(poziom + 40, 90, 500); const z2 = await kolko("ksiezyc");
    sprawdz("Niebo: po zamrożeniu kółko stoi mimo ruchu i upływu czasu", z1 && JSON.stringify(z1) === JSON.stringify(z2));
    await p.click("#zamroz"); await p.ruch(poziom, 125, 900); const z3 = await kolko("ksiezyc");
    sprawdz("Niebo: po godzinie Księżyc jest wyżej i bardziej w prawo", z3 && z3.x - z1.x > 40 && z3.y - z1.y > 40, JSON.stringify(z3));

    // Słońce nisko: 199,6°, 12,3° nad horyzontem, więc na tle nazw miast.
    await p.evaluate(() => { window.czas = Date.parse("2026-12-26T12:00Z"); });
    const doSlonca = 199.6 - ZYRO_DO_POLNOCY - DEKLINACJA;
    await p.ruch(doSlonca, 95, 1500); const s1 = await kolko("slonce"), o3 = await p.tekst("wskazowka");
    sprawdz("Niebo: nisko stojące Słońce widać razem z miastami, z ostrzeżeniem", s1 && Math.abs(s1.x) < 30 && s1.y > 30 && s1.y < 110 && await miast() > 3 && o3.includes("Nie patrz prosto w Słońce") && !(await kolko("ksiezyc")), `${JSON.stringify(s1)} ${o3}`);
    const ws = await p.evaluate(() => { const e = document.querySelector("#wskazowka"); return [e.textContent, e.getBoundingClientRect().height, parseFloat(getComputedStyle(e).lineHeight)]; });
    sprawdz("Niebo: przy Słońcu jest też podpowiedź o stuknięciu kółka, razem do dwóch wierszy", ws[0].includes("Nie patrz prosto w Słońce") && ws[0].includes("Stuknij kółko") && ws[1] <= 2 * ws[2] + 1, ws[0]);
    const przykryte = await p.evaluate(() => {
      const r = e => e.getBoundingClientRect(), s = [...document.querySelectorAll("#naObrazie .slonce .kolko, #naObrazie .slonce rect")].map(r);
      return [...document.querySelectorAll("#naObrazie [data-nr]")].filter(g => { const a = r(g.querySelector("rect")); return s.some(b => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1); }).map(g => g.classList.contains("przygaszone"));
    });
    sprawdz("Niebo: nazwy pod kółkiem i podpisem przygasają", przykryte.every(Boolean), `${przykryte.length}`);
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "2.png" });
    sprawdz("Niebo: szerokość, kształty i konsola", await p.evaluate(() => document.documentElement.scrollWidth) <= 375 && !/NaN|undefined|Infinity/.test(await p.evaluate(() => document.querySelector("#naObrazie").outerHTML)) && !p.problemy.length, p.problemy.join("; "));
  },
  async iss(b) {
    // Przelot 27.12.2026: wschód 4:50:29 UTC, najwyżej 4:55:43 (208,7°, 29,8°), zachód 5:00:53. Stacja oświetlona, niebo ciemne.
    const p = await strona(b, { zgody: ["geolocation", "camera"], czas: "2026-12-27T04:55:43Z", orbita: ORBITA });
    await p.evaluate(() => {
      const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
      md.getUserMedia = w => { delete w.video.facingMode; return gum(w); };
    });
    const obraz = () => p.evaluate(() => {
      const k = document.querySelector("#naObrazie .iss .kolko"), w = document.querySelector("#wizjer"), d = document.querySelector("#naObrazie .drogaISS");
      return {
        k: k && { x: Number(k.getAttribute("cx")) - w.clientWidth / 2, y: w.clientHeight / 2 - Number(k.getAttribute("cy")) },
        blade: !!document.querySelector("#naObrazie .iss.zaJasno"), linia: !!d && !!d.querySelector("path"), godziny: d ? [...d.querySelectorAll("text")].map(t => t.textContent) : [],
        miast: document.querySelectorAll("#naObrazie [data-nr]").length
      };
    });
    const ustaw = d => p.evaluate(d => { window.czas = Date.parse(d); }, d), kier = az => az - ZYRO_DO_POLNOCY - DEKLINACJA;
    await p.click("#start"); await p.ruch(kier(208.7), 0, 1700); await p.click("#kalStol");
    for (const o of [0, 90, 180, 270]) await p.ruch(kier(208.7) + o, 0, 2300);
    await p.ruch(kier(208.7), 120, 700); await p.click("#kamera"); await p.ruch(kier(208.7), 120, 1200, { drzenie: 0.2 });
    const a = await obraz();
    sprawdz("ISS: po wycelowaniu kółko jest przy krzyżyku (do 3°), razem z miastami", a.k && Math.hypot(a.k.x, a.k.y) < 30 && !a.blade && a.miast > 0, JSON.stringify(a));
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "iss1.png" });
    await p.evaluate(() => { window.czas += 300; }); await p.ruch(kier(208.7), 120, 250); const a2 = await obraz();
    await ustaw("2026-12-27T04:55:53Z"); await p.ruch(kier(208.7), 120, 500); const a3 = await obraz();
    sprawdz("ISS: przesuwa się także między sekundami, w 10 s o kilka stopni w lewo", a2.k && a2.k.x < a.k.x + 5 && a3.k && a.k.x - a3.k.x > 25 && a.k.x - a3.k.x < 80, `${a.k.x}, ${a2.k?.x}, ${a3.k?.x}`);
    await ustaw("2026-12-27T04:55:43Z"); await p.ruch(kier(208.7), 120, 500);
    const r = await p.locator("#naObrazie .iss .kolko").boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.ruch(kier(208.7), 120, 500);
    const d = await obraz();
    sprawdz("ISS: stuknięcie pokazuje drogę z godzinami co minutę, bez miast", d.linia && d.miast === 0 && d.godziny.filter(t => /^5:5\d · \d+°$/.test(t)).length >= 1, d.godziny.join(", "));
    sprawdz("ISS: pod obrazem wysokość i zachód", (await p.tekst("miasto")) === "ISS" && /^(29|30)° nad horyzontem$/.test(await p.tekst("kraj")) && (await p.tekst("odleglosc")) === "zachód 6:01" && (await p.tekst("obok")) === "", `${await p.tekst("kraj")}, ${await p.tekst("odleglosc")}, ${await p.tekst("obok")}`);
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "iss2.png" });
    await p.click("#zamroz"); await p.waitForTimeout(300); const z1 = await obraz(); await p.evaluate(() => { window.czas += 20000; }); await p.waitForTimeout(400); const z2 = await obraz();
    sprawdz("ISS: zamrożenie zatrzymuje ją razem z obrazem", z1.k && JSON.stringify(z1) === JSON.stringify(z2));
    await p.click("#zamroz"); await ustaw("2026-12-27T05:01:30Z"); await p.ruch(kier(208.7), 120, 1300);
    const pod = async () => `${await p.tekst("kraj")} | ${await p.tekst("odleglosc")} | ${await p.tekst("obok")}`, p1 = await pod(), w1 = await p.tekst("wskazowka");
    sprawdz("ISS: po zachodzie pod obrazem jest następny widoczny przelot, nie najbliższy", !(await obraz()).k && p1 === "Pod horyzontem | widać jutro 5:08-5:11 | do 31°, południe → południowy wschód", p1);
    sprawdz("ISS: wskazówka prowadzi tam, gdzie stacja się pojawi", /^ISS, widać jutro 5:08: 4\d° w lewo\./.test(w1), w1);
    await p.ruch(kier(161), 120, 700); const d2 = await obraz(), drogi = () => p.evaluate(() => [...document.querySelectorAll("#naObrazie .drogaISS path:not(.cien)")].map(e => e.classList.contains("niewidac")).join());
    sprawdz("ISS: droga w cieniu kropkowana, dalej ciągła, z podpisem chwili pojawienia", d2.godziny.some(t => /^pojawia się 5:08 · 3[12]°$/.test(t)) && !d2.godziny.some(t => t.startsWith("5:08")) && (await drogi()) === "true,false", `${d2.godziny.join(", ")}; ${await drogi()}`);
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "iss5.png" });
    // Dane kończą się 31.12, a potem nie ma już widocznego przelotu: zostaje najbliższy, z dopiskiem.
    await ustaw("2026-12-30T12:00Z"); await p.ruch(kier(161), 120, 1300); const p2 = await pod();
    sprawdz("ISS: gdy nic nie widać, najbliższy wschód z dopiskiem", /^Pod horyzontem \| wschód \d+:\d\d \| Tego przelotu nie widać gołym okiem$/.test(p2), p2);
    // W nocy stacja leci w cieniu Ziemi: 71,8° nad horyzontem o 1:42 UTC. Widok gwiazd bez kamery.
    await p.click("#kamera"); await p.click("#gwiazdy"); await ustaw("2026-12-27T01:41Z");
    const { azymut, wysokosc } = await p.evaluate(() => Obliczenia.cialo("iss", { lat: 52.23, lon: 21.01 }, new Date(window.czas)));
    await p.ruch(kier(azymut), 90 + wysokosc, 1500); const g = await obraz();
    sprawdz("ISS: przy gwiazdach bez kamery, w cieniu Ziemi blada", g.k && Math.hypot(g.k.x, g.k.y) < 30 && g.blade && !g.linia, JSON.stringify(g));
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "iss3.png" });
    await p.evaluate(() => { document.querySelector("#sekcjaNieba").open = true; }); await p.ruch(kier(azymut), 90 + wysokosc, 500);
    const lista = async () => `${await p.tekst("teraz-iss")} | ${await p.tekst("potem-iss")} | ${await p.tekst("daleko-iss")}`;
    const l = await lista();
    sprawdz("Lista nieba: ISS z wysokością, przelotem, odległością i datą orbity", /^\d+° nad horyzontem, .+ W cieniu Ziemi, nie widać\. \| Najwyżej 2:4[23] \(7\d°\) · zachód 2:48 · wschód 4:14 \| Leci 4\d\d km nad Ziemią, [4-8]\d\d km stąd\. Orbita z 26 grudnia\.$/.test(l), l);
    const widac = await p.evaluate(() => [document.querySelector("#tytulPrzelotow").textContent, ...[...document.querySelectorAll("#przeloty li")].map(e => e.textContent)]);
    sprawdz("Lista nieba: widoczne przeloty ISS z dniem, godzinami i kierunkiem", widac.length === 7 && widac[0] === "Widać gołym okiem:" && /^5:5\d-5:5\d, do 30°, /.test(widac[2]) && widac[3] === "jutro 5:08-5:11, do 31°, południe → południowy wschód" && widac[5].startsWith("pojutrze ") && widac[6].startsWith("śr. "), widac.join(" / "));
    await ustaw("2026-12-27T13:34Z"); await p.ruch(kier(azymut), 90 + wysokosc, 1300);
    sprawdz("Lista nieba: przy niewidocznym przelocie jest to napisane", /^Wschód 22:39 · najwyżej 22:42 \(3°\) · zachód 22:4[45] · tego przelotu nie widać$/.test(await p.tekst("potem-iss")), await p.tekst("potem-iss"));
    await ustaw("2026-12-27T01:41Z"); await p.ruch(kier(azymut), 90 + wysokosc, 1300);
    sprawdz("Lista nieba: ISS nie dokłada tekstu na głównym ekranie", !(await p.tekst("skrotNieba")).includes("ISS"), await p.tekst("skrotNieba"));
    if (process.env.ZRZUT_NIEBA) await p.locator("#sekcjaNieba").screenshot({ path: process.env.ZRZUT_NIEBA + "iss4.png" });
    await p.click("#droga-iss"); await p.ruch(kier(azymut), 90 + wysokosc, 600);
    sprawdz("ISS: droga z listy także przy gwiazdach", (await obraz()).linia && (await p.tekst("droga-iss")) === "Schowaj drogę");
    await ustaw("2027-01-10T01:41Z"); await p.ruch(kier(azymut), 90 + wysokosc, 1300);
    sprawdz("ISS: dane starsze niż 5 dni wyłączają ją z komunikatem", !(await obraz()).k && !(await obraz()).linia && (await lista()).startsWith("Dane o orbicie są z 26 grudnia") && await p.locator("#droga-iss").isDisabled(), await lista());
    sprawdz("ISS: szerokość, kształty i konsola", await p.evaluate(() => document.documentElement.scrollWidth) <= 375 && !/NaN|undefined|Infinity/.test(await p.evaluate(() => document.querySelector("#naObrazie").outerHTML)) && !p.problemy.length, p.problemy.join("; "));

    const bez = await strona(b, { orbita: null }); await bez.click("#start"); await bez.ruch(0, 0, 1700); await bez.click("#sekcjaNieba summary"); await bez.ruch(0, 90, 500);
    sprawdz("ISS: bez internetu lista mówi, że nie ma danych, a miasta działają", (await bez.tekst("teraz-iss")).startsWith("Brak danych o orbicie") && await bez.locator("#droga-iss").isDisabled() && (await bez.tekst("miasto")) !== "", await bez.tekst("teraz-iss"));
    if (NA_ZYWO) {
      const t = await (await b.newContext()).request.get(ADRES_ORBITY, { failOnStatusCode: true }).then(o => o.text());
      const epoka = await p.evaluate(t => Obliczenia.ustawOrbite(t), t), dni = (Date.now() - epoka) / 86400000;
      sprawdz("ISS na żywo: iss.txt ma dane sprzed najwyżej 3 dni", epoka > 0 && dni < 3, `${dni.toFixed(1)} dnia`);
    }
  },
  async stukanie(b) {
    const p = await strona(b, { dotyk: true }), cdp = await p.context().newCDPSession(p);
    await p.tap("#start"); await p.ruch(180, 0, 1700); await p.ruch(180, 90, 500);
    const palec = async (id, { dx = 0, dy = 0, ms = 60, przesun = 0 } = {}) => {
      const r = await p.locator(id).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      if (przesun) await p.evaluate(() => { document.querySelector("#przyciskiKamery").before(Object.assign(document.createElement("div"), { id: "klin", textContent: "wyżej" })); });
      if (dx || dy) for (const k of [0.5, 1]) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx * k, y: y + dy * k }] });
      await p.waitForTimeout(ms);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await p.waitForTimeout(350);
      if (przesun) await p.evaluate(() => document.querySelector("#klin").remove());
    };
    const wcisniety = () => p.getAttribute("#gwiazdy", "aria-pressed"), stany = [];
    for (const o of [{}, { dx: 12, dy: 18 }, { dy: -25 }, { ms: 900 }, { przesun: 1 }, { dy: 90 }]) { await palec("#gwiazdy", o); stany.push(await wcisniety()); }
    sprawdz("Stukanie: „Gwiazdy” działa raz także przy ruchu palca, przytrzymaniu i przesunięciu układu, a po zjechaniu palcem nie", stany.join() === "true,false,true,false,true,true", stany.join());
    await palec("#zamroz", { dx: 10, dy: 8 });
    sprawdz("Stukanie: „Zamroź kierunek” działa przy lekkim ruchu palca", (await p.tekst("zamroz")) === "Wróć do celowania");
    sprawdz("Stukanie: brak błędów w konsoli", !p.problemy.length, p.problemy.join("; "));
  },
  async tylkoWidoczne(b) {
    const p = await strona(b, { czas: "2026-12-26T22:00Z", orbita: ORBITA }); // Uran 222°, 52° i ISS o 0:06 UTC w cieniu
    const kier = az => az - ZYRO_DO_POLNOCY - DEKLINACJA, kolka = () => p.evaluate(() => [...document.querySelectorAll("#naObrazie [data-cialo]")].map(g => g.dataset.cialo).sort().join());
    const lista = () => p.evaluate(() => [...document.querySelectorAll("#cialaNieba > div")].filter(d => !d.hidden).map(d => d.id.slice(6)).join());
    await p.click("#start"); await p.ruch(kier(222), 0, 1700); await p.click("#gwiazdy"); await p.ruch(kier(222), 142, 900);
    await p.evaluate(() => { document.querySelector("#sekcjaNieba").open = true; }); await p.ruch(kier(222), 142, 300);
    const przed = [await kolka(), await lista(), await p.tekst("skrotNieba")];
    await p.click("#tylkoWidoczne"); await p.ruch(kier(222), 142, 300);
    const po = [await kolka(), await lista(), await p.tekst("skrotNieba"), await p.tekst("ukryteCiala"), await p.locator("#potem-iss").isVisible()];
    sprawdz("Tylko widoczne: znika Uran na obrazie, a z listy to, czego przez dobę nie widać", przed[0].includes("uran") && !po[0].includes("uran") && przed[1].split(",").length === 10 && po[1] === "slonce,ksiezyc,iss,wenus,mars,jowisz,saturn" && po[3] === "Ukryte: Merkury, Uran, Neptun." && po[2].includes("widoczne planety: ") && !po[4], JSON.stringify([przed, po]));
    if (process.env.ZRZUT_NIEBA) await p.locator("#sekcjaNieba").screenshot({ path: process.env.ZRZUT_NIEBA + "widoczne.png" });
    // Stacja w cieniu Ziemi: 71,8° o 1:42 UTC. Wybrana zostaje na obrazie mimo przełącznika.
    await p.evaluate(() => { window.czas = Date.parse("2026-12-27T01:42:31Z"); }); await p.ruch(kier(169), 160, 1300);
    const wCieniu = await kolka(); await p.click("#droga-iss"); await p.ruch(kier(169), 160, 600); const wybrana = await kolka(); await p.click("#droga-iss");
    await p.click("#tylkoWidoczne"); await p.ruch(kier(169), 160, 600);
    sprawdz("Tylko widoczne: ISS w cieniu nie ma na obrazie, chyba że wybrana; wyłączenie wszystko przywraca", !wCieniu.includes("iss") && wybrana.includes("iss") && (await kolka()).includes("iss") && (await lista()).split(",").length === 10 && (await p.tekst("ukryteCiala")) === "", `${wCieniu} / ${wybrana} / ${await kolka()}`);
    sprawdz("Tylko widoczne: szerokość i konsola", await p.evaluate(() => document.documentElement.scrollWidth) <= 375 && !p.problemy.length, p.problemy.join("; "));
  },
  async planety(b) {
    // Mars, Jowisz i Księżyc są tej nocy blisko siebie: 95°, 104° i 111°, na wysokości 18°, 27° i 36°.
    const p = await strona(b, { zgody: ["geolocation", "camera"], czas: "2026-12-26T22:00Z" });
    await p.evaluate(() => {
      const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
      md.getUserMedia = w => { delete w.video.facingMode; return gum(w); };
    });
    const ciala = () => p.evaluate(() => [...document.querySelectorAll("#naObrazie .kolko")].map(k => {
      const g = k.parentNode, r = g.querySelector("rect"), n = a => Number(r.getAttribute(a)), l = a => Number(k.getAttribute(a));
      return { id: g.classList[0], blade: g.classList.contains("zaJasno"), x: l("cx"), y: l("cy"), r: l("r"), l: n("x"), g: n("y"), p: n("x") + n("width"), d: n("y") + 17 };
    }));
    // Napisy nie mogą zachodzić na siebie ani na żadne kółko.
    const zderzenia = l => l.flatMap((a, i) => l.filter((c, j) => i !== j && (a.l < c.p - 0.2 && a.p > c.l + 0.2 && a.g < c.d - 0.2 && a.d > c.g + 0.2
      || a.l < c.x + c.r - 0.2 && a.p > c.x - c.r + 0.2 && a.g < c.y + c.r - 0.2 && a.d > c.y - c.r + 0.2)).map(c => `${a.id}/${c.id}`));
    const kier = az => az - ZYRO_DO_POLNOCY - DEKLINACJA;
    await p.click("#start"); await p.ruch(kier(103), 0, 1700); await p.click("#kamera");
    await p.ruch(kier(103), 117, 1200, { drzenie: 0.2 });
    const l = await ciala(), id = l.map(c => c.id);
    sprawdz("Planety: Mars, Jowisz i Księżyc razem w kadrze", ["ksiezyc", "mars", "jowisz"].every(x => id.includes(x)), id.join());
    const [ks, ma, jo] = ["ksiezyc", "mars", "jowisz"].map(x => l.find(c => c.id === x) || {});
    sprawdz("Planety: Mars niżej i w lewo, Księżyc wyżej i w prawo od Jowisza", ma.x < jo.x && jo.x < ks.x && ma.y > jo.y && jo.y > ks.y);
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "4.png" });
    const zle = zderzenia(l);
    for (const [k, w] of [[95, 105], [100, 112], [108, 122], [111, 130], [118, 118], [90, 118]]) { await p.ruch(kier(k), w, 500, { drzenie: 0.2 }); zle.push(...zderzenia(await ciala())); }
    sprawdz("Planety: napisy nie zachodzą na siebie ani na kółka", zle.length === 0, zle.join());
    // Napis nie może przeskakiwać od drżenia ręki.
    await p.evaluate(() => {
      window.skoki = 0; const byly = {};
      new MutationObserver(() => { for (const k of document.querySelectorAll("#naObrazie .kolko")) {
        const g = k.parentNode, o = Math.round(Number(g.querySelector("rect").getAttribute("y")) - Number(k.getAttribute("cy"))), id = g.classList[0];
        if (byly[id] !== undefined && Math.abs(byly[id] - o) > 2) window.skoki++;
        byly[id] = o;
      } }).observe(document.querySelector("#naObrazie"), { childList: true });
    });
    await p.ruch(kier(103), 117, 700); await p.evaluate(() => { window.skoki = 0; }); await p.ruch(kier(103), 117, 3000, { drzenie: 0.6 });
    const skoki = await p.evaluate(() => window.skoki);
    sprawdz("Planety: napisy nie przeskakują od drżenia ręki", skoki === 0, `${skoki} w 3 s`);

    // Dzień: Wenus 174°, 23° nad horyzontem, ale niewidoczna.
    await p.evaluate(() => { window.czas = Date.parse("2026-12-27T07:00Z"); });
    await p.ruch(kier(174), 113, 1200); const w = (await ciala()).find(c => c.id === "wenus");
    sprawdz("Planety: w dzień Wenus jest blada", w && w.blade);
    await p.click("#sekcjaNieba summary"); await p.waitForTimeout(300);
    const [we, wp, sa] = await Promise.all(["teraz-wenus", "potem-wenus", "teraz-saturn"].map(p.tekst));
    sprawdz("Planety: na liście położenie, godziny i powód", /^23° nad horyzontem, południe \(174°\).* Za jasno, nie widać\.$/.test(we) && /zachód/.test(wp) && sa === "Teraz pod horyzontem.", `${we} ${wp}`);
    if (process.env.ZRZUT_NIEBA) await p.locator("#sekcjaNieba").screenshot({ path: process.env.ZRZUT_NIEBA + "5.png" });
    // Dzień: Saturn i Neptun obok siebie. Neptun jest słabszy, więc nie może być wyraźniejszy (uwaga użytkownika).
    await p.evaluate(() => { window.czas = Date.parse("2026-12-27T12:00Z"); }); await p.waitForTimeout(400);
    const [ns, nu] = await Promise.all(["teraz-neptun", "teraz-uran"].map(p.tekst)), [, nWys, nAz] = /^(\d+)° .*\((\d+)°\)/.exec(ns).map(Number);
    await p.ruch(kier(nAz), 90 + nWys, 900);
    const krycie = await p.evaluate(() => ["neptun", "saturn"].map(id => { const g = document.querySelector(`#naObrazie .${id}`); return g && Number(getComputedStyle(g).opacity); }));
    sprawdz("Planety: w dzień Neptun jest tak samo blady jak Saturn, a lista mówi, że za jasno", krycie[0] > 0 && krycie[0] === krycie[1] && ns.endsWith("Za jasno, nie widać.") && !nu.includes("lornetkę"), `${krycie.join(" i ")}; ${ns}`);
    // Słońce w kadrze, wybrana Wenus poza nim: ostrzeżenie i wskazówka, gdzie obrócić, razem (uwaga użytkownika).
    const wsk = () => p.evaluate(() => { const e = document.querySelector("#wskazowka"); return [e.textContent, e.getBoundingClientRect().height <= 2 * parseFloat(getComputedStyle(e).lineHeight) + 1]; });
    await p.click("#droga-wenus"); await p.ruch(kier(199.6), 102, 900); const [wS, dwa] = await wsk();
    sprawdz("Droga: przy Słońcu w kadrze strona mówi też, gdzie jest wybrana Wenus", dwa && /^Nie patrz prosto w Słońce, tylko na ekran\. Wenus: \d+° w (prawo|lewo), \d+° niżej\.$/.test(wS), wS);
    await p.click("#droga-slonce"); await p.ruch(kier(199.6), 102, 500); const [wW, dwaW] = await wsk();
    sprawdz("Droga: przy wybranym Słońcu ostrzeżenie i powrót do miast", dwaW && wW === "Nie patrz prosto w Słońce, tylko na ekran. Stuknij obraz, żeby wrócić do miast.", wW);
    await p.click("#droga-slonce");
    // Wieczór: Neptun 193°, 37° i Saturn 185°, 39° obok siebie. Neptun jest kropką, Saturn kółkiem.
    await p.evaluate(() => { scrollTo(0, 0); window.czas = Date.parse("2026-12-27T17:00Z"); });
    await p.ruch(kier(189), 128, 1200, { drzenie: 0.2 });
    const wiecz = await ciala(), ne = wiecz.find(c => c.id === "neptun"), st = wiecz.find(c => c.id === "saturn");
    sprawdz("Planety: Neptun jest kropką obok Saturna, napisy się nie zderzają", ne && st && ne.r < 5 && st.r === 8 && !ne.blade && zderzenia(wiecz).length === 0, JSON.stringify(wiecz.map(c => c.id)));
    const [nt, ut] = [await p.tekst("teraz-neptun"), await p.tekst("teraz-uran")];
    sprawdz("Planety: Uran i Neptun na liście, z dopiskiem o lornetce", [nt, ut].every(t => t.endsWith("Widać najwyżej przez lornetkę.")), nt);
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "6.png" });
    sprawdz("Planety: szerokość, kształty i konsola", await p.evaluate(() => document.documentElement.scrollWidth) <= 375 && !/NaN|undefined|Infinity/.test(await p.evaluate(() => document.querySelector("#ekranKompas").innerHTML)) && !p.problemy.length, p.problemy.join("; "));
  },
  async droga(b) {
    // Jowisz 104°, 27° nad horyzontem, wschodzi wyżej; obok Mars i Księżyc.
    const p = await strona(b, { zgody: ["geolocation", "camera"], czas: "2026-12-26T22:00Z" });
    await p.evaluate(() => {
      const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
      md.getUserMedia = w => { delete w.video.facingMode; return gum(w); };
    });
    const kier = az => az - ZYRO_DO_POLNOCY - DEKLINACJA, miast = () => p.locator("#naObrazie [data-nr]").count();
    const obraz = () => p.evaluate(() => {
      const o = document.querySelector("#naObrazie"), n = (e, a) => Number(e.getAttribute(a)), k = o.querySelector(".jowisz .kolko");
      const sciezka = o.querySelector(".droga path:not(.cien)"), xy = sciezka && sciezka.getAttribute("d").slice(1).split(/[ML]/).map(t => t.split(" ").map(Number));
      return { xy, jowisz: k && [n(k, "cx"), n(k, "cy")], godziny: [...o.querySelectorAll(".droga text")].map(t => t.textContent), katy: [...o.querySelectorAll(".katomierz text")].map(t => t.textContent) };
    });
    const stuknij = async id => { // środek kółka
      const r = await p.evaluate(id => { const r = document.querySelector(`#naObrazie .${id} .kolko`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
      await p.mouse.click(...r); await p.waitForTimeout(150);
    };
    await p.click("#start"); await p.ruch(kier(104), 0, 1700);
    await p.click("#kalStol");
    for (const o of [0, 90, 180, 270]) await p.ruch(kier(104) + o, 0, 2300);
    await p.ruch(kier(104), 90, 500); await p.click("#kamera");
    await p.ruch(kier(104), 113, 1200, { drzenie: 0.2 });
    const przed = await obraz(); await stuknij("jowisz"); const o = await obraz();
    sprawdz("Droga: jest dopiero po stuknięciu planety, a miasta znikają", !przed.xy && o.xy && await miast() === 0);
    sprawdz("Droga: zaczyna się w planecie i idzie w prawo w górę", o.xy && Math.hypot(o.xy[0][0] - o.jowisz[0], o.xy[0][1] - o.jowisz[1]) < 1.5 && o.xy.at(-1)[0] > o.xy[0][0] + 50 && o.xy.at(-1)[1] < o.xy[0][1] - 50, `${o.xy && o.xy.length} punktów`);
    sprawdz("Droga: godziny z wysokością i podziałka kąta", o.godziny.some(t => /^0:00 · 3\d°$/.test(t)) && o.katy.includes("20°"), `${o.godziny.join(", ")}; ${o.katy.join(", ")}`);
    sprawdz("Droga: strona mówi, jak wrócić do miast", (await p.tekst("wskazowka")) === "Stuknij obraz, żeby wrócić do miast.");
    const wynik = () => Promise.all(["miasto", "kraj", "odleglosc", "obok"].map(p.tekst)), kolor = () => p.evaluate(() => [".droga path:not(.cien)", ".droga text"].map((s, i) => { const e = document.querySelector("#naObrazie " + s); return e && getComputedStyle(e)[i ? "fill" : "stroke"]; }).join(" "));
    const w0 = await wynik(), kj = await kolor();
    sprawdz("Droga: zamiast miasta jest Jowisz, z wysokością i zachodem", w0[0] === "Jowisz" && w0[1] === "27° nad horyzontem" && /^zachód jutro 10:\d\d$/.test(w0[2]) && w0[3] === "", w0.join(", "));
    sprawdz("Droga: podziałka bez napisu 0°", !o.katy.includes("0°") && o.katy.includes("20°"), o.katy.join(", "));
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "7.png" });
    await p.click("#zblizenie"); await p.waitForTimeout(200); const bl = await obraz();
    sprawdz("Droga: przy 3× też jest godzina w kadrze", bl.godziny.length > 0, bl.godziny.join(", "));
    await p.click("#zblizenie");
    await p.ruch(kier(104) + 60, 90, 700); const w1 = await p.tekst("wskazowka");
    sprawdz("Droga: poza kadrem mówi, gdzie obrócić", /^Jowisz: (59|6[01])° w lewo, 2[678]° wyżej\. /.test(w1), w1);
    await p.ruch(kier(150), 135, 900);
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "8.png" });
    await p.ruch(kier(180), 141, 900); const sz = await obraz();
    sprawdz("Droga: najwyższy punkt z godziną", sz.godziny.some(t => /^najwyżej 3:1\d · 51°$/.test(t)), sz.godziny.join(", "));
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "8.png" });
    await p.ruch(kier(104), 113, 900); await stuknij("ksiezyc");
    sprawdz("Droga: stuknięcie Księżyca przełącza drogę", (await obraz()).xy && await p.evaluate(() => document.querySelector("#droga-ksiezyc") !== null) && await miast() === 0);
    const wk = await wynik(), kk = await kolor();
    sprawdz("Droga: ma kolor kółka, planeta zielona, Księżyc niebieski", kj === "rgb(185, 242, 154) rgb(185, 242, 154)" && kk.startsWith("rgb(169, 212, 255)"), `${kj}; ${kk}`);
    sprawdz("Droga: pod obrazem Księżyc z oświetleniem tarczy", wk[0] === "Księżyc" && /^Świeci 8\d% tarczy, ubywa$/.test(wk[3]), wk.join(", "));
    await stuknij("ksiezyc");
    sprawdz("Droga: drugie stuknięcie przywraca miasta", !(await obraz()).xy && await miast() > 0);
    const wm = await wynik();
    sprawdz("Droga: po schowaniu wraca miasto", wm[0] !== "Księżyc" && /km$/.test(wm[2]), wm.join(", "));
    await stuknij("jowisz"); await p.click("#zamroz"); await p.waitForTimeout(300); const z1 = await obraz();
    await p.evaluate(() => { window.czas += 3600e3; }); await p.ruch(kier(140), 90, 400);
    sprawdz("Droga: po zamrożeniu stoi", z1.xy && JSON.stringify(z1) === JSON.stringify(await obraz()));
    await p.click("#zamroz"); await p.evaluate(() => { window.czas -= 3600e3; });
    await p.click("#kamera"); // wyłącza kamerę i wybór

    // Z listy: planeta pod horyzontem, kamera włącza się sama po stuknięciu.
    await p.click("#sekcjaNieba summary"); await p.waitForTimeout(300);
    const dal = await Promise.all(["daleko-ksiezyc", "daleko-jowisz", "daleko-neptun"].map(p.tekst));
    sprawdz("Lista nieba: odległości i czas światła", dal[0] === "359 tys. km, światło leci 1,2 s" && dal[1] === "698 mln km, światło leci 39 min" && /^4,48 mld km, światło leci 4 godz\. 9 min$/.test(dal[2]), dal.join("; "));
    if (process.env.ZRZUT_NIEBA) await p.locator("#sekcjaNieba").screenshot({ path: process.env.ZRZUT_NIEBA + "9.png" });
    const wid = await Promise.all(["potem-jowisz", "potem-wenus", "potem-merkury", "potem-uran"].map(p.tekst));
    sprawdz("Lista nieba: kiedy planetę widać", /^Widać teraz, do ok\. jutro 7:\d\d · /.test(wid[0]) && /^Widać jutro (3:5\d|4:0\d)-7:\d\d · /.test(wid[1]) && wid[2].startsWith("Przez dobę go nie widać") && !/idać/.test(wid[3]), wid.join(" | "));
    await p.click("#droga-wenus"); await p.waitForTimeout(900); await p.ruch(kier(118), 95, 700);
    const w2 = await p.tekst("wskazowka"), ws = await obraz();
    sprawdz("Droga: z listy włącza kamerę, a przed wschodem podaje jego godzinę", await p.locator("#wizjer").isVisible() && /^Wenus, wschód 3:3\d: /.test(w2) && ws.godziny.some(t => /^wschód 3:3\d$/.test(t)) && (await p.tekst("droga-wenus")) === "Schowaj drogę", `${w2} ${ws.godziny.join(", ")}`);
    const wp = await wynik();
    sprawdz("Droga: ciało pod horyzontem ma godzinę wschodu", wp[0] === "Wenus" && wp[1] === "Pod horyzontem" && /^wschód jutro 3:3\d$/.test(wp[2]), wp.join(", "));
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "10.png" });
    await p.locator("#wizjer").click({ position: { x: 325, y: 170 } }); await p.waitForTimeout(200);
    sprawdz("Droga: stuknięcie pustego obrazu przywraca miasta", !(await obraz()).xy && await miast() > 0);
    sprawdz("Droga: szerokość, kształty i konsola", await p.evaluate(() => document.documentElement.scrollWidth) <= 375 && !/NaN|undefined|Infinity/.test(await p.evaluate(() => document.querySelector("#ekranKompas").innerHTML)) && !p.problemy.length, p.problemy.join("; "));
  },
  async naNiebie(b) {
    const p = await strona(b, { czas: "2026-12-27T07:00Z" }); // 8:00 w Warszawie, kwadrans po wschodzie Słońca
    await p.click("#start"); await p.ruch(180, 0, 1700); await p.ruch(180, ...wPionie);
    const skrot = await p.tekst("skrotNieba");
    sprawdz("Lista nieba: bez kamery, skrót widać przed otwarciem", /^Słońce \d+°, Księżyc \d+°, planety: 4$/.test(skrot) && !(await p.locator("#teraz-slonce").isVisible()), skrot);
    await p.click("#sekcjaNieba summary"); await p.ruch(180, 90, 600);
    const [s1, s2, k1, k2] = await Promise.all(["teraz-slonce", "potem-slonce", "teraz-ksiezyc", "potem-ksiezyc"].map(p.tekst));
    const obrot = t => { const m = /, (\d+)° w (lewo|prawo)\./.exec(t); return m ? Number(m[1]) * (m[2] === "lewo" ? -1 : 1) : NaN; };
    sprawdz("Lista nieba: Słońce teraz", /^\d° nad horyzontem, południowy wschód \(13\d°\)/.test(s1), s1);
    sprawdz("Lista nieba: strona obrotu zgadza się z kierunkiem", Math.abs(obrot(s1) - roznica(Number(/\((\d+)°\)/.exec(s1)[1]), await p.stopnie())) <= 2, `z ${await p.stopnie()}°`);
    sprawdz("Lista nieba: godziny Słońca po kolei, wschód dopiero jutro", /^Najwyżej 11:3\d \(1[45]°\) · zachód 15:29 · wschód jutro 7:45$/.test(s2), s2);
    sprawdz("Lista nieba: Księżyc", /zachód|południowy zachód/.test(k1) && /Świeci 8\d% tarczy, ubywa\.$/.test(k1) && /^Zachód 10:0[2-7] · wschód 20:(09|1[0-3]) · najwyżej jutro \d:\d\d \(\d+°\)$/.test(k2), `${k1} ${k2}`);
    if (process.env.ZRZUT_NIEBA) await p.screenshot({ path: process.env.ZRZUT_NIEBA + "3.png", fullPage: true });
    await p.evaluate(() => { window.czas = Date.parse("2026-12-27T16:00Z"); }); await p.waitForTimeout(400);
    sprawdz("Lista nieba: po zachodzie godziny się odświeżają", (await p.tekst("teraz-slonce")) === "Teraz pod horyzontem." && (await p.tekst("potem-slonce")).startsWith("Wschód jutro 7:4") && (await p.tekst("skrotNieba")) .startsWith("Słońce pod horyzontem, Księżyc pod horyzontem"), await p.tekst("potem-slonce"));
    // Po zamrożeniu stopnie liczą się od zamrożonego kierunku, a nie od telefonu.
    await p.evaluate(() => { window.czas = Date.parse("2026-12-27T07:00Z"); });
    await p.click("#zamroz"); await p.ruch(120, 90, 500); const o1 = obrot(await p.tekst("teraz-slonce"));
    sprawdz("Lista nieba: po zamrożeniu liczy od zamrożonego kierunku", Math.abs(o1 - obrot(s1)) <= 1, `${o1}°`);
    const bez = await strona(b, { zgody: [] });
    await bez.click("#start"); await bez.ruch(0, 0, 900);
    sprawdz("Lista nieba: bez lokalizacji jej nie ma", !(await bez.locator("#sekcjaNieba").isVisible()));
    sprawdz("Lista nieba: szerokość i konsola", await p.evaluate(() => document.documentElement.scrollWidth) <= 375 && !p.problemy.length, p.problemy.join("; "));
  },
  async ekran(b) {
    // Mapa ma być zaraz pod wynikiem, a objaśnienia zwinięte: użytkownik musiał przewijać całą stronę tekstu.
    const p = await strona(b, { zgody: ["geolocation", "camera"], czas: "2026-12-27T07:00Z" });
    await p.evaluate(() => {
      const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
      md.getUserMedia = w => { delete w.video.facingMode; return gum(w); };
    });
    await p.click("#start"); await p.ruch(180, 0, 1700); await p.ruch(180, ...wPionie);
    const odstep = () => p.evaluate(() => Math.round(document.querySelector("#mapa").getBoundingClientRect().top - Math.max(...["#wynik", "#zamroz"].map(i => document.querySelector(i).getBoundingClientRect().bottom))));
    const bez = await odstep();
    await p.click("#kamera"); await p.ruch(180, 90, 1200); const z = await odstep();
    sprawdz("Ekran: mapa zaraz pod wynikiem, z kamerą i bez", bez >= 0 && bez < 60 && z >= 0 && z < 60, `${bez} i ${z} px`);
    if (process.env.ZRZUT_EKRANU) await p.screenshot({ path: process.env.ZRZUT_EKRANU, fullPage: true });
    const dlugie = await p.evaluate(() => [...document.querySelectorAll("#ekranKompas p")].filter(x => x.checkVisibility({ contentVisibilityAuto: true }) && !x.closest("details:not([open])") && x.textContent.length > 130).map(x => x.textContent));
    sprawdz("Ekran: bez długich objaśnień poza zwiniętymi sekcjami", dlugie.length === 0, dlugie.join(" | "));
    await p.click("#pomoc summary"); await p.waitForTimeout(200);
    const t = await p.tekst("pomoc");
    sprawdz("Ekran: „Jak to czytać” mówi, co jest pominięte", ["Podpisane miasta:", "Uran lub Neptun", "Warszawa", "tylko część", "druga strona Ziemi", "Poprawka magnetyczna", "(40°)"].every(x => t.includes(x)));
    sprawdz("Ekran: szerokość i konsola", await p.evaluate(() => document.documentElement.scrollWidth) <= 375 && !p.problemy.length, p.problemy.join("; "));
  },
  async mapa(b) {
    const p = await strona(b);
    sprawdz("Na żywo nie ma drugiej linii", await p.locator("#telefon[hidden]").count() === 1);
    const kat = () => p.evaluate(() => {
      const l = document.querySelector("#mapa .promien"), w = a => Number(l.getAttribute(a));
      return (Math.atan2(w("x2") - 180, 180 - w("y2")) * 180 / Math.PI + 360) % 360;
    });
    await p.click("#start"); await p.ruch(150, 0, 1700); await p.ruch(150, ...wPionie);
    sprawdz("Mapa: linia pod kątem kierunku", Math.abs(roznica(await kat(), await p.stopnie())) <= 0.6, `${(await kat()).toFixed(1)}° i ${await p.stopnie()}°`);
    sprawdz("Mapa: są lądy", await p.locator("#mapa .lad").count() === 1);
    await p.ruch(240, 90, 1500);
    sprawdz("Mapa: linia nadąża za obrotem", Math.abs(roznica(await kat(), await p.stopnie())) <= 0.6, `${(await kat()).toFixed(1)}° i ${await p.stopnie()}°`);
    const zle = await p.evaluate(() => [...document.querySelectorAll("#mapa path, #mapa circle, #mapa text")].filter(e => /NaN|undefined|Infinity/.test(e.outerHTML)).length);
    sprawdz("Mapa: brak zepsutych kształtów", zle === 0, `${zle}`);
    // Uchwyt na żywo: zamraża, linia idzie za palcem, mapa nie ucieka spod niego.
    const uchwyt = () => p.evaluate(() => { const r = document.querySelector("#uchwyt .chwyt").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    const srodek = () => p.evaluate(() => { const r = document.querySelector("#mapa").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await p.locator("#mapa").scrollIntoViewIfNeeded();
    const [s0, u0, k0] = [await srodek(), await uchwyt(), await kat()], promien = Math.hypot(u0[0] - s0[0], u0[1] - s0[1]);
    await p.mouse.move(...u0); await p.mouse.down();
    const s1 = await srodek();
    sprawdz("Uchwyt: zamraża bez przesuwania mapy i linii", (await p.tekst("zamroz")) === "Wróć do celowania" && Math.abs(s1[1] - s0[1]) <= 1.5 && Math.abs(roznica(await kat(), k0)) <= 1.6, `mapa ${(s1[1] - s0[1]).toFixed(1)} px`);
    const k1 = await kat();
    for (let i = 1; i <= 12; i++) { const a = (k0 + i * 10) * Math.PI / 180; await p.mouse.move(s1[0] + promien * Math.sin(a), s1[1] - promien * Math.cos(a)); await p.waitForTimeout(20); }
    await p.mouse.up();
    sprawdz("Uchwyt: obrót palcem o 120° obraca linię o 120°", Math.abs(roznica(await kat(), k1) - 120) <= 1, `${roznica(await kat(), k1).toFixed(1)}°`);
    const telefon = () => p.evaluate(() => Number(/rotate\(([\d.]+)/.exec(document.querySelector("#telefon").getAttribute("transform"))[1]));
    await p.ruch(300, 90, 1200, { drzenie: 0.4 });
    const [t1, z1] = [await telefon(), await kat()];
    await p.ruch(100, 90, 1200, { drzenie: 0.4 });
    const obrocony = roznica(await telefon(), t1);
    sprawdz("Po zamrożeniu cienka linia idzie za telefonem, gruba stoi", Math.abs(roznica(obrocony, 160)) <= 3 && Math.abs(roznica(await kat(), z1)) < 0.01, `obrót o ${obrocony.toFixed(0)}°`);
    const d = Math.round(roznica(await kat(), await telefon())), opis = await p.tekst("opisTelefonu");
    sprawdz("Opis mówi, o ile i w którą stronę", opis.includes(`${Math.abs(d)}° ${d < 0 ? "w lewo" : "w prawo"}`), opis);
    if (process.env.ZRZUT_TELEFONU) await p.locator("#sekcjaMapy").screenshot({ path: process.env.ZRZUT_TELEFONU });
    const k2 = await kat(); await p.locator("#suwak").fill("2");
    sprawdz("Suwak po obrocie działa wokół nowego kierunku", Math.abs(roznica(await kat(), k2) - 2) < 0.1, `${roznica(await kat(), k2).toFixed(2)}°`);
    const podpisy = () => p.locator("#mapaPodpisy text:not(.skala)").count();
    await p.locator("#do").fill("3");
    sprawdz("Mapa: po przybliżeniu do 250 km co najmniej 20 nazw", await podpisy() >= 20, `${await podpisy()}`);
    if (process.env.ZRZUT_MAPY) await p.locator("#sekcjaMapy").screenshot({ path: process.env.ZRZUT_MAPY });
    await p.locator("#do").fill("13");
    const przed = await kat(); await p.click('#kroki [data-o="1"]');
    sprawdz("Mapa: krok 1° obraca linię", Math.abs(roznica(await kat(), przed) - 1) < 0.02);
    await p.locator("#do").fill("1"); // 50 km: zwykle bez miast na linii
    await p.click('#kroki [data-o="1"]');
    sprawdz("Mapa: linia obraca się też bez miast w zasięgu", Math.abs(roznica(await kat(), przed) - 2) < 0.02);
    sprawdz("Mapa: przy małym zasięgu mówi, że nie ma lądów", await p.locator("#mapa .lad").count() === 0 && (await p.pomoc("opisMapy")).includes("Lądów nie rysuję"));
    sprawdz("Mapa: szerokość i konsola", await p.evaluate(() => document.documentElement.scrollWidth) <= 375 && !p.problemy.length, p.problemy.join("; "));
  },
  async filtr(b) {
    const p = await strona(b, { zgody: ["geolocation", "camera"] });
    await p.evaluate(() => { const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md); md.getUserMedia = w => { delete w.video.facingMode; return gum(w); }; });
    await p.click("#start"); await p.ruch(180, 0, 1700); await p.ruch(180, ...wPionie);
    const nacisk = s => p.locator(s).getAttribute("aria-pressed"), kropki = () => p.evaluate(() => (document.querySelector("#mapa .miasta").getAttribute("d").match(/M/g) || []).length);
    const wszystkie = await kropki();
    sprawdz("Filtr: na starcie wyłączony", (await p.tekst("opisFiltra")) === "wszystkie" && !(await p.tekst("obok")).includes("filtr"));
    await p.click("#sekcjaFiltra summary");
    await p.click('[data-rodzaj="s"]'); await p.ruch(180, 90, 500);
    sprawdz("Filtr: stolice państw na mapie, minus Warszawa", await kropki() === 196 && wszystkie > 900, `${await kropki()} z ${wszystkie}`);
    sprawdz("Filtr: widać go przy wyniku", (await p.tekst("obok")).includes("filtr: stolice państw") && await nacisk('[data-rodzaj="s"]') === "true", `${await p.tekst("miasto")}, ${await p.tekst("obok")}`);
    if (process.env.ZRZUT_FILTRA) { await p.locator("#sekcjaFiltra").scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.ZRZUT_FILTRA, fullPage: true }); }
    await p.click('[data-mln="1"]'); await p.ruch(180, 90, 300); const duze = await kropki();
    sprawdz("Filtr: rodzaj i wielkość się łączą, suwak idzie za przyciskiem", duze > 40 && duze < 196 && await p.locator("#wielkosc").inputValue() === "5" && (await p.tekst("opisFiltra")) === "stolice państw, od 1 mln mieszkańców", `${duze}`);
    await p.locator("#wielkosc").fill("3"); await p.ruch(180, 90, 300);
    sprawdz("Filtr: suwak zmienia próg i gasi przycisk", (await p.tekst("wielkoscTekst")) === "od 200 tys." && await nacisk('[data-mln="1"]') === "false" && await kropki() > duze);
    await p.locator("#wielkosc").fill("0"); await p.click('[data-rodzaj="w"]'); await p.ruch(180, 90, 300);
    sprawdz("Filtr: 17 stolic województw bez Warszawy", await kropki() === 17, `${await kropki()}`);
    await p.click("#kamera"); await p.ruch(180, 90, 1500);
    const naObrazie = await p.locator("#naObrazie [data-nr] text").allTextContents();
    sprawdz("Filtr: na obrazie tylko pasujące miasta", naObrazie.length > 0 && naObrazie.every(t => /^(Kraków|Wrocław|Gdańsk|Poznań|Szczecin|Łódź|Lublin|Katowice|Białystok|Bydgoszcz|Toruń|Gorzów Wielkopolski|Zielona Góra|Opole|Rzeszów|Kielce|Olsztyn) /.test(t)), naObrazie.join(", "));
    await p.click("#zamroz"); await p.click("#nastepne");
    sprawdz("Filtr: następne miasto też z filtra", ["Katowice", "Opole", "Wrocław", "Łódź", "Kraków", "Kielce"].includes(await p.tekst("miasto")), await p.tekst("miasto"));
    await p.click("#zamroz"); await p.click('[data-rodzaj="w"]'); await p.ruch(180, 90, 400);
    sprawdz("Filtr: drugie stuknięcie wyłącza", (await p.tekst("opisFiltra")) === "wszystkie" && await nacisk('[data-rodzaj="w"]') === "false" && !(await p.locator("#bezFiltra").isVisible()));
    await p.click('[data-rodzaj="w"]'); await p.click('[data-mln="5"]'); await p.ruch(180, 90, 400);
    sprawdz("Filtr: bez pasujących miast mówi dlaczego", (await p.tekst("miasto")) === "Brak miast" && (await p.tekst("obok")).includes("stolice województw, od 5 mln"), await p.tekst("obok"));
    await p.click("#bezFiltra"); await p.ruch(180, 90, 400);
    sprawdz("Filtr: „Wyłącz filtr” przywraca wszystkie", await kropki() >= wszystkie && (await p.tekst("opisFiltra")) === "wszystkie");
    sprawdz("Filtr: szerokość i konsola", await p.evaluate(() => document.documentElement.scrollWidth) <= 375 && !p.problemy.length, p.problemy.join("; "));
  },
  async lista(b) {
    const p = await strona(b, { zgody: ["geolocation", "camera"] });
    await p.evaluate(() => { const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md); md.getUserMedia = w => { delete w.video.facingMode; return gum(w); }; });
    await p.click("#start"); await p.ruch(180, 0, 1700); await p.ruch(180, ...wPionie);
    // Stuknięcie na żywo, przy drżącej ręce i przytrzymaniu palca przez 250 ms.
    const stuknij = async i => {
      const g = p.locator("#lista button").nth(i); await g.scrollIntoViewIfNeeded();
      const r = await g.boundingBox(), ruch = p.ruch(180, 90, 1300, { drzenie: 0.8 });
      await p.waitForTimeout(400);
      const nazwa = await p.evaluate(([x, y]) => document.elementFromPoint(x, y).closest("button").querySelector("span").textContent, [r.x + 60, r.y + r.height / 2]);
      await p.mouse.move(r.x + 60, r.y + r.height / 2); await p.mouse.down(); await p.waitForTimeout(250); await p.mouse.up(); await ruch;
      return nazwa;
    };
    for (const i of [2, 5]) {
      const nazwa = await stuknij(i);
      sprawdz("Lista: stuknięcie na żywo zamraża i trafia w miasto", (await p.tekst("zamroz")) === "Wróć do celowania" && (await p.tekst("miasto")) === nazwa && (await p.tekst("obok")).startsWith("dokładnie na wprost"), `${nazwa}: ${await p.tekst("miasto")}, ${await p.tekst("obok")}`);
      sprawdz("Lista: po stuknięciu widać wynik", await p.evaluate(() => { const r = document.querySelector("#miasto").getBoundingClientRect(); return r.top >= 0 && r.bottom < innerHeight; }));
      if (i === 2) await p.click("#zamroz");
    }
    const drugie = await stuknij(1);
    sprawdz("Lista: stuknięcie po zamrożeniu przestawia linię, suwak w środku", (await p.tekst("miasto")) === drugie && Number(await p.locator("#suwak").inputValue()) === 0, drugie);
    await p.click("#zamroz"); await p.click("#sekcjaFiltra summary"); await p.click('[data-rodzaj="c"]'); await p.click("#kamera"); await p.ruch(180, 90, 1300);
    const cud = await stuknij(0);
    sprawdz("Zabytki: miejsce z listy, z ciekawostką", (await p.tekst("miasto")) === cud && (await p.tekst("ciekawostka")).length > 8, `${cud}: ${await p.tekst("ciekawostka")}`);
    if (process.env.ZRZUT_LISTY) { await p.waitForTimeout(300); await p.screenshot({ path: process.env.ZRZUT_LISTY, fullPage: true }); }
    // Zgłoszone przez użytkownika: zamrożenie zamieniało dalekiego Chrystusa na bliższą Sagradę i nie było go na liście.
    for (const [rodzaj, obroty] of [["c", [175, 197]], ["n", [185, 193, 189]]]) {
      if (rodzaj === "n") await p.click('[data-rodzaj="n"]');
      for (const o of obroty) {
        if ((await p.tekst("zamroz")) !== "Zamroź kierunek") await p.click("#zamroz");
        await p.ruch(o, 90, 1200, { drzenie: 0.2 });
        const przed = await p.tekst("miasto"), tekst = await p.tekst("obok"); await p.click("#zamroz"); await p.waitForTimeout(200);
        const naLiscie = await p.locator("#lista button span:first-child").allTextContents();
        sprawdz("Zamrożenie zostawia wyróżnione miejsce i ma je na liście", przed !== "Brak miast" && (await p.tekst("miasto")) === przed && naLiscie.includes(przed), `${przed} ${tekst}; potem ${await p.tekst("miasto")}; lista: ${naLiscie.length}`);
      }
    }
    await p.click('[data-rodzaj="c"]');
    // Stuknięcie nazwy na obrazie na żywo.
    await p.click("#zamroz"); await p.evaluate(() => scrollTo(0, 0));
    const ruch = p.ruch(182, 90, 1500, { drzenie: 0.5 }); await p.waitForTimeout(700);
    const cel1 = await p.evaluate(() => { const g = [...document.querySelectorAll("#naObrazie [data-nr]")].find(g => !g.classList.contains("glowne")), r = g.querySelector("rect").getBoundingClientRect(); return [g.textContent, r.x + r.width / 2, r.y + r.height / 2]; });
    await p.mouse.move(cel1[1], cel1[2]); await p.mouse.down(); await p.waitForTimeout(80); await p.mouse.up(); await ruch;
    sprawdz("Stuknięcie nazwy na obrazie ustawia na niej linię", cel1[0].startsWith(await p.tekst("miasto")) && (await p.tekst("obok")).startsWith("dokładnie na wprost"), `${cel1[0]}: ${await p.tekst("miasto")}`);
    await p.click("#zamroz"); const w0 = await p.locator("#wizjer").boundingBox(); // na środku krzyżyka nazw nie ma nigdy
    await p.mouse.click(w0.x + w0.width / 2, w0.y + w0.height / 2); await p.waitForTimeout(150);
    sprawdz("Stuknięcie obrazu poza nazwą nic nie robi", (await p.tekst("zamroz")) === "Zamroź kierunek");
    await p.ruch(180, 90, 800);
    for (const [r, opis] of [["n", "cuda natury"], ["d", "dawne stolice"], ["r", "rekordziści"]]) {
      await p.click(`[data-rodzaj="${r}"]`); await p.ruch(180, 90, 300);
      sprawdz(`Filtr: ${opis}`, (await p.tekst("opisFiltra")) === opis && (await p.tekst("ciekawostka")).length > 8, `${await p.tekst("miasto")}: ${await p.tekst("ciekawostka")}`);
    }
    sprawdz("Lista: szerokość i konsola", await p.evaluate(() => document.documentElement.scrollWidth) <= 375 && !p.problemy.length, p.problemy.join("; "));
  },
  async sledzenieDrogi(b) {
    // Zamrożenie, wybór planety, ruch telefonu: droga ma zostać na obrazie. Z gwiazdami i bez, z kamerą i bez.
    await Promise.all([["kamera", true, false], ["gwiazdy z kamerą", true, true], ["gwiazdy bez kamery", false, true]].map(async ([opis, kamera, gwiazdy]) => {
      const p = await strona(b, { zgody: ["geolocation", "camera"], czas: "2026-12-26T22:00Z" });
      await p.evaluate(() => { const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md); md.getUserMedia = w => { delete w.video.facingMode; return gum(w); }; });
      const na = (az, wys, ms = 700) => p.ruch(az - ZYRO_DO_POLNOCY - DEKLINACJA, 90 + wys, ms, { drzenie: 0.2, kiwanie: 0.2 });
      const obraz = () => p.evaluate(() => {
        const o = document.querySelector("#naObrazie"), d = o.querySelector(".droga path:not(.cien)"), k = o.querySelector(".jowisz .kolko");
        const w = document.querySelector("#wizjer"), xy = d ? d.getAttribute("d").slice(1).split(/[ML]/).map(t => t.split(" ").map(Number)) : [];
        return { linia: xy.filter(([x, y]) => x > 0 && y > 0 && x < w.clientWidth && y < w.clientHeight).length, d: d && d.getAttribute("d"), k: k && [Number(k.getAttribute("cx")), Number(k.getAttribute("cy"))], gwiazdy: o.querySelectorAll("path.gwiazdy").length, stoi: document.querySelector("#obraz").paused };
      });
      const stuknij = async () => { const w = await p.locator("#wizjer").boundingBox(), { k } = await obraz(); await p.mouse.click(w.x + k[0], w.y + k[1]); await p.waitForTimeout(150); };
      const PODPOWIEDZ = "Stuknij kółko na niebie, żeby śledzić jego drogę.", zywy = async () => (await p.tekst("zamroz")) === "Zamroź kierunek" && (!kamera || !(await obraz()).stoi);
      await p.click("#start"); await na(104, -90, 1700); await na(104, 27);
      if (gwiazdy) await p.click("#gwiazdy");
      if (kamera) await p.click("#kamera");
      await na(104, 27, 1200);
      sprawdz(`Śledzenie, ${opis}: podpowiedź o stuknięciu kółka`, (await p.tekst("wskazowka")) === PODPOWIEDZ, await p.tekst("wskazowka"));
      await na(104, -20); const bez = await p.tekst("wskazowka");
      sprawdz(`Śledzenie, ${opis}: bez kółka w kadrze nie ma podpowiedzi`, !(await obraz()).k && bez !== PODPOWIEDZ, bez);
      await na(104, 27);
      await p.click("#zamroz"); await p.waitForTimeout(200); const z = await obraz();
      await stuknij(); const zaraz = await zywy();
      await na(120, 33); const o = await obraz();
      sprawdz(`Śledzenie, ${opis}: wybór planety odmraża, a po ruchu linia nadal jest w kadrze`, zaraz && await zywy() && o.linia > 3 && z.k && o.k && z.k[0] - o.k[0] > 30 && (o.gwiazdy > 0) === gwiazdy, `${o.linia} punktów linii`);
      await p.click("#zamroz"); await p.waitForTimeout(200); const s1 = await obraz();
      await na(135, 20, 400); const s2 = await obraz();
      sprawdz(`Śledzenie, ${opis}: zamrożenie po wybraniu zatrzymuje obraz i drogę`, !(await zywy()) && s1.linia > 3 && JSON.stringify(s1) === JSON.stringify(s2) && (!kamera || s2.stoi));
      await p.locator("#wizjer").click({ position: { x: 8, y: 8 } }); await p.waitForTimeout(150);
      sprawdz(`Śledzenie, ${opis}: schowanie drogi niczego nie odmraża`, !(await obraz()).d && !(await zywy()));
      await p.click("#sekcjaNieba summary"); await p.waitForTimeout(200); await p.click("#droga-jowisz"); await na(120, 33); const l = await obraz();
      sprawdz(`Śledzenie, ${opis}: „Pokaż drogę” z listy też odmraża`, await zywy() && l.linia > 3);
      await p.locator("#wizjer").click({ position: { x: 8, y: 8 } }); await na(104, 27, 400); const po = await obraz();
      sprawdz(`Śledzenie, ${opis}: po pierwszym wybraniu podpowiedź nie wraca`, po.k && !po.d && (await p.tekst("wskazowka")) !== PODPOWIEDZ && !p.problemy.length, `${await p.tekst("wskazowka")} ${p.problemy.join("; ")}`);
    }));
  },
  async gwiazdy(b) {
    // 26.12.2026, 23:00 w Warszawie: Orion na południu, Wielki Wóz na północnym wschodzie.
    const p = await strona(b, { zgody: ["geolocation", "camera"], czas: "2026-12-26T22:00Z" });
    await p.evaluate(() => {
      const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
      md.getUserMedia = w => { window.pytano = true; delete w.video.facingMode; return gum(w); };
    });
    const na = (az, wys, ms = 500, o) => p.ruch(az - ZYRO_DO_POLNOCY - DEKLINACJA, 90 + wys, ms, o);
    const napisy = () => p.evaluate(() => {
      const w = document.querySelector("#wizjer").getBoundingClientRect(), t = [...document.querySelectorAll("#naObrazie .nazwaNieba")].map(e => { const r = e.getBoundingClientRect(); return { t: e.textContent, l: r.left - w.left, p: r.right - w.left, g: r.top - w.top, d: r.bottom - w.top }; });
      return { t, glowny: [...document.querySelectorAll("#naObrazie .nazwaNieba.wyrozniony")].map(e => e.textContent).join(), linie: document.querySelectorAll("#naObrazie path.linie.wyrozniony").length, kropki: document.querySelectorAll("#naObrazie path.gwiazdy").length, szer: w.width, wys: w.height, rozpietosc: Math.round((document.querySelector("#naObrazie path.linie.wyrozniony")?.getBBox() || { width: 0 }).width) };
    });
    const miast = () => p.locator("#naObrazie [data-nr]").count(), html = () => p.evaluate(() => document.querySelector("#naObrazie").outerHTML);
    await p.click("#start"); await na(170, -90, 1700); await na(170, 38);
    const akapity = () => p.evaluate(() => [...document.querySelectorAll("#ekranKompas p")].filter(e => e.checkVisibility() && e.textContent.trim()).map(e => e.id).join()), przedGwiazdami = await akapity();
    await p.click("#gwiazdy"); await na(187, 34);
    const o = await napisy(), jest = (x, t) => x.t.some(y => y.t === t);
    sprawdz("Gwiazdy: bez kamery ciemny widok, bez pytania o zgodę", await p.locator("#wizjer").isVisible() && !(await p.locator("#obraz").isVisible()) && !(await p.evaluate(() => window.pytano)) && o.kropki > 4 && await miast() === 0);
    sprawdz("Gwiazdy: wycelowany Orion jest wyróżniony, z nazwami gwiazd", o.glowny === "Orion" && o.linie === 1 && ["Rigel", "Betelgeza", "Syriusz"].every(t => jest(o, t)), `${o.glowny}; ${o.t.map(x => x.t).join(", ")}`);
    sprawdz("Gwiazdy: zamiast miasta jest nazwa gwiazdozbioru", (await p.tekst("miasto")) === "Orion" && (await p.tekst("kraj")) === "Gwiazdozbiór" && (await p.tekst("odleglosc")) === "", await p.tekst("miasto"));
    // W kadrze jest Uran, więc wolno się pokazać tylko podpowiedzi o stuknięciu kółka.
    sprawdz("Gwiazdy: na głównym ekranie nie przybyło opisów poza podpowiedzią", (await akapity()).replace(/,?wskazowka/, "") === przedGwiazdami.replace(/,?wskazowka/, "") && ["", "Stuknij kółko na niebie, żeby śledzić jego drogę."].includes(await p.tekst("wskazowka")), await p.tekst("wskazowka"));
    const dol = await p.evaluate(() => ["zamroz", "odleglosc"].map(id => Math.round(document.getElementById(id).getBoundingClientRect().bottom)));
    sprawdz("Gwiazdy: zamrożenie, miasto i odległość są nad paskiem Safari", dol.every(y => y <= 585), dol.join(" i "));
    const zle = [];
    for (const [az, wys] of [[187, 34], [35, 35], [105, 28], [270, 60], [200, 85], [230, 5]]) {
      await na(az, wys, 250); const { t, szer, wys: w } = await napisy();
      t.forEach((x, i) => { if (x.l < 0 || x.p > szer || x.g < -2 || x.d > w || t.some((y, j) => j > i && x.l < y.p - 1 && y.l < x.p - 1 && x.g < y.d - 4 && y.g < x.d - 4)) zle.push(`${az}/${wys} ${x.t}`); });
      if (/NaN|undefined|Infinity/.test(await html())) zle.push(`${az}/${wys} zepsute kształty`);
    }
    sprawdz("Gwiazdy: napisy w kadrze i bez zachodzenia, także prawie w zenicie", !zle.length, zle.join(", "));
    await na(45, 32); const wn = await napisy();
    sprawdz("Gwiazdy: przy Wielkiej Niedźwiedzicy dopisek", wn.glowny === "Wielka Niedźwiedzica · Wielki Wóz", wn.glowny);
    sprawdz("Gwiazdy: pod nazwą Wielkiej Niedźwiedzicy jest Wielki Wóz", (await p.tekst("miasto")) === "Wielka Niedźwiedzica" && (await p.tekst("kraj")) === "Wielki Wóz");
    await p.click("#zamroz"); await p.waitForTimeout(200);
    sprawdz("Gwiazdy: po zamrożeniu nazwa zostaje, a przesuwanie między miastami jest schowane", (await p.tekst("miasto")) === "Wielka Niedźwiedzica" && !(await p.locator("#dokladnie").isVisible()) && (await p.tekst("wskazowka")).endsWith("Możesz opuścić telefon."), await p.tekst("wskazowka"));
    await p.click("#zamroz");
    await na(359.4, 52.7); const gp = await p.evaluate(() => {
      const w = document.querySelector("#wizjer").getBoundingClientRect(), e = [...document.querySelectorAll("#naObrazie .nazwaNieba")].find(e => e.textContent === "Gwiazda Polarna"), r = e && e.getBoundingClientRect();
      return e && Math.hypot(Math.max(0, r.left - w.left - w.width / 2, w.left + w.width / 2 - r.right), (r.top + r.bottom) / 2 - w.top - w.height / 2);
    });
    sprawdz("Gwiazdy: Gwiazda Polarna jest na północy, na wysokości równej szerokości geograficznej", gp !== undefined && gp < 30, String(gp));
    await na(187, -50);
    sprawdz("Gwiazdy: telefon skierowany w ziemię, jest wskazówka", (await napisy()).t.length === 0 && (await p.tekst("wskazowka")).startsWith("Podnieś telefon"), await p.tekst("wskazowka"));

    // Zamrożenie zatrzymuje niebo, także gdy mija czas; odmrożone jest godzinę dalej.
    const bezCzasu = async () => JSON.stringify((await napisy()).t);
    await na(187, 34); await p.click("#zamroz"); await p.waitForTimeout(150); const z1 = await bezCzasu();
    await p.evaluate(() => { window.czas += 3600000; }); await na(220, 50, 300);
    sprawdz("Gwiazdy: po zamrożeniu niebo stoi mimo ruchu i upływu czasu", z1.length > 10 && z1 === await bezCzasu());
    await p.click("#zamroz"); await na(187, 34); const z2 = await napisy(), x = (l, t) => l.find(y => y.t === t);
    sprawdz("Gwiazdy: po godzinie Rigel jest bardziej w prawo", x(z2.t, "Rigel") && x(z2.t, "Rigel").l - x(o.t, "Rigel").l > 25, JSON.stringify(x(z2.t, "Rigel")));
    await p.evaluate(() => { window.czas -= 3600000; });

    // Kamera na tym samym niebie i z powrotem.
    await p.click("#kamera");
    for (let i = 0; i < 40 && !(await p.evaluate(() => document.querySelector("#obraz").videoWidth > 0)); i++) await p.waitForTimeout(100);
    await na(187, 34, 700); const k = await napisy();
    sprawdz("Gwiazdy: z kamerą węższy kadr, nadal Orion, bez miast", k.glowny === "Orion" && await miast() === 0 && k.rozpietosc > 1.5 * o.rozpietosc, `${o.rozpietosc} i ${k.rozpietosc} punktów`);
    await na(111.4, 35.5); const kolko = p.locator("#naObrazie .ksiezyc .kolko");
    const sr = await kolko.boundingBox(); await p.mouse.click(sr.x + sr.width / 2, sr.y + sr.height / 2); await na(111.4, 35.5, 300);
    sprawdz("Gwiazdy: droga Księżyca na tle gwiazd", await p.locator("#naObrazie .droga").count() === 1 && (await napisy()).kropki > 4 && (await p.tekst("wskazowka")) === "Stuknij obraz, żeby schować drogę.", await p.tekst("wskazowka"));
    await p.locator("#wizjer").click({ position: { x: 20, y: 200 } }); await na(111.4, 35.5, 300);
    sprawdz("Gwiazdy: stuknięcie obrazu chowa drogę, gwiazdy zostają", await p.locator("#naObrazie .droga").count() === 0 && (await napisy()).kropki > 4);
    await p.click("#gwiazdy"); await na(187, 10, 400);
    sprawdz("Gwiazdy: po wyłączeniu na obrazie z kamery wracają miasta", (await napisy()).kropki === 0 && await miast() > 3);
    await p.click("#gwiazdy"); await p.click("#kamera"); await na(187, 34, 300);
    sprawdz("Gwiazdy: wyłączenie kamery zostawia samo niebo", await p.locator("#wizjer").isVisible() && !(await p.locator("#obraz").isVisible()) && (await napisy()).glowny === "Orion" && (await p.tekst("kamera")) === "Włącz kamerę");
    sprawdz("Gwiazdy: szerokość i konsola", await p.evaluate(() => document.documentElement.scrollWidth) <= 375 && !p.problemy.length, p.problemy.join("; "));
    await p.click("#gwiazdy");
    sprawdz("Gwiazdy: drugie stuknięcie zamyka widok", !(await p.locator("#wizjer").isVisible()) && (await p.tekst("kamera")) === "Włącz kamerę z celownikiem" && await p.locator("#stopnie").isVisible());
  },
  async gwiazdyDrzenie(b) {
    // Ręka drży w obu osiach. Liczymy zmiany wyróżnionego gwiazdozbioru i przeskoki napisów względem całego nieba.
    const wynik = [];
    await Promise.all([[false, false], [true, false], [true, true]].map(async ([kamera, blisko]) => {
      const p = await strona(b, { zgody: ["geolocation", "camera"], czas: "2026-12-26T22:00Z" });
      await p.evaluate(() => { const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md); md.getUserMedia = w => { delete w.video.facingMode; return gum(w); }; });
      await p.click("#start"); await p.ruch(0, 0, 1700); await p.click("#gwiazdy");
      if (kamera) await p.click("#kamera");
      if (blisko) await p.click("#zblizenie");
      for (const [az, wys] of [[187, 34], [159, 38], [45, 32], [105, 28], [300, 60]]) {
        await p.ruch(az - ZYRO_DO_POLNOCY - DEKLINACJA, 90 + wys, 700);
        await p.evaluate(() => {
          window.glowne = []; window.skoki = 0; let stare = null;
          const patrz = () => {
            const t = new Map([...document.querySelectorAll("#naObrazie .nazwaNieba")].map(e => [e.textContent, [Number(e.getAttribute("x")), Number(e.getAttribute("y"))]]));
            const g = document.querySelector("#naObrazie .nazwaNieba.wyrozniony"), gl = g ? g.textContent : "";
            if (window.glowne.at(-1) !== gl) window.glowne.push(gl);
            if (stare) {
              // Wspólne przesunięcie nieba to mediana; napis, który odskoczył o ponad 8 punktów, zmienił miejsce.
              const d = [...t].filter(([k]) => stare.has(k)).map(([k, v]) => [v[0] - stare.get(k)[0], v[1] - stare.get(k)[1]]), med = i => d.map(x => x[i]).sort((a, b) => a - b)[d.length >> 1];
              window.skoki += d.filter(x => Math.hypot(x[0] - med(0), x[1] - med(1)) > 8).length;
            }
            stare = t;
          };
          window.obs = new MutationObserver(patrz); window.obs.observe(document.querySelector("#naObrazie"), { childList: true });
        });
        await p.ruch(az - ZYRO_DO_POLNOCY - DEKLINACJA, 90 + wys, 2500, { drzenie: 0.6, kiwanie: 0.4 });
        const [g, m] = await p.evaluate(() => { window.obs.disconnect(); return [window.glowne, window.skoki]; });
        wynik.push({ gdzie: `${kamera ? blisko ? "kamera 3×" : "kamera" : "niebo"} ${az}°/${wys}°`, g, m });
      }
      sprawdz("Gwiazdy: drżenie, brak błędów w konsoli", !p.problemy.length, p.problemy.join("; "));
    }));
    const zle = wynik.filter(w => w.g.length > 2 || w.m > 2);
    sprawdz("Gwiazdy: drżenie ręki nie przełącza gwiazdozbioru ani nie przerzuca napisów", wynik.length === 15 && !zle.length, zle.length ? zle.map(w => `${w.gdzie}: ${w.g.join(" → ")}, ${w.m} skoków`).join("; ") : `razem ${wynik.reduce((s, w) => s + w.g.length - 1, 0)} zmian i ${wynik.reduce((s, w) => s + w.m, 0)} skoków w 15 kierunkach`);
  },
  async odmowy(b) {
    const [ruch, miejsce, kompas, brak] = await Promise.all([
      strona(b, { czujniki: "denied" }), strona(b, { zgody: [] }), strona(b), strona(b)]);
    for (const p of [ruch, miejsce, kompas, brak]) await p.click("#start");
    await Promise.all([miejsce.ruch(0, 0, 1700), kompas.ruch(0, 0, 100, { kompas: false }), brak.waitForTimeout(4300)]);
    sprawdz("Komunikat: odmowa czujników", (await ruch.tekst("bladStart")).includes("Bez czujników ruchu"));
    sprawdz("Komunikat: odmowa lokalizacji, kierunek działa", (await miejsce.tekst("bladMiejsca")).includes("Bez lokalizacji") && (await miejsce.tekst("stopnie")) !== "—");
    sprawdz("Komunikat: brak kompasu", (await kompas.tekst("bladStart")).includes("nie podaje kierunku kompasu"));
    sprawdz("Komunikat: brak czujników", (await brak.tekst("bladStart")).includes("Nie dostaję danych"));
  }
};

(async () => {
  const b = await chromium.launch({
    channel: "chromium", // pełny Chromium; okrojony (headless shell) nie obsługuje kamery
    args: ["--use-fake-device-for-media-stream"],
    ...(NA_ZYWO && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {})
  });
  // Grupy z kilkoma stronami naraz idą w drugiej turze: przeciążony procesor psuł pomiary czasu w pozostałych.
  const CIEZKIE = ["sledzenieDrogi", "gwiazdyDrzenie", "iss", "tylkoWidoczne", "stukanie"], wybrane = Object.entries(TESTY).filter(([n]) => !process.env.TYLKO || n === process.env.TYLKO);
  for (const tura of [false, true])
    await Promise.all(wybrane.filter(([n]) => CIEZKIE.includes(n) === tura).map(([n, f]) => f(b).catch(e => sprawdz(n, false, e.message.split("\n")[0]))));
  await b.close();
  console.log(bledy ? `Błędów: ${bledy}` : "Wszystko w porządku");
  process.exit(bledy ? 1 : 0);
})();
