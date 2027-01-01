// Datenbank: einzige Stelle, die mit der IndexedDB auf dem iPhone spricht.
// Jeder "Speicher" ist wie eine Tabelle, jeder Eintrag hat ein Feld "id".

const NAME = 'linus-fitness';
const DB_VERSION = 2;

const NEU_IN_2 = ['vorsaetze', 'termine', 'masse', 'erholung'];
export const SPEICHER = [
  'einstellungen', 'uebungen', 'plaene', 'trainings',
  'lebensmittel', 'mahlzeiten', 'essen', 'gewicht', 'fotos', 'laeufe',
  ...NEU_IN_2,
];

let verbindung = null;

function oeffnen() {
  verbindung ??= new Promise((ok, fehler) => {
    const anfrage = indexedDB.open(NAME, DB_VERSION);
    anfrage.onupgradeneeded = (e) => {
      const db = anfrage.result;
      // Neue Tabellen so ergänzen wie NEU_IN_2: DB_VERSION erhöhen, Namen oben in SPEICHER eintragen
      // und hier "if (e.oldVersion < 3) ..." anhängen.
      // Bestehende Tabellen nie löschen, dann bleiben alle Daten bei Updates erhalten.
      if (e.oldVersion < 1) {
        for (const s of SPEICHER.filter((x) => !NEU_IN_2.includes(x))) {
          const tabelle = db.createObjectStore(s, { keyPath: 'id' });
          if (s === 'essen') tabelle.createIndex('datum', 'datum');
        }
      }
      if (e.oldVersion < 2) for (const s of NEU_IN_2) db.createObjectStore(s, { keyPath: 'id' });
    };
    anfrage.onsuccess = () => {
      const db = anfrage.result;
      db.onversionchange = () => { db.close(); verbindung = null; };
      db.onclose = () => { verbindung = null; };
      ok(db);
    };
    anfrage.onerror = () => { verbindung = null; fehler(anfrage.error); };
  });
  return verbindung;
}

async function vorgang(speicher, modus, arbeit) {
  for (let versuch = 0; ; versuch++) {
    try {
      const db = await oeffnen();
      return await new Promise((ok, fehler) => {
        const t = db.transaction(speicher, modus);
        const anfrage = arbeit(t);
        t.oncomplete = () => ok(anfrage?.result);
        t.onabort = t.onerror = () => fehler(t.error ?? new Error('Speichern abgebrochen'));
      });
    } catch (e) {
      // iOS kappt die Verbindung manchmal, wenn die App im Hintergrund war. Dann einmal neu verbinden.
      if (versuch > 0 || !['InvalidStateError', 'UnknownError'].includes(e.name)) throw e;
      verbindung = null;
    }
  }
}

export const alle = (s) => vorgang(s, 'readonly', (t) => t.objectStore(s).getAll());
export const hole = (s, id) => vorgang(s, 'readonly', (t) => t.objectStore(s).get(id));
export const speichere = (s, eintrag) => vorgang(s, 'readwrite', (t) => { t.objectStore(s).put(eintrag); });
export const loesche = (s, id) => vorgang(s, 'readwrite', (t) => { t.objectStore(s).delete(id); });
export const essenAm = (datum) => vorgang('essen', 'readonly', (t) => t.objectStore('essen').index('datum').getAll(datum));

// Schreibt viele Einträge auf einmal: entweder klappt alles oder es ändert sich nichts.
// daten = { trainings: [...], uebungen: [...] }, leeren = true ersetzt alle Tabellen, die in daten vorkommen.
export function schreibeAlles(daten, leeren = false) {
  return vorgang(SPEICHER, 'readwrite', (t) => {
    for (const s of SPEICHER) {
      if (leeren && daten[s]) t.objectStore(s).clear();
      for (const eintrag of daten[s] ?? []) t.objectStore(s).put(eintrag);
    }
  });
}

export const einstellung = async (id, standard) => (await hole('einstellungen', id))?.wert ?? standard;
export const setzeEinstellung = (id, wert) => speichere('einstellungen', { id, wert });
export const neueId = () => crypto.randomUUID();
