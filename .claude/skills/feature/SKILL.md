---
name: feature
description: Ablauf für eine neue Funktion oder Fehlerbehebung in der App Fit Otter, vom Branch bis zum Pull Request. Verwenden, wenn App-Verhalten geändert werden soll.
argument-hint: "[Was sich ändern soll]"
---

# Funktion umsetzen

Aufgabe: $ARGUMENTS

1. Sieh `git status` an. Liegen fremde, nicht committete Änderungen im Ordner, frag nach, bevor du den Branch wechselst. Sonst lege von `main` einen Branch an: `feature/<kurz>` oder `fix/<kurz>`.
2. Lies den betroffenen Code. Neue Bildschirme baust du direkt in React Native mit den Bausteinen aus `src/components/ui.tsx` und prüfst sie bei 412 × 915 Pixeln. Für neue Tabellen oder Spalten gilt zuerst der Skill `db-migration`.
3. Schreib Regeln als reine Funktionen in `src/lib` und den Test dazu zuerst. Bei einem Fehler stellt der Test ihn nach.
4. Setz die Änderung um, ohne nebenbei anderes umzubauen. Pakete nur mit `npx @expo/agent-cli install <paket>`.
5. Ergänze `CHANGELOG.md` unter „Unveröffentlicht“, wenn man die Änderung in der App bemerkt.
6. Führe `npm run check` aus.
7. Starte den Agenten `code-reviewer`, und bei sichtbaren Änderungen gleichzeitig `app-tester` mit dem genauen Ablauf. Behebe belegte Fehler und prüfe erneut.
8. Committe auf Deutsch, eine Zeile, was sich ändert.
9. Gibt es ein Remote `origin`, pushe den Branch und öffne einen Pull Request. Zusammengeführt wird erst, wenn CI grün ist und Deevi zustimmt. Ohne Remote bleibt der Branch lokal, und du fragst, ob er nach `main` soll.

Berichte zum Schluss, was geprüft wurde und was nur auf dem Handy geprüft werden kann.
