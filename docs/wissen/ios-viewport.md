# iPhone-Viewport, Popover, Tastatur

## Gemessene Umgebungen (iPhone, Okt. 2026, gemeinsam getestet)
- Claude-App (Artefakt-Vollansicht): schwebender, durchsichtiger Claude-Header wird als `env(safe-area-inset-top)` gemeldet (113 pt), unten 34 pt; Seite randlos, innerHeight 852.
- Artefakt im Chat: safe-area-inset-top 70 pt (= Header-Unterkante), unten 34 pt, innerHeight 793.
- Homescreen-Web-App (claude.ai) und Chrome: Header ist feste Leiste außerhalb der Seite, Safe-Area 0/0.
- Werte kommen verzögert (beim Laden 0 und kleinere Höhe, nach < 1 s korrekt) → `env()` direkt im CSS nutzen, nie einmalig per JS beim Start auslesen.
- Messpunkte im Seitenfluss oder `position:fixed` liefern überall 0 und taugen nicht.

## Homescreen-Fehler
- Homescreen meldet innerHeight 812 statt sichtbarer 753 → unterste 59 pt liegen unter dem Bildschirmrand.
- Absicherung: wenn keine Safe-Area, Hochformat, iPhone und `screen.height − innerHeight < 89` → Reserve unten `--hb = 99 − Differenz` px (99 = Statusleiste + Claude-Leiste) für Popover, Seitenende, Toasts. Beim Öffnen eines Popovers neu berechnen.

## Bewährtes Popover / Bottom-Sheet (ToDos, Karten-Artefakt)
- `bottom: var(--hb,0px)`; `max-height: calc(100% − env(safe-area-inset-top) − 8px − var(--hb,0px))`; keine pauschalen Puffer, kein `100vh`.
- Aktionsleiste (Abbrechen/Löschen links, Fertig rechts) als **sticky Fußleiste unten**, Innenabstand unten `max(10px, env(safe-area-inset-bottom))`. Buttons oben wurden verworfen (Claudes Header verdeckt sie).
- Tastatur: `visualViewport` → `kb = innerHeight − vv.height − vv.offsetTop`; ab 60 pt das Popover um `kb` anheben (`resize` und `scroll` von visualViewport beobachten).

## Tastatur bei Feldern im Seitenfluss (Einkaufsplaner, 1.11.2026, auf dem iPhone geprüft)
- Ein Feld im normalen Seitenfluss rollt **iOS selbst** über die Tastatur, nicht selbst rollen. iOS setzt das Feld dabei
  etwa **in die Mitte** der freien Fläche über der Tastatur, nicht knapp darüber. Das ist gewollt und bleibt so (Nutzer);
  beim Bearbeiten bleiben so auch Logos/Optionen unter der Zeile sichtbar.
- **Eigene Scrollgrenzen** gibt es auf der Seite nicht mehr (siehe `aufklappen.md`, 20.11.). Wo doch eine Grenze gerechnet wird, mit `visualViewport.height`, nie mit `innerHeight`:
  `innerHeight` schrumpft auf dem iPhone mit offener Tastatur nicht, die Grenze liegt dann eine Tastaturhöhe zu tief und
  holt das Feld hinter die Tastatur zurück (Fehlerbild: Feld hinter der schwebenden Leiste mit Pfeilen/Haken).
- Wird ein Text erst beim Antippen zum Feld (neu gezeichnet + `focus()`), normales `focus()` ohne `preventScroll`:
  mit `preventScroll` rollt iOS gar nicht, das Feld bleibt unter der Tastatur.
- Kein Hilfsskript, das nach iOS noch einmal rollt (Tastaturhöhe schätzen, Abstand für die Leiste): rollt doppelt und zu
  weit. Erst die eigene Ursache suchen (z. B. die eigene Scrollgrenze).
- Die Chat-Vorschau (Artefakt in der Claude-App) rollt anders als die Home-Bildschirm-App; Tastaturverhalten nur dort beurteilen.
- Hintergrund-Klick schließt, Esc schließt.

## Diagnose, die funktioniert hat
- Temporäre Messzeile direkt im echten Popover (env-Werte, innerHeight, visualViewport, Rects, clientHeight/scrollHeight/scrollTop) und Screenshots je Umgebung vom Nutzer.

## Klebende Kopfleiste über volle Breite (Standard, 25.10.2026, Karten-Artefakt + Essensplan)
- Problem: Sticky-Header sitzt in der Inhaltsspalte (`.wrap` mit max-width/Rand). Ragt Inhalt beim Scrollen über die Spalte hinaus, scheint er links/rechts neben dem Header durch.
- Lösung für **jede** klebende Leiste (Header, Unterkopf, Sprungleiste):
  `box-shadow:0 0 0 100vmax var(--bg); clip-path:inset(0 -100vmax);`
  Der Schatten färbt die Ränder bis zum Fensterrand in Hintergrundfarbe, `clip-path` begrenzt ihn auf die Höhe der Leiste. Kein Layout-Versatz, keine horizontale Scrollleiste (anders als `margin-inline:calc(50% - 50vw)` mit `100vw`, das unter Windows wegen der Scrollleiste überläuft). Dunkelmodus läuft über `var(--bg)` mit.
- Test: breites rotes Element (`margin-inline:-200px`) einfügen, scrollen, Pixel am linken/rechten Rand auf Höhe des Headers prüfen.

**PWA:** In der eigenen App (Home-Bildschirm, `shared/`-Gerüst) gibt es keinen Claude-Header und keine Artefakt-Rahmen: Die Homescreen-Werte oben (Safe-Area 0/0, `--hb = 99 − Differenz`, 99 = Statusleiste + Claude-Leiste) wurden in Claudes Home-Bildschirm-App mit eigener Leiste gemessen und gelten für die PWA nicht. Eigene Apps setzen `viewport-fit=cover` und rechnen mit `env(safe-area-inset-top)` (auf Notch-iPhones > 0); die Kopfbereich-Abdeckung bleibt nötig. Reserve und Werte auf dem Gerät messen. Die Chat-Vorschau (Artefakt) zeigt Tastatur und Safe-Area anders als die installierte App – dafür Bildschirmfotos aus Playwright bzw. vom Gerät.

## Scrollen und Tastatur auf dem iPhone
- Während einer Berührung führt Safari `scrollBy` doppelt aus; Position mit `scrollTo(0, Zielwert)` setzen. Safari kennt keinen Scroll-Anker (Chrome schon) – Tests in Chromium täuschen hier, ggf. Messzeile in der Vorschau.
- Eigene Scrollgrenzen (z. B. Nachfedern) rechnen mit `visualViewport.height`, nicht mit `innerHeight` (bleibt bei offener Tastatur gleich).
