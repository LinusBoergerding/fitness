// Zahlen und Daten umrechnen. Alles hier ist reine Rechnung, ohne Oberfläche und Datenbank.

export const zahl = (n, stellen = 1) => n == null ? '' : n.toLocaleString('de-DE', { maximumFractionDigits: stellen });
export const ganz = (n) => Math.round(n ?? 0).toLocaleString('de-DE');

// "82,5" oder "82.5" -> 82.5. Leer oder ungültig -> null.
export function liesZahl(text) {
  const t = String(text ?? '').trim().replace(',', '.');
  return /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? Number(t) : null;
}

// Ein Tag ist immer ein Text wie "2026-12-28", in deutscher Ortszeit.
export function tag(d = new Date()) {
  d = new Date(d);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const alsDatum = (t) => new Date(t + 'T12:00:00');
export function plusTage(t, n) { const d = alsDatum(t); d.setDate(d.getDate() + n); return tag(d); }
export const wochentag = (t) => alsDatum(t).getDay(); // 0 = So, 1 = Mo ... 6 = Sa
export const montag = (t) => plusTage(t, -((wochentag(t) + 6) % 7));
export const WOCHE = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']];

export const kurz = (t) => alsDatum(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
export const mittel = (t) => alsDatum(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
export const lang = (t) => alsDatum(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
export function benannt(t) {
  if (t === tag()) return 'Heute';
  if (t === plusTage(tag(), -1)) return 'Gestern';
  return alsDatum(t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
}

// Sekunden -> "4:05" oder "1:58:20"
export function dauer(sek) {
  sek = Math.max(0, Math.round(sek));
  const h = Math.floor(sek / 3600), m = Math.floor(sek / 60) % 60, s = String(sek % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export const summe = (liste, f) => liste.reduce((s, x) => s + (f(x) || 0), 0);
