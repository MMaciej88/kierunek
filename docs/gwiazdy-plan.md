# Plan: gwiazdy i konstelacje (etap 3, kroki 5 i 6)

Zlecone przez użytkownika 27.12.2026, kod jeszcze nietknięty. Po wdrożeniu przenieś skrót do `historia.md` i usuń ten plik.

## Dane (sprawdzone)

- Pakiet npm `d3-celestial` 0.7.35 (`npm pack d3-celestial`, poza repozytorium), folder `data`. Licencja BSD-3 (Olaf Frohn):
  pełny tekst licencji trzeba dołączyć, np. `docs/licencje.md`, i podać źródło na stronie. Gwiazdy pochodzą z katalogu XHIP.
- Nie używać danych Stellarium: CC BY-SA 4.0 narzuca licencję.
- `stars.6.json`: współrzędne J2000 w stopniach (rektascensja -180..180), `mag`. Do jasności 3,5 jest 288 gwiazd.
- `constellations.lines.json`: 89 wpisów (Wąż w dwóch częściach, głowa i ogon), 150 łamanych, 893 punkty, ok. 757 różnych gwiazd.
  Wszystkie punkty trafiają w gwiazdy z `stars.6` poza jednym w Wielorybie (34,84; -2,98): to Mira, gwiazda zmienna.
- Polskich nazw brak: 88 gwiazdozbiorów i ok. 60 gwiazd (Syriusz, Wega, Gwiazda Polarna...) trzeba wpisać ręcznie.
- Szacunek: ok. 800 gwiazd (do 3,5 oraz te z linii) i linie jako numery gwiazd, razem ok. 17 KB.
- Dane ma generować skrypt `narzedzia/gwiazdy.js`, na wzór `miasta.js`.

## Obliczenia

- Wektory J2000, precesja (0,37° od 2000 roku), czas gwiazdowy, wschód/północ/góra, załamanie światła. Raz na sekundę; w klatce sam rzut.
- Porównać z `astronomy-engine` (npm, poza repozytorium) i z `naObrazie`.

## Wygląd (propozycja)

- Przycisk „Gwiazdy” obok kamery. Działa z kamerą (na obrazie) i bez niej (ciemne tło, szerszy kąt widzenia, bez pytania o zgodę).
- Miasta są wtedy schowane. Słońce, Księżyc, planety i droga wybranego ciała zostają.
- Wyróżniony gwiazdozbiór najbliższy krzyżyka (odległość na ekranie do linii, z zapasem ok. 10 punktów, żeby nie skakał),
  sąsiednie w kadrze blado. Przełącznik „wszystkie” pewnie zbędny, bo kadr i tak ogranicza ich liczbę.
- Podpisy: planety, wyróżniony gwiazdozbiór, sąsiednie, najjaśniejsze gwiazdy; bez zachodzenia (`zajete`, `nachodzi`).
- Przy Wielkiej i Małej Niedźwiedzicy dopisek „Wielki Wóz” i „Mały Wóz”.
- Gwiazdy jako kilka ścieżek SVG według jasności (jak miasta na mapie), a nie setki elementów.
- Bez nowych akapitów na głównym ekranie; objaśnienie w `#pomoc`.

## Pułapki w kodzie

- Wiele miejsc sprawdza `strumien` w znaczeniu „widać obraz”: `rysuj`, `wskazowka`, `przelaczZamrozenie`, `opisDrogi`, `wylaczKamere`
  (chowa też `#wizjer` i czyści `wybraneCialo`), przycisk „Pokaż drogę” (sam włącza kamerę). Bez kamery potrzebny osobny warunek.
- `ogniskowa` bierze rozmiar wideo; bez kamery trzeba podać umowny (1080 × 1920).
- `rysujNaObrazie` wymaga `obraz.videoWidth`.
- Po zmianie: `narzedzia/plynnosc.js` i test drżenia ręki dla podpisów.
