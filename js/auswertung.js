// Auswertungen, die mehrere Reiter brauchen: Gymtag ja/nein, Tagesziel, Serie und Wochenbilanz.

import { einstellung, setzeEinstellung } from './db.js';
import { tag, plusTage, montag, wochentag, summe } from './format.js';

// ---------- Tagesart und Tagesziel ----------

export const TAGESARTEN = { ruhe: 'Ruhetag', gym: 'Gymtag', cardio: 'Gym + Cardio' };

// woche: für jeden Wochentag (0 = So, 1 = Mo ...) die Tagesart, die Grundkalorien
// und ob es an Gymtagen Intra gibt (intra: false = ohne)
// ausnahmen: einzelne umgestellte Tage, z. B. { "2027-01-04": "ruhe" }
export async function ladeTagesarten() {
  const [woche, ausnahmen] = await Promise.all([einstellung('woche'), einstellung('tagAusnahmen', {})]);
  return { woche, ausnahmen };
}
export const artAm = (t, { woche, ausnahmen }) => ausnahmen[t] ?? woche[wochentag(t)].art;
export const istGymtag = (t, arten) => artAm(t, arten) !== 'ruhe';

// Grundkalorien des Wochentags, an Gymtagen plus Intra, mit Cardio noch einmal mehr
export async function ladeTagesziel(t) {
  const [ziel, intra, extra, arten] = await Promise.all([einstellung('tagesziel'), einstellung('gymExtra', 0), einstellung('cardioExtra', 0), ladeTagesarten()]);
  const art = artAm(t, arten), { kcal: grund, intra: mitIntra = true } = arten.woche[wochentag(t)];
  const teile = { grund, intra: art === 'ruhe' || !mitIntra ? 0 : intra, cardio: art === 'cardio' ? extra : 0 };
  return { p: ziel.p, f: ziel.f, kcal: teile.grund + teile.intra + teile.cardio, art, teile };
}

export async function setzeTagesart(t, art) {
  const { woche, ausnahmen } = await ladeTagesarten(), neu = { ...ausnahmen };
  if (woche[wochentag(t)].art === art) delete neu[t]; else neu[t] = art;
  await setzeEinstellung('tagAusnahmen', neu);
}

// ---------- Gymtage und Serie ----------

export const gymTage = (trainings) => new Set(trainings.map((t) => tag(t.start)));

// Serie: so viele Wochen hintereinander mit mindestens 3 Gymtagen.
// Die laufende Woche zählt erst mit, wenn sie geschafft ist, unterbricht die Serie aber nicht.
export const SERIE_AB = 3;
export function serie(tage, heute = tag()) {
  const inWoche = (w) => Array.from({ length: 7 }, (_, i) => plusTage(w, i)).filter((t) => tage.has(t)).length;
  let woche = montag(heute), n = inWoche(woche) >= SERIE_AB ? 1 : 0;
  for (woche = plusTage(woche, -7); inWoche(woche) >= SERIE_AB; woche = plusTage(woche, -7)) n++;
  return n;
}

// ---------- Woche ----------

export const schnitt = (liste, f) => { const w = liste.map(f).filter((x) => x != null); return w.length ? summe(w, (x) => x) / w.length : null; };
export const inWoche = (liste, woche, datum) => liste.filter((e) => { const t = datum(e); return t >= woche && t <= plusTage(woche, 6); });
