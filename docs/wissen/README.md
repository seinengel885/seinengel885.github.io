# Wissen: Erfahrungswissen für Oberflächen

Erprobte Regeln aus echten Schleifen (Drag & Drop, iPhone-Viewport/Popover, Eingabefelder auf iOS, Datenbank, Testen im Headless-Browser). Gilt für Claude-Artefakte und – mit den „**PWA:**“-Hinweisen – für die eigene App auf dem Home-Bildschirm. Es ergänzt die Plattform-Skills (artifact-design, artifact-capabilities), ersetzt sie nicht. Vor Arbeit an der Oberfläche zuerst `grundregeln.md`, dann nur die passenden Bausteine lesen.

| Datei | Laden, wenn … |
|---|---|
| `grundregeln.md` | immer, vor jeder Oberflächenarbeit |
| `listen-look.md` | eine Liste gebaut oder umgestaltet wird (Abschnitte, Zeilen, Haken, Eingaben in Zeilen, Auf-/Zuklappen-Optik) – Standard-Look wie ToDos, wenig Rahmen |
| `aufklappen.md` | etwas auf-/zuklappt (Abschnitt, `<details>`, aufklappbare Zeile, Auswahlliste) – immer Rollen + Anker (Seite und Pop-up); auch zum Nachrüsten bestehender Klappstellen |
| `nachfedern.md` | es am Rand federn soll: wann iOS selbst federt (Seite) und wann eine eigene Feder nötig ist (Pop-up mit `overscroll-behavior:none`) |
| `drag-drop.md` | Listen umsortiert oder Elemente zwischen Gruppen verschoben werden (SortableJS oder Eigenbau; Maus und Touch) – Look wie in den ToDos: Eintrag live am neuen Platz, keine Zielrahmen |
| `ios-viewport.md` | etwas am Bildschirmrand klebt: Popover, Bottom-Sheet, Toast, Kopf-/Fußleiste (immer volle Breite abdecken), Tastatur – auch Felder im Seitenfluss und Freiraum am Seitenende |
| `eingabe-ios.md` | Eingabefelder, Chips, bearbeitbare Texte, Formular-Layout |
| `artifact-db.md` | die `db`-Capability genutzt wird (Daten speichern, Claude liest/schreibt) bzw. Datenmuster der eigenen App |
| `push-ios.md` | Web-Push / Mitteilungen auf dem iPhone (Home-Bildschirm-App, Erlaubnis, Service Worker) |
| `testen.md` | vor jeder Veröffentlichung einer interaktiven Änderung |

## Pflege
- Nach einem gelösten Problem eine kurze, erprobte Regel im passenden Baustein ergänzen (Datum + App in Klammern). Neues Thema: neuer Baustein + Zeile in der Tabelle.
- Nur Erprobtes aufnehmen, keine Vorrats-Ideen; Veraltetes löschen.
- Öffentliches Repo: keine Namen, Orte, Gewohnheiten, Links; Beispiele mit „Probe-Person“ / „der Nutzer“.
