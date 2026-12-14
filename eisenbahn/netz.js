/* Gleisnetz: eine Runde mit Kreuz, frei geführt. Kanten verbinden fünf Knoten; befahren wird immer in eine Richtung
   (`NW+`, `NW-`). Ein Stück ist der Kern einer Kante oder ein Verbinder an einem Knoten (`NW+>N+`), alle Streckenzüge. */

export const BREITE = 400;
export const HOEHE = 540;
/** Ecke unten rechts, die frei von Gleisen bleibt: Dort liegt das Stellpult. */
export const PULT = { x: 222, y: 402 };
/** Abstand vom Knoten, ab dem der Verbinder beginnt. */
export const KNOTEN_RADIUS = 22;
/** So weit vor einer Ecke beginnt ihre Rundung. */
const ECKE = 50;

/** @typedef {[number, number]} XY */
/** @typedef {{ p: XY[], l: number[] }} Linie Punkte und Länge bis dorthin */
/** @typedef {{ x: number, y: number, dx: number, dy: number }} Punkt Ort und Fahrtrichtung */
/** @typedef {"gerade"|"links"|"rechts"} Weg */

const KNOTEN = /** @type {Record<string, XY>} */ ({
  N: [220, 20],
  O: [370, 270],
  S: [130, 510],
  W: [30, 270],
  M: [250, 270],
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

/** Zug von Punkt zu Punkt mit gerundeten Ecken. @param {XY[]} ecken @returns {XY[]} */
function rund(ecken) {
  /** @type {XY[]} */
  const punkte = [ecken[0]];
  for (let i = 1; i < ecken.length - 1; i++) {
    const e = ecken[i];
    /** Beginn der Rundung auf der Geraden zum Nachbarn; zwei Ecken teilen sich ihre Gerade. @param {number} j */
    const zu = (j) => {
      const [x, y] = ecken[j];
      const lang = Math.hypot(x - e[0], y - e[1]);
      // Am Knoten bleibt die Kante so weit gerade, wie der Verbinder reicht.
      const frei = j > 0 && j < ecken.length - 1 ? lang / 2 : lang - KNOTEN_RADIUS;
      const teil = Math.min(ECKE, frei) / lang;
      return [e[0] + (x - e[0]) * teil, e[1] + (y - e[1]) * teil];
    };
    const [a, b] = [zu(i - 1), zu(i + 1)];
    for (let k = 0; k <= 120; k++) {
      const t = k / 120;
      const u = 1 - t;
      punkte.push([u * u * a[0] + 2 * u * t * e[0] + t * t * b[0], u * u * a[1] + 2 * u * t * e[1] + t * t * b[1]]);
    }
  }
  punkte.push(ecken[ecken.length - 1]);
  // Treffen sich zwei Rundungen, entsteht ein Punkt doppelt; ohne Länge hätte er keine Richtung.
  return punkte.filter(([x, y], i) => i === 0 || Math.hypot(x - punkte[i - 1][0], y - punkte[i - 1][1]) > 1e-6);
}

/**
 * Kanten in Richtung `+`: außen im Uhrzeigersinn, die Arme zur Mitte hin. `ecken` sind die Punkte zwischen den Knoten.
 * @type {Record<string, { von: string, nach: string, punkte: XY[] }>}
 */
const KANTEN = Object.fromEntries(
  /** @type {[string, string, string, XY[]][]} */ ([
    ["NW", "W", "N", [[30, 20]]],
    ["NO", "N", "O", [[370, 20]]],
    [
      "SO",
      "O",
      "S",
      [
        [370, 370],
        [212, 370],
        [190, 510],
      ],
    ],
    ["SW", "S", "W", [[30, 510]]],
    ["N", "N", "M", []],
    ["O", "O", "M", []],
    [
      "S",
      "S",
      "M",
      [
        [130, 420],
        [250, 340],
      ],
    ],
    ["W", "W", "M", []],
  ]).map(([name, von, nach, ecken]) => [name, { von, nach, punkte: rund([KNOTEN[von], ...ecken, KNOTEN[nach]]) }]),
);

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
    wege[ende.dx * dx + ende.dy * dy > 0.7 ? "gerade" : quer] = weiter;
  }
  return wege;
}
