# Kierunek

Hobbystyczna aplikacja webowa na iPhone'a (Safari). Celuję telefonem w dowolnym
kierunku i widzę, jakie miasta tam leżą i jak daleko są.

## Zasady

- Hosting: GitHub Pages, repozytorium publiczne.
- Żadnych kluczy, adresów ani współrzędnych użytkownika w kodzie.
  Dotyczy też okolicy: w testach, opisach commitów i dokumentacji używaj Warszawy.
- W commitach używaj adresu `149164163+MMaciej88@users.noreply.github.com`,
  nigdy prywatnego e-maila użytkownika. Dotyczy autora i committera; w świeżym
  klonie ustaw go przez `git config user.email`.
- Dane z kamery, GPS i czujników zostają w telefonie. Wyjątki dopiero
  w etapach 4 i 5, po zgodzie użytkownika.
- CSP blokujące połączenia, bez statystyk i obcych skryptów. Jedyny wyjątek (zgoda użytkownika 27.12.2026): pobranie `iss.txt` z własnego GitHub Pages.
- Obliczenia oddzielone od wyświetlania (później drugi widok na TV).

## Publikacja

- GitHub Pages publikuje gałąź `main`, folder `/`:
  https://mmaciej88.github.io/kierunek/
- Automat `.github/workflows/iss.yml` raz dziennie dopisuje do `main` nowe `iss.txt`, więc przed przeniesieniem zmian pobierz świeży `main`.
- Po udanych testach sam przenoś zmiany do `main` (tylko fast-forward,
  bez force-push) i nie pytaj o to za każdym razem.

## Etapy

1. Kompas i miasta.
2. Kamera i filtry. (Tryb "przez Ziemię" odrzucony przez użytkownika: liczy się
   tylko odległość po powierzchni, z wizualizacją.)
3. Słońce, Księżyc, planety, gwiazdy i konstelacje, ISS.
4. Globus na TV przez WebRTC.
5. Samoloty.

Pracuj tylko nad etapem, o który prosi użytkownik.

## Stałe wymagania

- Jeden plik `index.html`, bez npm, bibliotek i zewnętrznych usług (narzędzia i testy mogą ich używać).
- Kierunek oznacza to, w co celuje tylna kamera przy telefonie trzymanym pionowo,
  od północy geograficznej. Odległość liczona po powierzchni Ziemi.
- Czytelny komunikat przy odmowie zgody lub braku czujnika.
- Test obliczeń: Warszawa-Rio to ok. 10 400 km, azymut ok. 236 stopni.

## Testy

Po każdej zmianie `index.html`, przed publikacją:

    node testy/przygotuj.js   # numer wersji i sumy CSP; bez tego strona nie ruszy
    node testy/strona.js      # strona w przeglądarce, ok. 60 s
    sh testy/repo.sh          # wersja, sekrety, adresy e-mail

Po zmianie liczby miast lub rysowania porównaj ze starą wersją: `node narzedzia/plynnosc.js`
(ok. 30 s na plik). Nowe miasta dopisuje `node narzedzia/miasta.js` (opis w pliku).

Po publikacji: `node testy/strona.js --na-zywo`. Obliczenia można też sprawdzić,
otwierając stronę z `#test`. Kompas i okna zgody sprawdza tylko prawdziwy iPhone.

## Lekcje

- Testuj na niedoskonałych danych: przechył ok. 1°, drżenie ręki, błąd i szum
  kompasu. Oba błędy znalezione przez użytkownika wynikły z idealnych symulacji.
- Po powiększeniu danych (np. liczby miast) sprawdź zachowanie na żywo od nowa.
- Po stabilizacji wyniku sprawdź dwie rzeczy: czy nie skacze i czy każdy cel da się
  wybrać z obu stron. Sam test drżenia przepuścił błąd: małe miasto blokowało duże.
- Zasada wyboru ma pasować do oczekiwań użytkownika: przy prawie równych kierunkach
  duże miasto jest ważniejsze niż ułamek stopnia.
- Przed przyspieszaniem zmierz, co jest wolne, i porównaj ze starą wersją przy spowolnionym
  procesorze. Hamowało formatowanie liczb (`toLocaleString`), a nie tylko układanie nazw.
- GeoNames miesza dzielnice z miastami i miewa błędne liczby mieszkańców. Nowe dane przejrzyj
  ręcznie: dzielnice, powtórzenia, małe miejsca z dużą liczbą.
- Zrzuty użytkownika zdradzają okolicę. Nie przepisuj z nich nazw miast do repozytorium.
- Niczego nie ukrywaj po cichu: jeśli strona coś pomija, ma to napisać, ale w zwiniętej sekcji „Jak to czytać" (`#pomoc`).
- `wskazowka` to jedno miejsce na wiele tekstów: nowy może wyprzeć inny potrzebny. Ostrzeżenie o Słońcu dwa razy schowało to, co użytkownik miał zrobić.
- Mało tekstu na ekranie (uwaga użytkownika: ściana objaśnień zabijała flow). Mapa jest zaraz pod wynikiem. Stałe objaśnienia
  tylko w `#pomoc`, a `wskazowka` tylko wtedy, gdy trzeba coś zrobić. Nową funkcję dodawaj bez akapitu na głównym ekranie.
- Podawaj użytkownikowi 2-3 konkretne rzeczy do sprawdzenia na iPhonie, z liczbą
  lub zrzutem. Pytaj o wersję ze stopki, gdy wynik nie pasuje do kodu.
- Jedna zmiana, potem test na iPhonie, dopiero potem następna.

## Bezpieczeństwo

- CSP dopuszcza tylko skrypty i style o podanych sumach oraz Trusted Types.
  Nie wracaj do 'unsafe-inline', nie używaj `innerHTML` ani atrybutów `style`/`on...`.
- Dane z `localStorage` sprawdzaj przy odczycie: adres `mmaciej88.github.io`
  dzieli pamięć ze wszystkimi stronami użytkownika.
- Etap 2: bez nagrywania i zapisu obrazu, kamera wyłączana po wyjściu ze strony.
- Etap 4: jednorazowy kod parowania, wysyłany kierunek i miasta bez pozycji.
- Etap 5: tylko mocno zaokrąglona pozycja i jeden dozwolony adres w CSP.

## Podział pracy na wątki

- Domyślnie jeden etap to jeden wątek (sesja).
- Gdy kontekst rozmowy zostanie skompresowany albo zaczyna się nowy etap,
  zaproponuj użytkownikowi nowy wątek, zamiast ciągnąć stary.
- Przed przejściem wypchnij zmiany i zaktualizuj „Stan prac" poniżej (krótko; szczegóły do `docs/historia.md`), żeby
  nowy wątek nie potrzebował historii rozmowy. Podaj też gotową pierwszą
  wiadomość do wklejenia.

## Stan prac

Etapy 1 i 2 zakończone, opublikowane i ocenione na iPhonie jako ok. Trwa etap 3 (użytkownik przesunął testy kroków 1, 2 i 4
na iPhonie na później; 5-8 też czekają; krok 3 zacznij dopiero po teście kroku 1):

1. Słońce i Księżyc na obrazie z kamery: zrobione, czeka na test na iPhonie
   (o ile kółko mija się z Księżycem lub Słońcem, czy nie skacze przy zadartym telefonie).
2. Lista „Na niebie”: kierunek, wysokość, wschód, zachód i najwyższe położenie: zrobione, czeka na test na iPhonie.
3. „Znajdź Słońce lub Księżyc”: użytkownik wrzuca ciało w kadr, strona sama znajduje jego środek (z poprawką na fazę),
   zaznacza, a użytkownik potwierdza albo stuka „Szukaj dalej”; bez ręcznego wskazywania. Na początku w środkowej części
   kadru. Ma też sama zmierzyć kąt kamery. „Celuję w Słońce” zostaje dla osób bez kamery.
4. Wszystkie planety na obrazie i liście (Uran i Neptun jako kropki), odległości, droga wybranego ciała: zrobione. Droga, jej kolory i podpowiedzi potwierdzone na iPhonie; niesprawdzone na prawdziwym niebie.
5. Jasne gwiazdy, też widok nieba bez kamery, i 6. gwiazdozbiory: zrobione, działa na iPhonie z kamerą i bez niej; niesprawdzone na prawdziwym niebie (o ile kropka mija się z gwiazdą).
7. ISS teraz (obraz, gwiazdy, lista, droga): zrobione, dane ze sposobu A (automat na GitHubie, wybór użytkownika), czeka na test na iPhonie. Szczegóły: `docs/historia.md`.
8. Widoczne przeloty ISS (lista, droga najbliższego widocznego): zrobione bez czekania na test kroku 7 (decyzja użytkownika), czeka na test.
   **Następny jest krok 3**, po teście kroku 1.

Szczegóły i uzasadnienia decyzji: `docs/historia.md` (przeczytaj, zanim zmienisz daną część).

Jak to działa (nazwy funkcji w `index.html`):

- Kompas: Safari podaje kierunek magnetyczny górnej krawędzi. Czytamy go tylko na płasko
  i w bezruchu, potem prowadzi żyroskop (`nowyKompas`). Na płasko kierunek wyznacza górna krawędź,
  w pionie kamera (`azymutCelowania`). Po powrocie z tła potrzebna jest sekunda na płasko.
- Stabilizacja: bez kamery `nowyStabilizator` (stoi do 1,5°), z kamerą `nowyCelownik` (do 0,5°).
  Nazwy na obrazie i tekst „na lewo/prawo" idą za surowym kierunkiem w każdej klatce.
- Główne miasto na żywo w stożku: `wybierzGlowne`, z prawie równych kierunków (0,3°) największe.
- Zamrożenie bierze kierunek sprzed 0,2-0,6 s, zatrzymuje obraz, zostawia wyróżnione miasto
  (`zamrozone.wybrane`) i nie zmienia trybu.
- Obraz: `rysujNaObrazie`, `ulozPodpisy`. Każde miasto ma stały wiersz dla całego koła (nazwy nie skaczą
  przy obrocie), bliższe zwykle niżej, cel ok. 6 nazw. Puste miejsca wypełniają małe miasta (`dopelnienie`).
- Niebo: `naNiebie` (azymut, wysokość z załamaniem światła), `naObrazie`, `rysujCiala`. Ciała są w `CIALA`, orbity planet w `ORBITY`. Kółko działa też
  powyżej 50°, gdzie miast nie ma. Zatrzymany obraz zatrzymuje też niebo. W testach czas stoi (`window.czas`).
- Droga ciała: `drogaNaNiebie`, `rysujDroge`, `wybraneCialo` (stuknięcie kółka albo „Pokaż drogę” na liście). Tylko dla wybranego, miasta są wtedy
  schowane; do zachodu, z godzinami, najwyższym punktem i podziałką kąta. `kiedyWidac`: godziny, gdy jest ciemno i planeta ma co najmniej 3°. Stuknięcie obrazu wraca do miast.
  Wybór ciała odmraża obraz, bo drogę śledzi się, ruszając kamerą (uwaga użytkownika). Zamrozić można potem.
- Pod obrazem zamiast miasta jest wybrane ciało, a przy gwiazdach wyróżniony gwiazdozbiór (`celNaNiebie`, `pokazWynik`); przesuwanie kierunku jest wtedy schowane.
  Droga ma kolor kółka: Słońce żółte, Księżyc niebieski, planety zielone (uwaga użytkownika: żółta droga Merkurego wyglądała na drogę Słońca).
- Gwiazdy (przycisk `#gwiazdy`): `gwiazdyNaNiebie` (raz na sekundę), `rzut`, `gwiazdozbioryWKadrze`, `wybierzGwiazdozbior`, `rysujGwiazdy`. Dane: `GWIAZDY`,
  `GWIAZDOZBIORY` z `narzedzia/gwiazdy.js`, licencja w `docs/licencje.md`. Bez kamery kadr ma `KAT_NIEBA` = 75°. „Czy jest obraz” sprawdza `jestWidok()`,
  a `strumien` znaczy tylko, że działa kamera; włączanie i wyłączanie widoku: `pokazWidok`.
- ISS: `narzedzia/iss.js` zapisuje `iss.txt`, `pobierzOrbite` go czyta, `czytajOrbite` sprawdza, `sgp4` i `iss` liczą położenie. Na obrazie odświeżana 10 razy na sekundę
  (`odswiezNiebo`), różowa. Bez danych lub po 5 dniach (`WAZNOSC_ORBITY_MS`) nie ma jej w `naNiebie`, a lista podaje powód. Testy mają własną, stałą orbitę (`ORBITA`).
- Widoczne przeloty ISS: `widocznePrzeloty` (10° i pół minuty, do końca ważności danych), w wyświetlaniu `przelotyISS` (raz na godzinę). Pod horyzontem droga i wynik
  dotyczą najbliższego widocznego przelotu, a nie dowolnego (użytkownika zmylił niewidoczny przelot 3° nad horyzontem). Część drogi bez widoczności jest kropkowana.
- „Tylko widoczne” (`tylkoWidoczne`, pomysł użytkownika): na obrazie ciała widoczne teraz (`widacTeraz`) i wybrane, na liście widoczne w ciągu doby; ukryte są wymienione pod listą.
- Lista „Na niebie”: `pokazNiebo`, godziny z `najblizszeZdarzenia` (najbliższe dwie doby), liczone raz na minutę przy otwartej liście.
- Przyciski pod obrazem i „Zamroź” działają po oderwaniu palca (`touchend`, luz 40 punktów), bo Safari gubiło stuknięcia przy celowaniu (uwaga użytkownika).
  Podpowiedź nad nimi ma mieć najwyżej dwa wiersze, inaczej uciekają spod palca. Pilnuje tego test `stukanie`.
- Mapa: `rysujMape`, `ladyWokol`; lądy od zasięgu 500 km, uchwyt na brzegu obraca linię.
- Miasta: `MIASTA` (świat od 200 tys.) i `MIASTA_LOKALNE` (Polska od 10 tys. i okolice; poniżej 200 tys.
  tylko przy zasięgu do 1000 km), razem ok. 2800. Filtr: `filtr`, `pasuje`, litery cech w szóstym polu.
  `CIEKAWOSTKI`: miejsca z opisem; `tylkoFiltr` znaczy widoczne tylko z filtrem.
- Pasek Safari zasłania dół ekranu od ok. 585 punktów.

Testy na iPhonie, które czekają na użytkownika: `docs/testy-iphone.md` (jedyna lista; odhaczaj tam i dopisuj nowe, z krokami i progiem).

## Pomysły (kolejność proponowana, do decyzji użytkownika)

1. Kalibracja na znany punkt (współrzędne); decyzja po pomiarze ze Słońcem.
2. Mapa: stuknięcie w miasto, powiększanie palcami.
3. Kolejne filtry-ciekawostki: miasta starożytne, zimowe igrzyska, antypody.
4. Filtr kontynentów (pomysł użytkownika).
5. Nagranie czujników do pliku (bez lokalizacji), wysyłane tylko przez użytkownika.
6. Ikona i praca bez internetu; wymaga dodatkowych plików.
7. Szczyty gór podpisane na obrazie z kamery (pomysł użytkownika). Podpis na prawdziwej wysokości: wysokość szczytu, odległość, krzywizna Ziemi
   i wysokość użytkownika z GPS. Bez modelu terenu nie wiadomo, czy coś szczyt zasłania;
   strona ma to napisać. Najpierw pomiar kąta kamery. Rozpoznany szczyt może też posłużyć
   do kalibracji kompasu (punkt 1).
