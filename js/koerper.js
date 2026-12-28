// Reiter "Körper": Gewicht mit Wochenschnitt und Formbilder.

import { alle, hole, speichere, loesche, neueId } from './db.js';
import { h, knopf, zahlFeld, feld, auswahl, bogen, frage, meldung, leer } from './ui.js';
import { zahl, tag, plusTage, montag, mittel, kurz, alsDatum, benannt, summe } from './format.js';
import { linie } from './diagramme.js';

let ansicht = 'gewicht';
let bildAdressen = []; // Zwischenadressen der angezeigten Bilder, werden beim Neuzeichnen freigegeben

export async function zeige(seite, neu) {
  bildAdressen.forEach(URL.revokeObjectURL); bildAdressen = [];
  seite.replaceChildren(auswahl([['gewicht', 'Gewicht'], ['bilder', 'Formbilder']], ansicht, (w) => { ansicht = w; neu(); }, 'Ansicht'));
  await (ansicht === 'gewicht' ? zeigeGewicht : zeigeBilder)(seite, neu);
}

// ---------- Gewicht ----------

// [{ woche: Montag, schnitt, anzahl }], älteste zuerst
export function wochenschnitte(eintraege) {
  const wochen = new Map();
  for (const e of eintraege) { const w = montag(e.id); wochen.set(w, [...(wochen.get(w) ?? []), e.kg]); }
  return [...wochen].sort().map(([woche, werte]) => ({ woche, schnitt: summe(werte, (x) => x) / werte.length, anzahl: werte.length }));
}

async function zeigeGewicht(seite, neu) {
  const eintraege = await alle('gewicht'); // die id ist der Tag, dadurch gibt es pro Tag nur einen Wert
  const heute = tag(), wochen = wochenschnitte(eintraege);
  const dieseWoche = wochen.find((w) => w.woche === montag(heute)), vorige = wochen.find((w) => w.woche === plusTage(montag(heute), -7));
  const heuteWert = eintraege.find((e) => e.id === heute);

  seite.append(h('section', {},
    h('dl', { class: 'werte' },
      h('div', {}, h('dt', {}, 'Schnitt diese Woche'), h('dd', {}, dieseWoche ? `${zahl(dieseWoche.schnitt, 1)} kg` : '–')),
      h('div', {}, h('dt', {}, 'Vorwoche'), h('dd', {}, vorige ? `${zahl(vorige.schnitt, 1)} kg` : '–')),
      h('div', {}, h('dt', {}, 'Unterschied'), h('dd', {}, dieseWoche && vorige ? mitVorzeichen(dieseWoche.schnitt - vorige.schnitt) : '–'))),
    knopf(heuteWert ? `Heute: ${zahl(heuteWert.kg, 2)} kg, ändern` : 'Gewicht für heute eintragen', () => gewichtEintragen(heute, eintraege, neu), 'haupt gross')));

  if (eintraege.length > 1) {
    const seit = plusTage(heute, -180), sichtbar = eintraege.filter((e) => e.id >= seit);
    if (sichtbar.length > 1) seite.append(h('section', {}, h('h2', {}, 'Verlauf'),
      linie({
        punkte: sichtbar.map((e) => ({ x: +alsDatum(e.id), y: e.kg })),
        mittel: wochenschnitte(sichtbar).length > 1 ? wochenschnitte(sichtbar).map((w) => ({ x: +alsDatum(plusTage(w.woche, 3)), y: w.schnitt })) : [],
        format: (y) => `${zahl(y, 1)} kg`, beschreibung: 'Gewichtsverlauf',
      }), h('p', { class: 'hinweis' }, 'Linie: Wochenschnitt. Punkte: einzelne Tage der letzten 6 Monate.')));
  }
  if (!eintraege.length) return seite.append(leer('Wieg dich am besten morgens. Ab dem zweiten Eintrag siehst du hier die Kurve.'));

  seite.append(h('section', {}, h('h2', {}, 'Wochenschnitt'), h('ul', { class: 'liste' }, [...wochen].reverse().slice(0, 12).map((w) => h('li', { class: 'listenzeile' }, h('span', {}, h('b', {}, `${kurz(w.woche)} bis ${kurz(plusTage(w.woche, 6))}`), h('small', {}, `${w.anzahl} ${w.anzahl === 1 ? 'Eintrag' : 'Einträge'}`)), h('span', { class: 'wert' }, `${zahl(w.schnitt, 1)} kg`))))),
    h('section', {}, h('div', { class: 'zeile' }, h('h2', {}, 'Einträge'), knopf('Anderer Tag', () => gewichtEintragen(plusTage(heute, -1), eintraege, neu), 'leise')),
      h('ul', { class: 'liste' }, [...eintraege].reverse().slice(0, 30).map((e) => h('li', {}, h('button', { type: 'button', class: 'listenzeile', onclick: () => gewichtEintragen(e.id, eintraege, neu) }, h('b', {}, benannt(e.id)), h('span', { class: 'wert' }, `${zahl(e.kg, 2)} kg`)))))));
}
const mitVorzeichen = (n) => `${n >= 0.05 ? '+' : n <= -0.05 ? '−' : ''}${zahl(Math.abs(n), 1)} kg`;

function gewichtEintragen(t, eintraege, neu) {
  let datum = t, kg = eintraege.find((e) => e.id === t)?.kg ?? null;
  bogen('Gewicht', (k, f, zu, male) => {
    const da = eintraege.some((e) => e.id === datum);
    k.append(feld('Tag', h('input', { type: 'date', value: datum, max: tag(), onchange: (e) => { if (!e.target.value) return; datum = e.target.value; kg = eintraege.find((x) => x.id === datum)?.kg ?? kg; male(); } })),
      feld('Gewicht in kg', zahlFeld(kg, (n) => { kg = n; }, { label: 'Gewicht in kg', platzhalter: eintraege.length ? zahl(eintraege.at(-1).kg, 2) : '80,5' })));
    if (da) f.append(knopf('Löschen', async () => { await loesche('gewicht', datum); zu(); neu(); }, 'gefahr'));
    f.append(knopf('Speichern', async () => {
      if (!(kg >= 30 && kg <= 250)) return meldung('Trag ein Gewicht zwischen 30 und 250 kg ein.');
      if (datum > tag()) return meldung('Der Tag liegt in der Zukunft.');
      await speichere('gewicht', { id: datum, kg }); zu(); neu();
    }, 'haupt'));
  });
}

// ---------- Formbilder ----------

// Verkleinert auf höchstens 1280 Pixel Kantenlänge, das sind etwa 200 bis 350 KB pro Bild
export async function verkleinere(datei) {
  const adresse = URL.createObjectURL(datei);
  try {
    const bild = new Image();
    bild.src = adresse;
    await bild.decode();
    const faktor = Math.min(1, 1280 / Math.max(bild.naturalWidth, bild.naturalHeight));
    const flaeche = document.createElement('canvas');
    flaeche.width = Math.round(bild.naturalWidth * faktor);
    flaeche.height = Math.round(bild.naturalHeight * faktor);
    flaeche.getContext('2d').drawImage(bild, 0, 0, flaeche.width, flaeche.height);
    const blob = await new Promise((ok) => flaeche.toBlob(ok, 'image/jpeg', 0.82));
    if (!blob) throw new Error('Bild konnte nicht verkleinert werden');
    return await blob.arrayBuffer();
  } finally { URL.revokeObjectURL(adresse); }
}

function bildVon(foto) {
  const adresse = URL.createObjectURL(new Blob([foto.daten], { type: foto.typ }));
  bildAdressen.push(adresse);
  return h('img', { src: adresse, alt: `Formbild vom ${mittel(foto.datum)}` });
}

async function zeigeBilder(seite, neu) {
  const fotos = (await alle('fotos')).sort((a, b) => b.datum.localeCompare(a.datum) || b.zeit - a.zeit);
  const datei = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (e) => { if (e.target.files[0]) neuesBild(e.target.files[0], neu); e.target.value = ''; } });
  seite.append(datei, h('div', { class: 'menue' }, knopf('Bild hinzufügen', () => datei.click(), 'haupt gross'), fotos.length > 1 && knopf('Zwei Bilder vergleichen', () => vergleiche(fotos))));
  if (!fotos.length) return seite.append(leer('Noch keine Bilder. Sie bleiben nur auf deinem iPhone und werden nirgends hochgeladen.'));
  seite.append(h('div', { class: 'bilder' }, fotos.map((x) => h('button', { type: 'button', onclick: () => zeigeBild(x, neu) }, bildVon(x), h('span', {}, mittel(x.datum))))));
}

async function neuesBild(datei, neu) {
  let daten;
  try { daten = await verkleinere(datei); } catch { return meldung('Dieses Bild lässt sich nicht öffnen. Probier ein anderes.'); }
  const foto = { id: neueId(), datum: tag(), zeit: Date.now(), typ: 'image/jpeg', daten };
  // Vorschlag: der Tag, an dem das Bild aufgenommen wurde, falls das iPhone ihn mitgibt
  if (datei.lastModified && tag(datei.lastModified) < tag()) foto.datum = tag(datei.lastModified);
  bogen('Bild speichern', (k, f, zu) => {
    k.append(feld('Datum', h('input', { type: 'date', value: foto.datum, max: tag(), onchange: (e) => { foto.datum = e.target.value || tag(); } })), h('div', { class: 'einzelbild' }, bildVon(foto)));
    f.append(knopf('Bild speichern', async () => { await speichere('fotos', foto); zu(); neu(); }, 'haupt'));
  });
}

function zeigeBild(foto, neu) {
  bogen(mittel(foto.datum), (k, f, zu) => {
    k.append(h('div', { class: 'einzelbild' }, bildVon(foto)), feld('Datum', h('input', { type: 'date', value: foto.datum, max: tag(), onchange: async (e) => { if (!e.target.value) return; foto.datum = e.target.value; await speichere('fotos', foto); neu(); } })));
    f.append(knopf('Bild löschen', async () => {
      if (!await frage('Bild löschen?', 'Das lässt sich nur mit einem Backup rückgängig machen.', 'Löschen', true)) return;
      await loesche('fotos', foto.id); zu(); neu();
    }, 'gefahr'));
  });
}

function vergleiche(fotos) {
  const wahl = [fotos.at(-1), fotos[0]]; // ältestes links, neuestes rechts
  bogen('Vergleich', async (k, f, zu, male) => {
    const kg = await Promise.all(wahl.map((x) => hole('gewicht', x.datum)));
    k.append(h('div', { class: 'vergleich' }, wahl.map((foto, seite) => h('div', {},
      h('select', { 'aria-label': seite ? 'Rechtes Bild' : 'Linkes Bild', onchange: (e) => { wahl[seite] = fotos.find((x) => x.id === e.target.value); male(); } }, fotos.map((x) => h('option', { value: x.id, selected: x === foto }, mittel(x.datum)))),
      bildVon(foto), h('p', {}, kg[seite] ? `${zahl(kg[seite].kg, 1)} kg` : '')))));
  });
}
