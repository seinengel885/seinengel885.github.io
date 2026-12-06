# Eingaben und Bearbeitung

## Felder nach Nutzung gestalten (Karten-Artefakt, 23.10.2026)
Raster des Nutzers für jedes Feld:
- **Muss ich nutzen** → echtes Eingabefeld (z. B. Notiz/Antwort).
- **Muss ich vielleicht mal korrigieren** → Text, der beim Antippen direkt bearbeitbar wird – siehe „Inline-Bearbeitung“ unten.
- **Muss ich nicht nutzen** → reiner Text.
- Auswahl aus festen Werten → **Chips statt Dropdowns**.
- Listen von Unterelementen (z. B. Links) → **Popover** zum Hinzufügen, Ändern, Löschen.
- Frage und zugehöriges Antwortfeld direkt beieinander, damit beides auf dem Handy gleichzeitig sichtbar ist. Fragen, Antworten und Stände als datierter **Verlauf** (wer, wann, was) statt in einem Freitextfeld vermischt; Bewertungsfeld nur aktualisieren, nicht fortschreiben (Karten-Artefakt).
- Alle gespeicherten Daten müssen über die Oberfläche erreichbar sein; keine versteckten Bereiche.

## Inline-Bearbeitung: kein Feld, nur Cursor (Karten-Artefakt, 23.10.2026)
Der Nutzer will: **keine Veränderung der Darstellung, kein sichtbares Eingabefeld, nur ein Cursor.** Nicht unterstreichen, keine Hover-Hinterlegung, kein Rahmen.
- **Erprobt:** Das Textelement selbst ist editierbar: `<span class="ed" contenteditable="plaintext-only" role="textbox" data-ph="…">`. Kein Austausch gegen `textarea` – der Feldtausch erzeugte trotz gleichem CSS einen sichtbaren Versatz (vor allem mit 16px + `scale()` gegen iOS-Zoom).
- CSS: `.ed{outline:0;white-space:pre-wrap;display:block;cursor:text}`, Platzhalter über `.ed:empty::before{content:attr(data-ph);color:var(--muted)}`.
- Speichern beim `blur` (Wert aus `innerText`, NBSP → Leerzeichen, trimmen); einzeilig: Enter = blur, Zeilenumbrüche entfernen; Esc = alten Text zurück. Listener in `focusin` anhängen, `blur` mit `{once:true}`.
- Fallback ohne `plaintext-only` (älteres Firefox): `contenteditable="true"` und beim Einfügen nur Text (`insertText`).
- Neu-Rendern sperren, solange `document.activeElement.isContentEditable` (wie bei Eingabefeldern).
- iOS-Zoom bei kleiner Schrift: auf iPhone/iPad `maximum-scale=1` an das Viewport-Meta anhängen (verhindert nur den Auto-Zoom, Pinch-Zoom bleibt). Auf echtem iPhone noch zu bestätigen.
- **Kein Fokusrahmen:** contenteditable bekommt bei jedem Fokus `:focus-visible` → ein allgemeines `:focus-visible{outline:…}` zeichnet einen Rahmen. `.ed` daraus ausnehmen und `.ed:focus,.ed:focus-visible{outline:0;box-shadow:none}` setzen.
- Gleiches gilt für das Feld zum Neu-Anlegen: siehe „Neu = Anzeige = Ändern“ in `listen-look.md`.
- Test: Bounding-Box vor und nach dem Antippen vergleichen – muss identisch sein. **Screenshot im fokussierten Zustand** prüfen (Rahmen, Hinterlegung), nicht nur vorher/nachher.

## iOS-Auto-Zoom vermeiden
- Eingabefelder immer mit `font-size:16px`. Soll es optisch kleiner wirken: per `transform:scale(...)` verkleinern und die Breite ausgleichen (ToDos):
```css
input.klein{font-size:16px!important;transform:scale(0.8438);transform-origin:left center;width:118.52%;margin-right:-18.52%}
```
(0.8438 ≈ 13.5/16; Breite = 100/0.8438.)

## Eingaben nicht durch Neu-Rendern zerstören
- Solange ein Eingabefeld in der aufgeklappten Karte den Fokus hat, kein `render()` (Snapshot-Updates merken, bei `focusout` nachholen).
- Jedes Formularelement mit stabiler `id`.

## Sonstiges
- `alert/confirm/prompt` gehen in Artefakten nicht → Bestätigung in der Seite (z. B. „Löschen…“ → „Endgültig löschen? Löschen / Abbrechen“).
- Der Nutzer will einheitliche Emojis (Noto Color Emoji) auch unter Windows (ToDos).

**PWA:** `alert/confirm/prompt` funktionieren dort technisch; als Gestaltungsregel bleibt die Bestätigung in der Seite (einheitlicher Look, kein System-Dialog). Die 16-px-Regel gilt weiter (Auto-Zoom). Die Aussage „`maximum-scale=1` verhindert nur den Auto-Zoom, Pinch-Zoom bleibt“ gilt für Safari-Tabs; in der Home-Bildschirm-App sperrt WebKit damit vermutlich auch Pinch-Zoom (Barrierefreiheit) – auf dem Gerät bestätigen. Daher in der PWA kein `maximum-scale=1`, sondern 16 px (bei Bedarf `scale()`).

## Datums- und Zeitfelder (Vorlage, 06.12.2026)
- `type="date"`/`"datetime-local"` auf dem iPhone: mit nativem Aussehen ignoriert WebKit `min-height` (Feld zu niedrig) und richtet die Breite am Inhalt aus (läuft rechts über den Rand), trotz `width:100%`.
- Lösung im Baustein `.b-feld`: `appearance:none; display:block; min-width:0; height:var(--tipp)` und `line-height` = Innenhöhe (sonst steht der Wert oben) und `::-webkit-date-and-time-value{text-align:start;line-height:inherit}`. Die Auswahl öffnet weiter nativ.
