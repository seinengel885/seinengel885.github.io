/* Zeichnet Orte: Gebäude, Namensschild und wartende Fracht. */
import { LAND, WARENFARBE } from "./farben.js";
import { groesse } from "./fracht.js";
import { innen } from "./geometrie.js";
import { offen } from "./logik.js";
import { ORTE, ortNummer, weiche } from "./welt.js";

/** @typedef {CanvasRenderingContext2D} Stift */
/** @typedef {import("./welt.js").Spiel} Spiel */

/** Mitte der Ortsbebauung (für Zeichnen und Antippen). @param {string} ort */
export const ortsmitte = (ort) => innen(weiche(ort) - 24, ort === "rangier" ? 88 : 72);

/** @param {Stift} c @param {number} x @param {number} y @param {number} b @param {number} h @param {string} farbe */
function kasten(c, x, y, b, h, farbe) {
  c.fillStyle = farbe;
  c.fillRect(x, y, b, h);
}

/** @param {Stift} c @param {number[][]} ecken @param {string} farbe */
function vieleck(c, ecken, farbe) {
  c.fillStyle = farbe;
  c.beginPath();
  for (const [x, y] of ecken) c.lineTo(x, y);
  c.closePath();
  c.fill();
}

/** @param {Stift} c @param {number} x @param {number} y */
function haus(c, x, y) {
  kasten(c, x - 6, y - 4, 12, 9, LAND.wand);
  vieleck(
    c,
    [
      [x - 8, y - 4],
      [x, y - 11],
      [x + 8, y - 4],
    ],
    LAND.dach,
  );
}

/** @param {Stift} c @param {number} x @param {number} y */
function tanne(c, x, y) {
  vieleck(
    c,
    [
      [x - 7, y + 5],
      [x, y - 11],
      [x + 7, y + 5],
    ],
    LAND.baum,
  );
}

const STELLEN = [
  [-16, 0],
  [2, -3],
  [20, 1],
  [-7, -14],
  [12, -15],
  [-26, -12],
];

/** @type {Record<string, (c: Stift, x: number, y: number, g: number) => void>} */
const BILD = {
  stadt: (c, x, y, g) => {
    kasten(c, x + 24, y - 24, 10, 29, LAND.wand);
    vieleck(
      c,
      [
        [x + 22, y - 24],
        [x + 29, y - 35],
        [x + 36, y - 24],
      ],
      LAND.dach,
    );
    for (const [dx, dy] of STELLEN.slice(0, g + 2)) haus(c, x + dx, y + dy);
  },
  dorf: (c, x, y, g) => {
    kasten(c, x + 16, y - 9, 24, 16, LAND.acker);
    for (const [dx, dy] of STELLEN.slice(0, g)) haus(c, x + dx - 6, y + dy);
  },
  forst: (c, x, y, g) => {
    for (const [dx, dy] of STELLEN.slice(0, g + 2)) tanne(c, x + dx, y + dy);
  },
  saege: (c, x, y, g) => {
    haus(c, x - 8, y);
    haus(c, x + 5, y);
    for (let i = 0; i < g + 1; i++) kasten(c, x + 16, y + 3 - i * 4, 18, 3, LAND.holz);
  },
  zeche: (c, x, y) => {
    vieleck(
      c,
      [
        [x - 30, y + 5],
        [x - 16, y - 10],
        [x - 2, y + 5],
      ],
      LAND.stein,
    );
    c.strokeStyle = LAND.lokDach;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + 2, y + 5);
    c.lineTo(x + 12, y - 20);
    c.lineTo(x + 22, y + 5);
    c.moveTo(x + 6, y - 5);
    c.lineTo(x + 18, y - 5);
    c.stroke();
    haus(c, x + 30, y);
  },
  rangier: (c, x, y) => {
    kasten(c, x - 18, y - 8, 36, 13, LAND.wand);
    kasten(c, x - 20, y - 12, 40, 5, LAND.stein);
    kasten(c, x - 6, y - 3, 12, 8, LAND.lokDach);
  },
};

/** Schild mit Text, wahlweise mit Warenpunkt davor. @param {Stift} c @param {string} text @param {number} x @param {number} y @param {string} [punktfarbe] */
function schild(c, text, x, y, punktfarbe) {
  const rand = punktfarbe ? 11 : 0;
  const breite = c.measureText(text).width + rand + 8;
  c.fillStyle = LAND.schild;
  c.beginPath();
  c.roundRect(x - breite / 2, y - 7, breite, 14, 7);
  c.fill();
  if (punktfarbe) kasten(c, x - breite / 2 + 5, y - 3.5, 7, 7, punktfarbe);
  c.fillStyle = LAND.tinte;
  c.fillText(text, x + rand / 2, y + 0.5);
}

/** @param {Stift} c @param {Spiel} z */
export function zeichneOrte(c, z) {
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (const ort of ORTE) {
    const { x, y } = ortsmitte(ort.id);
    c.globalAlpha = offen(z, ort.id) ? 1 : 0.35;
    BILD[ort.id](c, x, y - 4, groesse(z, ort.id));
    c.font = "bold 11px system-ui, sans-serif";
    schild(c, ort.name, x, y + 13);
    c.font = "10px system-ui, sans-serif";
    /** @type {Map<string, { ware: import("./welt.js").Ware, nach: string, n: number }>} */
    const wartend = new Map();
    for (const f of z.warten.filter((w) => w.von === ort.id)) {
      const k = `${f.ware}${f.nach}`;
      wartend.set(k, { ware: f.ware, nach: f.nach, n: (wartend.get(k)?.n ?? 0) + 1 });
    }
    [...wartend.values()].forEach((w, i) => {
      schild(c, `${w.n} → ${ORTE[ortNummer(w.nach)].kurz}`, x, y + 28 + i * 15, WARENFARBE[w.ware].voll);
    });
  }
  c.globalAlpha = 1;
}
