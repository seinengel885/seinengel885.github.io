# Kleinbahn: Gleisnetz mit Kreuz, Hebel und Richtungspfeilen

**Gültig ist `eisenbahn/CLAUDE.md`:** Die Gleise verlaufen frei, das Stellpult liegt im Spielfeld; die Rechteckform unten gilt nicht mehr.

## Ziel
Das Netz wird ein hochkantes Rechteck mit einem Kreuz darin (vier Felder). Gelenkt wird mit Hebel und Pfeilen statt durch Antippen eines Ziels.

## Netz
- Knoten: N, O, S, W (Seitenmitten, Gleisdreiecke) und M (Mitte). 8 Kanten: vier Außenviertel, vier Arme.
- An den Seitenmitten: von außen geradeaus oder in den Arm; aus dem Arm nur links oder rechts. In der Mitte alle drei Richtungen.
- Ein Stück ist der Kern einer Kante oder ein Verbinder an einem Knoten (Gerade oder Kurve). Der Zug merkt sich seine gefahrenen Stücke (`spur`), so folgen die Wagen der Lok.

## Orte
- Stadt, Dorf, Säge, Forst außen; Rangierbahnhof im oberen, Zeche im unteren Arm (die langen senkrechten Arme fassen Halt und Abstellgleis).
- Jedes Abstellgleis zweigt in eine feste Richtung ab: Rangieren nur, wenn der Zug so steht. Rangierbahnhof: je ein Gleis pro Richtung. Forst gegen den Uhrzeigersinn, Stadt, Dorf, Säge im Uhrzeigersinn, Zeche von der Mitte her.
- Be- und Entladen am Bahnsteig geht in beiden Richtungen. Das Rangieren selbst bleibt wie bisher.

## Bedienung
- Leiste: Pfeil links, Hebel (Voll/Stopp), Pfeil rechts.
- Stopp: Halt am nächsten geöffneten Ort. Voll: Der Zug fährt durch.
- Ein Pfeil gilt am nächsten Knoten, an dem es in diese Richtung geht, und erlischt dann. Ohne Pfeil geradeaus.
- Wo es nicht geradeaus geht, schaltet sich beim Einfahren in den Arm von selbst „rechts“ ein.
- Das Signal zeigt Halt an dem Ort, an dem der Zug halten wird oder steht.

## Sonst
- Lohn nach Abstand der Orte, in beide Richtungen gleich.
- Alte Spielstände behalten Geld, Ausbauten und Wagen; der Zug startet am Rangierbahnhof.
- Zurücksetzen gibt es schon (Ausbau → „Neu beginnen“).

## Betrachtete Wege
- Zielwahl mit Wegsuche: verworfen, der Spieler soll den Weg selbst vorgeben.
- Ring mit Diagonalen: verworfen, gewünscht ist das Kreuz.

## Pfeilregel (gültig)
Die Pfeile gelten nur für den nächsten Knoten; eine dort nicht mögliche Richtung ist ausgegraut. Am äußeren Ende eines Arms leuchtet immer ein Pfeil (rechts, umschaltbar auf links).

## Reihenfolge (je Schritt Test zuerst)
1. Fester alter Spielstand als Test.
2. `netz.js`: Kanten, Abzweige, Stücke.
3. `fahren.js`: Hebel, Pfeile, Halt; `logik.js`, `speicher.js`, `fracht.js`.
4. Zeichnen, Leiste, Bedienelemente, e2e.
