/* Zeichnet das Spielfeld: Wiese, Gleise, Orte und Fahrzeuge. */
import { LAND, WARENFARBE } from "./farben.js";
import { arbeitet } from "./fracht.js";
import { BREITE, fahrzeug, HOEHE, lageHinten, punktAuf, richtungsPfeil } from "./geometrie.js";
import { gleisAngebot } from "./kauf.js";
import { zeichneOrte } from "./landschaft.js";
import { abzweige, KANTENNAMEN, laenge, verbinder } from "./netz.js";
import { neuerRauch, zeichneRauch } from "./rauch.js";
import { zeichneSignale } from "./signal.js";
import { bahnsteig, gleiseAm, masse, maxPlaetze, ORTE, offen, prellbock, WAGEN_LAENGE } from "./welt.js";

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

/** Punkte eines Stumpfgleises ab der Weiche. @param {string} ort @param {number} ende @param {"+"|"-"} richtung @param {number} nr */
function stumpfPunkte(ort, ende, richtung, nr) {
  const punkte = [];
  for (let u = 0; u > ende; u -= 2) punkte.push(fahrzeug(ort, u, richtung, nr));
  punkte.push(fahrzeug(ort, ende, richtung, nr));
  return punkte;
}

/**
 * Zeigt gestrichelt, wo am Ort das nächste Gleis in der Fahrtrichtung des Zuges läge, mit dem Pfeil am Ende.
 * @param {Stift} c @param {Spiel} z @param {{ ort: string, richtung: "+"|"-" }} bau
 */
function vorschau(c, z, { ort, richtung }) {
  if (!gleisAngebot(z, ort, richtung)) return;
  const nr = gleiseAm(z, ort).filter((g) => g.richtung === richtung).length;
  const ende = -(masse(ort).vorlauf + maxPlaetze(ort) * WAGEN_LAENGE);
  const punkte = stumpfPunkte(ort, ende, richtung, nr);
  c.strokeStyle = LAND.tinte;
  c.lineWidth = 2.5;
  c.setLineDash([5, 4]);
  linie(c, punkte, 0);
  c.setLineDash([]);
  const p = punkte[punkte.length - 1];
  c.fillStyle = LAND.schild;
  c.beginPath();
  c.arc(p.x, p.y, 9, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = LAND.tinte;
  c.font = "bold 13px system-ui, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(richtungsPfeil(ort, richtung), p.x, p.y + 0.5);
}

/** @param {Stift} c @param {Spiel} z */
function gleise(c, z) {
  const strecken = netz();
  /** @type {Punkt[]} */
  const enden = [];
  for (const ort of ORTE) {
    if (!offen(z, ort.id)) continue;
    gleiseAm(z, ort.id).forEach(({ richtung, nr }, g) => {
      const punkte = stumpfPunkte(ort.id, prellbock(z, ort.id, g) - 9, richtung, nr);
      strecken.push(punkte);
      enden.push(punkte[punkte.length - 1]);
    });
  }
  schienen(c, strecken);
  for (const p of enden) {
    mitLage(c, p, () => {
      c.fillStyle = LAND.lok;
      c.fillRect(-2, -6, 4, 12);
    });
  }
  for (const ort of ORTE) if (offen(z, ort.id)) zeichneBahnsteig(c, ort);
}

/** Bahnsteig von der Lok des einen bis zur Lok des anderen Zuges, zur Feldmitte hin beim Ort. @param {Stift} c @param {import("./welt.js").Ort} ort */
function zeichneBahnsteig(c, ort) {
  const richtung = ort.gleise[0];
  // Gegenüber den Gleisen der anderen Richtung, die neben dem Bahnsteig liegen.
  const seite = ort.faecher[richtung === "+" ? "-" : "+"].seite * 10;
  c.strokeStyle = LAND.bahnsteig;
  c.lineWidth = 6;
  c.beginPath();
  const { von, bis } = bahnsteig(ort);
  for (let w = von; w <= bis; w += 4) {
    const p = punktAuf(`${ort.kante}+`, w);
    c.lineTo(p.x - p.dy * seite, p.y + p.dx * seite);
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

/** @param {Stift} c @param {Spiel} z @param {number} id @param {Punkt} p @param {string|null} ort Ort, an dem er (be)laden wird */
function wagen(c, z, id, p, ort) {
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
    // Balken nur beim Laden und Entladen: füllt sich bzw. leert sich, verschwindet mit der Abfahrt.
    if (!ort || !arbeitet(w, ort)) return;
    const anteil = w.ladung?.anteil ?? 1;
    c.fillStyle = LAND.wand;
    c.fillRect(-8, -12, 16, 5);
    c.fillStyle = LAND.tinte;
    c.fillRect(-7, -11, 14 * anteil, 3);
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

/**
 * @param {Stift} c @param {Spiel} z @param {number} zeit Bildzeit in Sekunden (für den Rauch)
 * @param {{ ort: string, richtung: "+"|"-" }|null} [bau] Ort und Richtung, für die gerade ein neues Gleis zur Wahl steht
 */
export function zeichne(c, z, zeit, bau) {
  c.fillStyle = LAND.wiese;
  c.fillRect(0, 0, BREITE, HOEHE);
  gleise(c, z);
  zeichneOrte(c, z);
  for (const ort of ORTE) {
    gleiseAm(z, ort.id).forEach(({ richtung, nr }, g) => {
      z.gleise[`${ort.id}:${g}`].forEach((id, i) => {
        wagen(c, z, id, fahrzeug(ort.id, prellbock(z, ort.id, g) + i * WAGEN_LAENGE, richtung, nr), ort.id);
      });
    });
  }
  const { zug } = z;
  /** Lage des Fahrzeugs an Position `i` (0 = Lok). @param {number} i */
  const lage = (i) => {
    if (!zug.manoever || !zug.ort) return lageHinten(zug, i * WAGEN_LAENGE);
    const { richtung, nr } = gleiseAm(z, zug.ort)[zug.manoever.gleis];
    return fahrzeug(zug.ort, zug.u - i * WAGEN_LAENGE, richtung, nr);
  };
  const haelt = zug.manoever ? null : zug.ort;
  zug.wagen.forEach((id, i) => {
    wagen(c, z, id, lage(i + 1), haelt);
  });
  const vorn = lage(0);
  lok(c, vorn);
  zeichneSignale(c, z);
  zeichneRauch(c, rauch.wolken(zeit, { x: vorn.x + 3 * vorn.dx, y: vorn.y + 3 * vorn.dy }), LAND.rauch);
  if (bau) vorschau(c, z, bau);
}
