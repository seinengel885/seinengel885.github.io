# Testen vor dem Veröffentlichen

Playwright mit Chromium ist im Arbeitsbereich vorhanden (`python3 -c "import playwright"`). Damit lassen sich Touch-Gesten realistisch simulieren – das hat beim Karten-Artefakt die Drag-&-Drop-Schleifen beendet.

## Testseite bauen
- Seite in eine lokale Datei schreiben, davor ein **Mock für `window.claude.use("db")`** einfügen (collection/doc mit `onSnapshot`, `update`, `set`, `delete` auf einem In-Memory-Array; Schreibungen in `window.__writes` mitschreiben; `window.__fire()` löst einen Snapshot aus).
- Externe Skripte sind im Sandbox-Netz nicht erreichbar → per `page.route` lokal ausliefern. SortableJS: `npm pack sortablejs@1.15.2` und `package/Sortable.min.js` nehmen. Google Fonts per Route mit leerem CSS beantworten.
- Echte Daten nur aus lokalem Export (`ArtifactData list` mit `out_dir`).

## Touch-Gesten (Handy)
```python
ctx = b.new_context(viewport={"width":390,"height":700}, has_touch=True, is_mobile=True)
cdp = ctx.new_cdp_session(pg)
T = lambda t,x=None,y=None: cdp.send("Input.dispatchTouchEvent",{"type":t,"touchPoints":[] if x is None else [{"x":x,"y":y}]})
T("touchStart",x,y); pg.wait_for_timeout(350)      # langer Druck (> delay 280)
for ...: T("touchMove",x,yy); pg.wait_for_timeout(16)
T("touchEnd")
```
- Prüfen: (1) Ziehen bleibt aktiv bis zum Loslassen (`.sortable-fallback` vorhanden), (2) Snapshot mitten im Ziehen (`__fire()`) bricht nichts ab, (3) Auto-Scroll nach unten und oben, (4) Ziel und Status in `__writes` richtig, (5) kurzer Tap öffnet, (6) Wischen schreibt nichts.
- Elemente vor dem Antippen in den sichtbaren Bereich scrollen; Koordinaten außerhalb des Viewports ergeben falsche Tests. Sticky-Kopf beachten.
- Maus-Test zusätzlich mit `mouse.down/move/up` in Schritten.

## Messfallen (ToDos, 26.10.2026)
- `pg.evaluate("window.__p = rec()")` wartet auf das Promise – die Aufzeichnung läuft dann **vor** dem Tipp ab. Immer `...; 0` anhängen.
- Positionen pro Bild in `requestAnimationFrame(() => setTimeout(lesen, 0))` lesen, nicht direkt im rAF – sonst sieht man den Stand vor eigenen rAF-Korrekturen (gemalt wird erst danach).
- Tipps auf Koordinaten außerhalb des Fensters (negatives `top`) lösen keinen Klick aus – vorher prüfen, dass das Ziel sichtbar ist.
- Ohne Login nutzt die ToDo-App `localStorage` (`todo-app-v1`) – Testdaten per `add_init_script` dort ablegen statt DB-Mock.

## Danach
- Ein Screenshot (Handy) ansehen, eine Korrekturrunde, dann veröffentlichen.
- Nicht testbar bleibt das echte iPhone (Claude-App, Homescreen) → den Nutzer bitten, einmal auszuprobieren, und das klar sagen.

**PWA:** Statt `window.claude.use("db")`-Mock läuft die Seite im Demo-Modus (`?demo`, Demo-Daten mit derselben Schnittstelle wie `quelle.js`; keine Anmeldung, nichts geht ins Netz; der Einkaufsplaner nutzt als Altbestand `shared/demo-backend.js`). Testen über `python3 -m http.server` im Vorschau-Ordner, keinen eigenen Testserver schreiben; die Vorschau trägt `<meta charset>`. Das echte iPhone-Verhalten der Home-Bildschirm-App zeigt die Vorschau nicht.
