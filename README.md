# Fitness

Persönliche Fitness-App als Web-App fürs iPhone. Läuft offline, ohne Konto und ohne Server.
Alle Eingaben und Bilder liegen nur in der Datenbank (IndexedDB) des Geräts.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `index.html` | leeres Gerüst: Kopf, Seite, Leiste unten |
| `js/app.js` | Start, Liste der Reiter |
| `js/training.js` | Reiter Training |
| `js/essen.js` | Reiter Essen |
| `js/koerper.js` | Reiter Körper |
| `js/laufen.js` | Reiter Laufen |
| `js/kalender.js` | Reiter Kalender: Monat mit Terminen, Jahr, Wochenrückblick |
| `js/vorsaetze.js` | Vorsätze mit Fortschritt (Symbol oben rechts) |
| `js/auswertung.js` | Tagesart, Tagesziel, Serie, Schnitte für mehrere Reiter |
| `js/einstellungen.js` | Ziele, Farbe, Backup-Knöpfe |
| `js/backup.js` | Backup schreiben und einlesen |
| `js/db.js` | einzige Stelle, die mit der Datenbank spricht |
| `js/ui.js` | Bausteine: Knöpfe, Felder, Fenster, Meldungen |
| `js/format.js` | Zahlen, Datum, Dauer |
| `js/diagramme.js` | Linien, Balken und der Kalorienkreis |
| `js/figur.js` | Körperfigur mit dem trainierten Muskel |
| `js/symbole.js` | alle Symbole |
| `js/startdaten.js` | Übungen, Pläne und Mahlzeiten für den allerersten Start |
| `css/style.css` | Aussehen, Farben ganz oben |
| `sw.js` | macht die App offline-fähig, enthält die Versionsnummer |

So hängt es zusammen: `app.js` ruft vom gewählten Reiter `zeige(seite, neu)` auf. Die Funktion lädt ihre Daten
aus `db.js` und baut die Seite mit `h(...)` aus `ui.js`. Nach einer Änderung wird gespeichert und `neu()` aufgerufen,
dann zeichnet sich der Reiter frisch.

## Etwas ändern

1. Datei auf GitHub öffnen, Stift-Symbol, ändern, „Commit changes“.
2. **Immer auch in `sw.js` die `VERSION` erhöhen**, z. B. von `1.0.0` auf `1.0.1`.
3. Ein paar Minuten warten, App öffnen, auf „Aktualisieren“ tippen.

Vor größeren Änderungen in der App ein Backup machen.

Regeln, damit keine Daten verloren gehen:
- In `js/db.js` den Namen `linus-fitness` nie ändern und keine Tabelle löschen.
- Repository und Benutzername nicht umbenennen. Die Daten hängen an der Internetadresse.
- Private Dateien (Backups, Hevy-Verlauf, Vorsätze) nie in dieses Repository laden, es ist öffentlich.

## Neuer Reiter

1. `js/fussball.js` anlegen mit `export async function zeige(seite, neu) { ... }`
2. In `js/app.js` importieren und in `REITER` eintragen
3. In `js/symbole.js` ein Symbol ergänzen
4. In `sw.js` die Datei zu `DATEIEN` hinzufügen und `VERSION` erhöhen
5. Braucht er eine eigene Tabelle: Anleitung steht als Kommentar in `js/db.js`

Symbole: Lucide (lucide.dev), ISC-Lizenz.

## Läufe aus adidas Running

Der Knopf „Läufe aus Zwischenablage holen“ liest Text, den ein Kurzbefehl kopiert hat. Pro Lauf eine Zeile:

    LAUF | Beginn | Ende | Distanz | Dauer

Beginn und Ende im Format ISO 8601. Die Dauer darf fehlen. Gelesen wird das in `liesLaeufe()` in `js/laufen.js`.
