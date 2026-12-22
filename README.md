# CAD by Paker / CAD by Paker — otworzy każdy rysunek techniczny

[English](README.en.md)

Przeglądarka rysunków technicznych 2D z rodziny Paker. Otwiera wiele formatów w jednym programie – także kilka plików naraz jako nałożone warstwy.

| Format | Rozszerzenia | Co działa |
|---|---|---|
| DXF (tekstowy) | `.dxf` | LINE, CIRCLE, ARC, ELLIPSE, LWPOLYLINE/POLYLINE (z łukami), SPLINE (przybliżona), SOLID, TEXT/MTEXT, INSERT i bloki (skala, obrót, tablice), wymiary (przez bloki), warstwy i kolory ACI |
| Gerber RS-274X | `.gbr` `.gtl` `.gbl` `.gts` `.gto` `.gko` i inne | ścieżki, flasze (C/R/O/P), makra apertur (podstawowe prymitywy), łuki G02/G03, regiony G36/G37 |
| Excellon | `.drl` `.xln` `.exc` | otwory, rowki (G85), metryczne i calowe |
| HPGL | `.plt` `.hpgl` `.hgl` | ruch pióra, okręgi, łuki, wiele piór jako warstwy |
| SVG | `.svg` | rysowany jako obraz (skrypty nie są uruchamiane) |
| DWG | `.dwg` | tylko rozpoznanie wersji – zapisz plik jako DXF |

## Ograniczenia (uczciwie)
- Brak odczytu DWG, binarnego DXF, kreskowań (HATCH), obrazów, brył 3D i linii wiodących.
- Gerber: polaryzacja „clear”, step & repeat i bloki apertur są pomijane; Excellon z nietypowym formatem liczb może wymagać sprawdzenia.
- Kolory ACI są przybliżone. Widok jest 2D (rzut na płaszczyznę XY).
- Program nie jest przeznaczony do pomiarów wiążących – sprawdzaj wymiary w oprogramowaniu źródłowym.

## Obsługa
Kółko lub szczypanie – przybliżanie; przeciąganie – przesuwanie; dwuklik lub `F` – dopasowanie; `M` – pomiar (kliknij dwa punkty); `Esc` – koniec pomiaru.

## Prywatność
Pliki są czytane lokalnie i nigdzie nie wysyłane.

## Uruchomienie
- Komputer: `cd desktop && npm install && npm run sync && npm start`
- Strona: `./sync.sh` i otwórz `web/index.html`
- Android: `./sync.sh && cd android && gradle assembleDebug` (JDK 17 + Android SDK)
- Testy: `node tests/test.js`

## Wydanie
Wypchnij tag `vX.Y.Z` — workflow `Release` zbuduje instalator Windows (`CAD-Windows.exe`), AppImage i APK.

Licencja: GPL v3.
