// Reiter "Laufen": Läufe eintragen, Wochenkilometer, Pace und Halbmarathon-Ziel.

import { alle, speichere, loesche, einstellung, schreibeAlles, neueId } from './db.js';
import { h, knopf, zahlFeld, feld, bogen, frage, meldung, leer } from './ui.js';
import { zahl, liesZahl, tag, plusTage, montag, benannt, kurz, alsDatum, dauer, summe } from './format.js';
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
  seite.replaceChildren(zielKarte(laeufe, ziel, heute), h('div', { class: 'menue' }, knopf('Lauf eintragen', () => laufBearbeiten(null, laeufe, neu), 'haupt gross'),
    knopf('Läufe aus Zwischenablage holen', () => holeLaeufe(laeufe, neu))));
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

// ---------- Läufe aus einem Kurzbefehl einfügen ----------

// Erwartet pro Lauf eine Zeile:  LAUF | Beginn | Ende | Distanz | Dauer
// Dauer darf fehlen, dann zählt Ende minus Beginn. Alle anderen Zeilen werden übersprungen.
// Ergebnis: { laeufe: [...], unlesbar: [Zeilen] }
export function liesLaeufe(text) {
  const laeufe = [], unlesbar = [];
  for (const zeile of String(text).split(/\r?\n/).filter((z) => /^\s*LAUF\s*\|/i.test(z))) {
    const [, beginnText, endeText, distanz, dauerText] = zeile.split('|').map((x) => x.trim());
    const beginn = liesZeitpunkt(beginnText), ende = liesZeitpunkt(endeText), km = liesDistanz(distanz);
    const sek = liesDauer(dauerText) ?? (beginn && ende ? Math.round((ende - beginn) / 1000) : null);
    if (!beginn || !(km > 0) || !(sek > 0) || sek / km < 120 || sek / km > 1200) { unlesbar.push(zeile.trim()); continue; }
    laeufe.push({ id: `health-${beginn.toISOString()}`, datum: tag(beginn), km: Math.round(km * 1000) / 1000, sek, puls: null, notiz: '', quelle: 'Apple Health' });
  }
  return { laeufe, unlesbar };
}

// "2027-01-02T10:15:00+01:00" oder "02.01.2027, 10:15"
function liesZeitpunkt(t) {
  const d = /^(\d{1,2})\.(\d{1,2})\.(\d{4})\D+(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(t ?? '');
  const datum = d ? new Date(d[3], d[2] - 1, d[1], d[4], d[5], d[6] ?? 0) : /^\d{4}-\d{2}-\d{2}T/.test(t ?? '') ? new Date(t) : null;
  return datum && !isNaN(datum) ? datum : null;
}

// "5,02 km", "5020 m" oder nur eine Zahl (ab 200 sind es Meter)
function liesDistanz(t) {
  const teile = /^([\d.,]+)\s*(km|m)?\b/i.exec(t ?? '');
  if (!teile) return null;
  // Tausenderpunkt: "5.020,4 m" oder "5.020 m"
  const einheit = teile[2]?.toLowerCase(), roh = /,.*$/.test(teile[1]) || einheit === 'm' && /^\d{1,3}\.\d{3}$/.test(teile[1]) ? teile[1].replace(/\./g, '') : teile[1];
  const n = liesZahl(roh);
  return n == null ? null : einheit === 'm' || (!einheit && n >= 200) ? n / 1000 : n;
}

// "31:20", "1:05:10", "4.308 Sek." (so kommt es aus dem Kurzbefehl) oder nur Sekunden
function liesDauer(t) {
  const mitEinheit = /^([\d.]+)(?:,\d+)?\s*(?:sek|sec|s)\b/i.exec(t ?? '');
  if (mitEinheit) return Number(mitEinheit[1].replace(/\./g, '')) || null;
  if (/^\d+(:\d{1,2}){1,2}$/.test(t ?? '')) return t.split(':').reduce((s, x) => s * 60 + Number(x), 0);
  const n = liesZahl(t);
  return n > 0 ? Math.round(n) : null;
}

async function holeLaeufe(vorhanden, neu) {
  let text = '';
  // Das iPhone fragt dabei mit einer kleinen Blase "Einsetzen" nach. Klappt es nicht, kannst du von Hand einfügen.
  try { text = await navigator.clipboard.readText(); } catch { /* weiter mit dem Textfeld */ }
  bogen('Läufe übernehmen', (k, f, zu, male) => {
    const { laeufe, unlesbar } = liesLaeufe(text), frisch = [];
    for (const l of laeufe) if (![...vorhanden, ...frisch].some((x) => x.id === l.id || istDoppelt(x, l))) frisch.push(l);
    const da = laeufe.length - frisch.length;
    if (!laeufe.length && !unlesbar.length) {
      k.append(h('p', {}, 'In der Zwischenablage sind keine Läufe. Starte zuerst deinen Kurzbefehl oder füg den Text hier ein.'),
        feld('Text aus dem Kurzbefehl', h('textarea', { rows: 5, value: text && /LAUF/i.test(text) ? text : '', onchange: (e) => { text = e.target.value; male(); } })));
      return f.append(knopf('Prüfen', male, 'haupt'));
    }
    if (frisch.length) k.append(h('ul', { class: 'liste' }, frisch.map((l) => h('li', { class: 'listenzeile' }, h('b', {}, benannt(l.datum)), h('span', { class: 'wert' }, `${zahl(l.km, 2)} km`, h('small', {}, `${dauer(l.sek)}, ${dauer(pace(l))} /km`))))));
    else k.append(h('p', {}, unlesbar.length ? 'Kein neuer Lauf gefunden.' : 'Alle Läufe sind schon in der App.'));
    if (da && frisch.length) k.append(h('p', { class: 'hinweis' }, `${da} ${da === 1 ? 'Lauf ist' : 'Läufe sind'} schon da und ${da === 1 ? 'wird' : 'werden'} übersprungen.`));
    if (unlesbar.length) k.append(h('p', { class: 'hinweis' }, `Diese Zeilen konnte die App nicht lesen:\n${unlesbar.slice(0, 5).join('\n')}`));
    f.append(frisch.length ? knopf(`${frisch.length} ${frisch.length === 1 ? 'Lauf' : 'Läufe'} übernehmen`, async () => { await schreibeAlles({ laeufe: frisch }); zu(); neu(); meldung(`${frisch.length} ${frisch.length === 1 ? 'Lauf' : 'Läufe'} übernommen`); }, 'haupt') : knopf('Schließen', zu));
  });
}
