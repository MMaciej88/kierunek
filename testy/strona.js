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
let bledy = 0;
const sprawdz = (opis, ok, szczegoly = "") => { if (!ok) bledy++; console.log(`${ok ? "✓" : "✗ BŁĄD"} ${opis}${szczegoly ? ` (${szczegoly})` : ""}`); };
const roznica = (a, b) => ((a - b + 540) % 360 + 360) % 360 - 180;
const liczba = t => Number(t.replace(",", ".").replace("°", "").replace("−", "-"));

async function strona(b, { zgody = ["geolocation"], czujniki = "granted", hash = "" } = {}) {
  const c = await b.newContext({ viewport: { width: 375, height: 667 }, permissions: zgody, geolocation: WARSZAWA, locale: "pl-PL" });
  const p = await c.newPage();
  p.zadania = []; p.problemy = [];
  if (!NA_ZYWO) await c.route("**/*", r => r.fulfill({ contentType: "text/html", body: HTML }));
  p.on("request", r => p.zadania.push(r.url()));
  p.on("pageerror", e => p.problemy.push(e.message));
  p.on("console", m => { if (m.type() === "error") p.problemy.push(m.text()); });
  await p.addInitScript(([czujniki, zyro]) => {
    window.DeviceOrientationEvent.requestPermission = async () => czujniki;
    // obrot: prawdziwy obrót telefonu, pochylenie: 0 = płasko, 90 = pion, drzenie w stopniach
    window.ruch = async (obrot, pochylenie, ms, { drzenie = 0, kompas = true } = {}) => {
      const start = performance.now();
      for (let t = 0; t < ms; t = performance.now() - start) {
        const d = drzenie * (0.7 * Math.sin(t / 110) + 0.4 * Math.sin(t / 900) + 0.6 * (Math.random() - 0.5));
        const o = obrot + d, mag = o + zyro;
        const e = new DeviceOrientationEvent("deviceorientation", { alpha: ((720 - o) % 360), beta: pochylenie + 0.5, gamma: 0.7 });
        if (kompas) {
          e.webkitCompassHeading = (mag + 12 * Math.cos((mag - 70) * Math.PI / 180) + 2 * (Math.random() - 0.5) + 720) % 360;
          e.webkitCompassAccuracy = 14;
        }
        dispatchEvent(e);
        await new Promise(r => setTimeout(r, 16));
      }
    };
  }, [czujniki, ZYRO_DO_POLNOCY]);
  await p.goto(ADRES + hash);
  p.ruch = (...a) => p.evaluate(a => window.ruch(...a), a);
  p.tekst = id => p.locator("#" + id).innerText();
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
    sprawdz("Brak żądań sieciowych poza stroną", p.zadania.every(u => u.startsWith(ADRES)), `${p.zadania.length}`);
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
    await p.click("#nastepne");
    sprawdz("Następne miasto leży dokładnie na linii", (await p.tekst("obok")).includes("dokładnie na linii"), await p.tekst("miasto"));
    await p.locator("#do").fill("3");
    sprawdz("Zasięg ogranicza główny wynik", /^\d+ km$/.test(await p.tekst("odleglosc")) ? parseInt(await p.tekst("odleglosc")) <= 250 : (await p.tekst("miasto")) === "Brak miast", `${await p.tekst("miasto")} ${await p.tekst("odleglosc")}`);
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
    sprawdz("Kamera: brak żądań i błędów", p.zadania.every(u => u.startsWith(ADRES) || u.startsWith("blob:")) && !p.problemy.length, p.problemy.join("; "));

    const odmowa = await strona(b);
    await odmowa.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("", "NotAllowedError"); }; });
    await odmowa.click("#start"); await odmowa.ruch(0, 0, 1700); await odmowa.click("#kamera");
    sprawdz("Komunikat: odmowa kamery, kierunek działa", (await odmowa.tekst("stanKamery")).includes("Nie ma zgody") && (await odmowa.tekst("stopnie")) !== "—");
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
    await p.locator("#opisMapy").scrollIntoViewIfNeeded();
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
    sprawdz("Mapa: przy małym zasięgu mówi, że nie ma lądów", await p.locator("#mapa .lad").count() === 0 && (await p.tekst("opisMapy")).includes("Lądów nie rysuję"));
    sprawdz("Mapa: szerokość i konsola", await p.evaluate(() => document.documentElement.scrollWidth) <= 375 && !p.problemy.length, p.problemy.join("; "));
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
  await Promise.all(Object.entries(TESTY).filter(([n]) => !process.env.TYLKO || n === process.env.TYLKO).map(([n, f]) => f(b).catch(e => sprawdz(n, false, e.message.split("\n")[0]))));
  await b.close();
  console.log(bledy ? `Błędów: ${bledy}` : "Wszystko w porządku");
  process.exit(bledy ? 1 : 0);
})();
