// Backup: alle Daten inklusive Bilder in eine einzige Datei schreiben und wieder einlesen.

import { SPEICHER, alle, schreibeAlles } from './db.js';

const APP = 'linus-fitness';
const FORMAT = 1;
// Diese Tabellen gab es von Anfang an. Spätere dürfen in alten Backups fehlen, sie bleiben dann unverändert.
const PFLICHT = ['einstellungen', 'uebungen', 'plaene', 'trainings', 'lebensmittel', 'mahlzeiten', 'essen', 'gewicht', 'fotos', 'laeufe'];

const alsText = (foto) => new Promise((ok, fehler) => {
  const leser = new FileReader();
  leser.onload = () => ok(leser.result.split(',')[1]);
  leser.onerror = () => fehler(leser.error);
  leser.readAsDataURL(new Blob([foto.daten]));
});
function alsDaten(text) {
  const roh = atob(text), bytes = new Uint8Array(roh.length);
  for (let i = 0; i < roh.length; i++) bytes[i] = roh.charCodeAt(i);
  return bytes.buffer;
}

export async function erstelle() {
  // Stück für Stück zusammensetzen, damit auch viele Bilder in den Speicher passen
  const teile = [`{"app":"${APP}","format":${FORMAT},"art":"backup","erstellt":"${new Date().toISOString()}","daten":{`];
  for (const [i, s] of SPEICHER.entries()) {
    teile.push(`${i ? ',' : ''}"${s}":[`);
    for (const [j, eintrag] of (await alle(s)).entries()) {
      teile.push((j ? ',' : '') + JSON.stringify(s === 'fotos' ? { ...eintrag, daten: await alsText(eintrag) } : eintrag));
    }
    teile.push(']');
  }
  teile.push('}}');
  return new Blob(teile, { type: 'application/json' });
}

// Prüft die Datei, ohne etwas zu verändern
export async function lies(datei) {
  let inhalt;
  try { inhalt = JSON.parse(await datei.text()); } catch { throw new Error('Das ist keine lesbare Backup-Datei.'); }
  if (inhalt?.app !== APP || typeof inhalt.daten !== 'object') throw new Error('Diese Datei stammt nicht aus dieser App.');
  if (inhalt.format > FORMAT) throw new Error('Das Backup kommt aus einer neueren Version. Aktualisiere zuerst die App.');
  for (const [s, eintraege] of Object.entries(inhalt.daten)) {
    if (!SPEICHER.includes(s) || !Array.isArray(eintraege) || eintraege.some((e) => typeof e?.id !== 'string')) throw new Error('Die Datei ist beschädigt.');
  }
  if (inhalt.art === 'backup' && PFLICHT.some((s) => !inhalt.daten[s])) throw new Error('Das Backup ist unvollständig.');
  try { for (const f of inhalt.daten.fotos ?? []) f.daten = alsDaten(f.daten); } catch { throw new Error('Die Bilder in der Datei sind beschädigt.'); }
  return inhalt;
}

export async function spieleEin(inhalt) {
  // Ein ganzes Backup ersetzt alles. Klappt dabei etwas nicht, bleibt der alte Stand vollständig erhalten.
  if (inhalt.art === 'backup') return schreibeAlles(inhalt.daten, true);

  // Eine Ergänzung (z. B. der Hevy-Verlauf) kommt zu den vorhandenen Daten dazu und überschreibt nichts.
  // Nur leere Notizen an vorhandenen Übungen werden gefüllt.
  const neu = {};
  for (const [s, eintraege] of Object.entries(inhalt.daten)) {
    const da = new Map((await alle(s)).map((e) => [e.id, e]));
    neu[s] = eintraege.filter((e) => !da.has(e.id) && e.name !== '');
    if (s === 'uebungen') for (const e of eintraege) if (da.has(e.id) && e.notiz && !da.get(e.id).notiz) neu[s].push({ ...da.get(e.id), notiz: e.notiz });
  }
  return schreibeAlles(neu);
}
