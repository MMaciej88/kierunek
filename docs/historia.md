# Historia prac

Pełne notatki do 26.12.2026: co potwierdzono na iPhonie i skąd wzięły się decyzje.
Skrót potrzebny na co dzień jest w `CLAUDE.md`. Tu zaglądaj, gdy zmieniasz daną część.

Etap 1 zakończony, opublikowany i sprawdzony na iPhonie użytkownika. Etap 2 w toku.

- Etap 2, krok 1: podgląd z tylnej kamery z krzyżykiem i 3× (cyfrowo, przez CSS).
  Obraz, krzyżyk i 3× potwierdzone na iPhonie; działa z CSP `media-src mediastream: blob:`.
  Wyłączanie po przejściu do innej aplikacji potwierdzone. Niesprawdzone: czy kamera
  jest równoległa do czujników. Pasek Safari zasłania dół ekranu od ok. 585 punktów.
- Przy włączonej kamerze zamrożenie uśrednia surowy kierunek, nie stabilizowany,
  bo stabilizator może stać do 1,5° obok celu. Obraz zatrzymuje się razem z nim.
- Etap 2, krok 2: mapa azymutalna (`rysujMape`, `ladyWokol`), północ u góry, brzeg to
  koniec zasięgu. Mapa widziana na iPhonie. Na prośbę użytkownika: więcej nazw i uchwyt
  na brzegu do obracania linii palcem (zamraża kierunek), potwierdzone. Po zamrożeniu cienka niebieska linia pokazuje
  kierunek telefonu (`rysujTelefon`), potwierdzona. Lądy z Natural Earth 1:110 mln
  w `LADY`; rysowane od zasięgu 500 km, bo bliżej są zbyt zgrubne.
- Etap 2, krok 3: miasta na obrazie z kamery (`rysujNaObrazie`, obliczenia `xPionu`,
  `naHoryzoncie`, `ulozPodpisy`). Na iPhonie potwierdzony zrzutem po zamrożeniu;
  stałe wiersze też potwierdzone;
  wypełnianie pustych miejsc
  ocenione jako lepsze; niesprawdzone: trafianie w horyzont. Na uwagę użytkownika (nazwy skakały
  między wierszami przy obrocie) wiersze są ustalane raz dla całego koła: bliższe niżej,
  a co się nie mieści, nie ma podpisu. Główne miasto bez wiersza stoi tuż pod środkiem.
  Na prośbę użytkownika obraz nie ma być pusty (cel ok. 6 nazw): gdzie pusto, luźniejsza
  kolejność odległości, potem małe miasta z `MIASTA_LOKALNE` także przy dużym zasięgu
  (`dopelnienie`, tylko przy włączonej kamerze, wtedy też na liście i mapie).
  Punkty stoją na linii horyzontu z czujników. Tekst „na lewo/prawo od krzyżyka" liczy się
  z tego samego kierunku co obraz (nie z `nowyCelownik`), inaczej bywał odwrotny.
  Nazwy idą za surowym kierunkiem w każdej klatce, z przechyłem i wzniesieniem telefonu.
  Główne miasto przy kamerze liczy `nowyCelownik` (odstaje najwyżej 0,5°), nie stabilizator.
  Po zamrożeniu nazwy trzymają się zatrzymanej klatki (`zamrozone.obraz`), a pomarańczowa
  kreska to zamrożony kierunek sprzed stuknięcia, więc może stać tuż obok krzyżyka.
- Kąt widzenia kamery `KAT_KAMERY` = 40° to szacunek, Safari go nie podaje. Czekamy na pomiar
  użytkownika (odłożony, potrzebne większe pomieszczenie lub dwór): lampa przy lewej, potem prawej krawędzi obrazu bez 3×, zamrozić, różnica stopni.
  Błąd kompasu przesuwa wszystkie nazwy naraz.
- Etap 2, krok 4: filtr miast (`filtr`, `pasuje`), na iPhonie oceniony jako ok.
  Rodzaj (stolice państw, stolice województw, tylko Polska, letnie igrzyska) i najmniejsza
  wielkość (przyciski i suwak) łączą się i działają wszędzie: wynik, obraz, mapa, lista.
  Rodzaj to litera w szóstym polu miasta (s, w, o). Nie jest zapamiętywany po odświeżeniu.
  197 stolic: ONZ, Watykan, Palestyna, Kosowo, Tajwan; po jednej na państwo (Boliwia: Sucre,
  RPA: Pretoria, Izrael: Jerozolima, Palestyna: Ramallah). Brakujące miasta brano z GeoNames
  przez pakiet npm `all-the-cities` (ma też wszystkie miejscowości od 1000 mieszkańców).
- Etap 2, krok 5: stuknięcie miasta na liście zamraża kierunek i ustawia linię dokładnie na nim
  (`stuknietoMiasto`; lista nie przerysowuje się pod palcem). Filtry z opisami: dawne stolice,
  zabytki, cuda natury, rekordziści (`CIEKAWOSTKI`, litery d, c, n, r; ok. 200 miejsc, opisy
  z pamięci modelu, współrzędne porównane z najbliższą miejscowością w GeoNames); nowe miejsca mają `tylkoFiltr`
  i bez filtra ich nie widać. Na uwagę użytkownika zamrożenie nie zmienia już trybu na linię
  (km w bok zamieniały dalekie wyróżnione miejsce na bliższe) i zostawia wyróżnione miasto
  (`zamrozone.wybrane`). Stuknięcie nazwy na obrazie też ustawia linię (`stuknietoObraz`).
  Sprawdzone na iPhonie: opisy i filtr cudów; zamrożenie i stukanie potwierdzone.
  Rozbudowane zabytki i cuda natury też potwierdzone.
- Etap 2, krok 6: miasta od 200 tys. na świecie i od 10 tys. w Polsce, razem ok. 2800.
  Na iPhonie ocenione jako ok (po poprawce z większym miastem); niepotwierdzone osobno: czy w bezruchu
  tekst „ok. X° na prawo” zgadza się z punktem (na jednym zrzucie różnił się o 1,5°, pewnie w ruchu). Liczby mieszkańców z GeoNames przez pakiet PyPI `geonamescache`,
  rodzaj miejsca (dzielnica czy miasto) z npm `all-the-cities`. Pominięte dzielnice i przedmieścia
  wielkich miast, co strona pisze przy filtrze. Nazwy po polsku z pamięci modelu, tam gdzie
  są w użyciu; część zapisu arabskiego, perskiego i etiopskiego nie ma potwierdzenia w GeoNames.
  Miasta z `MIASTA_LOKALNE` od 200 tys. (np. Radom, Brno) widać teraz przy każdym zasięgu.
  Główne miasto na żywo w trybie stożka (`wybierzGlowne`): z miast do 0,3° dalej od kierunku niż
  najbliższe wygrywa największe, a poprzednie zostaje do 0,6°, o ile większe go nie wyprzedza. Na uwagę
  użytkownika: wcześniej małe miasto w tym samym kierunku nie pozwalało wycelować w duże.
- Kolejność ustalona z użytkownikiem: kamera z celownikiem, mapa z użytkownikiem
  w środku, potem miasta na obrazie i filtry. Test na iPhonie po każdym kroku.
- Kalibracja na znany punkt odłożona. Lista miast odrzucona (nie widać środka
  miasta); jeśli wróci, to na wklejone współrzędne komina lub wieży. Najpierw pomiar:
  po "Kalibruj na stole" trzy razy "Celuję w Słońce". Do ok. 4° rezygnujemy,
  powyżej 5° trzy razy w tę samą stronę wracamy do pomysłu.

- Potwierdzone na iPhonie: surowy kompas zgadza się z aplikacją Kompas (ta pokazuje
  u użytkownika północ magnetyczną, stąd różnica ok. 6°), kalibracja na stole
  jest pamiętana po powrocie na stronę, przy podnoszeniu do pionu kierunek
  zmienia się o 1° (wcześniej o 10°). iPhone podaje dokładność ok. ±13°.
- Strona z CSP na sumach działa w Safari na iPhonie. Gałąź `main` ma regułę
  blokującą usunięcie i force-push, konto użytkownika ma 2FA.
- Niesprawdzone na iPhonie: "Celuję w Słońce" i błąd bezwzględny (brak punktu
  o znanym kierunku).
- Safari podaje kierunek magnetyczny górnej krawędzi telefonu. Kompas czytamy
  tylko na płasko i w bezruchu, potem prowadzi żyroskop (`nowyKompas`).
- Na płasko kierunek wyznacza górna krawędź, w pionie kamera, z płynnym
  przejściem (`azymutCelowania`). Sam azymut kamery na płasko jest bezużyteczny.
- Po powrocie z tła żyroskop startuje od zera, potrzebna jest sekunda na płasko.
- "Kalibruj na stole": 4 położenia mniej więcej co ćwierć obrotu. Usuwa własny
  błąd telefonu (pamiętany 24 h w `localStorage`), ale nie zakłócenia z otoczenia.
  "Celuję w Słońce" ustawia korektę i usuwa oba.
- Stożek, linia, zamrożenie, zasięg i pierwsze ok. 1300 miast dodane po etapie 1.
  Użytkownik używa ich na iPhonie i zgłasza uwagi na bieżąco; szczegółowego
  testu zamrożenia i suwaków nie potwierdził.
- Miasto liczymy jako jeden punkt (centrum), granic miast nie mamy. Pomijane jest
  tylko bliżej niż 3 km od centrum (8 km dla milionowych), z napisem na stronie.
- Przy ok. 1000 miast surowy kierunek zmieniał wynik od drżenia ręki. Na żywo
  stabilizuje go `nowyStabilizator` (stoi, aż ruch przekroczy 1,5°).
- Zasięg od-do (suwaki z progami) ogranicza główny wynik, listę, wykres
  i "następne miasto"; oś wykresu skaluje się do zasięgu.
- Drugi zestaw, `MIASTA_LOKALNE` (ok. 500 mniejszych miast z Polski i okolic),
  działa tylko przy zasięgu do 1000 km, żeby nie zasłaniał dalekich.
- Zamrożenie bierze kierunek sprzed 0,2-0,6 s, bo stuknięcie porusza telefonem.

## Etap 3

- Krok 1: Słońce i Księżyc na obrazie. Obliczenia porównane z biblioteką `astronomy-engine` (npm, poza repozytorium):
  lata 2026-2046, pięć miejsc, błąd Słońca do 0,01°, Księżyca do 0,07°. Niesprawdzone na iPhonie: czy kierunek zachowuje się
  dobrze przy telefonie mocno zadartym i czy kółko trafia w prawdziwe ciało. Nazwy miast pod kółkiem i jego podpisem przygasają.
- Krok 2: lista „Na niebie”, działa bez kamery. Godziny porównane z `astronomy-engine` (4 szerokości od 23° S do 60° N):
  wschody i zachody do 1 min, najwyższe położenie Księżyca do ok. 8 min. Horyzont płaski, bez budynków, co strona pisze. Bliżej biegunów błąd może być większy (niesprawdzone).
- Krok 4: Merkury, Wenus, Mars, Jowisz, Saturn z przybliżonych orbit NASA JPL (ważne 1800-2050). Błąd wobec `astronomy-engine`
  do 0,14° (lata 2026-2046), wschody i zachody do 1 min. Nazwa planety bierze pierwsze wolne miejsce wokół kółka.
  W dzień kółko jest blade, a strona pisze, że niebo jest za jasne (Słońce powyżej -6°, dla Wenus -3°; progi przybliżone).
- Na prośbę użytkownika doszły Uran i Neptun jako kropki z dopiskiem „Widać najwyżej przez lornetkę”; błąd do 0,04°.
- Droga po niebie (pomysł użytkownika): tylko dla wybranego ciała, bo kilka dróg naraz zasłoniłoby obraz. Odległości zgodne z
  `astronomy-engine` do 0,1% w sprawdzonej chwili.
- Kroki 5 i 6: gwiazdy i gwiazdozbiory. Dane z `d3-celestial` (BSD-3); danych Stellarium nie używamy, bo CC BY-SA narzuca licencję.
  772 gwiazdy: do jasności 3,5 i słabsze na liniach. Mira (zmienna) wpisana ręcznie. Nazwy polskie z pamięci modelu.
  Położenia wszystkich gwiazd porównane z `astronomy-engine` (4 miejsca, lata 2026-2046): różnica do 0,008°.
  Wyróżniony jest gwiazdozbiór o linii najbliższej krzyżyka; poprzedni zostaje, dopóki inny nie jest bliżej o więcej niż 10 punktów lub 1,5°
  (większe z nich, bo przy 3× drżenie ręki to kilkanaście punktów). Test pilnuje, że każdy da się wybrać z każdej strony.
  Napis trzyma miejsce z poprzedniej klatki, a nowy potrzebuje 4 punktów zapasu. Środek krzyżyka jest wolny od nazw gwiazdozbiorów,
  ale nie gwiazd: inaczej gwiazda dokładnie pod krzyżykiem traciła nazwę. Przełącznika „wszystkie” nie ma, bo kadr i tak ogranicza ich liczbę.
  Pod napisem na dole obrazu nazw nie ma. Powyżej 80° nie działa zamrożenie, bo kierunek poziomy nie ma tam sensu.
- Poprawki po testach użytkownika na iPhonie (27.12.2026): wybór ciała odmraża obraz; podpowiedź o stuknięciu kółka do pierwszego wyboru; Uran i Neptun
  w dzień bledną jak inne planety; pod obrazem wybrane ciało lub gwiazdozbiór zamiast miasta; droga w kolorze kółka; bez napisu „0°”;
  ostrzeżenie o Słońcu razem z tym, co trzeba zrobić. Kadr 75° bez kamery (z kamerą 40°) użytkownik postanowił zostawić.
  Pomysł bez decyzji: wybieranie pojedynczej gwiazdy stuknięciem.
- ISS, dane o orbicie (sprawdzone 26.12.2026): CelesTrak działa i pozwala na odczyt ze strony; wheretheiss.at działa, dane
  starsze o dobę; tle.ivanstanojevic.me podaje prognozę z przyszłą datą, nie używać. Sposoby: A) GitHub raz dziennie zapisuje
  dane w repozytorium (polecany), B) telefon pobiera z CelesTrak, C) wklejanie ręczne. A i B wymagają wyjątku w CSP.
- Etap 3, krok 7, ISS teraz (27.12.2026): użytkownik wybrał sposób A. `.github/workflows/iss.yml` codziennie o 2:41 UTC uruchamia `narzedzia/iss.js`
  (CelesTrak, zapasowo wheretheiss.at) i zapisuje `iss.txt`; na wszelki wypadek prosi też o odświeżenie GitHub Pages (przy pierwszym przebiegu ruszyły dwie publikacje, druga zastąpiła pierwszą). Gdy oba źródła
  zawiodą, przebieg kończy się błędem. CSP pozwala tylko na ten jeden plik; test sprawdza, że inny z tego samego adresu nie przejdzie.
  Położenie liczy SGP4 wpisany w stronę: zgodny z satellite.js do 0,001°, a godziny przelotów ze skyfield do kilkunastu sekund (różnica to załamanie światła, którego skyfield tu nie liczył).
  Granica 5 dni to szacunek, nie pomiar. Blade kółko znaczy: za jasno albo stacja w cieniu Ziemi (cień jako walec, bez półcienia).
  Lista podaje najbliższy przelot nad horyzontem, także niewidoczny; które przeloty widać gołym okiem, to krok 8. W skrócie listy nad mapą ISS celowo nie ma.
- Etap 3, krok 8, widoczne przeloty (27.12.2026): zrobiony od razu, bo użytkownik zobaczył drogę najbliższego przelotu (3° nad horyzontem, w cieniu) i uznał ją za
  zapowiedziany poranny. Widoczny znaczy: Słońce co najmniej 6° pod horyzontem, stacja oświetlona i co najmniej 10° wysoko przez pół minuty. Godziny co do 5 sekund
  zgodne z satellite.js i Słońcem z astronomy-engine w czterech miejscach na Ziemi, ale oba liczą cień jako walec, więc półcień może przesunąć prawdziwą chwilę o kilkanaście sekund.

## Etap 1: wymagania

- Jeden plik `index.html`, bez npm i bibliotek.
- Przycisk Start, zgoda na czujniki ruchu i lokalizację.
- Kierunek w stopniach i podawana przez iPhone'a dokładność kompasu.
- Kierunek oznacza to, w co celuje tylna kamera przy telefonie trzymanym
  pionowo, a nie górną krawędź telefonu.
- Uwzględniona różnica między północą magnetyczną a geograficzną
  albo wyjaśnione, czemu nie trzeba.
- Miasto najbliższe kierunkowi, odległość po powierzchni Ziemi.
  Ok. 1000 miast z GeoNames wpisanych w plik, bez Google Maps i innych usług.
- Wykres trasy po powierzchni Ziemi (do 20 000 km) w dwóch trybach: stożek
  (stopnie w bok) i linia o grubości (kilometry w bok).
- Zamrożenie kierunku i dokładne przesuwanie: suwak ±10°, kroki 0,1° i 1°,
  przejście do następnego miasta.
- Ręczna korekta kompasu, zapamiętana w telefonie.
- Czytelny komunikat przy odmowie zgody lub braku czujnika.
- Test obliczeń: Warszawa-Rio to ok. 10 400 km, azymut ok. 236 stopni.
