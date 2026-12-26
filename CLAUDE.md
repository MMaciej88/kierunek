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
- CSP blokujące połączenia, bez statystyk i obcych skryptów.
- Obliczenia oddzielone od wyświetlania (później drugi widok na TV).

## Publikacja

- GitHub Pages publikuje gałąź `main`, folder `/`:
  https://mmaciej88.github.io/kierunek/
- Po udanych testach sam przenoś zmiany do `main` (tylko fast-forward,
  bez force-push) i nie pytaj o to za każdym razem.

## Etapy

1. Kompas i miasta.
2. Kamera i filtry. (Tryb "przez Ziemię" odrzucony przez użytkownika: liczy się
   tylko odległość po powierzchni, z wizualizacją.)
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
  Ok. 1000 miast z GeoNames wpisanych w plik, bez Google Maps i innych usług.
- Wykres trasy po powierzchni Ziemi (do 20 000 km) w dwóch trybach: stożek
  (stopnie w bok) i linia o grubości (kilometry w bok).
- Zamrożenie kierunku i dokładne przesuwanie: suwak ±10°, kroki 0,1° i 1°,
  przejście do następnego miasta.
- Ręczna korekta kompasu, zapamiętana w telefonie.
- Czytelny komunikat przy odmowie zgody lub braku czujnika.
- Test obliczeń: Warszawa-Rio to ok. 10 400 km, azymut ok. 236 stopni.

## Testy

Po każdej zmianie `index.html`, przed publikacją:

    node testy/przygotuj.js   # numer wersji i sumy CSP; bez tego strona nie ruszy
    node testy/strona.js      # strona w przeglądarce, ok. 20 s
    sh testy/repo.sh          # wersja, sekrety, adresy e-mail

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
- Niczego nie ukrywaj po cichu: jeśli strona coś pomija, ma to napisać.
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
- Przed przejściem wypchnij zmiany i zaktualizuj „Stan prac" poniżej, żeby
  nowy wątek nie potrzebował historii rozmowy. Podaj też gotową pierwszą
  wiadomość do wklejenia.

## Stan prac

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
