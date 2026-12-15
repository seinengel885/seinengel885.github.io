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
- Orte liegen direkt an ihrem Bahnsteig. Beide Richtungen halten am selben Bahnsteig: Die Lok steht am Ende, der längste Zug (`MAX_KRAFT` = 6 Wagen) liegt ganz auf dem Bahnsteig und hinter der Weiche (`HALTE` in `welt.js`, nicht die Weichen verschieben). Das Signal steht gleich vor der Lok rechts vom Gleis. Die Zeche hat nach Westen keine Abstellgleise: Die Kante ist zu kurz.
- Züge und Rangierfahrten beschleunigen und bremsen (`neuesTempo` in `fahren.js`); Rangieren kräftiger als Strecke.
- Die Leiste hat feste Plätze (`--eb-platz` in `app.css`): Lok und Abstellgleis zeigen alle Plätze bis zum Höchstwert, nicht freigeschaltete schraffiert. Gezeigt werden nur die Abstellgleise, die hinter dem Zug abzweigen; „+ Gleis“ baut in Fahrtrichtung des Zuges.
- Ein neues Abstellgleis fasst einen Wagen (`GRUND_PLAETZE`), der zweite Platz kostet 100 €, jeder weitere 100 € mehr. Warum: sonst bleibt am Ende nichts zu kaufen.
- Nachfrage: je Strecke ein Lager (`max` in `STRECKEN`). Kleine Orte (Säge, Zeche) schicken Fahrgäste, aber nur eine Ladung. Der Ausbau der Orte (500/1200/2500 €) bringt mehr Nachfrage und Lager; er ist das Geld-Ziel im Spätspiel.
- Der Ladebalken steht nur, solange ein Wagen am Ort lädt oder entlädt (`arbeitet` in `fracht.js`).
- „Neu“ in der Kopfzeile setzt das Spiel nach Rückfrage zurück. Ältere Spielstände setzt `speicher.js` um (`stand` in `logik.js`).
- Die Leiste zeigt je ein Abstellgleis mit dem Prellbock rechts.
- Gesteuert wird mit Hebel (Stopp: Halt am nächsten Ort) und Richtungspfeilen für den nächsten Knoten, ohne Zielwahl und Wegsuche. Warum: der Spieler gibt den Weg vor.
- Abstellgleise zweigen je in eine feste Fahrtrichtung ab; Rangieren nur, wenn der Zug so steht.
- Jeder Ort hat für jede Fahrtrichtung feste Plätze für 2 Abstellgleise, der Rangierbahnhof für 3 (`faecher` in `welt.js`, `stumpf` in `geometrie.js`), ohne Überschneidung. Warum: Selbstbauen darf nie an fehlendem Platz scheitern.
- Gebaut und verlängert wird in der Leiste, während der Zug am Ort steht: Die Marke links schaltet durch die erreichbaren Gleise, am Ende steht „+ Gleis“; das Feld zeigt die Lage gestrichelt. Ein neues Gleis kostet je Ort 300 € mehr als das vorige.
- Ideen für später: Stellwerk, das Wagen nach Zielen sortiert; Fahrpläne; zweite Lok.
- Canvas-Farben stehen in `farben.js` statt in `tokens.css`, weil Canvas keine CSS-Variablen liest.

## Verworfen

- Kräne zum Be- und Entladen: nicht gewünscht; den Fortschritt zeigt der abschmelzende Balken.
- Eigenes Abkuppel-Fenster beim Tipp auf Bahnhof oder Gleis: nicht gewünscht; der G-Knopf genügt.
