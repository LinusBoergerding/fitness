// Reiter "Laufen": Läufe eintragen, Wochenkilometer, Pace und Halbmarathon-Ziel.

import { alle, speichere, loesche, einstellung, neueId } from './db.js';
import { h, knopf, zahlFeld, feld, bogen, frage, meldung, leer } from './ui.js';
import { zahl, tag, plusTage, montag, benannt, kurz, alsDatum, dauer, summe } from './format.js';
import { linie, balken } from './diagramme.js';

export const HALBMARATHON = 21.0975;
const ZEITRAUM = ['2027-05-01', '2027-07-31'];

const pace = (l) => l.sek / l.km; // Sekunden pro Kilometer

// Hochrechnung auf den Halbmarathon (Formel nach Riegel): längere Strecken läuft man etwas langsamer
export const hochrechnung = (l) => l.sek * (HALBMARATHON / l.km) ** 1.06;

// Gleicher Tag und fast gleiche Distanz und Zeit = derselbe Lauf.
// Der spätere adidas-Import soll diese Prüfung ebenfalls benutzen.
export const istDoppelt = (a, b) => a.id !== b.id && a.datum === b.datum && Math.abs(a.km - b.km) <= 0.05 && Math.abs(a.sek - b.sek) <= 30;

export async function zeige(seite, neu) {
  const laeufe = (await alle('laeufe')).sort((a, b) => b.datum.localeCompare(a.datum));
  const { sekunden: ziel } = await einstellung('laufziel'), heute = tag();
  seite.replaceChildren(zielKarte(laeufe, ziel, heute), h('div', { class: 'menue' }, knopf('Lauf eintragen', () => laufBearbeiten(null, laeufe, neu), 'haupt gross')));
  if (!laeufe.length) return seite.append(leer('Trag deinen ersten Lauf ein. Danach siehst du hier Wochenkilometer, Pace und wie nah du am Ziel bist.'));

  const km = (w) => summe(laeufe.filter((l) => montag(l.datum) === w), (l) => l.km);
  const wochen = Array.from({ length: 12 }, (_, i) => plusTage(montag(heute), (i - 11) * 7));
  const laengster = laeufe.reduce((a, b) => (b.km > a.km ? b : a));
  seite.append(h('section', {},
    h('dl', { class: 'werte' },
      h('div', {}, h('dt', {}, 'Diese Woche'), h('dd', {}, `${zahl(km(montag(heute)), 1)} km`)),
      h('div', {}, h('dt', {}, 'Vorwoche'), h('dd', {}, `${zahl(km(plusTage(montag(heute), -7)), 1)} km`)),
      h('div', {}, h('dt', {}, 'Längster Lauf'), h('dd', {}, `${zahl(laengster.km, 2)} km`))),
    h('h2', {}, 'Kilometer pro Woche'),
    balken({ werte: wochen.map((w) => ({ name: kurz(w), y: km(w) })), format: (y) => zahl(y, 1), beschreibung: 'Kilometer pro Woche, letzte 12 Wochen' })));

  const punkte = laeufe.filter((l) => l.datum >= plusTage(heute, -365)).reverse().map((l) => ({ x: +alsDatum(l.datum), y: pace(l) }));
  if (punkte.length > 1) seite.append(h('section', {}, h('h2', {}, 'Pace'),
    linie({ punkte, ziel: ziel / HALBMARATHON, format: (y) => dauer(y), beschreibung: 'Pace in Minuten pro Kilometer', umgekehrt: true, zeit: true }),
    h('p', { class: 'hinweis' }, 'Minuten pro Kilometer, schneller ist weiter oben. Gestrichelt: deine Zielpace.')));

  seite.append(h('section', {}, h('h2', {}, 'Läufe'), h('ul', { class: 'liste' }, laeufe.map((l) => h('li', {},
    h('button', { type: 'button', class: 'listenzeile', onclick: () => laufBearbeiten(l, laeufe, neu) },
      h('span', {}, h('b', {}, benannt(l.datum)), h('small', {}, [dauer(l.sek), l.puls && `Puls ${l.puls}`, l.notiz].filter(Boolean).join('   '))),
      h('span', { class: 'wert' }, `${zahl(l.km, 2)} km`, h('small', {}, `${dauer(pace(l))} /km`))))))));
}

// Grundlage der Schätzung: der stärkste Lauf der letzten 8 Wochen ab 3 km
export const besterLauf = (laeufe, heute) => laeufe.filter((l) => l.datum >= plusTage(heute, -56) && l.km >= 3).reduce((a, b) => (!a || hochrechnung(b) < hochrechnung(a) ? b : a), null);

function zielKarte(laeufe, ziel, heute) {
  const basis = besterLauf(laeufe, heute);
  const wochen = Math.round((alsDatum(ZEITRAUM[0]) - alsDatum(heute)) / 6048e5);
  const karte = h('section', { class: 'bilanz' }, h('h2', {}, `Halbmarathon unter ${dauer(ziel).replace(/:00$/, '')} Std.`),
    h('p', { class: 'hinweis' }, `Zielpace: schneller als ${dauer(Math.floor(ziel / HALBMARATHON))} /km. ` + (wochen > 0 ? `Noch ${wochen} Wochen bis Mai 2027.` : heute <= ZEITRAUM[1] ? 'Dein Zeitraum bis Ende Juli 2027 läuft.' : 'Dein Zeitraum ist vorbei.')));
  if (!basis) { karte.append(h('p', {}, 'Für eine Schätzung braucht es einen Lauf ab 3 km aus den letzten 8 Wochen.')); return karte; }
  const schaetzung = hochrechnung(basis), abstand = schaetzung - ziel, weiteste = Math.max(...laeufe.map((l) => l.km));
  karte.append(
    h('p', { class: 'gross' }, dauer(schaetzung), h('small', {}, ' geschätzt')),
    h('p', { class: abstand < 0 ? 'rest gut' : 'rest' }, abstand < 0 ? `${dauer(-abstand)} Min. schneller als dein Ziel` : `Es fehlen ${dauer(abstand)} Min., also ${Math.ceil(abstand / HALBMARATHON)} Sekunden pro km`),
    h('div', { class: 'stange', role: 'img', 'aria-label': 'Längster Lauf im Vergleich zum Halbmarathon' }, h('i', { class: 'a', style: { width: `${Math.min(100, weiteste / HALBMARATHON * 100)}%` } })),
    h('p', { class: 'hinweis' }, `Längster Lauf: ${zahl(weiteste, 1)} von 21,1 km. Die Zeit ist aus deinem Lauf vom ${kurz(basis.datum)} (${zahl(basis.km, 2)} km) hochgerechnet. Nach nur lockeren Läufen fällt sie zu langsam aus.`));
  return karte;
}

function laufBearbeiten(alt, laeufe, neu) {
  const l = alt ? { ...alt } : { id: neueId(), datum: tag(), km: null, puls: null, notiz: '' };
  const t = alt ? { h: Math.floor(l.sek / 3600), m: Math.floor(l.sek / 60) % 60, s: Math.round(l.sek % 60) } : { h: null, m: null, s: null };
  bogen(alt ? 'Lauf bearbeiten' : 'Lauf eintragen', (k, f, zu) => {
    const anzeige = h('div', { class: 'gesamt' });
    const rechne = () => {
      l.sek = (t.h ?? 0) * 3600 + (t.m ?? 0) * 60 + (t.s ?? 0);
      anzeige.replaceChildren(h('b', {}, l.km > 0 && l.sek > 0 ? `${dauer(pace(l))} /km` : '–'), h('span', {}, 'Pace'));
    };
    const zeitFeld = (name, label) => feld(label, zahlFeld(t[name], (n) => { t[name] = n; rechne(); }, { label, platzhalter: '0', ganzzahl: true }));
    k.append(
      feld('Datum', h('input', { type: 'date', value: l.datum, max: tag(), onchange: (e) => { if (e.target.value) l.datum = e.target.value; } })),
      feld('Distanz in km', zahlFeld(l.km, (n) => { l.km = n; rechne(); }, { label: 'Distanz in km', platzhalter: '5,0' })),
      h('div', { class: 'drei' }, zeitFeld('h', 'Std.'), zeitFeld('m', 'Min.'), zeitFeld('s', 'Sek.')),
      feld('Puls (optional)', zahlFeld(l.puls, (n) => { l.puls = n; }, { label: 'Durchschnittspuls', ganzzahl: true })),
      feld('Notiz (optional)', h('input', { type: 'text', value: l.notiz, oninput: (e) => { l.notiz = e.target.value; } })));
    rechne();
    if (alt) f.append(knopf('Löschen', async () => {
      if (!await frage('Lauf löschen?', `${zahl(alt.km, 2)} km vom ${kurz(alt.datum)}`, 'Löschen', true)) return;
      await loesche('laeufe', alt.id); zu(); neu();
    }, 'gefahr'));
    f.append(anzeige, knopf('Speichern', async () => {
      if (!(l.km > 0 && l.sek > 0)) return meldung('Distanz und Zeit fehlen noch.');
      if (pace(l) < 120 || pace(l) > 1200) return meldung('Die Pace wirkt unmöglich. Prüf Distanz und Zeit.');
      if (l.datum > tag()) return meldung('Der Tag liegt in der Zukunft.');
      if (laeufe.some((x) => istDoppelt(x, l)) && !await frage('Schon eingetragen?', 'Es gibt an diesem Tag schon einen fast gleichen Lauf.', 'Trotzdem speichern')) return;
      await speichere('laeufe', { ...l, puls: l.puls || null, notiz: l.notiz.trim() }); zu(); neu();
    }, 'haupt'));
  });
}
