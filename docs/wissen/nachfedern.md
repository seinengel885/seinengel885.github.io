# Federn am Rand (Gummiband)

Grundsatz (20.11.2026, ToDos/Einkaufsplaner/Karten-Artefakt): **Wo iOS federn kann, federt iOS.** Keine eigene Scrollgrenze
per `scrollTo` im `scroll`-Handler – sie kämpft gegen den iOS-Schwung und erzeugt starkes Hin-und-her-Zittern.

## Seite
- Natives Gummiband. Damit es am richtigen Ort sitzt, muss das echte Dokumentende das gewünschte Ende sein:
  Freiraum für den Anker nur so hoch wie nötig (`aufklappen.md`, Abschnitt 2). Kein `overscroll-behavior:none` auf der Seite
  (außer während Drag & Drop bzw. gesperrter Seite unter einem Pop-up).

## Pop-up (eigener Scrollbereich)
- In den ToDos hat das Sheet `overscroll-behavior-y:none` und die SCROLL-SPERRE verhindert Gesten am Rand, weil iOS sie
  sonst an Claudes Rahmen weiterreicht und alles samt Claude-Kopf hochschiebt. Dort fehlt das native Federn → **eigene Feder**,
  aber **ohne eigene Grenze**: das Ende ist das echte Scrollende (Freiraum per `sheetFit`), es wird nie `scrollTop` zurückgesetzt.
  1. **Schwung trifft das Ende** (Finger los): gedämpfte Feder `x(t) = v0 · t · e^(−W·t)`, `W = 0.0085` (Spitze ~120 ms,
     nach ~800 ms zurück; nach 900 ms oder neuer Berührung abbrechen). `v0` aus den Scroll-Proben der letzten 120 ms (letzte
     Probe weglassen), nur wenn `v > 0.2` px/ms, höchstens 3.5.
  2. **Finger zieht über das Ende:** `touchmove` `{passive:false}`, `preventDefault()` (nur wenn `e.cancelable`), Inhalt mit
     100 % Fingerweg verschieben; beim Loslassen `transition: transform .4s cubic-bezier(.2,.8,.3,1)` zurück.
- Bewegt wird nur der Inhalt (`transform: translateY`), nicht Kopf, Fußleiste, `.fpad`. Oben im Pop-up wippt das ganze Sheet (wie iOS-Sheets).
- Nicht federn während Drag & Drop, Sortieren und bei offener Tastatur.

## Test
- Seite: nach `scrollTo(0,1e6)` gilt `scrollY = scrollHeight − innerHeight`, `main` ohne `transform`, kein Rücksetzen im `scroll`.
- Pop-up: Schwung per `scrollTop`-Schritten ans Ende → `transform` steigt kurz an und klingt in < 1 s ab; `scrollTop` bleibt am Ende.
- Wie es sich anfühlt, zeigt nur das iPhone → den Nutzer bitten.

**PWA:** Die Begründung für die eigene Feder im Pop-up (Gesten wandern an Claudes Rahmen) entfällt in der Home-Bildschirm-App; dort zunächst das native Federn prüfen, bevor eine eigene gebaut wird. Ohne Begrenzung würde die Geste an die Seite dahinter weitergereicht: `overscroll-behavior-y:contain` hält das native Federn und verhindert das Weiterreichen (statt `none`).
