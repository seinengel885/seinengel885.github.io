/* Rauchwolken aus dem Schornstein. Nur Anzeige, steht nicht im Spielstand. */

/** Sekunden, die eine Wolke zu sehen ist. */
const DAUER = 1.4;
/** Sekunden zwischen zwei Wolken. */
const ABSTAND = 0.16;
/** Größter Weg je Bild; mehr ist ein Sprung (neues Spiel), keine Fahrt. */
const SPRUNG = 30;

/** @typedef {{ x: number, y: number, alter: number }} Wolke `alter` von 0 (neu) bis 1 (verzogen) */

/** Merkt sich die Wolken einer Lok. */
export function neuerRauch() {
  /** @type {{ x: number, y: number, seit: number }[]} */
  let liste = [];
  /** @type {{ x: number, y: number }|null} */
  let vorher = null;
  let letzte = -ABSTAND;
  return {
    /**
     * @param {number} zeit Bildzeit in Sekunden @param {{ x: number, y: number }} schlot Lage des Schornsteins
     * @returns {Wolke[]}
     */
    wolken(zeit, schlot) {
      const weg = vorher ? Math.hypot(schlot.x - vorher.x, schlot.y - vorher.y) : 0;
      vorher = { x: schlot.x, y: schlot.y };
      if (weg > 0.1 && weg < SPRUNG && zeit - letzte >= ABSTAND) {
        letzte = zeit;
        liste.push({ x: schlot.x, y: schlot.y, seit: zeit });
      }
      liste = liste.filter((w) => zeit - w.seit < DAUER);
      return liste.map((w) => ({ x: w.x, y: w.y, alter: (zeit - w.seit) / DAUER }));
    },
  };
}

/** @param {CanvasRenderingContext2D} c @param {Wolke[]} wolken @param {string} farbe */
export function zeichneRauch(c, wolken, farbe) {
  c.fillStyle = farbe;
  for (const w of wolken) {
    c.globalAlpha = 0.85 * (1 - w.alter);
    c.beginPath();
    c.arc(w.x + 4 * w.alter, w.y - 12 * w.alter, 2.5 + 5 * w.alter, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}
