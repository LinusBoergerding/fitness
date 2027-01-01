// Auswertungen, die mehrere Reiter brauchen: Gymtag ja/nein, Tagesziel, Serie und Wochenbilanz.

import { alle, einstellung, setzeEinstellung } from './db.js';
import { tag, plusTage, montag, wochentag, summe } from './format.js';

// ---------- Gymtag und Tagesziel ----------

// Gymtag ist jeder Wochentag, der in einem Plan als fester Tag steht.
// Mit "ausnahmen" lässt sich ein einzelner Tag umstellen, z. B. { "2027-01-04": false }.
export const istGymtag = (t, plaene, ausnahmen = {}) => ausnahmen[t] ?? plaene.some((p) => p.tage.includes(wochentag(t)));

export async function ladeTagesziel(t) {
  const [ziel, extra, ausnahmen, plaene] = await Promise.all([einstellung('tagesziel'), einstellung('gymExtra', 0), einstellung('gymAusnahmen', {}), alle('plaene')]);
  const gym = istGymtag(t, plaene, ausnahmen);
  return { ...ziel, kcal: ziel.kcal + (gym ? extra : 0), gym, extra };
}

export async function stelleGymtagUm(t, gym) {
  const ausnahmen = { ...await einstellung('gymAusnahmen', {}) }, plaene = await alle('plaene');
  if (istGymtag(t, plaene) === gym) delete ausnahmen[t]; else ausnahmen[t] = gym;
  await setzeEinstellung('gymAusnahmen', ausnahmen);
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
