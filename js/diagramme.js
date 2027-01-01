// Einfache Diagramme als SVG, ohne fremde Bibliothek.

import { h } from './ui.js';
import { kurz, tag } from './format.js';

const B = 350, H = 170, LINKS = 46, RECHTS = 10, OBEN = 12, UNTEN = 24;
const SVG = 'http://www.w3.org/2000/svg';
function s(name, attr, text) {
  const el = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attr)) el.setAttribute(k, v);
  if (text != null) el.textContent = text;
  return el;
}

// Runde Achsenwerte, z. B. 78, 80, 82
function stufen(min, max, schritte) {
  const roh = (max - min) / 3 || 1;
  const schritt = schritte.find((x) => x >= roh) ?? Math.ceil(roh);
  const werte = [];
  for (let w = Math.floor(min / schritt) * schritt; w < max + schritt; w += schritt) werte.push(w);
  return werte;
}
const NORMAL = [0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
const ZEIT = [10, 15, 30, 60, 120, 300, 600];

function rahmen(beschreibung) {
  const svg = s('svg', { viewBox: `0 0 ${B} ${H}`, class: 'diagramm', role: 'img', 'aria-label': beschreibung });
  return svg;
}

// punkte: [{ x: Zeit in ms, y }], mittel: zweite, dickere Linie, ziel: waagerechte Linie
// umgekehrt = true: kleinere Werte stehen oben (für Pace)
export function linie({ punkte, mittel = [], ziel, format, beschreibung, umgekehrt = false, zeit = false }) {
  const alleP = [...punkte, ...mittel];
  const ys = alleP.map((p) => p.y).concat(ziel ?? []);
  const achse = stufen(Math.min(...ys), Math.max(...ys), zeit ? ZEIT : NORMAL);
  const y0 = achse[0], y1 = achse.at(-1);
  let x0 = Math.min(...alleP.map((p) => p.x)), x1 = Math.max(...alleP.map((p) => p.x));
  if (x0 === x1) { x0 -= 864e5; x1 += 864e5; }
  const X = (x) => LINKS + 6 + (x - x0) / (x1 - x0) * (B - LINKS - RECHTS - 12);
  const Y = (y) => { const a = (y - y0) / (y1 - y0); return OBEN + (umgekehrt ? a : 1 - a) * (H - OBEN - UNTEN); };
  const svg = rahmen(beschreibung);
  for (const w of achse) svg.append(
    s('line', { x1: LINKS, x2: B - RECHTS, y1: Y(w), y2: Y(w), class: 'gitter' }),
    s('text', { x: LINKS - 6, y: Y(w) + 4, 'text-anchor': 'end' }, format(w)));
  svg.append(s('text', { x: LINKS, y: H - 5 }, kurz(tag(x0))), s('text', { x: B - RECHTS, y: H - 5, 'text-anchor': 'end' }, kurz(tag(x1))));
  if (ziel != null) svg.append(s('line', { x1: LINKS, x2: B - RECHTS, y1: Y(ziel), y2: Y(ziel), class: 'ziel' }));
  const haupt = mittel.length ? mittel : punkte;
  svg.append(s('polyline', { points: haupt.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' '), class: 'linie' }));
  for (const p of punkte) svg.append(s('circle', { cx: X(p.x), cy: Y(p.y), r: mittel.length ? 2.2 : 3.2, class: mittel.length ? 'punkt leise' : 'punkt' }));

  // Finger auf dem Diagramm zeigt den nächsten Wert
  const info = h('p', { class: 'diagramm-info' });
  const zeiger = s('circle', { r: 6, class: 'zeiger', visibility: 'hidden' });
  svg.append(zeiger);
  const zeige = (p) => {
    info.textContent = `${kurz(tag(p.x))}: ${format(p.y)}`;
    zeiger.setAttribute('cx', X(p.x)); zeiger.setAttribute('cy', Y(p.y)); zeiger.setAttribute('visibility', 'visible');
  };
  const suche = (e) => {
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * B;
    zeige(punkte.reduce((a, b) => Math.abs(X(b.x) - x) < Math.abs(X(a.x) - x) ? b : a));
  };
  svg.addEventListener('pointerdown', suche);
  svg.addEventListener('pointermove', suche);
  zeige(punkte.at(-1));
  return h('div', { class: 'diagramm-kiste' }, svg, info);
}

// werte: [{ name, y }]
export function balken({ werte, format, beschreibung, ziel }) {
  const achse = stufen(0, Math.max(...werte.map((w) => w.y), ziel ?? 1), NORMAL.slice(1));
  const oben = achse.at(-1), Y = (y) => OBEN + (1 - y / oben) * (H - OBEN - UNTEN);
  const breite = (B - LINKS - RECHTS) / werte.length;
  const svg = rahmen(beschreibung);
  for (const w of achse) svg.append(
    s('line', { x1: LINKS, x2: B - RECHTS, y1: Y(w), y2: Y(w), class: 'gitter' }),
    s('text', { x: LINKS - 6, y: Y(w) + 4, 'text-anchor': 'end' }, format(w)));
  werte.forEach((w, i) => {
    const x = LINKS + i * breite;
    if (w.y) svg.append(s('rect', { x: x + 3, y: Y(w.y), width: breite - 6, height: Y(0) - Y(w.y), rx: 2, class: 'balken' }));
    if ((werte.length - 1 - i) % 3 === 0) svg.append(s('text', { x: x + breite / 2, y: H - 5, 'text-anchor': 'middle' }, w.name));
  });
  if (ziel) svg.append(s('line', { x1: LINKS, x2: B - RECHTS, y1: Y(ziel), y2: Y(ziel), class: 'ziel' }));
  return h('div', { class: 'diagramm-kiste' }, svg);
}

// Kreis, der sich füllt. anteil: 0 bis 1 (darüber bleibt er voll), inhalt steht in der Mitte
export function ring(anteil, beschreibung, ...inhalt) {
  const r = 52, umfang = 2 * Math.PI * r;
  const svg = s('svg', { viewBox: '0 0 120 120', role: 'img', 'aria-label': beschreibung });
  svg.append(s('circle', { cx: 60, cy: 60, r, class: 'ring-grund' }));
  if (anteil > 0) svg.append(s('circle', { cx: 60, cy: 60, r, class: 'ring-voll' + (anteil > 1.05 ? ' drueber' : ''), 'stroke-dasharray': `${Math.min(1, anteil) * umfang} ${umfang}`, transform: 'rotate(-90 60 60)' }));
  return h('div', { class: 'ring' }, svg, h('div', {}, inhalt));
}
