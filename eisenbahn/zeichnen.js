/* Zeichnet das Spielfeld: Wiese, Gleise, Orte und Fahrzeuge. */
import { LAND, WARENFARBE } from "./farben.js";
import { BREITE, fahrzeug, HOEHE, innen, punkt } from "./geometrie.js";
import { zeichneOrte } from "./landschaft.js";
import { offen } from "./logik.js";
import { HALT, ORTE, prellbock, RING, WAGEN_LAENGE, WAREN, weiche } from "./welt.js";

/** @typedef {CanvasRenderingContext2D} Stift */
/** @typedef {import("./welt.js").Spiel} Spiel */
/** @typedef {import("./geometrie.js").Punkt} Punkt */

/** @param {Stift} c @param {Punkt[]} punkte */
function gleis(c, punkte) {
  c.beginPath();
  for (const p of punkte) c.lineTo(p.x, p.y);
  c.strokeStyle = LAND.schotter;
  c.lineWidth = 8;
  c.stroke();
  c.strokeStyle = LAND.schiene;
  c.lineWidth = 5;
  c.setLineDash([1.5, 3.5]);
  c.stroke();
  c.setLineDash([]);
  c.lineWidth = 1;
  c.stroke();
}

/** @param {Stift} c @param {Spiel} z */
function gleise(c, z) {
  gleis(
    c,
    Array.from({ length: RING / 4 + 1 }, (_, i) => punkt(i * 4)),
  );
  for (const ort of ORTE) {
    if (!offen(z, ort.id)) continue;
    const ende = prellbock(z, ort.id) - 9;
    for (let g = 0; g < ort.gleise; g++) {
      const punkte = [];
      for (let u = 0; u > ende; u -= 3) punkte.push(fahrzeug(ort.id, u, g));
      punkte.push(fahrzeug(ort.id, ende, g));
      gleis(c, punkte);
      mitLage(c, fahrzeug(ort.id, ende, g), () => {
        c.fillStyle = LAND.lok;
        c.fillRect(-2, -6, 4, 12);
      });
    }
    // Bahnsteig außen neben dem Halt.
    c.strokeStyle = LAND.bahnsteig;
    c.lineWidth = 6;
    c.beginPath();
    for (let u = 30; u <= HALT + 8; u += 5) {
      const p = innen(weiche(ort.id) + u, -10);
      c.lineTo(p.x, p.y);
    }
    c.stroke();
  }
}

/** Zeichnet in Gleisrichtung um den Punkt. @param {Stift} c @param {Punkt} p @param {() => void} malen */
function mitLage(c, p, malen) {
  c.save();
  c.translate(p.x, p.y);
  c.rotate(Math.atan2(p.dy, p.dx));
  malen();
  c.restore();
}

/** @param {Stift} c @param {Spiel} z @param {number} id @param {Punkt} p */
function wagen(c, z, id, p) {
  const w = z.wagen[id];
  const farbe = WARENFARBE[w.typ];
  mitLage(c, p, () => {
    c.fillStyle = w.ladung ? farbe.voll : farbe.leer;
    c.strokeStyle = farbe.voll;
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(-6.5, -5.5, 13, 11, 2.5);
    c.fill();
    c.stroke();
    if (!w.arbeit) return;
    const anteil = 1 - w.arbeit.rest / WAREN[w.typ].dauer;
    c.fillStyle = LAND.wand;
    c.fillRect(-7, -10, 14, 3);
    c.fillStyle = LAND.tinte;
    c.fillRect(-7, -10, 14 * anteil, 3);
  });
}

/** @param {Stift} c @param {Punkt} p */
function lok(c, p) {
  mitLage(c, p, () => {
    c.fillStyle = LAND.lok;
    c.beginPath();
    c.roundRect(-7.5, -6, 15, 12, [2, 6, 6, 2]);
    c.fill();
    c.fillStyle = LAND.lokDach;
    c.fillRect(-7.5, -6, 6, 12);
    c.beginPath();
    c.arc(3, 0, 2.5, 0, Math.PI * 2);
    c.fill();
  });
}

/** @param {Stift} c @param {Spiel} z @param {number} zeit Bildzeit in Sekunden (für die Zielmarke) */
export function zeichne(c, z, zeit) {
  c.fillStyle = LAND.wiese;
  c.fillRect(0, 0, BREITE, HOEHE);
  gleise(c, z);
  zeichneOrte(c, z);
  for (const ort of ORTE) {
    for (let g = 0; g < ort.gleise; g++) {
      z.gleise[`${ort.id}:${g}`].forEach((id, i) => {
        wagen(c, z, id, fahrzeug(ort.id, prellbock(z, ort.id) + i * WAGEN_LAENGE, g));
      });
    }
  }
  const { zug } = z;
  /** Lage des Fahrzeugs an Position `i` (0 = Lok). @param {number} i */
  const lage = (i) =>
    zug.manoever && zug.ort
      ? fahrzeug(zug.ort, zug.u - i * WAGEN_LAENGE, zug.manoever.gleis)
      : punkt(zug.s - i * WAGEN_LAENGE);
  zug.wagen.forEach((id, i) => {
    wagen(c, z, id, lage(i + 1));
  });
  lok(c, lage(0));
  if (zug.ziel) {
    const p = punkt(weiche(zug.ziel) + HALT);
    c.strokeStyle = LAND.lok;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(p.x, p.y, 11 + 2 * Math.sin(zeit * 6), 0, Math.PI * 2);
    c.stroke();
  }
}
