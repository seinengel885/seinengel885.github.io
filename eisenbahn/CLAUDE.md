# Kleinbahn (Eisenbahnspiel)

Handyspiel im Hochformat, ohne Anmeldung und Datenbank; der Spielstand liegt im Browser (`speicher.js`).

## Festlegungen

- Realismus: Züge wenden nie, Wagen erscheinen oder verschwinden nicht, An- und Abkuppeln nur am Zugende und nur auf Stumpfgleisen. Warum: macht die Reihenfolge der Wagen zum Kern des Spiels.
- Netz ist ein Ring mit Stumpfgleisen, eine Lok. Warum: kommt ohne Wegsuche aus; zwei Züge könnten sich nicht überholen.
- Gesteuert wird live (Ziel antippen), ohne Fahrplan.
- Ideen für später: Stellwerk, das Wagen nach Zielen sortiert; Fahrpläne; zweite Lok.
- Canvas-Farben stehen in `farben.js` statt in `tokens.css`, weil Canvas keine CSS-Variablen liest.
