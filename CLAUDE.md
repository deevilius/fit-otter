@AGENTS.md

# Projektregeln

Offline-Trainings-App, Android zuerst. Texte in der App, Commits und Doku sind auf Deutsch, Namen im Code auf Englisch.

- Die App funktioniert ohne Netz und ohne Konto. Trainingsdaten verlassen das Gerät nur über das verschlüsselte Android-Backup und beim Umzug auf ein neues Handy (`plugins/withDataBackup.js`). Der QR-Code fürs gemeinsame Training enthält nur Übungen, Sätze, Wiederholungen und den Ort, nichts über die Person.
- `src/app` enthält nur Routen, die auf `src/screens` verweisen. SQL steht nur in `src/db`. Rechenregeln stehen als reine Funktionen in `src/lib` und haben Tests.
- Farben, Schriften und Radien kommen aus `src/lib/theme.ts`. Bildschirme entstehen direkt in React Native mit den Bausteinen aus `src/components/ui.tsx`, nicht in Subframe.
- `npm run check` prüft Typen, Lint und Tests. Der Pre-Commit-Hook führt es aus. Umgehe ihn nicht mit `--no-verify`.
- Eine Änderung, die man in der App bemerkt, bekommt eine Zeile unter „Unveröffentlicht“ in `CHANGELOG.md`.
- Ändere Versionsnummern nie von Hand, das macht der Skill `release`.
- Auf Port 8081 läuft oft schon ein Webserver, den Deevi zum Testen benutzt. Verwende ihn mit und beende ihn nicht.

Abläufe stehen in den Skills `feature`, `db-migration` und `release`, die Übersicht für Menschen in `docs/entwicklung.md`.
