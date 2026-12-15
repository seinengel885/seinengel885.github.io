# Kleinbahn (Eisenbahnspiel)

Handyspiel im Hochformat, vor allem als App vom Home-Bildschirm (ohne Safari-Leisten; das Spielfeld ist auf diese Höhe ausgelegt), ohne Anmeldung und Datenbank; der Spielstand liegt im Browser (`speicher.js`).

## Festlegungen

- Realismus: Züge wenden nie auf der Stelle (die Richtung wechselt nur über das Kreuz), Wagen erscheinen oder verschwinden nicht, An- und Abkuppeln nur am Zugende und nur auf Stumpfgleisen. Warum: macht die Reihenfolge der Wagen zum Kern des Spiels.
- Netz ist eine Runde mit Kreuz (`netz.js`), eine Lok. An den vier Anschlüssen Gleisdreiecke, in der Mitte geht es in alle Richtungen.
- Gleise dürfen frei verlaufen, auch schräg und geschwungen; Stumpfgleise dürfen abbiegen und andere Gleise kreuzen. Warum: nur so nutzt das Netz den Handyschirm.
- Das Stellpult (Hebel oben Voll, unten Stopp, daneben die Pfeile) liegt unten rechts im Spielfeld in einer gleisfreien Ecke (`PULT`).
- Auf der Strecke fährt der Zug nur vorwärts, geschoben wird nur beim Rangieren.
- Wagen behalten ihren Ladestand; nachgeladen wird nur am Herkunftsort, entladen anteilig bezahlt. Unter 10 % geht die Fracht bei der Abfahrt zurück.
- Am nächsten Halt zeigt das Signal Halt, alle anderen Fahrt. Ein Halt, der näher liegt als der Bremsweg, wird ausgelassen.
- Orte liegen direkt an ihrem Bahnsteig. Beide Richtungen halten am selben Bahnsteig: Die Lok steht am Ende, der längste Zug (`MAX_KRAFT` = 6 Wagen) liegt ganz auf dem Bahnsteig und hinter der Weiche (`HALTE` in `welt.js`, nicht die Weichen verschieben). Das Signal steht gleich vor der Lok rechts vom Gleis. Der Bahnsteig liegt auf der dem Abstellgleis in Richtung plus gegenüberliegenden Seite (`zeichneBahnsteig`).
- Züge und Rangierfahrten beschleunigen und bremsen (`neuesTempo` in `fahren.js`); Rangieren kräftiger als Strecke.
- Die Leiste hat feste Plätze (`--eb-platz` in `app.css`): Lok und Abstellgleis zeigen alle Plätze bis zum Höchstwert (`MAX_KRAFT` = 6), nicht freigeschaltete schraffiert. Scheren und Ketten stehen nur, wo Kuppeln geht; sonst bleibt eine leere Fuge gleicher Breite. Gezeigt werden nur die Abstellgleise, die hinter dem Zug abzweigen; die Marke des nächsten Gleises zeigt Nummer und Plätze („G3 0/6“), gebaut wird mit dem Knopf daneben.
- Ein neues Abstellgleis fasst einen Wagen (`GRUND_PLAETZE`), jeder weitere Platz kostet 100 €. Gleichartige Käufe kosten immer gleich viel; teurer nur, wo ein Mehraufwand dahinter steht (Gleis 300 € wegen Weiche und Prellbock, Ortsausbau).
- Nachfrage: jede Strecke läuft für sich, mit schwankendem Abstand und zufälligem Beginn; Stadt viel, Dorf mittel, Sägewerk und Forst wenig. Je Strecke ein Lager (`max` in `STRECKEN`). Kleine Orte (Säge, Zeche) schicken Fahrgäste, aber nur eine Ladung. Der Ausbau der Orte (500/1200/2500 €) bringt mehr Nachfrage und Lager; er ist das Geld-Ziel im Spätspiel.
- Wagenfarbe hat drei Stände (`wagenFarbe` in `farben.js`): leer hell, halb (Laden oder Entladen läuft) gemischt, voll dunkel; so sieht man, wann der Zug abfahrbereit ist.
- Der Ladebalken steht nur, solange ein Wagen am Ort lädt oder entlädt (`arbeitet` in `fracht.js`).
- „Neu“ in der Kopfzeile setzt das Spiel nach Rückfrage zurück. Ältere Spielstände setzt `speicher.js` um (`stand` in `logik.js`).
- Die Leiste zeigt je ein Abstellgleis mit dem Prellbock rechts.
- Gesteuert wird mit Hebel (Stopp: Halt am nächsten Ort) und Richtungspfeilen für den nächsten Knoten, ohne Zielwahl und Wegsuche. Warum: der Spieler gibt den Weg vor.
- Abstellgleise zweigen je in eine feste Fahrtrichtung ab; Rangieren nur, wenn der Zug so steht.
- Jeder Ort hat für jede Fahrtrichtung feste Plätze für 2 Abstellgleise, der Rangierbahnhof für 3, jedes für 6 Wagen (`faecher` in `welt.js`, `stumpf` in `geometrie.js`), ohne Überschneidung; wo die Kante zu kurz ist, zweigen sie im rechten Winkel ab (`form`). Warum: Selbstbauen darf nie an fehlendem Platz scheitern. Zu Beginn haben nur Rangierbahnhof, Forst und Sägewerk ein Gleis (`gleise`); alle anderen werden gebaut.
- Zeit und Nachfrage laufen nur, solange der Zug fährt; im Bahnhof gilt das Spiel als angehalten, Laden und Rangieren laufen weiter. Eine Pause-Taste gibt es nicht, der Tempo-Knopf schaltet 1,5-fach.
- Gebaut und verlängert wird in der Leiste, während der Zug am Ort steht: Die Marke links schaltet durch die erreichbaren Gleise, am Ende steht das nächste, noch nicht gebaute Gleis; das Feld zeigt die Lage gestrichelt.
- Ideen für später: Stellwerk, das Wagen nach Zielen sortiert; Fahrpläne; zweite Lok.
- Canvas-Farben stehen in `farben.js` statt in `tokens.css`, weil Canvas keine CSS-Variablen liest.

## Hinweise für Änderungen

- Weichen: Je Ort ist `weiche(+) + weiche(-)` fast fest (Kantenlänge − 104), weil beide Züge am selben Bahnsteig halten. Darum passen nicht überall zwei gerade Gleise von 6 Wagen; wo die Kante kurz ist, nimmt `form` (Abzweig im rechten Winkel). Erst rechnen, nicht probieren.
- Neue Gleisform oder Weiche: `geometrie.test.js` (Länge, Abstand zu fremden Gleisen, Stellpult), `effekte.test.js` (Signalplatz) und `PLATZ` (Ortsbild nahe am Bahnsteig) prüfen; dazu ein Bild aller Orte mit allen Gleisen ansehen, nicht jeden Schritt einzeln.
- Tests mit vielen Punktpaaren: ein `expect` am Ende, nicht je Paar (sonst Zeitlimit in der Gesamtprüfung).
- Dateien unter Windows nicht mit Python-Textmodus schreiben (macht CRLF, Biome meldet Format); `newline=""` angeben oder die Bearbeiten-Werkzeuge nutzen.
- Im Browser zeigt der Python-Testserver alte Module aus dem Cache: Testserver mit `Cache-Control: no-store` starten.

## Verworfen

- Kräne zum Be- und Entladen: nicht gewünscht; den Fortschritt zeigt der abschmelzende Balken.
- Eigenes Abkuppel-Fenster beim Tipp auf Bahnhof oder Gleis: nicht gewünscht; der G-Knopf genügt.
