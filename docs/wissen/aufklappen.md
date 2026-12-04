# Auf-/Zuklappen: Rollen und Anker

Standard des Nutzers für **jede** Klappstelle (Abschnitt, `<details>`, aufklappbare Zeile, Auswahlliste): sie rollt, der angetippte Kopf bleibt beim Zuklappen stehen – auch unten auf der Seite und im Pop-up. Ort und Aussehen der Klappstelle nicht verändern. Erprobt in ToDos, Einkaufsplaner, Karten-Artefakt (Seite + Pop-ups, zuletzt 20.11.2026 auf dem iPhone). Referenzcode: ToDos, Abschnitte „AUF-/ZUROLLEN“, „ANKER IM POP-UP“, „NACHFEDERN UNTEN IM POP-UP“, „ANKER AUF DER HAUPTSEITE“.

## 1. Rollen
- WAAPI, **180 ms, `cubic-bezier(.4,0,.2,1)`**. Animiert werden `height` (vorher `box-sizing:border-box` und `overflow:hidden` inline setzen, danach zurück), `padding-top/bottom`, `margin-top/bottom`, `border-top/bottom-width`, `opacity` – von den berechneten Werten auf 0 bzw. umgekehrt. So schließt sich der ganze Platz ohne Ruck, auch bei mehreren Geschwister-Elementen (jedes einzeln rollen, **nicht** in einen Hilfs-Container einwickeln – sonst greifen Regeln wie `.a+.b{margin…}` nicht mehr und es springt).
- **Zuklappen:** erst rollen (`fill:'forwards'`), nach `finished` den Zustand setzen/neu zeichnen bzw. `open=false`, **danach** `animation.cancel()` – sonst blitzt der Inhalt ein Bild lang auf.
- **Aufklappen:** erst Zustand setzen/neu zeichnen, dann das neue Element von 0 aufrollen.
- Bei Neuzeichnen per `innerHTML` dreht das Dreieck nicht mit: beim Zuklappen Klasse/`aria-expanded` am alten Kopf sofort umstellen; beim Aufklappen am neuen Kopf erst „zu“ setzen, Stil lesen (`getComputedStyle(x).transform`), dann „auf“.
- `<details>`: Klick auf `summary` mit `preventDefault()` abfangen und selbst rollen; Dreieck beim Zurollen per Klasse (`details[open].shut>summary::before{transform:none}`) sofort zurückdrehen.
- Erneuter Tipp während des Zurollens bricht ab (bleibt offen). Beim Filtern/Suchen, wo alles offen bleibt, nicht animieren.
- `prefers-reduced-motion: reduce` → ohne Animation.

## 2. Anker auf der Seite
- Freiraum `#foldpad` am Seitenende (CSS `height:0`), **nur so hoch wie nötig**: `PAGE.keep` = gehaltene Position,
  `fit()`: `ende = max(0, scrollHeight − innerHeight − pad)`, `pad = max(0, keep − ende)`. So ist das Seitenende immer das
  **echte Dokumentende** und iOS federt dort selbst (natives Gummiband). Keine eigene Grenze, kein `scrollTo` im `scroll`-Handler.
- **Zuklappen** (`hold`): `keep = max(keep, scrollY)`, Freiraum **sofort** auf `100vh`, nach Ende des Rollens (300 ms; mit
  Kopf-Halten per rAF entsprechend länger, Karten-Artefakt 650 ms) `fit()`.
- **Selbst rollen** unterhalb des Inhaltsendes (Anker „Gestern“, Karte folgen, Zeile nach Drag halten): `to(y)`: `keep = max(keep, y)`, `fit()`, `scrollTo(0, y)`.
- **Hochscrollen gibt frei:** im `scroll`-Handler `scrollY < keep` → `keep = scrollY`, `fit()` – **nicht während `hold` läuft**:
  iOS kappt die Position beim Rollen kurz bzw. feuert beim Antippen Scroll-Ereignisse; das würde `keep` senken und den Freiraum zu früh abbauen.
- Ansichtswechsel: `keep` = Zielposition (0 bzw. gemerkte) und `fit()`. Pop-up offen und Seite gesperrt (`body` fixed): `scroll` ignorieren.
- **Verworfen (20.11.):** fester 100vh-Freiraum + eigene Grenze (`scrollTo(lim)` bei jedem `scroll`) + nachgebaute Feder.
  Die Grenze kämpft gegen den iOS-Schwung → starkes Hin-und-her-Zittern am Seitenende (ToDos, Einkaufsplaner).

## 3. Anker im Pop-up (Bottom-Sheet mit `max-height`, eigener Scrollbereich)
- Ist das Pop-up kürzer als `max-height`, schrumpft es von oben (Kopf rutscht runter); ist es scrollbar, wird `scrollTop`
  gekappt. Ein fester 100vh-Freiraum geht hier **nicht** – er würde jedes kurze Pop-up auf volle Höhe ziehen.
- Freiraum `.fpad` **vor** der klebenden Fußleiste, nur bei Bedarf angelegt. Höhe `H` vorab exakt messen (`scrollHeight`
  mit/ohne die rollenden Elemente per `display:none`).
- **Zuklappen: `pad += H` sofort, vor dem ersten Bild**, `scrollTop` auf den Startwert, `keep = max(keep, scrollTop)`.
  Danach **nicht Bild für Bild nachführen**: iOS meldet im ersten Bild eine falsche Verschiebung des Bezugspunkts
  (`d = −H` bei unverändertem `scrollTop`, Messzeile ToDos 20.11.) – das Nachführen hätte den Freiraum wieder abgebaut,
  der Kopf rutschte erst runter und sprang dann zurück.
- **Aufklappen:** Bild für Bild nachführen (rAF ~230 ms, Bezugspunkt = `previousElementSibling`, `pad += d`, `scrollTop`
  zurück), am Ende `pad = max(0, pad − H)`.
- Nach dem Rollen `sheetFit`: `pad = max(0, keep − (scrollHeight − pad − clientHeight))`. Hochscrollen senkt `keep` und
  kürzt den Freiraum – nicht während des Rollens. `keep` beim Öffnen eines neuen Pop-ups auf 0. Keine eigene Grenze.

## 4. Federn am Rand
Siehe `nachfedern.md`: Seite → iOS selbst; Pop-up mit `overscroll-behavior:none` → eigene Feder ohne eigene Grenze.

## 5. Test (siehe auch `testen.md`)
- Kopf-`top` jedes Bild aufzeichnen, Klappstelle **mit sichtbarem Kopf** knapp über dem Seitenende (`scrollBy(0,-70)` nach ganz unten) bzw. im Pop-up unten antippen: Spannweite < 1,5 px.
- Zwischenhöhe nach ~130 ms prüfen (rollt wirklich), Zustand danach, Doppeltipp bricht ab.
- Danach Scroll-Ereignisse nachstellen: nichts verschiebt sich; `scrollHeight − innerHeight` = gehaltene Position, nach Hochscrollen Freiraum 0.
- Chromium hat Scroll-Anker und kappt anders als iOS: im Test `*{overflow-anchor:none!important}` setzen. Falsche Messwerte von iOS (s. o.) zeigt nur das iPhone → Messzeile (`DIAG`) einbauen und den Nutzer um ein Bildschirmfoto bitten.

**PWA:** Rollen, Anker und Test gelten unverändert. Unterschied: Die Home-Bildschirm-App steckt nicht im Claude-Rahmen, daher gibt es dort keine Weitergabe von Gesten an Claudes Rahmen; Messwerte (`DIAG`) trotzdem auf dem Gerät prüfen.
