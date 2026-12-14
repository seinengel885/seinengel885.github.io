/* Zeichnet das Spielfeld: Wiese, Gleise, Orte und Fahrzeuge. */
import { LAND, WARENFARBE } from "./farben.js";
import { BREITE, fahrzeug, HOEHE, lageHinten, punktAuf } from "./geometrie.js";
import { zeichneOrte } from "./landschaft.js";
import { abzweige, KANTENNAMEN, laenge, verbinder } from "./netz.js";
import { neuerRauch, zeichneRauch } from "./rauch.js";
import { zeichneSignale } from "./signal.js";
import { masse, ORTE, offen, prellbock, WAGEN_LAENGE } from "./welt.js";

const rauch = neuerRauch();

/** @typedef {CanvasRenderingContext2D} Stift */
/** @typedef {import("./welt.js").Spiel} Spiel */
/** @typedef {import("./geometrie.js").Punkt} Punkt */

/** Halber Abstand der beiden Schienen. */
const SPUR = 3.2;

/** @param {Stift} c @param {Punkt[]} punkte @param {number} seite Versatz quer zum Gleis */
function linie(c, punkte, seite) {
  c.beginPath();
  for (const p of punkte) c.lineTo(p.x - p.dy * seite, p.y + p.dx * seite);
  c.stroke();
}

/** Erst alle Betten, dann alle Schienen: So bleiben die Weichen sauber. @param {Stift} c @param {Punkt[][]} strecken */
function schienen(c, strecken) {
  c.strokeStyle = LAND.schotter;
  c.lineWidth = 11;
  for (const punkte of strecken) linie(c, punkte, 0);
  c.strokeStyle = LAND.schwelle;
  c.lineWidth = 9;
  c.setLineDash([1.6, 3]);
  for (const punkte of strecken) linie(c, punkte, 0);
  c.setLineDash([]);
  c.strokeStyle = LAND.schiene;
  c.lineWidth = 1.2;
  for (const punkte of strecken) {
    linie(c, punkte, SPUR);
    linie(c, punkte, -SPUR);
  }
}

/** Punkte alle paar Einheiten entlang eines Stücks. @param {string} stueck */
function verlauf(stueck) {
  const l = laenge(stueck);
  return [...Array.from({ length: Math.ceil(l / 4) }, (_, i) => punktAuf(stueck, i * 4)), punktAuf(stueck, l)];
}

/** Alle Kanten und jeder Verbinder einmal. */
function netz() {
  return KANTENNAMEN.flatMap((name) => [
    verlauf(`${name}+`),
    ...[`${name}+`, `${name}-`].flatMap((k) =>
      Object.values(abzweige(k))
        .filter((n) => name < n.slice(0, -1))
        .map((n) => verlauf(verbinder(k, n))),
    ),
  ]);
}

/** @param {Stift} c @param {Spiel} z */
function gleise(c, z) {
  const strecken = netz();
  /** @type {Punkt[]} */
  const enden = [];
  for (const ort of ORTE) {
    if (!offen(z, ort.id)) continue;
    const ende = prellbock(z, ort.id) - 9;
    ort.gleise.forEach((_, g) => {
      const punkte = [];
      for (let u = 0; u > ende; u -= 2) punkte.push(fahrzeug(ort.id, u, g));
      punkte.push(fahrzeug(ort.id, ende, g));
      strecken.push(punkte);
      enden.push(fahrzeug(ort.id, ende, g));
    });
  }
  schienen(c, strecken);
  for (const p of enden) {
    mitLage(c, p, () => {
      c.fillStyle = LAND.lok;
      c.fillRect(-2, -6, 4, 12);
    });
  }
  for (const ort of ORTE) if (offen(z, ort.id)) bahnsteig(c, ort);
}

/** Bahnsteig am Halt, zur Feldmitte hin beim Ort. @param {Stift} c @param {import("./welt.js").Ort} ort */
function bahnsteig(c, ort) {
  const richtung = ort.gleise[0];
  const seite = ort.kante.length > 1 && richtung === "-" ? 10 : -10;
  c.strokeStyle = LAND.bahnsteig;
  c.lineWidth = 6;
  c.beginPath();
  const { weiche, halt } = masse(ort.id);
  for (let w = weiche + 24; w <= weiche + halt + 6; w += 4) {
    const p = punktAuf(`${ort.kante}${richtung}`, w);
    c.lineTo(p.x + p.dy * seite, p.y - p.dx * seite);
  }
  c.stroke();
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
    // Balken nur bei angefangenen Wagen: füllt sich beim Laden, leert sich beim Entladen.
    const anteil = w.ladung?.anteil ?? 1;
    if (anteil >= 1) return;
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

/** @param {Stift} c @param {Spiel} z @param {number} zeit Bildzeit in Sekunden (für den Rauch) */
export function zeichne(c, z, zeit) {
  c.fillStyle = LAND.wiese;
  c.fillRect(0, 0, BREITE, HOEHE);
  gleise(c, z);
  zeichneOrte(c, z);
  for (const ort of ORTE) {
    for (let g = 0; g < ort.gleise.length; g++) {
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
      : lageHinten(zug, i * WAGEN_LAENGE);
  zug.wagen.forEach((id, i) => {
    wagen(c, z, id, lage(i + 1));
  });
  const vorn = lage(0);
  lok(c, vorn);
  zeichneSignale(c, z);
  zeichneRauch(c, rauch.wolken(zeit, { x: vorn.x + 3 * vorn.dx, y: vorn.y + 3 * vorn.dy }), LAND.rauch);
}
