---
name: db-migration
description: Ändert das SQLite-Schema der App Fit Otter, ohne vorhandene Trainingsdaten zu verlieren. Verwenden bei neuen oder geänderten Tabellen, Spalten oder Indizes.
---

# Schema ändern

1. Häng in `src/db/schema.ts` einen neuen Eintrag an `MIGRATIONS` an. Ändere keinen Eintrag, der schon auf `main` steht: Installierte Apps führen ihn nie wieder aus.
2. Neue Spalten brauchen einen Standardwert oder erlauben NULL. Kann SQLite die Änderung nicht mit `ALTER TABLE`, leg eine neue Tabelle an, kopiere die Daten, lösche die alte und benenne um. `migrate` führt jeden Eintrag in einer Transaktion aus, und `PRAGMA foreign_keys` lässt sich darin nicht umschalten. Beim Löschen einer Tabelle mit `ON DELETE CASCADE` gehen deshalb abhängige Zeilen verloren: Sichere und kopiere auch sie.
3. Passe `src/db/types.ts`, die Repositories und bei Bedarf `seed.ts` an.
4. Erweitere in `tests/db.test.ts` den Block „Update einer installierten App“: Datenbank auf dem vorigen Stand mit Plan und Logs anlegen, `migrate` ausführen, prüfen, dass alles noch da ist.
5. Führe `npm run check` aus.
