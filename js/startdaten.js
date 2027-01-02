// Startdaten: werden nur beim allerersten Öffnen gespeichert. Danach änderst du alles direkt in der App.
// (Änderungen an dieser Datei haben auf eine schon benutzte App keine Wirkung.)
// Diese Datei ist auf GitHub öffentlich. Schreib hier also nichts Privates hinein.

import { schreibeAlles, einstellung, setzeEinstellung } from './db.js';

// id: [Name, Art]   Art "gewicht" = kg + Wiederholungen, "zeit" = Sekunden
const UEBUNGEN = {
  'D5D0354D': ['Seitheben (Maschine)', 'gewicht'],
  'FBF92739': ['Schräge Brustpresse (Maschine)', 'gewicht'],
  '9DCE2D64': ['Butterfly', 'gewicht'],
  'DE68C825': ['Seitheben einarmig (Kabel)', 'gewicht'],
  '552AB030': ['Trizepsdrücken einarmig (Kabel)', 'gewicht'],
  'B5EFBF9C': ['Trizeps über Kopf (Kabel)', 'gewicht'],
  'EB43ADD4': ['Crunch (Maschine)', 'gewicht'],
  'BC3492DA': ['Rudern von oben, einseitig (Maschine)', 'gewicht'],
  '6A6C31A5': ['Latzug (Kabel)', 'gewicht'],
  '1DF4A847': ['Rudern sitzend (Maschine)', 'gewicht'],
  'D8281C62': ['Reverse Fliegende (Maschine)', 'gewicht'],
  '37FCC2BB': ['Bizepscurl (Kurzhantel)', 'gewicht'],
  '36E8F14E': ['Hammer Curl (Kabel)', 'gewicht'],
  '1E9A6B8E': ['Preacher Curl (Maschine)', 'gewicht'],
  '70D4EBBF': ['Jump Squat', 'gewicht'],
  '0EB695C9': ['Beinpresse sitzend', 'gewicht'],
  '2B4B7310': ['Rumänisches Kreuzheben (Langhantel)', 'gewicht'],
  '11A123F3': ['Beinbeugen sitzend', 'gewicht'],
  '75A4F6C4': ['Beinstrecken', 'gewicht'],
  '062AB91A': ['Wadenheben sitzend', 'gewicht'],
  'C6C9B8A0': ['Plank', 'zeit'],
  '527DA061': ['Dehnen', 'zeit'],
  '9372FFAA': ['Seitheben sitzend (Kurzhantel)', 'gewicht'],
  '07B38369': ['Schrägbankdrücken (Kurzhantel)', 'gewicht'],
  '3601968B': ['Bankdrücken (Kurzhantel)', 'gewicht'],
  '878CD1D0': ['Schulterdrücken (Kurzhantel)', 'gewicht'],
  '68F8A292': ['Skullcrusher (Kurzhantel)', 'gewicht'],
  '729237D1': ['Klimmzug', 'gewicht'],
  '914F3A96': ['Rudern brustgestützt (Kurzhantel)', 'gewicht'],
  'B582299E': ['Reverse Fliegende brustgestützt (Kurzhantel)', 'gewicht'],
  '7E3BC8B6': ['Hammer Curl (Kurzhantel)', 'gewicht'],
  '72CFFAD5': ['Rumänisches Kreuzheben (Kurzhantel)', 'gewicht'],
};

// tage: 1 = Mo ... 6 = Sa, 0 = So.   uebungen: [id, Sätze, nur an diesem Wochentag]
const PLAENE = [
  { id: 'push', name: 'Push', tage: [1, 4], uebungen: [['D5D0354D', 2], ['FBF92739', 3], ['9DCE2D64', 2], ['DE68C825', 2], ['552AB030', 2], ['B5EFBF9C', 1], ['EB43ADD4', 3, 1]] },
  { id: 'pull', name: 'Pull', tage: [2, 5], uebungen: [['BC3492DA', 2], ['6A6C31A5', 2], ['1DF4A847', 2], ['D8281C62', 2], ['37FCC2BB', 2], ['36E8F14E', 2], ['EB43ADD4', 2, 5]] },
  { id: 'beine', name: 'Beine', tage: [3], uebungen: [['70D4EBBF', 5], ['0EB695C9', 2], ['2B4B7310', 2], ['11A123F3', 2], ['75A4F6C4', 2], ['062AB91A', 2], ['EB43ADD4', 3], ['C6C9B8A0', 4], ['527DA061', 1]] },
  { id: 'push-home', name: 'Push Home', tage: [], uebungen: [['9372FFAA', 4], ['07B38369', 3], ['3601968B', 2], ['878CD1D0', 2], ['68F8A292', 3], ['70D4EBBF', 3]] },
  { id: 'pull-home', name: 'Pull Home', tage: [], uebungen: [['729237D1', 6], ['914F3A96', 3], ['B582299E', 2], ['37FCC2BB', 2], ['7E3BC8B6', 2], ['72CFFAD5', 2]] },
  { id: 'zusatz', name: 'Zusatz', tage: [], uebungen: [['9372FFAA', 3], ['C6C9B8A0', 2]] },
];

// Geschätzte Nährwerte: id: [Name, Einheit, kcal, Protein, Kohlenhydrate, Fett]
// Bei g und ml gelten sie für 100, bei allem anderen (Stück, Scheibe) für 1.
const LEBENSMITTEL = {
  haferflocken: ['Haferflocken', 'g', 370, 13, 59, 7],
  proteinpulver: ['Proteinpulver', 'g', 358, 60, 16, 6],
  cornflakes: ['Cornflakes (ungezuckert)', 'g', 370, 7, 82, 1],
  nussmus: ['Erdnussmus', 'g', 600, 25, 12, 50],
  mandelmus: ['Mandelmus', 'g', 620, 21, 7, 55],
  mandelmilch: ['Mandelmilch (ungesüßt)', 'ml', 13, 0.5, 0.1, 1.1],
  hafermilch: ['Hafermilch', 'ml', 28, 0.3, 4.3, 0.7],
  flohsamen: ['Flohsamenschalen', 'g', 200, 2, 2, 1],
  apfel: ['Apfel', 'Stück', 95, 0.4, 23, 0.3],
  birne: ['Birne (klein)', 'Stück', 80, 0.5, 18, 0.2],
  maltodextrin: ['Maltodextrin', 'g', 380, 0, 95, 0],
  suesskartoffel: ['Süßkartoffel', 'g', 86, 1.6, 17, 0.1],
  kartoffel: ['Kartoffeln', 'g', 76, 2, 16, 0.1],
  soja: ['Sojaschnetzel (trocken)', 'g', 340, 50, 16, 1],
  gemuese: ['Gemüsemischung (TK)', 'g', 38, 2.5, 4.4, 0.5],
  moehre: ['Möhren', 'g', 42, 0.9, 7, 0.2],
  paprika: ['Paprika', 'g', 32, 1, 5.5, 0.3],
  skyr: ['Skyr', 'g', 63, 11, 4, 0.2],
  beeren: ['Beerenmix (TK)', 'g', 45, 1, 8, 0.4],
  olivenoel: ['Olivenöl', 'ml', 820, 0, 0, 91],
  brot: ['Bauernschnitte', 'Scheibe', 125, 3.3, 24, 0.7],
  ei: ['Ei (L)', 'Stück', 90, 7.5, 0.4, 6.5],
  ketchup: ['Light-Ketchup', 'g', 45, 1, 9, 0.1],
};

const MAHLZEITEN = [
  ['pre', 'Pre-Workout', [['haferflocken', 80], ['proteinpulver', 50], ['cornflakes', 20], ['nussmus', 15], ['mandelmilch', 100], ['flohsamen', 5], ['apfel', 1]]],
  ['intra', 'Intra-Workout', [['maltodextrin', 30]]],
  ['bowl', 'Süßkartoffel-Bowl', [['suesskartoffel', 410], ['soja', 50], ['gemuese', 300], ['skyr', 100], ['olivenoel', 10]]],
  ['shake', 'Shake', [['proteinpulver', 35], ['mandelmilch', 500]]],
  ['skyrbowl', 'Skyr-Bowl', [['skyr', 350], ['beeren', 150], ['cornflakes', 50]]],
  ['broteier', 'Brot und Eier', [['brot', 4], ['ei', 4]]],
];

export async function legeStartdatenAn() {
  if (await einstellung('angelegt')) return;
  await schreibeAlles({
    uebungen: Object.entries(UEBUNGEN).map(([id, [name, art]]) => ({ id, name, art, notiz: '' })),
    plaene: PLAENE.map((p, i) => ({ ...p, reihe: i, uebungen: p.uebungen.map(([uebungId, saetze, nurTag = null]) => ({ uebungId, saetze, nurTag })) })),
    lebensmittel: Object.entries(LEBENSMITTEL).map(([id, [name, einheit, kcal, p, k, f]]) => ({ id, name, einheit, kcal, p, k, f })),
    mahlzeiten: MAHLZEITEN.map(([id, name, z], reihe) => ({ id, name, reihe, zutaten: z.map(([lebensmittelId, menge]) => ({ lebensmittelId, menge })) })),
    einstellungen: [
      { id: 'angelegt', wert: new Date().toISOString() },
      { id: 'tagesziel', wert: { p: 160, f: 60 } },
      { id: 'laufziel', wert: { sekunden: 7200 } },
    ],
  });
}

// Einmalige Anpassungen für Daten aus älteren Versionen
export async function bringeAufStand() {
  const stand = await einstellung('datenstand', 1);
  if (stand < 2) await setzeEinstellung('gymExtra', 114); // Intra-Workout mit 30 g Maltodextrin
  if (stand < 3) {
    const tag = (art, kcal = 3000) => ({ art, kcal });
    await setzeEinstellung('woche', { 1: tag('cardio'), 2: tag('gym'), 3: tag('cardio'), 4: tag('gym'), 5: tag('gym'), 6: tag('ruhe', 2800), 0: tag('ruhe') });
    await setzeEinstellung('cardioExtra', 200);
    // Von Hand umgestellte Tage aus Version 1.2 übernehmen
    const alt = await einstellung('gymAusnahmen', {});
    await setzeEinstellung('tagAusnahmen', Object.fromEntries(Object.entries(alt).map(([t, gym]) => [t, gym ? 'gym' : 'ruhe'])));
    await setzeEinstellung('datenstand', 3);
  }
  if (stand < 4) {
    // Mittwoch: 3.300 kcal (3.100 + 200 Cardio) ohne Intra
    await setzeEinstellung('woche', { ...await einstellung('woche'), 3: { art: 'cardio', kcal: 3100, intra: false } });
    await setzeEinstellung('datenstand', 4);
  }
}
