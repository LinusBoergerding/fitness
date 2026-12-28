// Kleine Körperfigur, die zeigt, welchen Muskel eine Übung trainiert.

import { h } from './ui.js';

// Gruppe: [Name in der App, hervorgehobene Körperteile, Ausschnitt, von hinten?]
export const MUSKELN = {
  brust: ['Brust', ['brust'], 'oben'],
  ruecken: ['Rücken', ['lat'], 'oben', true],
  schulter: ['Schultern', ['schulter'], 'oben'],
  schulterhinten: ['Hintere Schulter', ['schulter'], 'oben', true],
  bizeps: ['Bizeps', ['oberarm'], 'oben'],
  trizeps: ['Trizeps', ['oberarm'], 'oben', true],
  bauch: ['Bauch', ['bauch'], 'oben'],
  beinevorne: ['Beine vorne', ['oberschenkel'], 'unten'],
  beinehinten: ['Beine hinten', ['oberschenkel', 'po'], 'unten', true],
  waden: ['Waden', ['wade'], 'unten', true],
  ganz: ['Ganzer Körper', ['brust', 'schulter', 'oberarm', 'bauch', 'oberschenkel', 'wade'], 'ganz'],
};

// Zuordnung für die mitgelieferten Übungen. Eigene Übungen merken sich ihre Gruppe selbst (Feld "muskel").
const STANDARD = {
  brust: ['FBF92739', '9DCE2D64', '07B38369', '3601968B'],
  ruecken: ['BC3492DA', '6A6C31A5', '1DF4A847', '729237D1', '914F3A96'],
  schulter: ['D5D0354D', 'DE68C825', '9372FFAA', '878CD1D0'],
  schulterhinten: ['D8281C62', 'B582299E'],
  bizeps: ['37FCC2BB', '36E8F14E', '1E9A6B8E', '7E3BC8B6'],
  trizeps: ['552AB030', 'B5EFBF9C', '68F8A292'],
  bauch: ['EB43ADD4', 'C6C9B8A0'],
  beinevorne: ['70D4EBBF', '0EB695C9', '75A4F6C4'],
  beinehinten: ['2B4B7310', '11A123F3', '72CFFAD5'],
  waden: ['062AB91A'],
};
export const muskelVon = (u) => u?.muskel ?? Object.keys(STANDARD).find((g) => STANDARD[g].includes(u?.id)) ?? 'ganz';

// Linke Körperhälfte, die rechte entsteht durch Spiegeln
const TEILE = {
  schulter: 'M35 36.5C27 35.500 20.500 40 20.500 48C20.500 51 21.500 53 23 54C28 52 32.500 47 35.500 39Z',
  oberarm: 'M22 55.500C18.500 60 16.500 67 16.500 74C17.500 78 21.500 79 24.500 76.500C27.500 70 29 62 29 54C26.500 53.500 24 54 22 55.500Z',
  unterarm: 'M16.500 79C13.500 86 12 94 12 102C13.500 104 16 104 17.500 102.500C21 95 23.500 87 24 79.500C21.500 81.500 18.500 81 16.500 79Z',
  oberschenkel: 'M36.500 103C32.500 114 32.500 130 36.500 146C39.500 148.500 44 148.500 46.500 146C48.500 133 49.200 119 49.200 108C45 107 40.500 105.500 36.500 103Z',
  wade: 'M37 151C33.500 160 34.500 172 38.500 184C40 185.500 43 185.500 44.500 184C47 172 48 160 46 151C43 149.800 39.500 149.800 37 151Z',
};
const VORNE = {
  brust: 'M49.200 41C45 38.500 39.500 38 36.500 39.500C33.500 45 32 50 32.500 54.500C37 60 44.500 60 49.200 56.500Z',
  bauch: 'M49.200 59.500C46 61.500 42.500 62 40 61.500C40 72 40.500 84 42.500 94C44.500 98.500 47 101 49.200 102Z',
  flanke: 'M33 58C33.500 68 35.500 76 35 86C35 91 35.500 96 36.500 100C41 103.500 45 105 49.200 105.500C44.500 102 41.500 98 40.500 92C38.500 82 38 72 38 61.500C36 60.800 34.500 59.500 33 58Z',
};
const HINTEN = {
  lat: 'M49.200 45C44.500 45 39.500 43 36.500 40C32.500 46 31.500 53 32.500 60C34 70 40 79 49.200 85Z',
  flanke: 'M34 68C35.500 75 35.500 82 35.200 87C39.500 89 44.500 90 49.200 90V87.500C42.500 83.500 37 76.500 34 68Z',
  po: 'M35 90C34 95 34.500 99 36 102C40.500 107 46 107.500 49.200 105V92.500C44.500 92.500 39.500 91.800 35 90Z',
};
const AUSSCHNITT = { oben: '6 10 88 88', unten: '3 88 94 94', ganz: '-50 0 200 200' };

export function figur(u) {
  const [, an, ausschnitt, hinten] = MUSKELN[muskelVon(u)] ?? MUSKELN.ganz;
  const haelfte = Object.entries({ ...TEILE, ...(hinten ? HINTEN : VORNE) }).map(([teil, d]) => `<path d="${d}"${an.includes(teil) ? ' class="an"' : ''}/>`).join('');
  const kiste = h('span', { class: 'figur', 'aria-hidden': 'true' });
  // Nur feste Texte aus dieser Datei, keine Eingaben, deshalb ist innerHTML hier unbedenklich
  kiste.innerHTML = `<svg viewBox="${AUSSCHNITT[ausschnitt]}" aria-hidden="true"><path d="M50 7C44.500 7 42 11 42.300 16.500C42.500 21 44 24.500 45.500 26.500V31C43 34 40 35 37 36C41 38 46 38.500 50 40.500C54 38.500 59 38 63 36C60 35 57 34 54.500 31V26.500C56 24.500 57.500 21 57.700 16.500C58 11 55.500 7 50 7Z"/><g>${haelfte}</g><g transform="matrix(-1 0 0 1 100 0)">${haelfte}</g></svg>`;
  return kiste;
}
