// Reiter "Kalender": Monat mit Terminen, Jahr mit Gymtagen und Wochenrückblick.

import { alle, speichere, loesche, einstellung, neueId } from './db.js';
import { h, symbol, symbolKnopf, knopf, feld, auswahl, bogen, frage, meldung, leer } from './ui.js';
import { zahl, ganz, tag, plusTage, montag, alsDatum, WOCHE, lang, kurz, benannt, dauer, summe } from './format.js';
import { gymTage, istGymtag, serie, SERIE_AB, schnitt, inWoche } from './auswertung.js';
import { sammleRekorde, volumenVon, saetzeVon, anzahl } from './training.js';
import { naehrwerte } from './essen.js';
import { figur } from './figur.js';

// Terminarten: Kürzel -> Name. Die Farben stehen in css/style.css unter ".art-...".
const ARTEN = { klausur: 'Klausur', uni: 'Uni', privat: 'Privat', sport: 'Sport' };

let ansicht = 'monat';
let gewaehlt = null; // ausgewählter Tag, null = heute
let monat = null; // angezeigter Monat als "2027-01", null = Monat des gewählten Tages
let jahr = null;
let woche = null; // Montag der Woche im Rückblick

export async function zeige(seite, neu) {
  seite.replaceChildren(auswahl([['monat', 'Monat'], ['jahr', 'Jahr'], ['woche', 'Woche']], ansicht, (w) => { ansicht = w; neu(); }, 'Ansicht'));
  await ({ monat: zeigeMonat, jahr: zeigeJahr, woche: zeigeWoche })[ansicht](seite, neu);
}

// ---------- Termine ----------

const tageZwischen = (a, b) => Math.round((alsDatum(b) - alsDatum(a)) / 864e5);

// Findet der Termin an diesem Tag statt? Wöchentliche Termine haben ein Enddatum "bis".
export const istAm = (termin, t) => termin.datum === t || (!!termin.bis && t > termin.datum && t <= termin.bis && tageZwischen(termin.datum, t) % 7 === 0);
const nachZeit = (a, b) => (a.zeit || '').localeCompare(b.zeit || '');

// Nächster Tag ab heute, an dem der Termin stattfindet, sonst null
function naechsterTag(termin, heute) {
  if (termin.datum >= heute) return termin.datum;
  for (let i = 0; i < 7; i++) if (istAm(termin, plusTage(heute, i))) return plusTage(heute, i);
  return null;
}

const wannText = (t, heute) => { const n = tageZwischen(heute, t); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : `in ${n} Tagen`; };

const terminZeile = (termin, rechts, oeffne) => h('li', {}, h('button', { type: 'button', class: `listenzeile termin art-${termin.art}`, onclick: oeffne },
  h('i', {}), h('span', { class: 'mitte' }, h('b', {}, termin.titel), h('small', {}, [ARTEN[termin.art], termin.zeit && `${termin.zeit} Uhr`, termin.bis && 'jede Woche', termin.notiz].filter(Boolean).join(', '))),
  rechts && h('span', { class: 'wert' }, rechts)));

function terminBearbeiten(original, neu, istNeu = false) {
  const t = { ...original };
  bogen(istNeu ? 'Neuer Termin' : 'Termin bearbeiten', (k, f, zu, male) => {
    k.append(feld('Titel', h('input', { type: 'text', value: t.titel, oninput: (e) => { t.titel = e.target.value; } })),
      auswahl(Object.entries(ARTEN), t.art, (w) => { t.art = w; }, 'Art'),
      h('div', { class: 'zwei' },
        feld('Datum', h('input', { type: 'date', value: t.datum, onchange: (e) => { if (e.target.value) t.datum = e.target.value; } })),
        feld('Uhrzeit (optional)', h('input', { type: 'time', value: t.zeit ?? '', onchange: (e) => { t.zeit = e.target.value || null; } }))),
      h('label', { class: 'schalter' }, h('input', { type: 'checkbox', checked: !!t.bis, onchange: (e) => { t.bis = e.target.checked ? plusTage(t.datum, 14 * 7) : null; male(); } }), h('span', {}, 'Jede Woche wiederholen')),
      t.bis && feld('Letzter Termin', h('input', { type: 'date', value: t.bis, onchange: (e) => { if (e.target.value) t.bis = e.target.value; } })),
      feld('Notiz (optional)', h('input', { type: 'text', value: t.notiz ?? '', oninput: (e) => { t.notiz = e.target.value; } })));
    if (!istNeu) f.append(knopf('Löschen', async () => {
      if (!await frage('Termin löschen?', t.bis ? `„${original.titel}“ verschwindet in allen Wochen.` : `„${original.titel}“`, 'Löschen', true)) return;
      await loesche('termine', t.id); zu(); neu();
    }, 'gefahr'));
    f.append(knopf('Speichern', async () => {
      if (!t.titel.trim()) return meldung('Gib dem Termin zuerst einen Titel.');
      if (t.bis && t.bis < t.datum) return meldung('Der letzte Termin liegt vor dem ersten.');
      await speichere('termine', { ...t, titel: t.titel.trim(), notiz: (t.notiz ?? '').trim() });
      gewaehlt = t.datum; monat = null; zu(); neu();
    }, 'haupt'));
  });
}

// ---------- Monat ----------

async function zeigeMonat(seite, neu) {
  const [termine, trainings, laeufe, plaene, ausnahmen] = await Promise.all([alle('termine'), alle('trainings'), alle('laeufe'), alle('plaene'), einstellung('gymAusnahmen', {})]);
  const heute = tag(), aktiv = gewaehlt ?? heute, m = monat ?? aktiv.slice(0, 7), trainiert = gymTage(trainings);
  const erster = `${m}-01`, start = montag(erster);
  const wochen = Math.ceil((tageZwischen(start, erster) + new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate()) / 7);
  const springe = (n) => { const d = alsDatum(erster); d.setMonth(d.getMonth() + n); monat = tag(d).slice(0, 7); neu(); };

  seite.append(h('section', { class: 'monat' },
    h('div', { class: 'tagwahl' }, symbolKnopf('links', 'Monat zurück', () => springe(-1)),
      h('button', { type: 'button', class: 'monatsname', 'aria-label': 'Zu heute springen', onclick: () => { gewaehlt = null; monat = null; neu(); } }, alsDatum(erster).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })),
      symbolKnopf('rechts', 'Monat vor', () => springe(1))),
    h('div', { class: 'gitternetz' }, WOCHE.map(([, name]) => h('small', {}, name)),
      Array.from({ length: wochen * 7 }, (_, i) => {
        const t = plusTage(start, i), arten = [...new Set(termine.filter((x) => istAm(x, t)).map((x) => x.art))];
        const klasse = ['tag', t.slice(0, 7) !== m && 'fremd', t === heute && 'heute', t === aktiv && 'gewaehlt', trainiert.has(t) && 'gym'].filter(Boolean).join(' ');
        return h('button', { type: 'button', class: klasse, 'aria-label': `${lang(t)}${trainiert.has(t) ? ', trainiert' : ''}${arten.length ? `, ${arten.map((a) => ARTEN[a]).join(', ')}` : ''}`, 'aria-pressed': String(t === aktiv), onclick: () => { gewaehlt = t; monat = t.slice(0, 7); neu(); } },
          h('b', {}, Number(t.slice(8))), h('span', { class: 'punkte' }, laeufe.some((l) => l.datum === t) && h('i', { class: 'lauf' }), arten.map((a) => h('i', { class: `art-${a}` }))));
      })),
    h('p', { class: 'legende' }, h('span', { class: 'gymfarbe' }, 'Gym'), h('span', { class: 'lauf' }, 'Lauf'), Object.entries(ARTEN).map(([a, name]) => h('span', { class: `art-${a}` }, name)))));

  const amTag = termine.filter((x) => istAm(x, aktiv)).sort(nachZeit), plan = plaene.find((p) => p.tage.includes(alsDatum(aktiv).getDay()));
  const sport = [
    ...trainings.filter((x) => tag(x.start) === aktiv).map((x) => [x.name, `${anzahl(saetzeVon(x.uebungen), 'Satz', 'Sätze')}, ${ganz(volumenVon(x.uebungen))} kg`]),
    ...laeufe.filter((l) => l.datum === aktiv).map((l) => ['Lauf', `${zahl(l.km, 2)} km in ${dauer(l.sek)}`]),
  ];
  if (aktiv >= heute && !trainiert.has(aktiv) && plan && istGymtag(aktiv, plaene, ausnahmen)) sport.push([plan.name, 'geplant']);
  seite.append(h('section', {}, h('div', { class: 'zeile' }, h('h2', {}, aktiv === heute ? 'Heute' : lang(aktiv)),
    symbolKnopf('plus', 'Termin hinzufügen', () => terminBearbeiten({ id: neueId(), titel: '', art: 'uni', datum: aktiv, zeit: null, bis: null, notiz: '' }, neu, true))),
  h('ul', { class: 'liste' }, amTag.map((x) => terminZeile(x, null, () => terminBearbeiten(x, neu))),
    sport.map(([name, text]) => h('li', { class: 'listenzeile termin gymfarbe' }, h('i', {}), h('span', { class: 'mitte' }, h('b', {}, name), h('small', {}, text))))),
  !amTag.length && !sport.length && leer('Nichts eingetragen. Mit dem Plus legst du einen Termin an.')));

  const bald = termine.map((x) => ({ x, t: naechsterTag(x, heute) })).filter((e) => e.t && e.t > heute).sort((a, b) => a.t.localeCompare(b.t) || nachZeit(a.x, b.x));
  // Klausuren immer zeigen, von allem anderen nur die nächsten fünf
  const andere = bald.filter((e) => e.x.art !== 'klausur').slice(0, 5), klausuren = bald.filter((e) => e.x.art === 'klausur');
  const block = (titel, liste) => liste.length && seite.append(h('section', {}, h('h2', {}, titel), h('ul', { class: 'liste' }, liste.map(({ x, t }) => terminZeile(x, [benannt(t), h('small', {}, wannText(t, heute))], () => terminBearbeiten(x, neu))))));
  block('Klausuren', klausuren); block('Demnächst', andere);
}

// ---------- Jahr ----------

async function zeigeJahr(seite, neu) {
  const [trainings, laeufe] = await Promise.all([alle('trainings'), alle('laeufe')]);
  const heute = tag(), j = jahr ?? Number(heute.slice(0, 4)), trainiert = gymTage(trainings), gelaufen = new Set(laeufe.map((l) => l.datum));
  const imJahr = (t) => t.startsWith(`${j}-`), n = serie(trainiert);
  seite.append(
    h('div', { class: 'tagwahl' }, symbolKnopf('links', 'Jahr zurück', () => { jahr = j - 1; neu(); }), h('b', {}, j), symbolKnopf('rechts', 'Jahr vor', () => { jahr = j + 1; neu(); }, { disabled: j >= Number(heute.slice(0, 4)) })),
    h('section', {}, h('dl', { class: 'werte' },
      h('div', {}, h('dt', {}, 'Gymtage'), h('dd', {}, [...trainiert].filter(imJahr).length)),
      h('div', {}, h('dt', {}, 'Serie'), h('dd', {}, `${n} ${n === 1 ? 'Woche' : 'Wochen'}`)),
      h('div', {}, h('dt', {}, 'Gelaufen'), h('dd', {}, `${zahl(summe(laeufe.filter((l) => imJahr(l.datum)), (l) => l.km), 0)} km`))),
    h('p', { class: 'hinweis' }, `Eine Woche zählt zur Serie, wenn du an mindestens ${SERIE_AB} Tagen im Gym warst.`)),
    h('section', {}, h('div', { class: 'jahr' }, Array.from({ length: 12 }, (_, i) => {
      const erster = `${j}-${String(i + 1).padStart(2, '0')}-01`, leerVorne = tageZwischen(montag(erster), erster), anzahl = new Date(j, i + 1, 0).getDate();
      const tage = Array.from({ length: anzahl }, (_, k) => plusTage(erster, k)), zahlGym = tage.filter((t) => trainiert.has(t)).length;
      return h('button', { type: 'button', class: 'minimonat', 'aria-label': `${alsDatum(erster).toLocaleDateString('de-DE', { month: 'long' })}, ${zahlGym} Gymtage`, onclick: () => { monat = erster.slice(0, 7); ansicht = 'monat'; neu(); } },
        h('span', { class: 'zeile' }, h('b', {}, alsDatum(erster).toLocaleDateString('de-DE', { month: 'short' })), zahlGym > 0 && h('small', {}, zahlGym)),
        h('span', { class: 'mini' }, Array.from({ length: leerVorne }, () => h('i', { class: 'nichts' })),
          tage.map((t) => h('i', { class: [trainiert.has(t) ? 'gym' : gelaufen.has(t) ? 'lauf' : t > heute && 'zukunft', t === heute && 'heute'].filter(Boolean).join(' ') || null }))));
    })), h('p', { class: 'legende' }, h('span', { class: 'gymfarbe' }, 'Gym'), h('span', { class: 'lauf' }, 'Nur gelaufen'))));
}

// ---------- Wochenrückblick ----------

async function zeigeWoche(seite, neu) {
  const [trainings, uebungen, essen, gewicht, laeufe, erholung, plaene, ausnahmen] = await Promise.all([...['trainings', 'uebungen', 'essen', 'gewicht', 'laeufe', 'erholung', 'plaene'].map(alle), einstellung('gymAusnahmen', {})]);
  const heute = tag(), w = woche ?? montag(heute), vorher = plusTage(w, -7);
  trainings.sort((a, b) => b.start.localeCompare(a.start));
  const tagVon = (t) => tag(t.start);

  // Dieselben Zahlen für diese und die vorige Woche
  const bilanz = (x) => {
    const tr = inWoche(trainings, x, tagVon), tage = new Map();
    for (const e of inWoche(essen, x, (y) => y.datum)) tage.set(e.datum, [...(tage.get(e.datum) ?? []), ...e.zutaten]);
    // Der heutige Tag ist noch nicht fertig gegessen und würde den Schnitt verfälschen
    tage.delete(heute);
    const werte = [...tage.values()].map(naehrwerte), la = inWoche(laeufe, x, (l) => l.datum), er = inWoche(erholung, x, (e) => e.id);
    return {
      tr, gym: gymTage(tr).size, saetze: summe(tr, (t) => saetzeVon(t.uebungen)), volumen: summe(tr, (t) => volumenVon(t.uebungen)),
      kcal: schnitt(werte, (n) => n.kcal), protein: schnitt(werte, (n) => n.p), essTage: werte.length,
      kg: schnitt(inWoche(gewicht, x, (g) => g.id), (g) => g.kg), km: summe(la, (l) => l.km), laeufe: la.length,
      schlaf: schnitt(er, (e) => e.schlafMin), score: schnitt(er, (e) => e.score), schritte: schnitt(er, (e) => e.schritte),
    };
  };
  const a = bilanz(w), b = bilanz(vorher), geplant = Array.from({ length: 7 }, (_, i) => plusTage(w, i)).filter((t) => istGymtag(t, plaene, ausnahmen)).length;
  const karte = new Map(uebungen.map((u) => [u.id, u])), rekorde = sammleRekorde(trainings, karte), neueRekorde = a.tr.flatMap((t) => rekorde.get(t.id) ?? []);

  const diff = (x, y, stellen = 0, einheit = '') => { if (x == null || y == null) return null; const d = x - y; return Math.abs(d) < 0.5 / 10 ** stellen ? 'wie Vorwoche' : `${d > 0 ? '+' : '−'}${zahl(Math.abs(d), stellen)}${einheit}`; };
  const wert = (name, text, unter) => h('div', {}, h('dt', {}, name), h('dd', {}, text), unter && h('small', {}, unter));
  const block = (titel, ...werte) => h('section', {}, h('h2', {}, titel), h('dl', { class: 'werte' }, werte));
  const std = (min) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`;

  seite.append(
    h('div', { class: 'tagwahl' }, symbolKnopf('links', 'Woche zurück', () => { woche = vorher; neu(); }), h('b', {}, w === montag(heute) ? 'Diese Woche' : `${kurz(w)} bis ${kurz(plusTage(w, 6))}`), symbolKnopf('rechts', 'Woche vor', () => { woche = plusTage(w, 7); neu(); }, { disabled: w >= montag(heute) })),
    block('Training', wert('Gymtage', `${a.gym} von ${geplant}`), wert('Sätze', a.saetze, diff(a.saetze, b.saetze)), wert('Volumen', `${ganz(a.volumen)} kg`, diff(a.volumen, b.volumen, 0, ' kg'))),
    h('section', {}, h('h2', {}, 'Neue Bestwerte'), neueRekorde.length
      ? h('ul', { class: 'liste' }, neueRekorde.map(({ u, text }) => h('li', { class: 'listenzeile' }, figur(u), h('b', { class: 'mitte' }, u?.name ?? 'Unbekannte Übung'), h('span', { class: 'wert gold' }, text))))
      : leer('In dieser Woche noch keiner.')),
    block('Essen pro Tag', wert('Kalorien', a.kcal == null ? '–' : ganz(a.kcal), diff(a.kcal, b.kcal)), wert('Protein', a.protein == null ? '–' : `${ganz(a.protein)} g`, diff(a.protein, b.protein, 0, ' g')), wert('Erfasst', `${a.essTage} ${a.essTage === 1 ? 'Tag' : 'Tage'}`)),
    block('Körper und Laufen', wert('Gewicht', a.kg == null ? '–' : `${zahl(a.kg, 1)} kg`, diff(a.kg, b.kg, 1, ' kg')), wert('Kilometer', `${zahl(a.km, 1)} km`, diff(a.km, b.km, 1, ' km')), wert('Läufe', a.laeufe)),
    block('Erholung', wert('Schlaf', a.schlaf == null ? '–' : `${std(a.schlaf)} Std.`, a.schlaf != null && b.schlaf != null ? diff(a.schlaf, b.schlaf, 0, ' Min.') : null), wert('Sleepscore', a.score == null ? '–' : ganz(a.score), diff(a.score, b.score)), wert('Schritte', a.schritte == null ? '–' : ganz(a.schritte), diff(a.schritte, b.schritte))));
}
