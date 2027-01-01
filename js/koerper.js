// Reiter "Körper": Gewicht, Armumfang, Erholung und Formbilder.

import { alle, hole, speichere, loesche, neueId } from './db.js';
import { h, knopf, zahlFeld, feld, auswahl, bogen, frage, meldung, leer } from './ui.js';
import { zahl, ganz, tag, plusTage, montag, mittel, kurz, alsDatum, benannt, summe } from './format.js';
import { linie, balken } from './diagramme.js';
import { schnitt } from './auswertung.js';

let ansicht = 'gewicht';
let bildAdressen = []; // Zwischenadressen der angezeigten Bilder, werden beim Neuzeichnen freigegeben

export async function zeige(seite, neu) {
  bildAdressen.forEach(URL.revokeObjectURL); bildAdressen = [];
  seite.replaceChildren(auswahl([['gewicht', 'Gewicht'], ['masse', 'Arme'], ['erholung', 'Erholung'], ['bilder', 'Bilder']], ansicht, (w) => { ansicht = w; neu(); }, 'Ansicht'));
  await ({ gewicht: zeigeGewicht, masse: zeigeArme, erholung: zeigeErholung, bilder: zeigeBilder })[ansicht](seite, neu);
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
      h('div', {}, h('dt', {}, 'Ø diese Woche'), h('dd', {}, dieseWoche ? `${zahl(dieseWoche.schnitt, 1)} kg` : '–')),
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
const mitVorzeichen = (n, einheit = 'kg') => `${n >= 0.05 ? '+' : n <= -0.05 ? '−' : ''}${zahl(Math.abs(n), 1)} ${einheit}`;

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

// ---------- Armumfang ----------

async function zeigeArme(seite, neu) {
  const eintraege = await alle('masse'), heute = tag();
  const ziel = (await alle('vorsaetze')).find((v) => v.messung === 'arme')?.ziel ?? 40;
  const letzter = eintraege.at(-1), erster = eintraege[0];
  seite.append(h('section', {},
    h('dl', { class: 'werte' },
      h('div', {}, h('dt', {}, 'Aktuell'), h('dd', {}, letzter ? `${zahl(letzter.arm, 1)} cm` : '–')),
      h('div', {}, h('dt', {}, 'Seit Beginn'), h('dd', {}, eintraege.length > 1 ? mitVorzeichen(letzter.arm - erster.arm, 'cm') : '–')),
      h('div', {}, h('dt', {}, 'Bis zum Ziel'), h('dd', {}, !letzter ? `${zahl(ziel, 1)} cm` : letzter.arm >= ziel ? 'Geschafft' : `${zahl(ziel - letzter.arm, 1)} cm`))),
    knopf('Armumfang eintragen', () => armEintragen(heute, eintraege, neu), 'haupt gross')));
  if (!eintraege.length) return seite.append(leer('Miss immer gleich: Arm angespannt, an der dicksten Stelle, immer derselbe Arm. Einmal im Monat reicht.'));
  if (eintraege.length > 1) seite.append(h('section', {}, h('h2', {}, 'Verlauf'),
    linie({ punkte: eintraege.map((e) => ({ x: +alsDatum(e.id), y: e.arm })), ziel, format: (y) => `${zahl(y, 1)} cm`, beschreibung: 'Verlauf des Armumfangs' }),
    h('p', { class: 'hinweis' }, `Gestrichelt: dein Ziel von ${zahl(ziel, 1)} cm.`)));
  seite.append(h('ul', { class: 'liste' }, [...eintraege].reverse().map((e) => h('li', {}, h('button', { type: 'button', class: 'listenzeile', onclick: () => armEintragen(e.id, eintraege, neu) }, h('b', {}, benannt(e.id)), h('span', { class: 'wert' }, `${zahl(e.arm, 1)} cm`))))));
}

function armEintragen(t, eintraege, neu) {
  let datum = t, arm = eintraege.find((e) => e.id === t)?.arm ?? null;
  bogen('Armumfang', (k, f, zu) => {
    k.append(feld('Tag', h('input', { type: 'date', value: datum, max: tag(), onchange: (e) => { if (e.target.value) datum = e.target.value; } })),
      feld('Umfang in cm', zahlFeld(arm, (n) => { arm = n; }, { label: 'Armumfang in cm', platzhalter: eintraege.length ? zahl(eintraege.at(-1).arm, 1) : '36,5' })));
    if (eintraege.some((e) => e.id === t)) f.append(knopf('Löschen', async () => { await loesche('masse', t); zu(); neu(); }, 'gefahr'));
    f.append(knopf('Speichern', async () => {
      if (!(arm >= 15 && arm <= 70)) return meldung('Trag einen Umfang zwischen 15 und 70 cm ein.');
      if (datum > tag()) return meldung('Der Tag liegt in der Zukunft.');
      await speichere('masse', { id: datum, arm });
      if (datum !== t) await loesche('masse', t);
      zu(); neu();
    }, 'haupt'));
  });
}

// ---------- Erholung ----------

const schlafText = (min) => min == null ? '–' : `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')} Std.`;
const ERHOLUNG_LEER = { schlafMin: null, score: null, schritte: null };

async function zeigeErholung(seite, neu) {
  const eintraege = await alle('erholung'), heute = tag(), woche = eintraege.filter((e) => e.id > plusTage(heute, -7));
  const score = schnitt(woche, (e) => e.score), schritte = schnitt(woche, (e) => e.schritte);
  seite.append(h('section', {}, h('p', { class: 'hinweis' }, 'Schnitt der letzten 7 Tage'),
    h('dl', { class: 'werte' },
      h('div', {}, h('dt', {}, 'Schlaf'), h('dd', {}, schlafText(schnitt(woche, (e) => e.schlafMin)))),
      h('div', {}, h('dt', {}, 'Sleepscore'), h('dd', {}, score == null ? '–' : ganz(score))),
      h('div', {}, h('dt', {}, 'Schritte'), h('dd', {}, schritte == null ? '–' : ganz(schritte)))),
    knopf('Werte eintragen', () => morgenEintragen(eintraege, neu), 'haupt gross')));
  if (!eintraege.length) return seite.append(leer('Trag morgens ein, wie du geschlafen hast und wie viele Schritte du gestern gemacht hast. Beides steht in Mi Fitness.'));

  const seit = plusTage(heute, -90), kurve = (titel, name, format, teiler = 1) => {
    const punkte = eintraege.filter((e) => e.id >= seit && e[name] != null).map((e) => ({ x: +alsDatum(e.id), y: e[name] / teiler }));
    if (punkte.length > 1) seite.append(h('section', {}, h('h2', {}, titel), linie({ punkte, format, beschreibung: `Verlauf: ${titel}` })));
  };
  const tage = Array.from({ length: 14 }, (_, i) => plusTage(heute, i - 13));
  if (eintraege.some((e) => e.schritte != null)) seite.append(h('section', {}, h('h2', {}, 'Schritte, letzte 14 Tage'),
    balken({ werte: tage.map((t) => ({ name: kurz(t), y: (eintraege.find((e) => e.id === t)?.schritte ?? 0) / 1000 })), format: (y) => y ? `${zahl(y, 0)}.000` : '0', beschreibung: 'Schritte pro Tag', ziel: 6, })));
  kurve('Schlaf', 'schlafMin', (y) => `${zahl(y, 1)} h`, 60);
  kurve('Sleepscore', 'score', (y) => ganz(y));
  seite.append(h('ul', { class: 'liste' }, [...eintraege].reverse().slice(0, 30).map((e) => h('li', {}, h('button', { type: 'button', class: 'listenzeile', onclick: () => tagEintragen(e, neu) },
    h('b', {}, benannt(e.id)), h('span', { class: 'wert' }, schlafText(e.schlafMin), h('small', {}, [e.score != null && `Score ${e.score}`, e.schritte != null && `${ganz(e.schritte)} Schritte`].filter(Boolean).join('   '))))))));
}

// Felder für einen Tag. welche: Liste aus "schlaf" und "schritte"
function erholungsFelder(e, welche) {
  const t = { h: e.schlafMin == null ? null : Math.floor(e.schlafMin / 60), m: e.schlafMin == null ? null : e.schlafMin % 60 };
  const rechne = () => { e.schlafMin = t.h == null && t.m == null ? null : (t.h ?? 0) * 60 + (t.m ?? 0); };
  return [
    welche.includes('schlaf') && h('div', { class: 'drei' },
      feld('Schlaf, Std.', zahlFeld(t.h, (n) => { t.h = n; rechne(); }, { label: 'Schlaf Stunden', ganzzahl: true })),
      feld('Min.', zahlFeld(t.m, (n) => { t.m = n; rechne(); }, { label: 'Schlaf Minuten', ganzzahl: true })),
      feld('Sleepscore', zahlFeld(e.score, (n) => { e.score = n; }, { label: 'Sleepscore', ganzzahl: true }))),
    welche.includes('schritte') && feld('Schritte', zahlFeld(e.schritte, (n) => { e.schritte = n; }, { label: 'Schritte', ganzzahl: true })),
  ];
}
const erholungFehler = (e) => e.schlafMin > 1080 ? 'Mehr als 18 Stunden Schlaf? Prüf die Zeit.' : e.score > 100 ? 'Der Sleepscore geht nur bis 100.' : e.schritte > 100000 ? 'Prüf die Schritte.' : null;
const hatWerte = (e) => e.schlafMin != null || e.score != null || e.schritte != null;

// Morgens: Schlaf gehört zu heute, die fertigen Schritte zu gestern
function morgenEintragen(eintraege, neu) {
  const von = (t) => ({ ...ERHOLUNG_LEER, ...eintraege.find((e) => e.id === t), id: t }), heute = von(tag()), gestern = von(plusTage(tag(), -1));
  bogen('Erholung eintragen', (k, f, zu) => {
    k.append(h('h3', {}, 'Letzte Nacht'), erholungsFelder(heute, ['schlaf']), h('h3', {}, 'Gestern'), erholungsFelder(gestern, ['schritte']),
      h('p', { class: 'hinweis' }, 'Du kannst Felder leer lassen. Andere Tage änderst du in der Liste.'));
    f.append(knopf('Speichern', async () => {
      const fehler = erholungFehler(heute) ?? erholungFehler(gestern);
      if (fehler) return meldung(fehler);
      if (!hatWerte(heute) && !hatWerte(gestern)) return meldung('Trag mindestens einen Wert ein.');
      for (const e of [heute, gestern]) if (hatWerte(e)) await speichere('erholung', e);
      zu(); neu();
    }, 'haupt'));
  });
}

function tagEintragen(alt, neu) {
  const e = { ...alt };
  bogen(mittel(e.id), (k, f, zu) => {
    k.append(erholungsFelder(e, ['schlaf', 'schritte']));
    f.append(knopf('Löschen', async () => { await loesche('erholung', e.id); zu(); neu(); }, 'gefahr'), knopf('Speichern', async () => {
      const fehler = erholungFehler(e); if (fehler) return meldung(fehler);
      await (hatWerte(e) ? speichere('erholung', e) : loesche('erholung', e.id)); zu(); neu();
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
