// Reiter "Essen": Tagesbilanz, Mahlzeiten mit einem Tipp, eigene Lebensmittel.

import { alle, speichere, loesche, essenAm, schreibeAlles, neueId } from './db.js';
import { h, symbol, symbolKnopf, knopf, zahlFeld, feld, auswahl, bogen, frage, meldung, leer } from './ui.js';
import { zahl, ganz, tag, plusTage, benannt, summe } from './format.js';
import { ring } from './diagramme.js';
import { ladeTagesziel, stelleGymtagUm } from './auswertung.js';

let datum = null; // null = heute
let ansicht = 'tag';

const WERTE = ['kcal', 'p', 'k', 'f'];
const NAMEN = { kcal: 'Kalorien', p: 'Protein', k: 'Kohlenhydrate', f: 'Fett' };

// ---------- Rechnen ----------

// Bei g und ml gelten die Nährwerte für 100, sonst (Stück, Scheibe) für 1
export const bezug = (einheit) => (einheit === 'g' || einheit === 'ml' ? 100 : 1);

export function naehrwerte(zutaten) {
  const s = {};
  for (const w of WERTE) s[w] = summe(zutaten, (z) => z[w] * (z.menge ?? 0) / bezug(z.einheit));
  return s;
}

// Kohlenhydrate sind der Rest: Protein und Kohlenhydrate haben 4 kcal pro g, Fett 9
export const kohlenhydratZiel = (z) => Math.max(0, Math.round((z.kcal - z.p * 4 - z.f * 9) / 4));

const makros = (n) => `P ${ganz(n.p)}  K ${ganz(n.k)}  F ${ganz(n.f)}`;

// Verknüpft die Zutatenliste einer Mahlzeit mit den Nährwerten der Lebensmittel
const verknuepfe = (zutaten, lebensmittel) => zutaten.flatMap((z) => { const l = lebensmittel.get(z.lebensmittelId); return l ? [{ lebensmittelId: l.id, name: l.name, einheit: l.einheit, kcal: l.kcal, p: l.p, k: l.k, f: l.f, menge: z.menge }] : []; });

// ---------- Tag ----------

export async function zeige(seite, neu) {
  const t = datum ?? tag();
  const [eintraege, mahlzeiten, liste, ziel] = await Promise.all([essenAm(t), alle('mahlzeiten'), alle('lebensmittel'), ladeTagesziel(t)]);
  const lebensmittel = new Map(liste.map((l) => [l.id, l]));
  mahlzeiten.sort((a, b) => a.reihe - b.reihe);
  eintraege.sort((a, b) => a.zeit - b.zeit);

  seite.replaceChildren(auswahl([['tag', 'Tag'], ['mahlzeiten', 'Mahlzeiten'], ['lebensmittel', 'Lebensmittel']], ansicht, (w) => { ansicht = w; neu(); }, 'Ansicht'));
  if (ansicht === 'mahlzeiten') return zeigeMahlzeiten(seite, neu, mahlzeiten, lebensmittel);
  if (ansicht === 'lebensmittel') return zeigeLebensmittel(seite, neu, liste);

  const s = naehrwerte(eintraege.flatMap((e) => e.zutaten));
  const ziele = { ...ziel, k: kohlenhydratZiel(ziel) };
  const rest = ziel.kcal - s.kcal;
  const springe = (n) => { const d = plusTage(t, n); datum = d === tag() ? null : d; neu(); };

  seite.append(
    h('div', { class: 'tagwahl' }, symbolKnopf('links', 'Tag zurück', () => springe(-1)), h('b', {}, benannt(t)), symbolKnopf('rechts', 'Tag vor', () => springe(1), { disabled: t >= tag() })),
    h('button', { type: 'button', class: 'gymtag' + (ziel.gym ? ' an' : ''), 'aria-label': ziel.gym ? 'Gymtag, auf Ruhetag umstellen' : 'Ruhetag, auf Gymtag umstellen', onclick: async () => { await stelleGymtagUm(t, !ziel.gym); neu(); } },
      symbol(ziel.gym ? 'hantel' : 'mond'), h('span', {}, h('b', {}, ziel.gym ? 'Gymtag' : 'Ruhetag'), h('small', {}, ziel.gym ? `+${ganz(ziel.extra)} kcal für dein Intra` : 'ohne Intra')), h('span', { class: 'aendern' }, 'Ändern')),
    h('section', { class: 'bilanz' },
      ring(s.kcal / ziel.kcal, `${ganz(s.kcal)} von ${ganz(ziel.kcal)} Kalorien`, h('b', {}, ganz(Math.abs(rest))), h('span', {}, rest >= 0 ? 'kcal übrig' : 'kcal drüber')),
      h('dl', { class: 'makros' }, ['p', 'k', 'f'].map((m) => h('div', { class: m },
        h('dt', {}, m === 'k' ? 'Carbs' : NAMEN[m]), h('dd', {}, ganz(s[m]), h('small', {}, ` / ${ganz(ziele[m])} g`)),
        h('div', { class: 'stange' }, h('i', { style: { width: `${Math.min(100, s[m] / (ziele[m] || 1) * 100)}%` } }))))),
      h('p', { class: 'hinweis' }, `${ganz(s.kcal)} von ${ganz(ziel.kcal)} kcal gegessen`)));

  const trageEin = async (name, zutaten) => {
    const e = { id: neueId(), datum: t, zeit: Date.now(), name, zutaten };
    await speichere('essen', e); neu();
    meldung(`${name} eingetragen`, 'Rückgängig', async () => { await loesche('essen', e.id); neu(); });
  };

  const kopiereVortag = async () => {
    const vortag = await essenAm(plusTage(t, -1));
    if (!vortag.length) return meldung('Am Vortag ist nichts eingetragen.');
    const kopien = vortag.sort((a, b) => a.zeit - b.zeit).map((e, i) => ({ ...e, id: neueId(), datum: t, zeit: Date.now() + i }));
    await schreibeAlles({ essen: kopien }); neu();
    meldung(`${kopien.length} ${kopien.length === 1 ? 'Eintrag' : 'Einträge'} übernommen`, 'Rückgängig', async () => { for (const e of kopien) await loesche('essen', e.id); neu(); });
  };

  seite.append(h('section', {}, h('h2', {}, 'Schnell eintragen'),
    mahlzeiten.length ? h('ul', { class: 'liste' }, mahlzeiten.map((m) => {
      const zutaten = verknuepfe(m.zutaten, lebensmittel), n = naehrwerte(zutaten);
      return h('li', { class: 'doppelt' },
        h('button', { type: 'button', class: 'listenzeile', 'aria-label': `${m.name} anpassen`, onclick: () => anpassen({ titel: m.name, name: m.name, zutaten, mahlzeit: m, fertig: trageEin, neu }) },
          h('span', {}, h('b', {}, m.name), h('small', {}, `${ganz(n.kcal)} kcal   ${makros(n)}`))),
        h('button', { type: 'button', class: 'eintragen', 'aria-label': `${m.name} eintragen`, onclick: () => trageEin(m.name, zutaten) }, symbol('plus')));
    })) : leer('Noch keine Mahlzeit gespeichert. Leg unter „Mahlzeiten“ deine erste an.'),
    h('p', { class: 'hinweis' }, 'Plus trägt die Mahlzeit sofort ein. Tippe auf den Namen, um Mengen zu ändern.'),
    h('div', { class: 'menue' }, knopf('Lebensmittel eintragen', () => lebensmittelWaehlen(liste, (z) => trageEin(z.name, [z]), neu)),
      h('button', { type: 'button', class: 'knopf', onclick: kopiereVortag }, symbol('kopie'), 'Essen vom Vortag übernehmen'))));

  seite.append(h('section', {}, h('h2', {}, 'Gegessen'),
    eintraege.length ? h('ul', { class: 'liste' }, eintraege.map((e) => {
      const n = naehrwerte(e.zutaten);
      return h('li', {}, h('button', {
        type: 'button', class: 'listenzeile', onclick: () => anpassen({
          titel: e.name, name: e.name, zutaten: e.zutaten, neu, knopfText: 'Speichern',
          fertig: async (name, zutaten) => { await speichere('essen', { ...e, zutaten }); neu(); },
          loeschen: async () => { await loesche('essen', e.id); neu(); meldung(`${e.name} gelöscht`, 'Rückgängig', async () => { await speichere('essen', e); neu(); }); },
        }),
      }, h('span', {}, h('b', {}, e.name), h('small', {}, makros(n))), h('span', { class: 'wert' }, `${ganz(n.kcal)} kcal`)));
    })) : leer('An diesem Tag ist noch nichts eingetragen.')));
}

// ---------- Mengen anpassen ----------

// Portion und jede einzelne Zutat ändern, bevor (oder nachdem) etwas eingetragen wird
function anpassen({ titel, name, zutaten: vorlage, mahlzeit, fertig, loeschen, neu, knopfText = 'Eintragen' }) {
  let zutaten = structuredClone(vorlage), portion = 1;
  bogen(titel, async (k, f, zu, male) => {
    const liste = await alle('lebensmittel');
    const gesamt = h('div', { class: 'gesamt' });
    const kcalFelder = zutaten.map(() => h('small', {}));
    const rechne = () => {
      const n = naehrwerte(zutaten);
      gesamt.replaceChildren(h('b', {}, `${ganz(n.kcal)} kcal`), h('span', {}, makros(n)));
      zutaten.forEach((z, i) => { kcalFelder[i].textContent = `${ganz(naehrwerte([z]).kcal)} kcal`; });
    };
    k.append(
      h('div', { class: 'feld' }, h('span', {}, 'Portion'), auswahl([[0.5, '½'], [1, '1'], [1.5, '1½'], [2, '2']], portion, (p) => {
        zutaten.forEach((z) => { z.menge = z.menge == null ? null : Math.round(z.menge / portion * p * 100) / 100; });
        portion = p; male();
      }, 'Portion')),
      zutatenListe(zutaten, kcalFelder, rechne, male),
      h('div', { class: 'menue' }, knopf('Zutat hinzufügen', () => lebensmittelWaehlen(liste, (z) => { zutaten.push(z); male(); }, neu)),
        mahlzeit && knopf('Als Standard speichern', async () => {
          await speichere('mahlzeiten', { ...mahlzeit, zutaten: await alsVorlage(zutaten.map((z) => ({ ...z, menge: z.menge == null ? 0 : Math.round(z.menge / portion * 100) / 100 }))) });
          neu(); meldung(portion === 1 ? `${name} als Standard gespeichert` : `${name} als Standard für 1 Portion gespeichert`);
        }),
        loeschen && knopf('Eintrag löschen', () => { zu(); loeschen(); }, 'gefahr')));
    rechne();
    f.append(gesamt, knopf(knopfText, () => {
      const gueltig = zutaten.filter((z) => z.menge > 0);
      if (!gueltig.length) return meldung('Mindestens eine Zutat braucht eine Menge.');
      zu(); fertig(name, gueltig);
    }, 'haupt'));
  });
}

function zutatenListe(zutaten, kcalFelder, rechne, male) {
  return h('div', {}, zutaten.map((z, i) => h('div', { class: 'zutat' },
    h('span', {}, h('b', {}, z.name), kcalFelder[i]),
    zahlFeld(z.menge, (n) => { z.menge = n; rechne(); }, { label: `Menge ${z.name}` }), h('span', { class: 'einheit' }, z.einheit),
    symbolKnopf('kreuz', `${z.name} entfernen`, () => { zutaten.splice(i, 1); male(); }))));
}

// Zutaten, die nur von Hand eingetippt wurden, werden dabei als Lebensmittel angelegt
async function alsVorlage(zutaten) {
  const bekannt = new Set((await alle('lebensmittel')).map((l) => l.id));
  const ergebnis = [];
  for (const z of zutaten) {
    let id = z.lebensmittelId;
    if (!id || !bekannt.has(id)) {
      id = neueId();
      await speichere('lebensmittel', { id, name: z.name, einheit: z.einheit, kcal: z.kcal, p: z.p, k: z.k, f: z.f });
    }
    ergebnis.push({ lebensmittelId: id, menge: z.menge });
  }
  return ergebnis;
}

// ---------- Mahlzeiten verwalten ----------

function zeigeMahlzeiten(seite, neu, mahlzeiten, lebensmittel) {
  const tausche = async (a, b) => { await speichere('mahlzeiten', { ...a, reihe: b.reihe }); await speichere('mahlzeiten', { ...b, reihe: a.reihe }); neu(); };
  seite.append(h('ul', { class: 'liste' }, mahlzeiten.map((m, i) => h('li', { class: 'doppelt' },
    h('button', { type: 'button', class: 'listenzeile', onclick: () => mahlzeitBearbeiten(m, lebensmittel, neu) },
      h('span', {}, h('b', {}, m.name), h('small', {}, `${ganz(naehrwerte(verknuepfe(m.zutaten, lebensmittel)).kcal)} kcal`))),
    symbolKnopf('hoch', `${m.name} nach oben`, () => tausche(m, mahlzeiten[i - 1]), { disabled: i === 0 }),
    symbolKnopf('runter', `${m.name} nach unten`, () => tausche(m, mahlzeiten[i + 1]), { disabled: i === mahlzeiten.length - 1 })))),
  h('div', { class: 'menue' }, knopf('Mahlzeit anlegen', () => mahlzeitBearbeiten({ id: neueId(), name: '', zutaten: [], reihe: (mahlzeiten.at(-1)?.reihe ?? 0) + 1 }, lebensmittel, neu, true), 'haupt')));
}

function mahlzeitBearbeiten(m, lebensmittel, neu, istNeu = false) {
  let name = m.name;
  const zutaten = verknuepfe(m.zutaten, lebensmittel);
  bogen(istNeu ? 'Neue Mahlzeit' : 'Mahlzeit bearbeiten', async (k, f, zu, male) => {
    const liste = await alle('lebensmittel'), gesamt = h('div', { class: 'gesamt' }), kcalFelder = zutaten.map(() => h('small', {}));
    const rechne = () => {
      const n = naehrwerte(zutaten);
      gesamt.replaceChildren(h('b', {}, `${ganz(n.kcal)} kcal`), h('span', {}, makros(n)));
      zutaten.forEach((z, i) => { kcalFelder[i].textContent = `${ganz(naehrwerte([z]).kcal)} kcal`; });
    };
    k.append(feld('Name', h('input', { type: 'text', value: name, oninput: (e) => { name = e.target.value; } })),
      zutatenListe(zutaten, kcalFelder, rechne, male),
      h('div', { class: 'menue' }, knopf('Zutat hinzufügen', () => lebensmittelWaehlen(liste, (z) => { zutaten.push(z); male(); }, neu)),
        !istNeu && knopf('Mahlzeit löschen', async () => {
          if (!await frage('Mahlzeit löschen?', 'Schon eingetragene Tage bleiben, wie sie sind.', 'Löschen', true)) return;
          await loesche('mahlzeiten', m.id); zu(); neu();
        }, 'gefahr')));
    rechne();
    f.append(gesamt, knopf('Speichern', async () => {
      const gueltig = zutaten.filter((z) => z.menge > 0);
      if (!name.trim()) return meldung('Gib der Mahlzeit zuerst einen Namen.');
      if (!gueltig.length) return meldung('Mindestens eine Zutat braucht eine Menge.');
      await speichere('mahlzeiten', { ...m, name: name.trim(), zutaten: await alsVorlage(gueltig) }); zu(); neu();
    }, 'haupt'));
  });
}

// ---------- Lebensmittel ----------

function zeigeLebensmittel(seite, neu, liste) {
  liste.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  seite.append(h('p', { class: 'hinweis' }, 'Die Startwerte sind geschätzt. Wenn auf deiner Packung etwas anderes steht, tippe das Lebensmittel an und ändere es.'),
    h('ul', { class: 'liste' }, liste.map((l) => h('li', {}, h('button', { type: 'button', class: 'listenzeile', onclick: () => lebensmittelBearbeiten(l, neu) },
      h('span', {}, h('b', {}, l.name), h('small', {}, makrosGenau(l))), h('span', { class: 'wert' }, `${ganz(l.kcal)} kcal`, h('small', {}, `pro ${bezug(l.einheit) === 100 ? '100 ' : ''}${l.einheit}`)))))),
    h('div', { class: 'menue' }, knopf('Lebensmittel anlegen', () => lebensmittelBearbeiten(null, neu), 'haupt')));
}
const makrosGenau = (l) => `P ${zahl(l.p)}  K ${zahl(l.k)}  F ${zahl(l.f)}`;

function lebensmittelBearbeiten(l, neu, name = '') {
  const x = l ? { ...l } : { id: neueId(), name, einheit: 'g', kcal: null, p: null, k: null, f: null };
  bogen(l ? 'Lebensmittel bearbeiten' : 'Neues Lebensmittel', (k, f, zu, male) => {
    k.append(feld('Name', h('input', { type: 'text', value: x.name, oninput: (e) => { x.name = e.target.value; } })),
      h('div', { class: 'feld' }, h('span', {}, 'Einheit'), auswahl([['g', 'g'], ['ml', 'ml'], ['Stück', 'Stück'], ['Scheibe', 'Scheibe']], x.einheit, (w) => { x.einheit = w; male(); }, 'Einheit')),
      h('p', { class: 'hinweis' }, `Nährwerte pro ${bezug(x.einheit) === 100 ? '100 ' : ''}${x.einheit}`), vierFelder(x));
    if (l) f.append(knopf('Löschen', async () => {
      const genutzt = (await alle('mahlzeiten')).filter((m) => m.zutaten.some((z) => z.lebensmittelId === l.id));
      if (genutzt.length) return meldung(`Wird noch gebraucht in: ${genutzt.map((m) => m.name).join(', ')}`);
      if (!await frage('Lebensmittel löschen?', 'Schon eingetragene Tage bleiben, wie sie sind.', 'Löschen', true)) return;
      await loesche('lebensmittel', l.id); zu(); neu();
    }, 'gefahr'));
    f.append(knopf('Speichern', async () => {
      if (!x.name.trim() || x.kcal == null) return meldung('Name und Kalorien fehlen noch.');
      await speichere('lebensmittel', { ...x, name: x.name.trim(), p: x.p ?? 0, k: x.k ?? 0, f: x.f ?? 0 }); zu(); neu();
    }, 'haupt'));
  });
}

const vierFelder = (x) => h('div', { class: 'vier' }, WERTE.map((w) => feld(w === 'kcal' ? 'kcal' : `${NAMEN[w]} (g)`, zahlFeld(x[w], (n) => { x[w] = n; }, { label: NAMEN[w] }))));

// Aus der eigenen Liste wählen oder Nährwerte direkt eintippen. fertig(zutat) bekommt das Ergebnis.
function lebensmittelWaehlen(liste, fertig, neu) {
  let suche = '';
  liste.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  bogen('Lebensmittel wählen', (k, f, zu) => {
    const ul = h('ul', { class: 'liste' });
    const fuelle = () => ul.replaceChildren(...liste.filter((l) => l.name.toLowerCase().includes(suche.toLowerCase())).map((l) => h('li', {},
      h('button', { type: 'button', class: 'listenzeile', onclick: () => menge(l, (z) => { zu(); fertig(z); }) }, h('b', {}, l.name), h('span', { class: 'wert' }, `${ganz(l.kcal)} kcal`, h('small', {}, `pro ${bezug(l.einheit) === 100 ? '100 ' : ''}${l.einheit}`))))));
    k.append(h('input', { type: 'search', placeholder: 'Lebensmittel suchen', 'aria-label': 'Lebensmittel suchen', oninput: (e) => { suche = e.target.value; fuelle(); } }), ul);
    fuelle();
    f.append(knopf('Von Hand eintippen', () => vonHand(suche, (z) => { zu(); fertig(z); }, neu), 'haupt'));
  });
}

function menge(l, fertig) {
  const z = { lebensmittelId: l.id, name: l.name, einheit: l.einheit, kcal: l.kcal, p: l.p, k: l.k, f: l.f, menge: bezug(l.einheit) };
  bogen(l.name, (k, f, zu) => {
    const gesamt = h('div', { class: 'gesamt' });
    const rechne = () => { const n = naehrwerte([z]); gesamt.replaceChildren(h('b', {}, `${ganz(n.kcal)} kcal`), h('span', {}, makros(n))); };
    k.append(feld(`Menge in ${l.einheit}`, zahlFeld(z.menge, (n) => { z.menge = n; rechne(); }, { label: 'Menge' })));
    rechne();
    f.append(gesamt, knopf('Übernehmen', () => { if (!(z.menge > 0)) return meldung('Trag zuerst eine Menge ein.'); zu(); fertig(z); }, 'haupt'));
  });
}

function vonHand(name, fertig, neu) {
  const x = { name, einheit: 'Portion', kcal: null, p: null, k: null, f: null, menge: 1 };
  const merken = h('input', { type: 'checkbox' });
  bogen('Von Hand eintippen', (k, f, zu) => {
    k.append(feld('Name', h('input', { type: 'text', value: name, oninput: (e) => { x.name = e.target.value; } })), h('p', { class: 'hinweis' }, 'Nährwerte für die ganze Portion'), vierFelder(x),
      h('label', { class: 'schalter' }, merken, h('span', {}, 'In meinen Lebensmitteln speichern')));
    f.append(knopf('Übernehmen', async () => {
      if (!x.name.trim() || x.kcal == null) return meldung('Name und Kalorien fehlen noch.');
      const z = { ...x, name: x.name.trim(), p: x.p ?? 0, k: x.k ?? 0, f: x.f ?? 0 };
      if (merken.checked) {
        z.lebensmittelId = neueId();
        await speichere('lebensmittel', { id: z.lebensmittelId, name: z.name, einheit: z.einheit, kcal: z.kcal, p: z.p, k: z.k, f: z.f });
      }
      zu(); fertig(z);
    }, 'haupt'));
  });
}
