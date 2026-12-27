// Pomiar płynności i skakania głównego miasta. Uruchom po zmianie liczby miast lub rysowania
// i porównaj ze starą wersją. Trwa ok. 20 s na plik; pliki idą po kolei, żeby się nie spowalniały.
//   node narzedzia/plynnosc.js                 bieżący index.html
//   git show origin/main:index.html > /tmp/stary.html && node narzedzia/plynnosc.js /tmp/stary.html index.html
// Procesor jest spowolniony 4x, więc liczby służą do porównań, a nie mówią, jak jest na iPhonie.
"use strict";
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const PLIKI = process.argv.length > 2 ? process.argv.slice(2) : [path.join(__dirname, "..", "index.html")];
const WARSZAWA = { latitude: 52.23, longitude: 21.01 };

const opis = l => {
  if (!l.length) return "brak";
  const s = [...l].sort((a, b) => a - b);
  return `mediana ${s[s.length >> 1].toFixed(1)}, 95% do ${s[Math.floor(s.length * 0.95)].toFixed(1)}, najdłużej ${s.at(-1).toFixed(0)} ms`;
};

async function czasy(b, html) {
  const c = await b.newContext({ viewport: { width: 375, height: 667 }, permissions: ["geolocation", "camera"], geolocation: WARSZAWA, locale: "pl-PL" });
  const p = await c.newPage();
  await c.route("**/*", r => r.fulfill({ contentType: "text/html", body: html }));
  await p.addInitScript(() => {
    DeviceOrientationEvent.requestPermission = async () => "granted";
    const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
    md.getUserMedia = w => { delete w.video.facingMode; return gum(w); };
    window.klatki = []; window.rysowania = [];
    const mierz = (f, l) => (...a) => { const t = performance.now(); f(...a); window[l].push(performance.now() - t); };
    const raf = requestAnimationFrame.bind(window), si = setInterval.bind(window);
    window.requestAnimationFrame = f => raf(mierz(f, "klatki"));
    window.setInterval = (f, ms) => si(mierz(f, "rysowania"), ms);
    window.ruch = async (od, doStopni, pochylenie, ms) => {
      const start = performance.now();
      for (let t = 0; t < ms; t = performance.now() - start) {
        const o = od + (doStopni - od) * t / ms + 0.3 * Math.sin(t / 110);
        const e = new DeviceOrientationEvent("deviceorientation", { alpha: (720 - o) % 360, beta: pochylenie + 0.5, gamma: 0.7 });
        e.webkitCompassHeading = (o + 760) % 360; e.webkitCompassAccuracy = 14;
        dispatchEvent(e);
        await new Promise(r => setTimeout(r, 16));
      }
    };
  });
  await p.goto("http://localhost/");
  await (await c.newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const ruch = async (nazwa, ...a) => {
    await p.evaluate(a => window.ruch(...a), a);
    const [k, r] = await p.evaluate(() => { const w = [window.klatki, window.rysowania]; window.klatki = []; window.rysowania = []; return w; });
    console.log(`  ${nazwa}\n    klatka obrazu: ${opis(k)}\n    rysowanie co 100 ms: ${opis(r)}`);
  };
  await p.click("#start"); await ruch("start", 140, 140, 0, 2500);
  await ruch("obrót bez kamery", 140, 185, 90, 2500);
  await p.click("#kamera"); await ruch("włączenie kamery", 180, 180, 90, 2500);
  await ruch("obrót z kamerą", 180, 270, 90, 3000);
  await p.locator("#do").fill("5"); await ruch("zasięg 1000 km", 180, 260, 90, 3000);
  if (await p.locator("#gwiazdy").count()) {
    await p.click("#gwiazdy"); await p.evaluate(a => window.ruch(...a), [180, 180, 125, 500]); await p.evaluate(() => { window.klatki = []; window.rysowania = []; });
    await ruch("gwiazdy z kamerą", 180, 260, 125, 3000);
    await p.click("#kamera"); await ruch("gwiazdy bez kamery", 180, 260, 125, 3000);
  }
  await c.close();
}

/** Jak często zmienia się główne miasto, gdy ręka drży o 0,6° (60 kierunków po 5 s). */
async function skakanie(b, html) {
  const p = await b.newPage();
  // Obliczenia muszą być widoczne z zewnątrz, a zmieniony skrypt nie pasuje do sum w CSP.
  const otwarte = html.replace("const Obliczenia = (", "const Obliczenia = window.O = (").replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, "");
  await p.route("**/*", r => r.fulfill({ contentType: "text/html", body: otwarte }));
  await p.goto("http://localhost/");
  const w = await p.evaluate(() => {
    const O = window.O, wszystkie = O.miastaZMiejsca({ lat: 52.23, lon: 21.01 }), wyniki = [];
    for (const doKm of [20000, 1000]) for (const kamera of [false, true]) {
      const miasta = O.wZasiegu(wszystkie, 0, doKm);
      let zmiany = 0;
      for (let k = 0; k < 360; k += 6) {
        const s = O.nowyStabilizator(), c = O.nowyCelownik();
        let ostatnie = [], poprzednie = null;
        for (let t = 0; t < 6000; t += 100) {
          const x = O.norm360(k + 0.6 * (0.7 * Math.sin(t / 110 + k) + 0.4 * Math.sin(t / 900 + k) + 0.6 * (Math.random() - 0.5)));
          ostatnie = [...ostatnie.slice(-4), x];
          const kierunek = kamera ? c.dodaj(O.sredniKierunek(ostatnie)) : s.dodaj(x, t);
          if (t < 1000) continue;
          const wybor = O.wybierzMiasta(miasta, kierunek, "stozek", 5), m = O.wybierzGlowne ? O.wybierzGlowne(wybor, poprzednie) : wybor.glowne;
          if (poprzednie !== null && m.nr !== poprzednie) zmiany++;
          poprzednie = m.nr;
        }
      }
      wyniki.push(`do ${doKm} km, ${kamera ? "z kamerą" : "bez kamery"}: ${(zmiany / 60).toFixed(2)} zmian na 5 s (${miasta.length} miast)`);
    }
    return wyniki;
  });
  console.log("  skakanie głównego miasta przy drżeniu ręki\n    " + w.join("\n    "));
  await p.close();
}

(async () => {
  const b = await chromium.launch({ channel: "chromium", args: ["--use-fake-device-for-media-stream"] });
  for (const plik of PLIKI) {
    const html = fs.readFileSync(plik, "utf8");
    console.log(`${plik} (${Math.round(html.length / 1024)} kB)`);
    await czasy(b, html);
    await skakanie(b, html);
  }
  await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
