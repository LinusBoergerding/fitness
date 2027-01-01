// Start der App: baut Kopfzeile und Reiter auf und zeigt den gewählten Bereich.

import { legeStartdatenAn, bringeAufStand } from './startdaten.js';
import { einstellung } from './db.js';
import { h, symbol, symbolKnopf, meldung } from './ui.js';
import { tag } from './format.js';
import { oeffne, setzeFarbe, backupFaellig } from './einstellungen.js';
import * as training from './training.js';
import * as essen from './essen.js';
import * as koerper from './koerper.js';
import * as laufen from './laufen.js';
import * as kalender from './kalender.js';
import { oeffneVorsaetze } from './vorsaetze.js';

// Neuer Reiter? Datei mit "export async function zeige(seite, neu)" anlegen, hier eintragen
// und den Dateinamen in sw.js ergänzen. Das Symbol (gleicher Name wie die id) kommt in js/symbole.js.
const REITER = [
  { id: 'training', name: 'Training', modul: training },
  { id: 'essen', name: 'Essen', modul: essen },
  { id: 'koerper', name: 'Körper', modul: koerper },
  { id: 'laufen', name: 'Laufen', modul: laufen },
  { id: 'kalender', name: 'Kalender', modul: kalender },
];

let aktuell = REITER[0];
let zuletztGezeigt = '';
const seite = document.getElementById('seite');

async function zeige() {
  zuletztGezeigt = tag();
  const zahnrad = symbolKnopf('zahnrad', 'Einstellungen und Backup', () => oeffne(zeige));
  if (await backupFaellig()) { zahnrad.classList.add('faellig'); zahnrad.setAttribute('aria-label', 'Einstellungen, Backup ist fällig'); }
  document.getElementById('kopf').replaceChildren(h('h1', {}, aktuell.name), h('div', { class: 'kopfknoepfe' }, symbolKnopf('ziel', 'Vorsätze', oeffneVorsaetze), zahnrad));
  document.getElementById('leiste').replaceChildren(...REITER.map((r) => h('button', {
    type: 'button', 'aria-current': r === aktuell ? 'page' : null,
    onclick: () => { aktuell = r; zeige(); scrollTo(0, 0); },
  }, symbol(r.id), r.name)));
  await aktuell.modul.zeige(seite, zeige);
}

addEventListener('unhandledrejection', (e) => { console.error(e.reason); meldung(`Das hat nicht geklappt: ${e.reason?.message ?? 'unbekannter Fehler'}`); });

// Nach Mitternacht beim Zurückkehren auf den neuen Tag wechseln
document.addEventListener('visibilitychange', () => { if (!document.hidden && zuletztGezeigt && zuletztGezeigt !== tag() && !document.querySelector('dialog[open]')) zeige(); });

// Platz für die Tastatur, damit sie in einem Bogen keine Knöpfe verdeckt
visualViewport?.addEventListener('resize', () => document.documentElement.style.setProperty('--tastatur', `${Math.max(0, innerHeight - visualViewport.height)}px`));

async function starteServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hatteSchon = !!navigator.serviceWorker.controller;
  let laedt = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatteSchon && !laedt) { laedt = true; location.reload(); } });
  const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  const melde = () => { if (reg.waiting && navigator.serviceWorker.controller) meldung('Neue Version verfügbar', 'Aktualisieren', () => reg.waiting.postMessage('aktualisieren')); };
  melde();
  reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', melde));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
}

try {
  await legeStartdatenAn();
  await bringeAufStand();
  setzeFarbe(await einstellung('akzent', 'blau'));
  await zeige();
  navigator.storage?.persist?.(); // bittet iOS, die Daten nicht automatisch aufzuräumen
  const nachricht = sessionStorage.getItem('nachricht');
  if (nachricht) { sessionStorage.removeItem('nachricht'); meldung(nachricht); }
  starteServiceWorker().catch(console.error);
} catch (e) {
  console.error(e);
  seite.replaceChildren(h('p', { class: 'leer' }, `Die App konnte ihre Daten nicht öffnen (${e.message}). Schließ sie ganz und öffne sie neu. Lösch das App-Symbol nicht, sonst sind deine Daten weg.`));
}
