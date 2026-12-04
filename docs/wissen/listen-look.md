# Listen-Look (Vorlage: ToDos)

Standard des Nutzers für alle Listen in eigenen Artefakten (Einkauf, Woche, Aufgaben …). Neue Listen gleich so bauen, bestehende bei Gelegenheit angleichen. Grund: „zu viel Rahmen“ – jede Zeile/Karte einzeln umrandet, hohe Zeilen und Felder mit Kasten wirken unruhig (Essensplan, 26.10.2026).

## Aufbau
- **Eine Karte je Abschnitt**, nicht je Zeile: `background:var(--surface);border:1px solid var(--line);border-radius:10px;overflow:hidden`. Zeilen darin nur mit `border-top:1px solid var(--line)` getrennt (erste ohne).
- **Ausnahme:** Kartenlisten mit Inhalt je Eintrag (z. B. Tage im Wochenplan des Essensplans) bleiben **einzelne Karten** mit Abstand; „heute“ dort als farbiger Kartenrahmen (Nutzer, 26.10.). Der Listen-Look gilt für Abhak-/Eintragslisten.
- **Zeilenhöhe 38 px** (`display:flex;align-items:center;height:38px;padding:0 12px 0 10px`), Text einzeilig mit Ellipse, Nebenwert (Menge, Dauer) rechts in `--muted`.
- **Runder Haken** statt Standard-Checkbox: `appearance:none;width:20px;height:20px;border-radius:50%;border:1.8px solid var(--muted)`, angehakt gefüllt plus Häkchen per `::after` (`left:5.5px;top:2px;width:5px;height:10px;border-width:0 2px 2px 0;rotate(45deg)`).
- **Hervorhebung** (heute, Priorität) als Strich links `box-shadow:inset 3px 0 0 var(--accent)` statt Rahmen.
- Aufklappbare Zeilen (z. B. Tag im Wochenplan) öffnen ein Panel in derselben Karte mit `background:var(--bg)`; Felder darin ohne Rahmen, nur Flächenfarbe.

## Abschnitte auf-/zuklappen
- Überschrift selbst ist der Schalter (`<button class="tg" aria-expanded>`), davor `▶︎` (`"\25B6\FE0E"`, damit kein Emoji), offen um 90° gedreht. **Stil der Überschrift nicht verändern** – nur klappbar machen (Nutzer, 26.10.).
- Zustand je Gerät in `localStorage` (Schlüssel z. B. `Liste|Abschnitt`), in try/catch.
- **Rollen und Anker beim Zuklappen: immer nach `aufklappen.md`** (gilt für jede Klappstelle).
- Zugeklappter Abschnitt bleibt Ablageziel beim Ziehen (Kopf liegt im selben `.drop`-Element). Bei Bearbeiten/neuer Zeile darin automatisch offen zeigen.

## Eingaben in Zeilen
- Bearbeiten und Neu-Anlegen **in der Zeile, ohne Feldrahmen**: gleiche Höhe 38 px, `input{background:transparent;border:0;padding:0;outline:0;font-size:16px}` (16 px gegen iOS-Zoom), Menge rechtsbündig `--muted`.
- Neue Zeile mit `＋` an der Stelle des Hakens; Ergänzen-Zeile unten ebenso (Karte, `＋`, kein „Dazu“-Knopf – Enter speichert).
- **Neu = Anzeige = Ändern (deckungsgleich):** Hinzufügen-Zeile, fertige Zeile und Bearbeiten-Zustand haben dieselbe Schrift (Familie, Größe, Stärke inkl. variabler Stärke wie 370, Zeilenhöhe, Laufweite) und dieselbe Textposition; die Hinzufügen-Zeile hat dieselbe Höhe wie die fertige Zeile, das `＋` steht exakt an der Stelle des Kreises/Hakens (gleiche Breite und Abstände) – optisch tauscht nur `＋` gegen Kreis. Ist die Anzeigeschrift ≥ 16 px, Feld mit `font-size:inherit!important` statt pauschal 16 px (sonst 1 px kleiner). Kleinere Schrift: `scale()`-Trick, Innenabstände dann durch den Faktor teilen (2 px sichtbar = `2.37px` bei 0.8438). Zeilen ohne Haken (Abschnittsüberschriften): Hinzufügen-Zeile wie die Überschrift gestalten (Fläche, Text an derselben Stelle), `＋` rechts an der Stelle des ✕ (`order:2`) – bewertet besser als `＋` links mit eingerücktem Text (ToDos, 9.11.2026).
- **Test dazu:** je Zeilenart Text-x (Range bzw. `left + padding × scale`), Zeilenhöhe, vertikale Textmitte und berechnete Schrift aller drei Zustände messen und vergleichen; Screenshot leer und gefüllt untereinander mit der fertigen Zeile (ToDos, 9.11.2026).
- **Enter-Kette:** Name → Enter springt zur Menge (`enterkeyhint="next"`), Menge → Enter speichert und öffnet eine neue leere Zeile am Ende desselben Abschnitts; Enter in leerer neuer Zeile oder woanders hintippen = fertig (Getipptes wird gespeichert), Esc = abbrechen.
- Für die offene iPhone-Tastatur: nach Enter **synchron** neu zeichnen und fokussieren (Eintrag sofort lokal einfügen, Speichern danach im Hintergrund). Erst `await` und dann fokussieren schließt die Tastatur.
- Solange eine Eingabe offen ist, Snapshot-Renders zurückstellen (`pending`), Doppel-Speichern über `form.dataset.done` und `form.isConnected` verhindern.
