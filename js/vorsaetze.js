// Vorsätze: Liste zum Abhaken, geöffnet über das Zielsymbol oben rechts.
// Messbare Vorsätze rechnen ihren Fortschritt selbst aus den Daten der App aus.

import { alle, speichere, loesche, einstellung, neueId } from './db.js';
import { h, symbol, knopf, zahlFeld, feld, bogen, frage, meldung, leer } from './ui.js';
import { zahl, ganz, tag, plusTage, dauer } from './format.js';
import { gymTage, istGymtag, serie, schnitt } from './auswertung.js';
import { besterSatz, wertung, satzTextLang } from './training.js';
import { wochenschnitte } from './koerper.js';
import { HALBMARATHON, besterLauf, hochrechnung } from './laufen.js';

const JAHR = 2027;
const BEGINN = `${JAHR}-01-01`;

// Auswahl beim Bearbeiten: [Kürzel, Name, Einheit des Ziels]
const MESSUNGEN = [['', 'Nur abhaken'], ['gewicht', 'Körpergewicht', 'kg'], ['arme', 'Armumfang', 'cm'], ['schritte', 'Schritte pro Tag', 'Schritte'], ['uebung', 'Gewicht bei einer Übung', 'kg'], ['gym', 'Gymtage nach Plan'], ['halbmarathon', 'Halbmarathon-Zeit']];

// Weg vom Startwert zum Ziel, 0 bis 1
const weg = (start, jetzt, ziel) => jetzt >= ziel ? 1 : Math.max(0, (jetzt - start) / (ziel - start || 1));

// Ergebnis: { anteil: 0 bis 1, text }
async function fortschritt(v, d) {
  const heute = tag();
  if (v.messung === 'gewicht') {
    if (!d.gewicht.length) return { anteil: 0, text: 'Trag dein Gewicht unter „Körper“ ein.' };
    const jetzt = wochenschnitte(d.gewicht).at(-1).schnitt;
    return { anteil: weg(d.gewicht[0].kg, jetzt, v.ziel), text: jetzt >= v.ziel ? `${zahl(jetzt, 1)} kg im Wochenschnitt` : `${zahl(jetzt, 1)} kg im Wochenschnitt, noch ${zahl(v.ziel - jetzt, 1)} kg` };
  }
  if (v.messung === 'arme') {
    if (!d.masse.length) return { anteil: 0, text: 'Miss deinen Arm und trag ihn unter „Körper“ ein.' };
    const jetzt = d.masse.at(-1).arm;
    return { anteil: weg(d.masse[0].arm, jetzt, v.ziel), text: jetzt >= v.ziel ? `${zahl(jetzt, 1)} cm` : `${zahl(jetzt, 1)} cm, noch ${zahl(v.ziel - jetzt, 1)} cm` };
  }
  if (v.messung === 'schritte') {
    const tage = d.erholung.filter((e) => e.id >= BEGINN && e.schritte != null), mittel = schnitt(tage, (e) => e.schritte);
    if (mittel == null) return { anteil: 0, text: 'Trag deine Schritte unter „Körper“ ein.' };
    return { anteil: Math.min(1, mittel / v.ziel), text: `Ø ${ganz(mittel)} Schritte, an ${tage.filter((e) => e.schritte >= v.ziel).length} von ${tage.length} Tagen geschafft` };
  }
  if (v.messung === 'uebung') {
    const u = d.uebungen.find((x) => x.id === v.uebungId);
    const einheiten = d.trainings.flatMap((t) => t.uebungen.filter((e) => e.uebungId === v.uebungId)), best = u && besterSatz(einheiten, u, true);
    if (!best) return { anteil: 0, text: u ? `Noch kein Satz bei „${u.name}“` : 'Wähl beim Bearbeiten eine Übung aus.' };
    const schwerster = Math.max(...einheiten.flatMap((e) => e.saetze.map((s) => s.kg ?? 0))), max = wertung(best, u);
    return { anteil: Math.min(1, schwerster / v.ziel), text: schwerster >= v.ziel ? `${zahl(schwerster, 1)} kg geschafft` : `Bestwert ${satzTextLang(best, u)}, geschätztes Maximum ${ganz(max)} kg` };
  }
  if (v.messung === 'gym') {
    const trainiert = gymTage(d.trainings), ende = heute > `${JAHR}-12-31` ? `${JAHR}-12-31` : heute;
    let geplant = 0;
    // Heute zählt erst mit, wenn du schon trainiert hast
    for (let t = BEGINN; t <= ende; t = plusTage(t, 1)) if (istGymtag(t, d.plaene, d.ausnahmen) && (t < heute || trainiert.has(t))) geplant++;
    const geschafft = [...trainiert].filter((t) => t >= BEGINN && t <= ende).length, n = serie(trainiert);
    return { anteil: geplant ? Math.min(1, geschafft / geplant) : 0, text: `${geschafft} ${geschafft === 1 ? 'Gymtag' : 'Gymtage'} bei ${geplant} geplanten${n ? `, Serie: ${n} ${n === 1 ? 'Woche' : 'Wochen'}` : ''}` };
  }
  if (v.messung === 'halbmarathon') {
    if (!d.laeufe.length) return { anteil: 0, text: 'Trag deinen ersten Lauf ein.' };
    const weiteste = Math.max(...d.laeufe.map((l) => l.km)), basis = besterLauf(d.laeufe, heute);
    const geschafft = d.laeufe.some((l) => l.km >= 21 && l.sek / l.km * HALBMARATHON < d.laufziel.sekunden);
    if (geschafft) return { anteil: 1, text: 'Geschafft' };
    return { anteil: Math.min(0.99, weiteste / HALBMARATHON), text: `Längster Lauf ${zahl(weiteste, 1)} von 21,1 km${basis ? `, geschätzte Zeit ${dauer(hochrechnung(basis))}` : ''}` };
  }
  return null;
}

async function ladeDaten() {
  const namen = ['gewicht', 'masse', 'erholung', 'uebungen', 'trainings', 'laeufe', 'plaene'], listen = await Promise.all(namen.map(alle));
  return { ...Object.fromEntries(namen.map((n, i) => [n, listen[i]])), laufziel: await einstellung('laufziel'), ausnahmen: await einstellung('gymAusnahmen', {}) };
}

export function oeffneVorsaetze() {
  bogen(`Vorsätze ${JAHR}`, async (k, f, zu, male) => {
    const liste = (await alle('vorsaetze')).sort((a, b) => a.reihe - b.reihe), d = await ladeDaten();
    const fertig = liste.filter((v) => v.erledigt).length;
    if (!liste.length) k.append(leer('Noch keine Vorsätze. Importier deine Vorsätze-Datei unter „Einstellungen“ oder leg hier einen an.'));
    else k.append(h('div', { class: 'vorsatzkopf' }, h('b', {}, `${fertig} von ${liste.length} geschafft`), h('div', { class: 'stange' }, h('i', { style: { width: `${fertig / liste.length * 100}%` } }))));
    for (const v of liste) {
      const p = await fortschritt(v, d);
      k.append(h('div', { class: 'vorsatz' + (v.unter ? ' unter' : '') + (v.erledigt ? ' erledigt' : '') },
        h('button', { type: 'button', class: 'kaestchen', 'aria-label': `${v.titel} geschafft`, 'aria-pressed': String(!!v.erledigt), onclick: async () => { await speichere('vorsaetze', { ...v, erledigt: !v.erledigt }); male(); } }, symbol('haken')),
        h('button', { type: 'button', class: 'vorsatztext', 'aria-label': `${v.titel} bearbeiten`, onclick: () => bearbeiten(v, d.uebungen, male) },
          h('b', {}, v.titel), v.text && h('small', {}, v.text),
          p && h('span', { class: 'stange' }, h('i', { style: { width: `${p.anteil * 100}%` } })), p && h('small', {}, p.text))));
    }
    f.append(knopf('Vorsatz hinzufügen', () => bearbeiten({ id: neueId(), titel: '', text: '', erledigt: false, reihe: (liste.at(-1)?.reihe ?? 0) + 1 }, d.uebungen, male, true)));
  });
}

function bearbeiten(original, uebungen, fertig, istNeu = false) {
  const v = { ...original };
  bogen(istNeu ? 'Neuer Vorsatz' : 'Vorsatz bearbeiten', (k, f, zu, male) => {
    const einheit = MESSUNGEN.find(([id]) => id === (v.messung ?? ''))?.[2];
    k.append(feld('Vorsatz', h('input', { type: 'text', value: v.titel, oninput: (e) => { v.titel = e.target.value; } })),
      feld('Zusatz (optional)', h('input', { type: 'text', value: v.text ?? '', oninput: (e) => { v.text = e.target.value; } })),
      feld('Fortschritt', h('select', { onchange: (e) => { v.messung = e.target.value || null; male(); } }, MESSUNGEN.map(([id, name]) => h('option', { value: id, selected: (v.messung ?? '') === id }, name)))),
      v.messung === 'uebung' && feld('Übung', h('select', { onchange: (e) => { v.uebungId = e.target.value; } }, h('option', { value: '' }, 'Bitte wählen'),
        uebungen.filter((u) => !u.archiviert && u.art !== 'zeit').sort((a, b) => a.name.localeCompare(b.name, 'de')).map((u) => h('option', { value: u.id, selected: u.id === v.uebungId }, u.name)))),
      einheit && feld(`Ziel in ${einheit}`, zahlFeld(v.ziel, (n) => { v.ziel = n; }, { label: 'Ziel' })));
    if (!istNeu) f.append(knopf('Löschen', async () => {
      if (!await frage('Vorsatz löschen?', v.titel, 'Löschen', true)) return;
      await loesche('vorsaetze', v.id); zu(); fertig();
    }, 'gefahr'));
    f.append(knopf('Speichern', async () => {
      if (!v.titel.trim()) return meldung('Schreib zuerst deinen Vorsatz auf.');
      if (einheit && !(v.ziel > 0)) return meldung('Trag noch ein Ziel ein.');
      if (v.messung === 'uebung' && !v.uebungId) return meldung('Wähl noch eine Übung aus.');
      await speichere('vorsaetze', { ...v, titel: v.titel.trim(), text: (v.text ?? '').trim() }); zu(); fertig();
    }, 'haupt'));
  });
}
