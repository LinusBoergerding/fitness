// Bausteine für die Oberfläche: Elemente, Eingabefelder, Bögen (Fenster von unten), Meldungen.

import { liesZahl, zahl } from './format.js';

// h('button', { class: 'knopf', onclick: ... }, 'Text') erzeugt ein HTML-Element.
export function h(name, eigenschaften = {}, ...kinder) {
  const el = document.createElement(name);
  for (const [k, v] of Object.entries(eigenschaften ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [n, w] of Object.entries(v)) el.style.setProperty(n, w);
    else if (k === 'value' || k === 'checked') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kinder.flat(9).filter((k) => k != null && k !== false));
  return el;
}

const PFADE = {
  training: 'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12',
  essen: 'M7 3v7a2.5 2.5 0 0 1-5 0V3M4.5 3v18M20 21V3c-3 1-5 4-5 8v3h5',
  koerper: 'M12 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M5 10l5-1h4l5 1M10 9v6l-1 7M14 9v6l1 7',
  laufen: 'M15 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4M5 11l4-4 5 1-3 6 4 3v5M11 14l-2 4H4M13 9l3 3h4',
  zahnrad: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  haken: 'M5 12.5l5 5L20 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', kreuz: 'M6 6l12 12M18 6L6 18',
  hoch: 'M6 15l6-6 6 6', runter: 'M6 9l6 6 6-6', links: 'M15 5l-7 7 7 7', rechts: 'M9 5l7 7-7 7',
  mehr: 'M5 12h.01M12 12h.01M19 12h.01',
};
export function symbol(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'symbol' + (name === 'mehr' ? ' punkte' : ''));
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', PFADE[name]);
  svg.append(p);
  return svg;
}

export const knopf = (text, onclick, art = '') => h('button', { type: 'button', class: 'knopf ' + art, onclick }, text);
export const symbolKnopf = (name, label, onclick, extra = {}) =>
  h('button', { type: 'button', class: 'symbolknopf', 'aria-label': label, onclick, ...extra }, symbol(name));

// Zahlenfeld mit Dezimaltastatur. melde(zahl | null) wird bei jeder Eingabe aufgerufen.
export function zahlFeld(wert, melde, { label, platzhalter = '', ganzzahl = false, stellen = 2 } = {}) {
  return h('input', {
    class: 'zahl', type: 'text', inputmode: ganzzahl ? 'numeric' : 'decimal', autocomplete: 'off', enterkeyhint: 'done',
    'aria-label': label, placeholder: platzhalter, value: wert == null ? '' : zahl(wert, stellen).replace(/\./g, ''),
    onfocus: (e) => e.target.select(),
    onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); },
    oninput: (e) => {
      const n = liesZahl(e.target.value);
      e.target.classList.toggle('falsch', e.target.value.trim() !== '' && n == null);
      melde(n);
    },
  });
}

export const feld = (label, eingabe, hinweis) => h('label', { class: 'feld' }, h('span', {}, label), eingabe, hinweis && h('small', {}, hinweis));

// Auswahl nebeneinander: optionen = [[wert, text], ...]
export function auswahl(optionen, aktuell, waehle, label) {
  const el = h('div', { class: 'auswahl', role: 'group', 'aria-label': label });
  el.append(...optionen.map(([wert, text]) => h('button', {
    type: 'button', 'aria-pressed': String(wert === aktuell),
    onclick: (e) => {
      for (const b of el.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
      waehle(wert);
    },
  }, text)));
  return el;
}

// Ein Bogen fährt von unten herein. baue(koerper, fuss, schliessen) füllt ihn und kann erneut aufgerufen werden.
export function bogen(titel, baue, beimSchliessen) {
  const koerper = h('div', { class: 'bogen-inhalt' });
  const fuss = h('div', { class: 'bogen-fuss' });
  const schliessen = () => dialog.close();
  const dialog = h('dialog', {
    class: 'bogen', 'aria-label': titel,
    onclick: (e) => { if (e.target === dialog) schliessen(); },
    onclose: () => {
      const kiste = dialog.querySelector('#meldungen');
      if (kiste) document.body.append(kiste);
      dialog.remove();
      beimSchliessen?.();
    },
  }, h('div', { class: 'bogen-rahmen' },
    h('div', { class: 'bogen-kopf' }, h('h2', {}, titel), symbolKnopf('kreuz', 'Schließen', schliessen)), koerper, fuss));
  const neu = async () => {
    const scroll = koerper.scrollTop;
    const k = h('div'), f = h('div');
    // Wie h(): Listen auflösen und leere Angaben (false, null) überspringen
    for (const el of [k, f]) el.append = (...kinder) => Element.prototype.append.apply(el, kinder.flat(9).filter((x) => x != null && x !== false));
    await baue(k, f, schliessen, neu);
    koerper.replaceChildren(...k.childNodes);
    fuss.replaceChildren(...f.childNodes);
    koerper.scrollTop = scroll;
  };
  document.body.append(dialog);
  neu().then(() => { dialog.showModal(); koerper.focus?.(); }).catch((e) => { dialog.remove(); throw e; });
  return { schliessen, neu };
}

// Rückfrage. Ergebnis: true oder false.
export function frage(titel, text, ja, gefahr = false) {
  return new Promise((ok) => {
    let antwort = false;
    bogen(titel, (k, f, zu) => {
      k.append(h('p', {}, text));
      f.append(knopf('Abbrechen', zu), knopf(ja, () => { antwort = true; zu(); }, gefahr ? 'gefahr' : 'haupt'));
    }, () => ok(antwort));
  });
}

let meldungZeit;
export function meldung(text, aktion, tun) {
  const kiste = document.getElementById('meldungen');
  // Über einem offenen Bogen sichtbar bleiben
  ([...document.querySelectorAll('dialog[open]')].pop() ?? document.body).append(kiste);
  const el = h('div', { class: 'meldung' }, h('span', {}, text),
    aktion && h('button', { type: 'button', onclick: () => { el.remove(); tun(); } }, aktion));
  kiste.replaceChildren(el);
  clearTimeout(meldungZeit);
  if (tun !== undefined && aktion === 'Aktualisieren') return;
  meldungZeit = setTimeout(() => el.remove(), aktion ? 6000 : 3000);
}

export const leer = (text) => h('p', { class: 'leer' }, text);
