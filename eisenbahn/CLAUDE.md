# Kleinbahn (Eisenbahnspiel)

Handyspiel im Hochformat, ohne Anmeldung und Datenbank; der Spielstand liegt im Browser (`speicher.js`).

Keine Artifact-Vorschau (Ausnahme von der Repo-Regel): getestet wird lokal und live. Warum: die Vorschau kostet Zeit und Tokens ohne Nutzen.

## Festlegungen

- Realismus: Züge wenden nie, Wagen erscheinen oder verschwinden nicht, An- und Abkuppeln nur am Zugende und nur auf Stumpfgleisen. Warum: macht die Reihenfolge der Wagen zum Kern des Spiels.
- Netz ist ein Ring mit Stumpfgleisen, eine Lok. Warum: kommt ohne Wegsuche aus; zwei Züge könnten sich nicht überholen.
- Auf der Strecke fährt der Zug nur vorwärts, geschoben wird nur beim Rangieren.
- Wagen behalten ihren Ladestand; nachgeladen wird nur am Herkunftsort, entladen anteilig bezahlt. Unter 10 % geht die Fracht bei der Abfahrt zurück.
- Am Ziel zeigt das Signal Halt, alle anderen Fahrt.
- Abstellgleise stehen in der Leiste mit dem Prellbock rechts.
- Gesteuert wird live (Ziel antippen), ohne Fahrplan.
- Ideen für später: Stellwerk, das Wagen nach Zielen sortiert; Fahrpläne; zweite Lok.
- Canvas-Farben stehen in `farben.js` statt in `tokens.css`, weil Canvas keine CSS-Variablen liest.

## Geplant (in dieser Reihenfolge)

- B: festes, vorgegebenes Gleisnetz mit Kreuzung und Wendemöglichkeit statt Ring; Orte direkt am Bahnsteig. Löst den Ring ab.
- C: Abstellgleise selbst bauen und einzeln verlängern; Güter brauchen zum Be- und Entladen einen Kran je Gleis.
