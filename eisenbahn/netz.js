/* Gleisnetz: Rechteck mit Kreuz. Kanten verbinden fünf Knoten; befahren wird immer in eine Richtung (`NW+`, `NW-`).
   Ein Stück ist der Kern einer Kante oder ein Verbinder an einem Knoten (`NW+>N+`). Alle Stücke sind Streckenzüge. */

export const BREITE = 340;
export const HOEHE = 540;
/** Abstand vom Knoten, ab dem der Verbinder beginnt. */
export const KNOTEN_RADIUS = 22;
const ECKE = 50;

/** @typedef {[number, number]} XY */
/** @typedef {{ p: XY[], l: number[] }} Linie Punkte und Länge bis dorthin */
/** @typedef {{ x: number, y: number, dx: number, dy: number }} Punkt Ort und Fahrtrichtung */
/** @typedef {"gerade"|"links"|"rechts"} Weg */

const KNOTEN = /** @type {Record<string, XY>} */ ({
  N: [170, 20],
  O: [310, 270],
  S: [170, 520],
  W: [30, 270],
  M: [170, 270],
});

/** @param {XY[]} p @returns {Linie} */
export function linie(p) {
  const l = [0];
  for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return { p, l };
}

/** @param {Linie} linie @returns {number} */
const ganz = ({ l }) => l[l.length - 1];

/** @param {Linie} linie @param {number} s Weg ab Anfang, an den Enden begrenzt @returns {Punkt} */
export function auf({ p, l }, s) {
  const weg = Math.max(0, Math.min(l[l.length - 1], s));
  let i = 1;
  while (i < l.length - 1 && l[i] < weg) i++;
  const [ax, ay] = p[i - 1];
  const [bx, by] = p[i];
  const stueck = l[i] - l[i - 1];
  const t = (weg - l[i - 1]) / stueck;
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, dx: (bx - ax) / stueck, dy: (by - ay) / stueck };
}

/** @param {number} cx @param {number} cy @param {number} start Startwinkel in Vierteln @returns {XY[]} */
const bogen = (cx, cy, start) =>
  Array.from({ length: 121 }, (_, i) => {
    const w = (start + i / 120) * (Math.PI / 2);
    return /** @type {XY} */ ([cx + ECKE * Math.cos(w), cy + ECKE * Math.sin(w)]);
  });

/** Kanten in Richtung `+`: außen im Uhrzeigersinn, die Arme zur Mitte hin. */
const KANTEN = /** @type {Record<string, { von: string, nach: string, punkte: XY[] }>} */ ({
  NW: { von: "W", nach: "N", punkte: [KNOTEN.W, ...bogen(80, 70, 2), KNOTEN.N] },
  NO: { von: "N", nach: "O", punkte: [KNOTEN.N, ...bogen(260, 70, 3), KNOTEN.O] },
  SO: { von: "O", nach: "S", punkte: [KNOTEN.O, ...bogen(260, 470, 0), KNOTEN.S] },
  SW: { von: "S", nach: "W", punkte: [KNOTEN.S, ...bogen(80, 470, 1), KNOTEN.W] },
  N: { von: "N", nach: "M", punkte: [KNOTEN.N, KNOTEN.M] },
  O: { von: "O", nach: "M", punkte: [KNOTEN.O, KNOTEN.M] },
  S: { von: "S", nach: "M", punkte: [KNOTEN.S, KNOTEN.M] },
  W: { von: "W", nach: "M", punkte: [KNOTEN.W, KNOTEN.M] },
});

export const KANTENNAMEN = Object.keys(KANTEN);

/** @type {Map<string, Linie>} */
const vorrat = new Map();

/** Die Kante von Knoten zu Knoten in Fahrtrichtung. @param {string} k z. B. `NW-` @returns {Linie} */
export function kante(k) {
  let l = vorrat.get(k);
  if (!l) {
    const punkte = KANTEN[k.slice(0, -1)].punkte;
    l = linie(k.endsWith("+") ? punkte : [...punkte].reverse());
    vorrat.set(k, l);
  }
  return l;
}

/** @param {string} von gerichtete Kante @param {string} nach gerichtete Kante */
export const verbinder = (von, nach) => `${von}>${nach}`;

/** Verbinder als Kurve um den Knoten. @param {string} stueck @returns {Linie} */
function kurve(stueck) {
  let l = vorrat.get(stueck);
  if (l) return l;
  const [von, nach] = stueck.split(">");
  const a = auf(kante(von), ganz(kante(von)) - KNOTEN_RADIUS);
  const b = auf(kante(nach), KNOTEN_RADIUS);
  const [kx, ky] = kante(nach).p[0];
  l = linie(
    Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      const u = 1 - t;
      return [u * u * a.x + 2 * u * t * kx + t * t * b.x, u * u * a.y + 2 * u * t * ky + t * t * b.y];
    }),
  );
  vorrat.set(stueck, l);
  return l;
}

/** Länge eines Stücks. @param {string} stueck */
export const laenge = (stueck) =>
  stueck.includes(">") ? ganz(kurve(stueck)) : ganz(kante(stueck)) - 2 * KNOTEN_RADIUS;

/** @param {string} stueck @param {number} s Weg ab Anfang des Stücks @returns {Punkt} */
export function punktAuf(stueck, s) {
  if (stueck.includes(">")) return auf(kurve(stueck), s);
  return auf(kante(stueck), KNOTEN_RADIUS + Math.max(0, Math.min(laenge(stueck), s)));
}

/**
 * Wohin es am Ende der gerichteten Kante weitergeht, aus Sicht des Zuges.
 * @param {string} k @returns {Partial<Record<Weg, string>>}
 */
export function abzweige(k) {
  const hier = k.slice(0, -1);
  const knoten = k.endsWith("+") ? KANTEN[hier].nach : KANTEN[hier].von;
  const ende = auf(kante(k), ganz(kante(k)));
  /** @type {Partial<Record<Weg, string>>} */
  const wege = {};
  for (const [name, dort] of Object.entries(KANTEN)) {
    if (name === hier || (dort.von !== knoten && dort.nach !== knoten)) continue;
    const weiter = `${name}${dort.von === knoten ? "+" : "-"}`;
    const { dx, dy } = auf(kante(weiter), 0);
    // Bildschirm: y wächst nach unten, ein positives Kreuzprodukt ist eine Rechtskurve.
    const quer = ende.dx * dy - ende.dy * dx > 0 ? "rechts" : "links";
    wege[ende.dx * dx + ende.dy * dy > 0.9 ? "gerade" : quer] = weiter;
  }
  return wege;
}
