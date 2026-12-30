# Javiz

1.9.0 · Finał feature/wizualizacje-przeplywow, commity lokalne. EXE, ZIP 198 plików SHA-256 OK, 4 PNG build/1.9.0. Javiz - wizualizacje.lnk → EXE + kino-orbita. Stare skróty bez zmian. build -Test -Package, npm test na EXE, 194 starty × 3, 153 pary, flows 86 OK. Model statyczny. Próbki czyste.

Edge · wszystkie 3 widoki × 80 cn, 97 dalet, 13 fixture OK. 151 porównań, maks. 3820 kroków. Bufor listy kroków, zmiana startu w aktywnym widoku. Wersja 1.9.0.

Regresja · test/scene-projects.mjs dla lokalnych projektów i triggerów. Dalej pakiet 1.9.0, skrót dla Kina.

1+4 · Maszyna domyślna. Edge test/scenes.mjs OK, Kino 200/402/404, role, kroki, źródła, kilka usług. Dalej regresja wszystkich startów, ergonomia i paczka.

1+4 · comparison.js → alternatywy, powiązanie liczbowego wyniku z warunkiem adaptera. assembly.js → rzut obrotowy. machine.js → poziomy i porównanie. Dalej CSS, Edge, testy próbek.

1+4 · HTTP 402/404/410 OK. Propagacja tylko jawny status lub wybrany błąd. Inne wyjątki domyślne mogą wynikać z jednej iteracji. Edge scenes, flows 52+34 OK.

1+4 · FlowPlan odczytuje jawny status wyjątku. scenarios.run propaguje przerwanie synchroniczne i źródło. Dalej regresja, wybór rozgałęzienia, scena 3D.

2 · Miasto gotowe. Edge test/scenes.mjs OK, A/B Kino, test/fixtures/services. Dalej 1+4 i wyjątki.

3 · Zespół gotowy. Java -Test, Edge test/scenes.mjs OK. Skrót lokalny Javiz - wizualizacje.lnk → Javiz.cmd kino-orbita. Dalej 2 Miasto.

2026-12-30 · feature/wizualizacje-przeplywow od dev 2afe236. „javiz 2” → build/1.8.0/Wizualizacje.html. Kolejno 3 Zespół, 2 Miasto, 1+4 Maszyna 3D z dwiema ścieżkami. Start z Przepływu. Każdy etap → test, commit, podgląd.

Analiza · journeyView + scenarios.run + patternIndex. Guard KasaBiletowa L63 → przywrocStan + throw L65. Brak propagacji do HTTP → poprawić w 1+4.

2026-12-29 · Start. katalog javiz pusty, brak Git. Serena aktywna. JDK 25, Node 24, PowerShell 7.
Cel — lokalny eksplorator Java/Spring Boot 3/4, wyłącznie odczyt. Wybór folderu → indeks AST → graf → źródła.
Próba — <katalog projektu cn-mediaconnector>, 1245 plików Java przed filtrami. Bez zmian w projekcie wejściowym.
Następne — indeks, nawigacja, testy, CHANGES.html.

Etap 1 · Analyzer, Spring, Model gotowe. javac OK. Inspect na cn-mediaconnector — Boot 4.2.0, 1244 pliki, 1367 typów, 17 843 relacje, 0 ostrzeżeń. Następne — lokalny serwer, UI, testy.

Etap 2 · Main.java — serwer 127.0.0.1, token sesji, snapshot, dialog Windows + Swing. order-service — demo Boot 3.4.3, 10 typów. npm run assets — lokalne fonty i ikony. Dalej UI.

Etap 3 · UI w web/. Graf + minimapa, historia, katalog Spring, wzorce, hierarchia, architektura, przepływ, źródła, Ctrl K. Edge — widoki 1536×960, 1280×720 działają; poprawić nakładanie minimapy i klik przewodu. Dalej testy i wydanie.

Etap 4 · Edge OK na demo + cn-mediaconnector. Windows — zastąpiono PowerShell programem FolderPicker.cs (IFileDialog). Test paczki, wybór cn-mediaconnector przez okno Windows → HTTP 200, 1244/1367/17843. Przed finałem uporządkować build, testy regresji, CHANGES.html.

Finał · 2026-12-29. build\Javiz\Javiz.exe + runtime, build\Javiz-Windows-x64.zip, build\Javiz.png. Skrót Javiz - cn-mediaconnector.lnk przetestowany — Brave otworzył projekt. Git przykładu czysty. CHANGES.html gotowy.
Regresja — .\build.ps1 -Test -Package, npm ci, $env:JAVIZ_EXE='.\build\Javiz\Javiz.exe'; node test/browser.mjs '<katalog projektu cn-mediaconnector>'. Edge OK. Kolejne paczki build\<czas>\Javiz. Pliki robocze i prototypy w out/ poza wydaniem.
Granice — statyczny javac, typy/importy/liczba argumentów, bez pełnego wiązania, refleksji i danych wykonania. Wzorce heurystyczne. Testy domyślnie ukryte. Własne pliki analizatora src/javiz, interfejs web, selektor tools/FolderPicker.cs.

2026-12-29 · v1.1 start. Cel — mapa mikroserwisów + graf całego wywołania od endpointu przez granice usług. Stan v1.0 działa, zachować proces. Dalej diagnostyka protokołów na danych wejściowych, indeks, widok, testy, wydanie.

v1.1 · SystemIndex + RemoteCalls, konfiguracja YAML/properties, kontrakty kontrolerów, HTTP i kanały zdarzeń. Test cn-mediaconnector — 6 usług, 52 endpointy, 2 kierunki asset ↔ config. 8 nierozstrzygniętych klientów HTTP. Następne — graf, wybór endpointu, testy.

v1.1 · System + network.js gotowe. Cały graf bez limitu głębokości, warianty interfejsów, filtr tras, skoki do źródeł. Edge cn-mediaconnector obie strony HTTP OK (test/system.mjs). Dalej testy wielu przeskoków, pętli, komunikatów i wersja Windows.

v1.1 · Wydanie build\1.1.0\Javiz\Javiz.exe. Testy pakietu — AnalyzerTest, browser.mjs (regresja + 4 usługi, cykl HTTP/Kafka, trasa niejednoznaczna), system.mjs (52 endpointy, 7 z przejściem). CHANGES.html zaktualizowany. Dalej ZIP i skrót.

v1.1 finał · build\1.1.0\Javiz-Windows-x64.zip zweryfikowany; System.png, Trace.png obok. Skrót w katalogu głównym wskazuje v1.1, uruchomiony z cn-mediaconnector. Git przykładu czysty. v1.0 zachowana (aktywna). Regresja pakietu — $env:JAVIZ_EXE="$PWD\build\1.1.0\Javiz\Javiz.exe"; node test/browser.mjs <katalog>; node test/system.mjs <katalog>. Statycznie 2 kierunki HTTP asset ↔ config, 8 celów nieustalonych. Bez śledzenia runtime.

2026-12-29 · v1.2 start. Cel — od endpointu przez uporządkowaną logikę biznesową do odpowiedzi. Domyślna ścieżka sukcesu, zachować dostęp do grafu i źródeł. Dalej analiza AST, diagram, testy, wydanie.

v1.2 · FlowPlan.java + powiązanie wystąpień w Analyzer. Kolejność obliczeń, warunki, pętle, try/finally, odpowiedź, opisy JavaDoc i OpenAPI. build.ps1 -Test OK. cn-mediaconnector 1679 metod produkcyjnych. Dalej interpreter scenariusza + UI.

1.2.0 UI gotowy. web/scenario.js interpretuje program, web/journey.js rysuje pionowy przebieg, web/system.js i app.js podpinają nawigację. Start cn-mediaconnector GET /api/v1/locators/layers, 11 kroków biznesowych. Do weryfikacji warianty, statusy, regresje, pakiet.

v1.2 · status map(...).orElseGet(...) rozróżnia HTTP 200/204. Edge dev 52/52 przepływy + grafy OK. Sprawdzone zmiany cache, powrotu HTTP, reset, kod. Demo i test 5 usług OK. Dalej reguły iteracji, test kolejności instrukcji, pakiet.

v1.2 · dodane reguły iteracji, żądanie z trasą, nagłówki przed HTTP, testy kolejności, statusów, @Async i finally. build.ps1 -Test -Package OK. EXE build\1.2.0\Javiz\Javiz.exe — test/system.mjs + test/browser.mjs Edge OK. 52 endpointy, 6 usług, GET locators/layers 12 kroków, 6 reguł. Dalej CHANGES, ZIP, skrót.

v1.2 finał · CHANGES.html OK (6 odsyłaczy, 5 sekcji TTS). ZIP build\1.2.0\Javiz-Windows-x64.zip zweryfikowany, obok Journey.png, Response.png, Variants.png, Rules.png. Skrót Javiz - cn-mediaconnector.lnk → 1.2.0, uruchomiony. Starsze wydania zachowane. Git przykładu czysty. Analiza statyczna, wybory heurystyczne, jedna iteracja, limit 1800 wejść/100 poziomów. 8 nieustalonych celów HTTP w całym przykładzie. Testy jak v1.1 z JAVIZ_EXE wersji 1.2.0.

Publikacja · pusty origin wojciesh/javiz. Najpierw v1.2 main, potem dev — warunki, rozwijane gałęzie, okno wyboru folderu, DPI. Skróty lokalne poza repo.

dev od b80adf9, main potwierdzony na GitHub. Cel — gałęzie lokalne, ścieżka sukcesu, okno wyboru folderu nad przeglądarką + PerMonitorV2. Testy przed push dev.

dev · FolderPicker.cs — właściciel aktywna karta Javiz, awaryjnie własne okno TopMost. Manifest Common Controls 6 + PerMonitorV2. build.ps1 i Javiz.cmd. Test out/check-picker.mjs aktywne Edge, foreground i PMv2 true, 120 DPI, anulowanie OK. Dalej gałęzie.

dev · AST zachowuje guard, catch, switch, throw i zwroty, instrukcje bez wywołań. scenario.js wyznacza zakres gałęzi, preview liczy alternatywę z kopią wyborów. build.ps1 -Test OK. Dalej UI i testy.

dev · UI z rozgałęzieniami, zagnieżdżone podglądy, wybór w Wariantach. Edge dev 52/52 diagramy + grafy OK. Demo z walidacją i darmowym zamówieniem. Ostatnie poprawki switch, orElseThrow, zwijanie. Dalej testy pakietu, CHANGES, commit i push.

v1.3.0 finał · build.ps1 -Test -Package, Edge browser.mjs i system.mjs z JAVIZ_EXE OK. Demo + 5 usług + cn-mediaconnector 52/52. Okno Windows Edge na wierzchu, PMv2, 125%, anulowanie OK. CHANGES.html 5 sekcji, 2 odsyłacze OK. Lokalny skrót → build\1.3.0\Javiz\Javiz.exe. ZIP i Branches.png w build\1.3.0 poza Git. Git projektu wejściowego czysty. Gałęzie statyczne, brak symulacji danych. Baza main b80adf9, zmiany na dev.

2026-12-29 · v1.4 dev od df6f5f6. Cel — oryginalna pisownia nazw, kształty bloków, widok wzorców od ról do źródeł. Testy order-service, cn-mediaconnector i daletAssetIndexer. Osobne commity.

v1.4 · Pisownia identyfikatorów, ośmiokąt warunków, kształty kart. Edge demo + 5 usług OK, test innerText i clip-path. daletAssetIndexer — 2284 pliki, 2385 typów, 45356 relacji, 0 błędów składni. Dalej model ról wzorców.

v1.4 · web/patterns.js — patternIndex(project, tests), 9 wzorców, 3 role na schemat, źródła przypisań. Analyzer rozpoznaje typ publishEvent. Testy build.ps1 -Test, node test/pattern-model.mjs OK. Indeksy bez testów 5 / 111 / 86 sugestii. Dalej diagram i zoom.

v1.4 · web/pattern-view.js + patterns.css. Diagram SVG, boczny filtr, suwak/kółko, 4 skale, podgląd kodu, wybór implementacji. Katalog przez pList. Edge demo + browser.mjs cn-mediaconnector OK. Sprawdzone 1536 i 1280 daletAssetIndexer. Dalej test pełnego zestawu i wydanie.

v1.4.0 finał · testy pakietu EXE w Edge OK. Wzorce bez testów 86 daletAssetIndexer + 111 cn-mediaconnector; test/patterns.mjs <katalog> [drugi katalog]. 52 przepływy i grafy OK. AssetMapper L67 sprawdzony. CHANGES.html 6 sekcji, 2 odsyłacze OK. ZIP i podglądy lokalne w build\1.4.0. Oba skróty → v1.4.0. Oba repo wejściowe czyste. Dopasowanie operacji po nazwie, rozróżnienie przeciążeń do sprawdzenia w kodzie.

2026-12-30 · v1.5 dev od 68424d3. Cele — katalog wykrytych + schematy brakujących, menu, historia projektów, uproszczony przebieg z ikonami, integracje, usunąć Graf z przepływu. Testy oba projekty + demo. Osobne commity.

v1.5 · Wzorce drugie, przegląd 10 rodzajów, niewykryte tylko Schemat. Suwak i wheel usunięte. Edge browser.mjs demo + 5 usług OK, patterns.mjs 86 + 111 OK. Dalej historia projektów.

v1.5 · Historia 8 katalogów, menu projektu + ikona. Pamięć trwała przy GUI lub JAVIZ_HOME, headless bez zapisu domyślnie. Test recent.mjs OK, 422 celowe. Windows java.exe uszkadza część polskich znaków w argumentach CLI, historia UTF-8 OK.

v1.5 · Graf endpointu usunięty z UI + network.trace. System i zależności zostają. Edge demo, 5 usług, system.mjs 52 endpointy w obu trybach OK. Dalej integracje i skrót biznesowy.

v1.5 · technology.js, lista integracji z nawigacją i etykiety kroków, FlowPlan zna typy zmiennych i Redis. build -Test, Edge demo + 5 usług + 197 diagramów, Consul/Redis/ES → kod OK. Dalej projekcja kroków biznesowych.

v1.5 · businessPath upraszcza sekwencje i decyzje, znaczniki z podglądem i źródłami, niezależne warianty. Scope wywołań wg methodEnd. FlowPlan execute odróżnia Executor. build -Test i Edge flows.mjs wszystkie 52 + 34 endpointy, 290/3489 i 211/11051 kroków. Bez pustych ścieżek, końce HTTP zgodne. Dalej dopracować przykłady schematów i pakiet.

v1.5 · 10 schematów z przykładami, testy izolują JAVIZ_HOME. Także --headless zapisuje historię. EXE build\1.5.0\Javiz\Javiz.exe OK, npm test + browser, patterns, system, flows dla obu próbek OK. Historia w profilu działa w obie strony. Dalej ZIP i skróty.

v1.5.0 finał · build\1.5.0\Javiz-Windows-x64.zip zweryfikowany (185 wpisów), podglądy obok. Oba skróty → 1.5.0, argumenty zachowane. CHANGES.html 6 sekcji, 2 linki OK. Próbki bez zmian. Zakres statyczny, integracje i ścieżka sukcesu heurystyczne. dev 8eb1229 na origin, main bez zmian.

v1.6 · start dev 7e29300. Refactoring.Guru katalog 22 (5+7+10). Javiz obsługuje 6 + 4 dodatkowe. Dodać 16 detektorów AST, dowody ról, diagramy i przykłady, testy pozytywne i negatywne, regresja obu projektów.

v1.6 · 5 kreacyjnych. PatternFacts skan AST, DesignPatterns po rozwiązaniu typów, Finding.roles → źródła. Test PatternTest i build -Test OK. Dalej strukturalne.

v1.6 · 12/22, wszystkie strukturalne, PatternTest + browser demo i 5 usług OK. Dalej behawioralne.

v1.6 · 22/22 w test/fixtures/patterns. 26 wystąpień demonstracyjnych. PatternTest, Edge patterns.mjs OK, 114 indeksator + 110 konektor. Dalej grupy, weryfikacja ról i paczka.

v1.6 · Filtry 5+7+10+4, kanoniczna nazwa Factory Method. Edge design-patterns.mjs 26 diagramów x 3 role → kod OK. Dalej dodatkowe odmiany wzorców i regresja.

v1.6 · 9 dodatkowych implementacji w test/fixtures/pattern-variants, javac 21 + build -Test i nawigacja 78 ról OK. Dalej katalog przykładowy i paczka.

v1.6.0 finał · menu projektu → Przykłady 22 wzorców, pattern-catalog (3 pliki Java). Uzasadnienie → źródło. Nazwy i kolejność Refactoring.Guru 22/22. EXE testy npm, browser, patterns 114+110, system i flows 34+52 OK. Bez testów 6 rodzajów klasycznych konektor, 8 indeksator. Statyczne heurystyki. ZIP build\1.6.0 zweryfikowany (188 wpisów), podglądy obok, skróty zaktualizowane, CHANGES 6 sekcji i 2 linki OK. Próbki bez zmian.

v1.7 · dev od 46bf1fc. Cele — dashboard Przepływu HTTP i automaty, analiza harmonogramów i wątków, tematyczne demo z wyborem w dialogu, audyt detektorów na obu próbkach i poziom pewności. Commity etapami.

1.7 · Launches + program.triggers, 12 wejść w test/fixtures/tasks. build -Test OK. Wstępnie 28+93 poza HTTP. Dalej panel i scenariusze.

1.7 · panel Przepływ, system i flows OK, Edge starts OK, 52+28 i 34+93. Dalej demo, audyt, paczka.

1.7 · kino-orbita, 26/26, Maven OK, HTTP 200/402/409/400 OK. FolderPicker demo SetFolder + WM_COMMAND IDOK zwraca prawidłowy katalog. AddPlace zależne od powłoki. Dalej audyt (Basket fałszywy Observer), pewność i paczka.

1.7 · audyt 110→66, 114→54. Przypadki test/fixtures/audit. Java, npm + patterns na obu OK. Uwaga dodatkowa — nazwy własne *Executor generują fałszywe zadania, zawęzić. Dalej pewność.

1.7 · poprawka synchronicznych Executorów. Edge 28 + 63 poza HTTP, 86 HTTP OK. Dalej pewność i paczka.

1.7 · oznaczenia, filtr i uzasadnienia pewności. Test cinema + model OK. Dalej wersja 1.7.0 i testy paczki.

1.7 · build -Test -Package OK. EXE desktop i diagramy 120, Kino Orbita 87 przejść do kodu, wybór systemowy IDOK, system, flows OK. Domknąć starts, ZIP, CHANGES i push.

1.7.0 finał · EXE Edge npm, patterns 66 i 54, system, browser, flows 86, starts 91 + 13 fixture OK. build\1.7.0 ZIP 196 wpisów, oba skróty zaktualizowane, podglądy obok. CHANGES 6 sekcji, 2 linki OK. Obie próbki czyste. Statyczne heurystyki, bez gwarancji kompletności.

1.7.1 · spolszczenie kino-orbita. Zachować 26 wzorców i testy HTTP.

1.7.1 · 57 typów PL, reguły wzorców PL, Maven + HTTP 200/402/409/400 OK. Indeks 26/26, 29 diagramów, role kompletne.

1.7.1 finał · test Java, npm, flows kino, 87 przejść do kodu OK. ZIP 196 wpisów, skróty zaktualizowane. CHANGES 6 sekcji, 2 linki OK.

1.8 · dev 2daf138. Konfiguracja — integracje, profile, pliki, użycia w Javie, maskowanie. Po testach propozycje wizualizacji, wybór użytkownika przed wdrożeniem.

1.8 · wznowienie „javiz - start”. Stan tylko handoff. Plan — wspólny parser YAML/properties, Consul KV z repo, .env, Compose, wiązania AST, UI i regresja obu projektów. Commity dev. Bez nowej wizualizacji przed wyborem.

1.8 · Indeks gotowy, build -Test OK. cn 42 pliki/1206 wpisów, dalet 7/281 bez testów. SnakeYAML 2.5 lokalnie, SHA-256 w build.ps1. Dalej UI i testy Edge.

1.8 · Zakładka Konfiguracja gotowa. Edge fixture + cn + dalet OK, 640–1536 px. Karty, moduły, profile, źródła, porównanie, kod. Dalej paczka 1.8.0, regresja, skróty, ZIP.

1.8 · Finał 1.8.0. EXE/ZIP build/1.8.0, 198 plików zgodnych SHA-256, skróty zaktualizowane. Java PS 5.1/7, npm test na EXE, configuration, system, flows 86, starts 91 + 13, patterns 120 OK. CHANGES 7 sekcji/3 linki. Próbki czyste. Wybór użytkownika przed wdrożeniem — build/1.8.0/Wizualizacje.html (1 maszyna, 2 miasto, 3 zespół, 4 dwa losy, 5 paszport, 6 awaria).
