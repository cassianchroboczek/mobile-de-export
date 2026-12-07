# mobile.de Inserat kopieren (Chrome-Erweiterung)

Kopiert die wichtigsten Infos eines mobile.de-Inserats (Auto, Motorrad, Anhänger usw.) als reinen Text in die Zwischenablage. Fotos werden nicht übernommen.

## Installation
1. In Chrome `chrome://extensions` öffnen.
2. Oben rechts den **Entwicklermodus** einschalten.
3. **Entpackte Erweiterung laden** anklicken und den Ordner `src` auswählen.
4. Optional: Über das Puzzle-Symbol die Erweiterung an die Leiste anheften.

## Benutzung
Ein Inserat auf mobile.de öffnen und auf das Symbol klicken. Der Text wird sofort kopiert und im Fenster angezeigt. Dort kannst du ihn noch bearbeiten und mit dem Button erneut kopieren.

Übernommen werden: Titel, Preis, Inserat-ID, Link, technische Daten, Ausstattung, Beschreibung und Anbieter.

### Ausgabeformate
Oben rechts im Fenster wählst du das Format. Die Auswahl wird gespeichert.
- **Text** – gut lesbar, zum Einfügen in Nachrichten oder Notizen.
- **Markdown** – mit Überschriften und Tabelle, z. B. für Notion, Obsidian oder GitHub.
- **CSV** – mit Semikolon getrennt, öffnet sich direkt in Excel oder Numbers.
- **JSON** – für eigene Auswertungen oder Skripte.

### Vergleichsliste
Mit **Zur Liste hinzufügen** sammelst du beliebig viele Inserate. Die Liste bleibt gespeichert, auch wenn du Chrome schließt. Ist ein Inserat schon in der Liste, wird es mit dem Button aktualisiert.

- **Liste kopieren** kopiert alle Inserate im gewählten Format.
- **Als Datei speichern** lädt die Liste als Datei herunter (`.txt`, `.md`, `.csv` oder `.json`).

Das Ergebnis unterscheidet sich je nach Format:
- **CSV**: eine Zeile pro Inserat, eine Spalte pro Merkmal. Zusätzlich gibt es die Spalte „Preis (EUR)“ als reine Zahl, damit du sortieren und rechnen kannst.
- **Markdown**: eine Vergleichstabelle mit einer Spalte pro Inserat. Ausstattung erscheint dort nur als Anzahl, Beschreibung und Anbieter fehlen, damit die Tabelle übersichtlich bleibt.
- **JSON**: eine Liste mit allen Daten.
- **Text**: die Inserate einfach untereinander.

## Lizenz
Gemeinfrei unter [The Unlicense](LICENSE) – du darfst den Code ohne Einschränkungen nutzen, ändern und weitergeben.
