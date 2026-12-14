# Kleinbahn (Eisenbahnspiel)

Handyspiel im Hochformat, ohne Anmeldung und Datenbank; der Spielstand liegt im Browser (`speicher.js`).

## Festlegungen

- Realismus: Züge wenden nie auf der Stelle (die Richtung wechselt nur über das Kreuz), Wagen erscheinen oder verschwinden nicht, An- und Abkuppeln nur am Zugende und nur auf Stumpfgleisen. Warum: macht die Reihenfolge der Wagen zum Kern des Spiels.
- Netz ist eine Runde mit Kreuz (`netz.js`), eine Lok. An den vier Anschlüssen Gleisdreiecke, in der Mitte geht es in alle Richtungen.
- Gleise dürfen frei verlaufen, auch schräg und geschwungen; Stumpfgleise dürfen abbiegen und andere Gleise kreuzen. Warum: nur so nutzt das Netz den Handyschirm.
- Das Stellpult (Hebel oben Voll, unten Stopp, daneben die Pfeile) liegt unten rechts im Spielfeld in einer gleisfreien Ecke (`PULT`).
- Auf der Strecke fährt der Zug nur vorwärts, geschoben wird nur beim Rangieren.
- Wagen behalten ihren Ladestand; nachgeladen wird nur am Herkunftsort, entladen anteilig bezahlt. Unter 10 % geht die Fracht bei der Abfahrt zurück.
- Am nächsten Halt zeigt das Signal Halt, alle anderen Fahrt.
- Orte liegen direkt an ihrem Bahnsteig. Signale stehen in Fahrtrichtung rechts.
- Abstellgleise stehen in der Leiste mit dem Prellbock rechts.
- Gesteuert wird mit Hebel (Stopp: Halt am nächsten Ort) und Richtungspfeilen für den nächsten Knoten, ohne Zielwahl und Wegsuche. Warum: der Spieler gibt den Weg vor.
- Abstellgleise zweigen je in eine feste Fahrtrichtung ab; Rangieren nur, wenn der Zug so steht.
- Ideen für später: Stellwerk, das Wagen nach Zielen sortiert; Fahrpläne; zweite Lok.
- Canvas-Farben stehen in `farben.js` statt in `tokens.css`, weil Canvas keine CSS-Variablen liest.

## Geplant

- C: Abstellgleise selbst bauen (mit Wahl der Richtung) und einzeln verlängern; Güter brauchen zum Be- und Entladen einen Kran je Gleis.
