// Reiter "Training": Wochenplan, laufendes Training, Verlauf, Übungen und Bestwerte.

import { alle, hole, speichere, loesche, einstellung, setzeEinstellung, schreibeAlles, neueId } from './db.js';
import { h, symbol, symbolKnopf, knopf, zahlFeld, feld, auswahl, bogen, frage, meldung, leer } from './ui.js';
import { zahl, ganz, tag, plusTage, montag, wochentag, WOCHE, benannt, mittel, dauer, summe } from './format.js';
import { linie } from './diagramme.js';
import { figur, MUSKELN, muskelVon } from './figur.js';

let ansicht = 'heute';
let uhr;

// ---------- Rechnen ----------

const kopie = (x) => structuredClone(x);
const istZeit = (uebung) => uebung?.art === 'zeit';

export function satzText(satz, uebung) {
  if (!satz) return '–';
  if (istZeit(uebung)) return satz.sek ? `${ganz(satz.sek)} s` : '–';
  if (satz.wdh == null) return '–';
  return satz.kg ? `${zahl(satz.kg, 2)} × ${satz.wdh}` : `${satz.wdh} Wdh.`;
}
export const satzTextLang = (satz, uebung) => satz?.kg && !istZeit(uebung) ? `${zahl(satz.kg, 2)} kg × ${satz.wdh}` : satzText(satz, uebung);

// Vergleichswert eines Satzes. Mit Gewicht: geschätztes Maximum für 1 Wiederholung (Formel nach Epley).
export function wertung(satz, uebung) {
  if (istZeit(uebung)) return satz.sek ?? 0;
  if (!satz.wdh) return 0;
  if (!satz.kg) return satz.wdh;
  return satz.wdh === 1 ? satz.kg : satz.kg * (1 + satz.wdh / 30);
}

// Alle früheren Einheiten einer Übung, neueste zuerst
function einheiten(trainings, uebungId, ohneId) {
  return trainings.filter((t) => t.id !== ohneId)
    .flatMap((t) => t.uebungen.filter((u) => u.uebungId === uebungId && u.saetze.length).map((u) => ({ start: t.start, name: t.name, ...u })))
    .sort((a, b) => b.start.localeCompare(a.start));
}

// Sätze mit und ohne Zusatzgewicht werden getrennt verglichen
export function besterSatz(liste, uebung, mitGewicht) {
  let saetze = liste.flatMap((e) => e.saetze.map((s) => ({ ...s, start: e.start })));
  mitGewicht ??= saetze.some((s) => s.kg);
  if (!istZeit(uebung)) saetze = saetze.filter((s) => !!s.kg === mitGewicht);
  return saetze.reduce((a, b) => (!a || wertung(b, uebung) > wertung(a, uebung) ? b : a), null);
}

// ---------- Steigerung ----------

export const STILLSTAND_AB = 3; // ab so vielen Trainings ohne Steigerung mahnt die App

// Gesteigert heißt: mindestens ein Satz mit mehr Gewicht, oder mit gleichem Gewicht und mehr Wiederholungen, als derselbe Satz in den (bis zu 3) Einheiten davor.
// saetze darf Lücken (null) haben, davor: frühere Einheiten, neueste zuerst
export function istGesteigert(saetze, davor, uebung) {
  return saetze.some((s, i) => {
    if (!s) return false;
    const alte = davor.slice(0, 3).map((e) => e.saetze[i]).filter((x) => x && !!x.kg === !!s.kg);
    const besser = (x) => istZeit(uebung) ? s.sek > x.sek : (s.kg ?? 0) > (x.kg ?? 0) || ((s.kg ?? 0) === (x.kg ?? 0) && s.wdh > x.wdh);
    return alte.length > 0 && alte.every(besser);
  });
}

// Wie viele der letzten Einheiten waren ohne Steigerung? 0 = letztes Mal gesteigert, null = noch kein Vergleich möglich
export function ohneSteigerung(frueher, uebung) {
  if (frueher.length < 2) return null;
  let n = 0;
  while (n < frueher.length - 1 && !istGesteigert(frueher[n].saetze, frueher.slice(n + 1), uebung)) n++;
  return n;
}

async function laden() {
  const [uebungen, plaene, trainings, aktiv] = await Promise.all([alle('uebungen'), alle('plaene'), alle('trainings'), einstellung('aktivesTraining')]);
  plaene.sort((a, b) => a.reihe - b.reihe);
  trainings.sort((a, b) => b.start.localeCompare(a.start));
  return { uebungen: new Map(uebungen.map((u) => [u.id, u])), plaene, trainings, aktiv };
}

// ---------- Startseite des Reiters ----------

export async function zeige(seite, neu) {
  clearInterval(uhr);
  const d = await laden();
  if (d.aktiv) return zeigeAktiv(seite, neu, d);
  const inhalt = h('div');
  seite.replaceChildren(
    auswahl([['heute', 'Pläne'], ['verlauf', 'Verlauf'], ['uebungen', 'Übungen']], ansicht, (w) => { ansicht = w; neu(); }, 'Ansicht'), inhalt);
  ({ heute: zeigePlaene, verlauf: zeigeVerlauf, uebungen: zeigeUebungen })[ansicht](inhalt, neu, d);
}

const amTag = (plan, t) => plan.uebungen.filter((u) => u.nurTag == null || u.nurTag === wochentag(t));

export const volumenVon = (uebungen) => summe(uebungen, (u) => summe(u.saetze, (x) => (x.kg ?? 0) * (x.wdh ?? 0)));
export const saetzeVon = (uebungen) => summe(uebungen, (u) => u.saetze.length ?? u.saetze);
export const anzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

function planListe(liste, uebungen, trainings, neu) {
  return h('ul', { class: 'liste' }, liste.map((e) => {
    const u = uebungen.get(e.uebungId), letzte = einheiten(trainings, e.uebungId)[0];
    return h('li', {}, h('button', { type: 'button', class: 'listenzeile', onclick: () => uebungsDetail(e.uebungId, neu) },
      figur(u), h('span', { class: 'mitte' }, h('b', {}, u?.name ?? 'Unbekannte Übung'), h('small', {}, letzte ? letzte.saetze.map((x) => satzText(x, u)).join('   ') : 'Noch keine Werte')),
      h('span', { class: 'wert' }, `${e.saetze}×`)));
  }));
}

function zeigePlaene(inhalt, neu, { uebungen, plaene, trainings }) {
  const heute = tag(), start = montag(heute);
  const plan = plaene.find((p) => p.tage.includes(wochentag(heute)));
  const dieseWoche = trainings.filter((t) => tag(t.start) >= start), heuteFertig = trainings.some((t) => tag(t.start) === heute);

  inhalt.append(h('section', {},
    h('div', { class: 'woche' }, WOCHE.map(([nr, name], i) => {
      const datum = plusTage(start, i), p = plaene.find((x) => x.tage.includes(nr)), fertig = trainings.some((t) => tag(t.start) === datum);
      return h('div', { class: 'wochentag' + (datum === heute ? ' heute' : '') + (fertig ? ' fertig' : '') },
        h('span', {}, name), h('i', {}, fertig ? symbol('haken') : Number(datum.slice(8))), h('small', {}, p?.name ?? 'Frei'));
    })),
    h('dl', { class: 'werte' },
      h('div', {}, h('dt', {}, 'Trainings'), h('dd', {}, dieseWoche.length)),
      h('div', {}, h('dt', {}, 'Sätze'), h('dd', {}, summe(dieseWoche, (t) => saetzeVon(t.uebungen)))),
      h('div', {}, h('dt', {}, 'Volumen'), h('dd', {}, `${ganz(summe(dieseWoche, (t) => volumenVon(t.uebungen)))} kg`)))));

  if (plan) {
    const liste = amTag(plan, heute);
    inhalt.append(h('section', { class: 'heute' },
      h('div', { class: 'zeile' }, h('div', {}, h('p', { class: 'hinweis' }, heuteFertig ? 'Heute schon trainiert' : 'Heute dran'), h('h2', {}, plan.name)),
        symbolKnopf('stift', `${plan.name} bearbeiten`, () => planBearbeiten(plan, neu))),
      liste.length ? [
        h('p', { class: 'hinweis' }, `${anzahl(liste.length, 'Übung', 'Übungen')}, ${anzahl(saetzeVon(liste), 'Satz', 'Sätze')}`),
        knopf(`${plan.name} starten`, () => starte(plan, neu), heuteFertig ? 'gross' : 'haupt gross'),
        planListe(liste, uebungen, trainings, neu),
      ] : leer('Dieser Plan hat für heute keine Übungen. Tippe auf den Stift, um welche hinzuzufügen.')));
  } else inhalt.append(h('section', { class: 'frei' }, symbol('mond'), h('div', {}, h('h2', {}, 'Heute ist frei'), h('p', { class: 'hinweis' }, 'Erhol dich. Wenn du trotzdem willst, starte unten einen Plan.'))));

  inhalt.append(h('div', { class: 'zeile ueberschrift' }, h('h2', {}, plan ? 'Weitere Pläne' : 'Deine Pläne'),
    symbolKnopf('plus', 'Neuer Plan', () => planBearbeiten({ id: neueId(), name: '', tage: [], uebungen: [], reihe: plaene.length }, neu, true))));
  for (const p of plaene.filter((x) => x !== plan)) {
    const liste = amTag(p, heute), tage = WOCHE.filter(([nr]) => p.tage.includes(nr)).map(([, name]) => name).join(', ');
    inhalt.append(h('section', { class: 'plankarte' },
      h('button', { type: 'button', class: 'planinfo', 'aria-label': `${p.name} ansehen`, onclick: () => planAnsehen(p, liste, uebungen, trainings, neu) },
        h('h3', {}, p.name, tage && h('small', {}, tage)),
        h('p', { class: 'hinweis kurz' }, liste.map((e) => uebungen.get(e.uebungId)?.name).join(', ') || 'Noch keine Übungen')),
      knopf('Starten', () => starte(p, neu), 'ton')));
  }
}

function planAnsehen(plan, liste, uebungen, trainings, neu) {
  bogen(plan.name, (k, f, zu) => {
    k.append(liste.length ? planListe(liste, uebungen, trainings, neu) : leer('Dieser Plan hat für heute keine Übungen.'));
    f.append(knopf('Bearbeiten', () => { zu(); planBearbeiten(plan, neu); }), liste.length > 0 && knopf(`${plan.name} starten`, () => { zu(); starte(plan, neu); }, 'haupt'));
  });
}

async function starte(plan, neu) {
  const liste = amTag(plan, tag());
  await setzeEinstellung('aktivesTraining', {
    id: neueId(), planId: plan.id, name: plan.name, start: new Date().toISOString(),
    uebungen: liste.map((e) => ({ uebungId: e.uebungId, nurTag: e.nurTag ?? null, saetze: Array.from({ length: e.saetze }, () => ({ kg: null, wdh: null, sek: null, fertig: false })) })),
  });
  neu(); scrollTo(0, 0);
}

// ---------- Laufendes Training ----------

function zeigeAktiv(seite, neu, { uebungen, plaene, trainings, aktiv }) {
  // Jede Eingabe wird sofort gespeichert. Wenn iOS die App schließt, geht nichts verloren.
  const sichere = () => setzeEinstellung('aktivesTraining', aktiv);
  const sichereUndNeu = async () => { await sichere(); neu(); };

  const zeit = h('dd'), pause = h('dd'), volumen = h('dd'), saetze = h('dd');
  const tick = () => {
    if (!zeit.isConnected) return clearInterval(uhr);
    zeit.textContent = dauer((Date.now() - new Date(aktiv.start)) / 1000);
    pause.textContent = aktiv.letzterSatz ? dauer((Date.now() - aktiv.letzterSatz) / 1000) : '–';
  };
  const zaehle = () => {
    const fertig = aktiv.uebungen.map((u) => ({ saetze: u.saetze.filter((x) => x.fertig) }));
    volumen.textContent = `${ganz(volumenVon(fertig))} kg`;
    saetze.textContent = `${saetzeVon(fertig)}/${saetzeVon(aktiv.uebungen)}`;
  };
  const wert = (name, dd) => h('div', {}, h('dt', {}, name), dd);
  seite.replaceChildren(h('div', { class: 'laufkopf' },
    h('div', { class: 'zeile' }, h('div', {}, h('h2', {}, aktiv.name), aktiv.bearbeitet && h('span', { class: 'hinweis' }, `Training vom ${mittel(tag(aktiv.start))}`)),
      knopf(aktiv.bearbeitet ? 'Fertig' : 'Beenden', () => beenden(aktiv, plaene, neu), 'haupt')),
    h('dl', { class: 'werte' }, !aktiv.bearbeitet && [wert('Dauer', zeit), wert('Pause', pause)], wert('Volumen', volumen), wert('Sätze', saetze))));
  zaehle();
  if (!aktiv.bearbeitet) { tick(); uhr = setInterval(tick, 1000); }

  aktiv.uebungen.forEach((eintrag, nr) => {
    const u = uebungen.get(eintrag.uebungId);
    const frueher = einheiten(trainings.filter((t) => t.start < aktiv.start), eintrag.uebungId, aktiv.id);
    const letzte = frueher[0], zeitArt = istZeit(u);

    // Hinweis über den Sätzen: gesteigert, heute fällig oder nichts
    const stillstand = ohneSteigerung(frueher, u), hinweis = h('p', { class: 'steigerung' });
    const zeigeHinweis = () => {
      const heute = istGesteigert(eintrag.saetze.map((x) => (x.fertig ? x : null)), frueher, u);
      const [art, icon, text] = heute ? ['gut', 'haken', 'Heute gesteigert. Stark!']
        : stillstand >= STILLSTAND_AB ? ['faellig', 'pfeil', `Heute muss gesteigert werden! Seit ${stillstand} Trainings keine Steigerung.`]
          : stillstand === 0 ? ['gut', 'pfeil', 'Letztes Mal gesteigert. Weiter so!'] : [];
      hinweis.className = `steigerung ${art ?? 'leer-hinweis'}`;
      hinweis.replaceChildren(...(text ? [symbol(icon), h('span', {}, text)] : []));
    };
    if (aktiv.bearbeitet) hinweis.className = 'leer-hinweis'; else zeigeHinweis();

    const zeilen = eintrag.saetze.map((satz, i) => {
      const alt = letzte?.saetze[i];
      const zeile = h('div', { class: 'satz' + (satz.fertig ? ' fertig' : '') });
      const eingabe = (name, label, opt) => zahlFeld(satz[name], (n) => { satz[name] = n; sichere(); zaehle(); }, { label: `${label}, Satz ${i + 1}, ${u?.name}`, platzhalter: alt?.[name] != null ? zahl(alt[name], 2) : '', ...opt });
      const felder = zeitArt
        ? { sek: eingabe('sek', 'Sekunden', { ganzzahl: true }) }
        : { kg: eingabe('kg', 'Gewicht in kg'), wdh: eingabe('wdh', 'Wiederholungen', { ganzzahl: true }) };
      const haken = h('button', {
        type: 'button', class: 'haken', 'aria-label': `Satz ${i + 1} erledigt`, 'aria-pressed': String(satz.fertig),
        onclick: () => {
          if (!satz.fertig) {
            // Leere Felder übernehmen die grauen Werte vom letzten Mal
            for (const [name, el] of Object.entries(felder)) {
              if (satz[name] == null && !el.classList.contains('falsch') && alt?.[name] != null) { satz[name] = alt[name]; el.value = zahl(alt[name], 2); }
            }
            const pflicht = zeitArt ? 'sek' : 'wdh';
            if (Object.values(felder).some((el) => el.classList.contains('falsch')) || !satz[pflicht]) {
              meldung(zeitArt ? 'Trag zuerst die Sekunden ein.' : 'Trag zuerst die Wiederholungen ein.');
              return felder[pflicht].focus();
            }
            if (satz.wdh != null) satz.wdh = Math.round(satz.wdh);
            const best = besterSatz([...frueher, { saetze: eintrag.saetze.filter((s) => s.fertig) }], u, !!satz.kg);
            if (frueher.length && best && wertung(satz, u) > wertung(best, u) + 1e-9) {
              satz.rekord = true;
              meldung(`Neuer Bestwert: ${satzTextLang(satz, u)}`);
            }
            aktiv.letzterSatz = Date.now();
          } else delete satz.rekord;
          satz.fertig = !satz.fertig;
          zeile.classList.toggle('fertig', satz.fertig);
          zeile.classList.toggle('rekord', !!satz.rekord);
          haken.setAttribute('aria-pressed', String(satz.fertig));
          sichere(); zaehle();
          if (!aktiv.bearbeitet) { tick(); zeigeHinweis(); }
        },
      }, symbol('haken'));
      zeile.classList.toggle('rekord', !!satz.rekord);
      zeile.append(h('span', { class: 'nr' }, i + 1), h('span', { class: 'alt' }, satzText(alt, u)), ...Object.values(felder), haken);
      if (zeitArt) zeile.classList.add('zeit');
      return zeile;
    });

    seite.append(h('section', { class: 'uebung' },
      h('div', { class: 'uebungskopf' }, figur(u), h('h3', {}, u?.name ?? 'Unbekannte Übung'), symbolKnopf('mehr', `Optionen für ${u?.name}`, () => optionen(nr))),
      h('button', { type: 'button', class: 'pin' + (u?.notiz ? '' : ' leise'), 'aria-label': `Notiz zu ${u?.name}`, onclick: () => notizBearbeiten(u, neu) }, symbol('nadel'), h('span', {}, u?.notiz || 'Notiz anpinnen')),
      hinweis,
      h('div', { class: 'satz titel' + (zeitArt ? ' zeit' : '') }, h('span', {}, 'Satz'), h('span', {}, 'Zuletzt'), ...(zeitArt ? [h('span', {}, 'Sekunden')] : [h('span', {}, 'kg'), h('span', {}, 'Wdh.')]), h('span')),
      zeilen,
      h('div', { class: 'satzknoepfe' },
        h('button', { type: 'button', class: 'knopf', 'aria-label': 'Letzten Satz entfernen', disabled: !eintrag.saetze.length, onclick: async () => {
          const letzter = eintrag.saetze.at(-1);
          if (!letzter) return;
          if (letzter.fertig && !await frage('Satz entfernen?', 'Der letzte Satz ist schon abgehakt.', 'Entfernen', true)) return;
          eintrag.saetze.pop(); sichereUndNeu();
        } }, symbol('minus')),
        h('button', { type: 'button', class: 'knopf', onclick: () => { eintrag.saetze.push({ kg: null, wdh: null, sek: null, fertig: false }); sichereUndNeu(); } }, symbol('plus'), 'Satz hinzufügen'))));
  });

  function optionen(nr) {
    const eintrag = aktiv.uebungen[nr], u = uebungen.get(eintrag.uebungId);
    bogen(u?.name ?? 'Übung', (k, f, zu) => {
      const tausche = (mit) => { [aktiv.uebungen[nr], aktiv.uebungen[mit]] = [aktiv.uebungen[mit], aktiv.uebungen[nr]]; zu(); sichereUndNeu(); };
      k.append(h('div', { class: 'menue' },
        nr > 0 && knopf('Nach oben', () => tausche(nr - 1)),
        nr < aktiv.uebungen.length - 1 && knopf('Nach unten', () => tausche(nr + 1)),
        knopf('Verlauf und Notiz', () => { zu(); uebungsDetail(eintrag.uebungId, neu); }),
        knopf('Übung entfernen', async () => {
          if (eintrag.saetze.some((s) => s.fertig) && !await frage('Übung entfernen?', 'Die abgehakten Sätze dieser Übung gehen dabei verloren.', 'Entfernen', true)) return;
          aktiv.uebungen.splice(nr, 1); zu(); sichereUndNeu();
        }, 'gefahr')));
    });
  }

  seite.append(h('div', { class: 'menue' }, knopf('Übung hinzufügen', () => uebungWaehlen((id) => {
    const letzte = einheiten(trainings, id)[0];
    aktiv.uebungen.push({ uebungId: id, nurTag: null, saetze: Array.from({ length: letzte?.saetze.length || 2 }, () => ({ kg: null, wdh: null, sek: null, fertig: false })) });
    sichereUndNeu();
  }), 'ton')));
}

function notizBearbeiten(u, neu) {
  let text = u.notiz ?? '';
  bogen(u.name, (k, f, zu) => {
    k.append(feld('Angepinnte Notiz', h('textarea', { rows: 4, value: text, placeholder: 'Sitz 6, erst Topsatz, dann Backoff', oninput: (e) => { text = e.target.value; } }), 'Du siehst sie bei jedem Training direkt unter der Übung.'));
    f.append(knopf('Notiz speichern', async () => { await speichere('uebungen', { ...u, notiz: text.trim() }); zu(); neu(); }, 'haupt'));
  });
}

function beenden(aktiv, plaene, neu) {
  const plan = plaene.find((p) => p.id === aktiv.planId);
  const fertig = aktiv.uebungen.map((u) => ({ ...u, saetze: u.saetze.filter((s) => s.fertig) })).filter((u) => u.saetze.length);
  const saetze = summe(fertig, (u) => u.saetze.length), offen = summe(aktiv.uebungen, (u) => u.saetze.length) - saetze;

  // Hat sich gegenüber dem Plan etwas geändert (Übungen, Reihenfolge, Satzzahl)?
  const heute = tag(aktiv.start);
  const form = (liste) => JSON.stringify(liste.map((u) => [u.uebungId, u.saetze.length ?? u.saetze]));
  const geaendert = plan && !aktiv.bearbeitet && form(amTag(plan, heute)) !== form(aktiv.uebungen);
  const inPlan = h('input', { type: 'checkbox', checked: true });

  bogen(aktiv.bearbeitet ? 'Änderungen speichern' : 'Training beenden', (k, f, zu) => {
    const volumen = summe(fertig, (u) => summe(u.saetze, (s) => (s.kg ?? 0) * (s.wdh ?? 0)));
    k.append(
      h('dl', { class: 'werte' },
        !aktiv.bearbeitet && h('div', {}, h('dt', {}, 'Dauer'), h('dd', {}, dauer((Date.now() - new Date(aktiv.start)) / 1000))),
        h('div', {}, h('dt', {}, 'Sätze'), h('dd', {}, saetze)),
        h('div', {}, h('dt', {}, 'Bewegt'), h('dd', {}, `${ganz(volumen)} kg`))),
      offen > 0 && h('p', {}, `${offen === 1 ? 'Ein Satz ist' : `${offen} Sätze sind`} nicht abgehakt und ${offen === 1 ? 'wird' : 'werden'} nicht gespeichert.`),
      geaendert && h('label', { class: 'schalter' }, inPlan, h('span', {}, `Übungen, Reihenfolge und Satzzahl in den Plan „${plan.name}“ übernehmen`)));
    f.append(
      knopf('Verwerfen', async () => {
        const text = aktiv.bearbeitet ? 'Das gespeicherte Training bleibt, wie es vorher war.' : 'Alle Eingaben aus diesem Training gehen verloren.';
        if (!await frage('Verwerfen?', text, 'Verwerfen', true)) return;
        await loesche('einstellungen', 'aktivesTraining'); zu(); neu();
      }, 'gefahr'),
      saetze > 0 && knopf('Speichern', async () => {
        const training = {
          id: aktiv.id, planId: aktiv.planId, name: aktiv.name, start: aktiv.start, ende: aktiv.ende ?? new Date().toISOString(),
          uebungen: fertig.map((u) => ({ uebungId: u.uebungId, ...(u.notiz && { notiz: u.notiz }), saetze: u.saetze.map(({ kg, wdh, sek }) => ({ kg, wdh, sek })) })),
        };
        const daten = { trainings: [training], einstellungen: [{ id: 'aktivesTraining', wert: null }] };
        if (geaendert && inPlan.checked) {
          const neuePlan = aktiv.uebungen.map((u) => ({ uebungId: u.uebungId, saetze: Math.max(1, u.saetze.length), nurTag: u.nurTag ?? null }));
          // Übungen, die heute nicht dran waren (z. B. „nur Mo“), bleiben an ihrer Stelle im Plan
          plan.uebungen.forEach((u, i) => { if (u.nurTag != null && u.nurTag !== wochentag(heute)) neuePlan.splice(i, 0, u); });
          daten.plaene = [{ ...plan, uebungen: neuePlan }];
        }
        await schreibeAlles(daten);
        zu(); neu(); scrollTo(0, 0);
        meldung('Training gespeichert');
      }, 'haupt'));
  });
}

// ---------- Plan bearbeiten ----------

async function planBearbeiten(original, neu, istNeu = false) {
  const plan = kopie(original);
  bogen(istNeu ? 'Neuer Plan' : 'Plan bearbeiten', async (k, f, zu, male) => {
    const uebungen = new Map((await alle('uebungen')).map((u) => [u.id, u]));
    k.append(
      feld('Name', h('input', { type: 'text', value: plan.name, oninput: (e) => { plan.name = e.target.value; } })),
      h('div', { class: 'feld' }, h('span', {}, 'Feste Tage'), h('div', { class: 'tage' }, WOCHE.map(([nr, name]) => h('button', {
        type: 'button', 'aria-pressed': String(plan.tage.includes(nr)),
        onclick: () => { plan.tage = plan.tage.includes(nr) ? plan.tage.filter((x) => x !== nr) : [...plan.tage, nr]; male(); },
      }, name)))),
      plan.uebungen.map((e, i) => h('div', { class: 'planzeile' },
        h('b', {}, uebungen.get(e.uebungId)?.name ?? 'Unbekannte Übung'),
        h('div', {},
          symbolKnopf('hoch', 'Nach oben', () => { plan.uebungen.splice(i - 1, 0, plan.uebungen.splice(i, 1)[0]); male(); }, { disabled: i === 0 }),
          symbolKnopf('runter', 'Nach unten', () => { plan.uebungen.splice(i + 1, 0, plan.uebungen.splice(i, 1)[0]); male(); }, { disabled: i === plan.uebungen.length - 1 }),
          h('span', { class: 'stufen' }, symbolKnopf('minus', 'Ein Satz weniger', () => { e.saetze = Math.max(1, e.saetze - 1); male(); }), h('b', {}, `${e.saetze} S.`), symbolKnopf('plus', 'Ein Satz mehr', () => { e.saetze++; male(); })),
          h('select', { 'aria-label': 'An welchen Tagen', onchange: (x) => { e.nurTag = x.target.value === '' ? null : Number(x.target.value); } },
            h('option', { value: '' }, 'immer'), WOCHE.map(([nr, name]) => h('option', { value: String(nr), selected: e.nurTag === nr }, `nur ${name}`))),
          symbolKnopf('kreuz', 'Aus dem Plan entfernen', () => { plan.uebungen.splice(i, 1); male(); })))),
      h('div', { class: 'menue' }, knopf('Übung hinzufügen', () => uebungWaehlen((id) => { plan.uebungen.push({ uebungId: id, saetze: 2, nurTag: null }); male(); })),
        !istNeu && knopf('Plan löschen', async () => {
          if (!await frage('Plan löschen?', 'Deine gespeicherten Trainings bleiben erhalten.', 'Löschen', true)) return;
          await loesche('plaene', plan.id); zu(); neu();
        }, 'gefahr')));
    f.append(knopf('Plan speichern', async () => {
      if (!plan.name.trim()) return meldung('Gib dem Plan zuerst einen Namen.');
      // Ein Wochentag gehört immer nur zu einem Plan
      const andere = (await alle('plaene')).filter((p) => p.id !== plan.id).map((p) => ({ ...p, tage: p.tage.filter((t) => !plan.tage.includes(t)) }));
      await schreibeAlles({ plaene: [...andere, { ...plan, name: plan.name.trim() }] });
      zu(); neu();
    }, 'haupt'));
  });
}

async function uebungWaehlen(waehle) {
  let suche = '';
  bogen('Übung wählen', async (k, f, zu) => {
    const uebungen = (await alle('uebungen')).filter((u) => !u.archiviert).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    const liste = h('ul', { class: 'liste' });
    const fuelle = () => liste.replaceChildren(...uebungen.filter((u) => u.name.toLowerCase().includes(suche.toLowerCase()))
      .map((u) => h('li', {}, h('button', { type: 'button', class: 'listenzeile', onclick: () => { zu(); waehle(u.id); } }, figur(u), h('b', { class: 'mitte' }, u.name)))));
    k.append(h('input', { type: 'search', placeholder: 'Übung suchen', 'aria-label': 'Übung suchen', oninput: (e) => { suche = e.target.value; fuelle(); } }), liste);
    fuelle();
    f.append(knopf('Neue Übung anlegen', () => neueUebung(suche, (id) => { zu(); waehle(id); }), 'haupt'));
  });
}

const muskelWahl = (u) => feld('Muskel', h('select', { onchange: (e) => { u.muskel = e.target.value; } }, Object.entries(MUSKELN).map(([id, [name]]) => h('option', { value: id, selected: muskelVon(u) === id }, name))));

function neueUebung(name, fertig) {
  const u = { id: neueId(), name, art: 'gewicht', notiz: '', muskel: 'ganz' };
  bogen('Neue Übung', (k, f, zu) => {
    k.append(feld('Name', h('input', { type: 'text', value: name, oninput: (e) => { u.name = e.target.value; } })),
      auswahl([['gewicht', 'Gewicht und Wdh.'], ['zeit', 'Sekunden']], u.art, (w) => { u.art = w; }, 'Art'), muskelWahl(u));
    f.append(knopf('Übung anlegen', async () => {
      if (!u.name.trim()) return meldung('Gib der Übung zuerst einen Namen.');
      await speichere('uebungen', { ...u, name: u.name.trim() }); zu(); fertig(u.id);
    }, 'haupt'));
  });
}

// ---------- Verlauf und Übungen ----------

// Welche Übungen haben in welchem Training einen neuen Bestwert gebracht? Map: Trainings-id -> [{ u, text }]
// trainings: neueste zuerst
export function sammleRekorde(trainings, uebungen) {
  const beste = new Map(), rekorde = new Map();
  for (const t of [...trainings].reverse()) for (const e of t.uebungen) {
    const u = uebungen.get(e.uebungId), satz = besterSatz([{ ...e, start: t.start }], u);
    if (!satz) continue;
    const schluessel = `${e.uebungId}${!!satz.kg}`, vorher = beste.get(schluessel), jetzt = wertung(satz, u);
    if (vorher != null && jetzt > vorher + 1e-9) rekorde.set(t.id, [...(rekorde.get(t.id) ?? []), { u, text: satzTextLang(satz, u) }]);
    beste.set(schluessel, Math.max(vorher ?? 0, jetzt));
  }
  return rekorde;
}

function zeigeVerlauf(inhalt, neu, { uebungen, trainings }) {
  if (!trainings.length) return inhalt.append(leer('Noch kein Training gespeichert. Starte unter „Pläne“ dein erstes.'));
  const rekorde = sammleRekorde(trainings, uebungen);
  inhalt.append(...trainings.map((t) => {
    const minuten = Math.round((new Date(t.ende) - new Date(t.start)) / 60000), n = rekorde.get(t.id)?.length;
    return h('section', { class: 'verlauf' }, h('button', { type: 'button', 'aria-label': `${t.name}, ${benannt(tag(t.start))}`, onclick: () => trainingsDetail(t, uebungen, neu) },
      h('span', { class: 'zeile' }, h('b', { class: 'titel' }, t.name), h('span', { class: 'hinweis' }, benannt(tag(t.start)))),
      h('span', { class: 'fakten' },
        // Über 4 Stunden heißt: vergessen zu beenden. Dann lieber keine Dauer zeigen.
        minuten > 0 && minuten <= 240 && h('span', {}, `${minuten} Min.`), h('span', {}, `${ganz(volumenVon(t.uebungen))} kg`), h('span', {}, anzahl(saetzeVon(t.uebungen), 'Satz', 'Sätze')),
        n && h('span', { class: 'rekorde' }, symbol('pokal'), anzahl(n, 'Bestwert', 'Bestwerte'))),
      t.uebungen.slice(0, 3).map((e) => { const u = uebungen.get(e.uebungId); return h('span', { class: 'kleinzeile' }, figur(u), `${e.saetze.length} × ${u?.name ?? 'Unbekannte Übung'}`); }),
      t.uebungen.length > 3 && h('span', { class: 'hinweis' }, `und ${anzahl(t.uebungen.length - 3, 'weitere Übung', 'weitere Übungen')}`)));
  }));
}

function trainingsDetail(t, uebungen, neu) {
  bogen(`${t.name}, ${mittel(tag(t.start))}`, (k, f, zu) => {
    k.append(...t.uebungen.map((e) => { const u = uebungen.get(e.uebungId); return h('div', { class: 'detail mitfigur' }, figur(u), h('b', {}, u?.name ?? 'Unbekannte Übung'), h('p', {}, e.saetze.map((s) => satzTextLang(s, u)).join(', ')), e.notiz && h('p', { class: 'notiz' }, e.notiz)); }));
    f.append(knopf('Löschen', async () => {
      if (!await frage('Training löschen?', 'Das Training verschwindet auch aus Verlauf und Bestwerten.', 'Löschen', true)) return;
      await loesche('trainings', t.id); zu(); neu();
    }, 'gefahr'), knopf('Bearbeiten', async () => {
      await setzeEinstellung('aktivesTraining', { ...kopie(t), bearbeitet: true, uebungen: t.uebungen.map((u) => ({ ...u, saetze: u.saetze.map((s) => ({ ...s, fertig: true })) })) });
      zu(); neu(); scrollTo(0, 0);
    }));
  });
}

function zeigeUebungen(inhalt, neu, { uebungen, trainings }) {
  const liste = [...uebungen.values()].filter((u) => !u.archiviert).map((u) => ({ u, e: einheiten(trainings, u.id) }))
    .sort((a, b) => (b.e.length > 0) - (a.e.length > 0) || a.u.name.localeCompare(b.u.name, 'de'));
  inhalt.append(h('ul', { class: 'liste' }, liste.map(({ u, e }) => h('li', {},
    h('button', { type: 'button', class: 'listenzeile', onclick: () => uebungsDetail(u.id, neu) },
      figur(u), h('b', { class: 'mitte' }, u.name), h('span', { class: 'wert' }, e.length ? satzTextLang(besterSatz(e, u), u) : '–'))))),
  h('div', { class: 'menue' }, knopf('Neue Übung anlegen', () => neueUebung('', neu))));
}

async function uebungsDetail(id, neu) {
  const u = await hole('uebungen', id);
  if (!u) return;
  const liste = einheiten(await alle('trainings'), id);
  bogen(u.name, (k, f, zu) => {
    if (liste.length) {
      const best = besterSatz(liste, u), mitGewicht = !!best?.kg;
      // Pro Einheit der beste Satz, der sich mit dem Bestwert vergleichen lässt
      const punkte = liste.map((e) => ({ x: +new Date(e.start), satz: besterSatz([e], u, mitGewicht) })).filter((p) => p.satz).reverse().map((p) => ({ x: p.x, y: wertung(p.satz, u) }));
      k.append(h('dl', { class: 'werte' },
        h('div', {}, h('dt', {}, 'Bestwert'), h('dd', {}, satzTextLang(best, u))),
        mitGewicht && h('div', {}, h('dt', {}, 'Geschätztes Maximum'), h('dd', {}, `${zahl(wertung(best, u), 0)} kg`)),
        h('div', {}, h('dt', {}, 'Einheiten'), h('dd', {}, liste.length))));
      if (punkte.length > 1) {
        const einheit = istZeit(u) ? 's' : mitGewicht ? 'kg' : 'Wdh.';
        k.append(h('h3', {}, mitGewicht ? 'Geschätztes Maximum für 1 Wiederholung' : 'Bester Satz pro Einheit'),
          linie({ punkte, format: (y) => `${zahl(y, 0)} ${einheit}`, beschreibung: `Verlauf von ${u.name}` }));
      }
    } else k.append(leer('Noch keine Werte. Sie erscheinen nach dem ersten Training mit dieser Übung.'));
    k.append(
      feld('Name', h('input', { type: 'text', value: u.name, oninput: (e) => { u.name = e.target.value; } })),
      muskelWahl(u),
      feld('Angepinnte Notiz', h('textarea', { rows: 3, value: u.notiz ?? '', oninput: (e) => { u.notiz = e.target.value; } }), 'Steht im Training unter dem Namen, zum Beispiel deine Sitzeinstellung.'),
      liste.length > 0 && h('h3', {}, 'Verlauf'),
      ...liste.slice(0, 60).map((e) => h('div', { class: 'detail' }, h('b', {}, mittel(tag(e.start))), h('p', {}, e.saetze.map((s) => satzTextLang(s, u)).join(', ')), e.notiz && h('p', { class: 'notiz' }, e.notiz))));
    f.append(knopf('Übung löschen', async () => {
      if (!await frage('Übung löschen?', 'Sie verschwindet aus allen Plänen. Vergangene Trainings bleiben erhalten.', 'Löschen', true)) return;
      const plaene = (await alle('plaene')).map((p) => ({ ...p, uebungen: p.uebungen.filter((e) => e.uebungId !== id) }));
      await schreibeAlles({ plaene, uebungen: [{ ...u, archiviert: true }] }); zu(); neu();
    }, 'gefahr'), knopf('Speichern', async () => {
      if (!u.name.trim()) return meldung('Der Name darf nicht leer sein.');
      await speichere('uebungen', { ...u, name: u.name.trim(), notiz: (u.notiz ?? '').trim() }); zu(); neu();
    }, 'haupt'));
  });
}
