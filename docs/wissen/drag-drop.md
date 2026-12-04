# Drag & Drop

## Erwartung des Nutzers
- Verschieben **ohne Griff**: Karte/Zeile am Handy **lange drücken** und ziehen, mit der Maus direkt ziehen. Kurzes Tippen öffnet, Wischen scrollt.
- Verschieben auch **über Gruppen hinweg** (z. B. Abschnitte je Status); die Gruppe ändert dann den Status.

## Look beim Ziehen – Standard wie in den ToDos (Nutzer, 1.11.2026)
- **Keine Rahmen, keine Färbung des Ziels** (kein `.over` mit Akzentrahmen um Abschnitt/Kategorie).
- Der Eintrag selbst steht **während des Ziehens schon an seinem künftigen Platz** (blass: `opacity:.35; background:var(--accent-soft)`), die anderen rücken in **150 ms** nach. Am Finger hängt eine Kopie: `background:var(--surface); box-shadow:0 6px 18px rgba(0,0,0,.2)`, kein Rahmen.
- Werte: Touch 280 ms langer Druck, 6 px Wackeln erlaubt, Maus ab 3 px, Vibration 12 ms.
- Leere Gruppen: Karte erst zeigen, wenn der Eintrag hineinrückt (`.items:has(>.row.dragging){display:block}`); eine beim Ziehen leer gewordene Karte ausblenden (`.items:not(:has(>.row)){display:none}`) – sonst springt die Seite beim Ziehbeginn.
- Eigene Ablageflächen (Papierkorb, „ohne Tag“) dürfen sich beim Überfahren färben; das betrifft nur diese Flächen, nicht die Liste.

## Bewährte Lösung: SortableJS 1.15.2 (ToDos, Karten-Artefakt)
```html
<script src="https://cdnjs.cloudflare.com/ajax/libs/Sortable/1.15.2/Sortable.min.js"></script>
```
```js
Sortable.create(listEl, {
  group: "name", draggable: ".card", animation: 150,
  delay: 280, delayOnTouchOnly: true, touchStartThreshold: 6,   // langer Druck nur bei Touch
  filter: ".detail,input,textarea,button", preventOnFilter: false, // Bedienelemente nicht ziehen
  forceFallback: true, fallbackTolerance: 3,                       // keine native HTML5-DnD (iOS unzuverlässig)
  scroll: true, forceAutoScrollFallback: true, scrollSensitivity: 110, scrollSpeed: 18, bubbleScroll: true,
  onChoose(){ navigator.vibrate && navigator.vibrate(12) },
  onStart(){ dragging = true },
  onEnd(ev){ dragging = false; onDrop(ev) }   // ev.from/ev.to/ev.item, Nachbarn über ev.item.previousElementSibling
});
```
- Nach jedem `render()` alle Instanzen zerstören und neu binden (`s.destroy()`).
- Neue Position als Sortierwert: Mittelwert der Nachbarn (`(a+b)/2`, Rand: ±10), nur das verschobene Element schreiben.

## Eigenbau ohne SortableJS: Maus ohne Verzögerung (Essensplan-Einkauf, 26.10.2026)
Fehler: Langer Druck galt auch für die Maus, und jede Bewegung > 8 px vorher brach ab → mit der Maus ließ sich nichts packen. Regel wie `delayOnTouchOnly`: **Verzögerung nur bei Touch.**
```js
el.addEventListener("pointerdown",e=>{
  const mouse=e.pointerType==="mouse";
  if(mouse) e.preventDefault();                       // keine Textmarkierung beim Ziehen
  press={row,x:e.clientX,y:e.clientY,mouse,t:mouse?null:setTimeout(()=>startDrag(row,x,y),280)};
});
addEventListener("pointermove",e=>{
  if(press&&!drag){ const d=Math.hypot(e.clientX-press.x,e.clientY-press.y);
    if(press.mouse){ if(d>3) startDrag(press.row,press.x,press.y) }   // Maus: ab 3 px sofort ziehen
    else if(d>6){ clearTimeout(press.t); press=null } }               // Touch: Bewegen = Scrollen
  if(drag) moveDrag(e.clientX,e.clientY);
},{passive:true});
```
- Live-Platzieren im Eigenbau (Essensplan-Einkauf, 1.11.2026): in `moveDrag` die echte Zeile per `ul.insertBefore(row, nächsteZeile)` umhängen, vorher/nachher `getBoundingClientRect().top` merken und mit `el.animate([{transform:`translateY(${dy}px)`},{transform:"none"}],{duration:150})` gleiten lassen (Zeilen in einer selbst gleitenden Gruppe deren Weg abziehen). **Trefferprüfung über `offsetTop`-Kette, nicht über `getBoundingClientRect`/`elementFromPoint`** – sonst flackert es, weil laufende Gleit-Animationen die Lage verfälschen. Einfügen vor der ersten Zeile, deren Mitte unter dem Finger liegt (gibt von selbst eine Zeilenhöhe Hysterese). Beim Loslassen Ziel aus der DOM-Lage lesen; unverändert → nichts speichern. Auto-Scroll per `requestAnimationFrame`-Schleife, solange der Finger am Rand steht.
- Klick ohne Bewegung bleibt Klick (z. B. Text antippen = bearbeiten); nach `endDrag` 400 ms Klicks ignorieren.
- Test immer **beide Wege**: `mouse.down/move/up` in Schritten **und** CDP-Touch mit langem Druck. Ziel-Koordinaten erst **nach** Ziehbeginn messen, falls beim Start Ablageflächen eingeblendet werden.

## Ursachen für „lässt beim Ziehen sofort los“ (gelöst)
1. **Neu-Rendern während des Ziehens** (z. B. Datenbank-Snapshot) zerstört das gezogene Element → während `dragging` nicht rendern, sondern `pending = true` merken und nach `onEnd` nachholen.
2. **Native HTML5-DnD bzw. Browser-Scrollen** bricht Touch-Gesten ab (`pointercancel`) → `forceFallback: true` bzw. bei Eigenbau `touch-action:none` auf dem Griff und `touchmove` mit `preventDefault` während des Ziehens.
3. **Hängengebliebene Fallback-Kopie** (Maus losgelassen außerhalb, Fokuswechsel) → Absicherung:
```js
const cleanFallback=()=>document.querySelectorAll(".sortable-fallback").forEach(x=>x.remove());
const endStuck=e=>{ if(!window.Sortable||!Sortable.active||!document.querySelector(".sortable-fallback")) return;
  try{ Sortable.active._onDrop(e) }catch(_){}
  setTimeout(()=>{ cleanFallback(); document.querySelectorAll(".sortable-chosen,.sortable-ghost")
    .forEach(x=>x.classList.remove("sortable-chosen","sortable-ghost")); dragging=false; },80) };
document.addEventListener("mousemove",e=>{ if(e.buttons===0) endStuck(e) },true);
addEventListener("blur",()=>endStuck(new Event("mouseup")));
document.addEventListener("touchend",e=>{ if(e.touches.length) return;
  setTimeout(()=>{ if(document.querySelector(".sortable-fallback")) endStuck(e) },450) },true);
```
- **Ziehkopie mit `fallbackOnBody:true`** hängt am `body` und erbt keine Listenregeln (Fehlerbild: Aufzählungspunkt, falsche Abstände/Größen). Lösung: Selektor der Kopie an die bestehenden Listenregeln hängen, z. B. `.steps li,li.sortable-fallback:has(>.stxt){…}` – keine Werte abschreiben. Ist im Original eine Regel durch eine stärkere überstimmt, die Kopie nur schwach anhängen (`:where(…)`), sonst sieht sie anders aus. Test: berechnete Stile von Zeile und Kopie (inkl. aller Kinder) vergleichen, je Zeilenart (ToDos, 17.11.2026).
- CSS: `.sortable-chosen{background:var(--accent-soft)} .sortable-ghost{opacity:.35} .sortable-fallback{box-shadow:0 8px 22px rgba(0,0,0,.25);opacity:1!important;background:var(--surface)}`; Karte mit `-webkit-touch-callout:none` und `user-select:none` auf der Ziehfläche.

## Stolperstein Sticky-Kopf
- Unter einem klebenden Kopf kann nicht abgelegt werden (Finger liegt über dem Kopf). Auto-Scroll nach oben funktioniert trotzdem; zum Ablegen Finger wieder unter den Kopf führen. Beim Testen berücksichtigen.
