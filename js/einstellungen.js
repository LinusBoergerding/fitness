// Einstellungen: Tagesziel, Laufziel, Farbe und Backup.

import { einstellung, setzeEinstellung } from './db.js';
import { h, knopf, zahlFeld, feld, auswahl, bogen, frage, meldung } from './ui.js';
import { tag, mittel, WOCHE } from './format.js';
import { TAGESARTEN } from './auswertung.js';
import { erstelle, lies, spieleEin } from './backup.js';

export const FARBEN = [['blau', 'Blau'], ['gruen', 'Grün'], ['orange', 'Orange'], ['violett', 'Violett']];
export function setzeFarbe(name) { document.documentElement.dataset.farbe = name; }

// Erinnerung, wenn das letzte Backup älter als 14 Tage ist
export async function backupFaellig() {
  const zuletzt = await einstellung('letztesBackup') ?? await einstellung('angelegt');
  return Date.now() - new Date(zuletzt) > 14 * 864e5;
}

function version() {
  return new Promise((ok) => {
    const sw = navigator.serviceWorker?.controller;
    if (!sw) return ok('–');
    const kanal = new MessageChannel();
    kanal.port1.onmessage = (e) => ok(e.data);
    sw.postMessage('version', [kanal.port2]);
    setTimeout(() => ok('–'), 1000);
  });
}

export async function oeffne(neu) {
  const ziel = await einstellung('tagesziel'), lauf = await einstellung('laufziel'), farbe = await einstellung('akzent', 'blau');
  const extra = { intra: await einstellung('gymExtra', 0), cardio: await einstellung('cardioExtra', 0) };
  const woche = structuredClone(await einstellung('woche'));
  const zeit = { h: Math.floor(lauf.sekunden / 3600), m: Math.floor(lauf.sekunden / 60) % 60 };
  let backup = null;

  bogen('Einstellungen', async (k, f, zu, male) => {
    const zielFeld = (name, label) => feld(label, zahlFeld(ziel[name], (n) => { ziel[name] = n; }, { label, ganzzahl: true }));
    const extraFeld = (name, label) => feld(label, zahlFeld(extra[name], (n) => { extra[name] = n; }, { label, ganzzahl: true }));
    const datei = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: (e) => { const d = e.target.files[0]; e.target.value = ''; if (d) importiere(d); } });
    const zuletzt = await einstellung('letztesBackup');

    k.append(
      h('h3', {}, 'Tagesziel'), h('div', { class: 'zwei' }, zielFeld('p', 'Protein (g)'), zielFeld('f', 'Fett (g)'), extraFeld('intra', 'Intra am Gymtag (kcal)'), extraFeld('cardio', 'Cardio extra (kcal)')),
      h('p', { class: 'hinweis' }, 'Kohlenhydrate ergeben sich aus den übrigen Kalorien. Hier stellst du deine normale Woche ein, Intra und Cardio kommen dazu. An Ruhetagen gibt es nie Intra.'),
      h('div', {}, WOCHE.map(([nr, name]) => h('div', { class: 'wochenzeile' }, h('b', {}, name),
        h('select', { 'aria-label': `Tagesart ${name}`, onchange: (e) => { woche[nr].art = e.target.value; } }, Object.entries(TAGESARTEN).map(([id, text]) => h('option', { value: id, selected: woche[nr].art === id }, text))),
        zahlFeld(woche[nr].kcal, (n) => { woche[nr].kcal = n; }, { label: `Kalorien ${name}`, ganzzahl: true }),
        h('label', { class: 'intra' }, h('input', { type: 'checkbox', 'aria-label': `Intra ${name}`, checked: woche[nr].intra !== false, onchange: (e) => { woche[nr].intra = e.target.checked; } }), 'Intra')))),
      h('h3', {}, 'Halbmarathon-Ziel'), h('div', { class: 'zwei' }, feld('Std.', zahlFeld(zeit.h, (n) => { zeit.h = n; }, { label: 'Stunden', ganzzahl: true })), feld('Min.', zahlFeld(zeit.m, (n) => { zeit.m = n; }, { label: 'Minuten', ganzzahl: true }))),
      h('h3', {}, 'Farbe'), auswahl(FARBEN, document.documentElement.dataset.farbe ?? farbe, async (w) => { setzeFarbe(w); await setzeEinstellung('akzent', w); }, 'Farbe'),
      h('h3', {}, 'Backup'),
      h('p', { class: 'hinweis' }, `${zuletzt ? `Letztes Backup: ${mittel(tag(zuletzt))}.` : 'Noch kein Backup gemacht.'} Deine Daten liegen nur auf diesem iPhone. Wenn du das App-Symbol löschst, sind sie weg.`),
      h('div', { class: 'menue' },
        backup
          ? knopf('Backup-Datei sichern', () => sichere(), 'haupt')
          : knopf('Backup erstellen', async (e) => { e.target.disabled = true; e.target.textContent = 'Wird erstellt …'; try { backup = await erstelle(); } catch { meldung('Das Backup hat nicht geklappt. Versuch es noch einmal.'); } male(); }),
        knopf('Datei importieren', () => datei.click()), datei),
      h('p', { class: 'hinweis' }, `App-Version ${await version()}`));
    f.append(knopf('Ziele speichern', async () => {
      const sekunden = (zeit.h ?? 0) * 3600 + (zeit.m ?? 0) * 60;
      if (ziel.p == null || ziel.f == null || Object.values(woche).some((t) => !(t.kcal > 0))) return meldung('Trag Protein, Fett und für jeden Tag Kalorien ein.');
      if (Object.values(woche).some((t) => ziel.p * 4 + ziel.f * 9 > t.kcal)) return meldung('Protein und Fett ergeben schon mehr Kalorien als ein Tagesziel.');
      if (sekunden < 3600) return meldung('Trag eine Zielzeit ab 1 Stunde ein.');
      await setzeEinstellung('tagesziel', ziel); await setzeEinstellung('gymExtra', extra.intra ?? 0); await setzeEinstellung('cardioExtra', extra.cardio ?? 0); await setzeEinstellung('woche', woche); await setzeEinstellung('laufziel', { sekunden });
      zu(); neu(); meldung('Ziele gespeichert');
    }, 'haupt'));

    async function sichere() {
      const name = `fitness-backup-${tag()}.json`, d = new File([backup], name, { type: 'application/json' });
      if (navigator.canShare?.({ files: [d] })) {
        // Öffnet das Teilen-Menü des iPhones, dort „In Dateien sichern“ wählen
        try { await navigator.share({ files: [d] }); } catch (e) { if (e.name === 'AbortError') return; return meldung('Teilen hat nicht geklappt. Versuch es noch einmal.'); }
      } else {
        const adresse = URL.createObjectURL(d);
        h('a', { href: adresse, download: name }).click();
        setTimeout(() => URL.revokeObjectURL(adresse), 60000);
      }
      await setzeEinstellung('letztesBackup', new Date().toISOString());
      backup = null; male(); neu();
    }
  });

  async function importiere(datei) {
    try {
      const inhalt = await lies(datei), n = (s) => inhalt.daten[s]?.length ?? 0;
      const mengen = [['trainings', 'Trainings'], ['essen', 'Essenseinträge'], ['gewicht', 'Gewichtswerte'], ['fotos', 'Bilder'], ['laeufe', 'Läufe'], ['vorsaetze', 'Vorsätze'], ['termine', 'Termine'], ['masse', 'Körpermaße'], ['erholung', 'Erholungswerte']].filter(([s]) => n(s)).map(([s, t]) => `${n(s)} ${t}`).join(', ') || 'keine Einträge';
      const ganzes = inhalt.art === 'backup';
      const ok = ganzes
        ? await frage('Backup einspielen?', `Das Backup vom ${mittel(tag(inhalt.erstellt))} enthält ${mengen}. Alles, was gerade in der App ist, wird dadurch ersetzt.`, 'Alles ersetzen', true)
        : await frage('Daten hinzufügen?', `Die Datei enthält ${mengen}. Deine vorhandenen Daten bleiben erhalten.`, 'Hinzufügen');
      if (!ok) return;
      await spieleEin(inhalt);
      sessionStorage.setItem('nachricht', ganzes ? 'Backup eingespielt' : 'Daten hinzugefügt');
      location.reload();
    } catch (e) { meldung(e.name === 'QuotaExceededError' ? 'Auf dem iPhone ist nicht genug Platz frei.' : e.message); }
  }
}
