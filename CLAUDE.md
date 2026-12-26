# Kierunek

Hobbystyczna aplikacja webowa na iPhone'a (Safari). Celuję telefonem w dowolnym
kierunku i widzę, jakie miasta tam leżą i jak daleko są.

## Zasady

- Hosting: GitHub Pages, repozytorium publiczne.
- Żadnych kluczy, adresów ani współrzędnych użytkownika w kodzie.
- W commitach używaj adresu `149164163+MMaciej88@users.noreply.github.com`,
  nigdy prywatnego e-maila użytkownika. Dotyczy autora i committera; w świeżym
  klonie ustaw go przez `git config user.email`.
- Dane z kamery, GPS i czujników zostają w telefonie. Wyjątki dopiero
  w etapach 4 i 5, po zgodzie użytkownika.
- CSP blokujące połączenia, bez statystyk i obcych skryptów.
- Obliczenia oddzielone od wyświetlania (później drugi widok na TV).

## Publikacja

- GitHub Pages publikuje gałąź `main`, folder `/`:
  https://mmaciej88.github.io/kierunek/
- Po udanych testach sam przenoś zmiany do `main` (tylko fast-forward,
  bez force-push) i nie pytaj o to za każdym razem.

## Etapy

1. Kompas i miasta.
2. Kamera, filtry i tryb "przez Ziemię".
3. Słońce, Księżyc, planety, ISS.
4. Globus na TV przez WebRTC.
5. Samoloty.

Pracuj tylko nad etapem, o który prosi użytkownik.

## Etap 1: wymagania

- Jeden plik `index.html`, bez npm i bibliotek.
- Przycisk Start, zgoda na czujniki ruchu i lokalizację.
- Kierunek w stopniach i podawana przez iPhone'a dokładność kompasu.
- Kierunek oznacza to, w co celuje tylna kamera przy telefonie trzymanym
  pionowo, a nie górną krawędź telefonu.
- Uwzględniona różnica między północą magnetyczną a geograficzną
  albo wyjaśnione, czemu nie trzeba.
- Miasto najbliższe kierunkowi, odległość po powierzchni Ziemi.
  Na start ok. 200 dużych miast.
- Wykres linii po powierzchni Ziemi (do 20 000 km) z miastami do 300 km w bok.
- Ręczna korekta kompasu, zapamiętana w telefonie.
- Czytelny komunikat przy odmowie zgody lub braku czujnika.
- Test obliczeń: Warszawa-Rio to ok. 10 400 km, azymut ok. 236 stopni.

## Testy

Otwórz stronę z `#test` na końcu adresu; wszystkie wiersze mają mieć „✓ OK".
Kompas i okna zgody da się sprawdzić tylko na prawdziwym iPhonie.

## Podział pracy na wątki

- Domyślnie jeden etap to jeden wątek (sesja).
- Gdy kontekst rozmowy zostanie skompresowany albo zaczyna się nowy etap,
  zaproponuj użytkownikowi nowy wątek, zamiast ciągnąć stary.
- Przed przejściem wypchnij zmiany i zaktualizuj „Stan prac" poniżej, żeby
  nowy wątek nie potrzebował historii rozmowy. Podaj też gotową pierwszą
  wiadomość do wklejenia.

## Stan prac

- Etap 1: opublikowany, testy `#test` przechodzą. Na iPhonie użytkownika działa
  kalibracja i celowanie, iPhone podaje ±14°.
- Zgłoszony błąd: przy podnoszeniu telefonu (krawędź na stole) kierunek rósł
  o ok. 10°. Prawdopodobna przyczyna: mały przechył na płasko mocno zmienia
  azymut kamery. Poprawione (`azymutCelowania`), czeka na potwierdzenie.
- Safari podaje kierunek magnetyczny górnej krawędzi telefonu. Kompas czytamy
  tylko na płasko i w bezruchu, potem prowadzi żyroskop (`nowyKompas`).
- "Kalibruj na stole": 4 położenia co ćwierć obrotu, usuwa własny błąd telefonu,
  ale nie zakłócenia z otoczenia. "Celuję w Słońce" usuwa oba, ustawia korektę.
  Obie metody sprawdzone tylko na udawanych danych.
- Po powrocie z tła żyroskop trzeba zerować (sekunda na płasko). Własny błąd
  kompasu ze stołu jest pamiętany 24 h w `localStorage`.
- Miasta na linii: do 300 km w bok i do 15° od kierunku.
