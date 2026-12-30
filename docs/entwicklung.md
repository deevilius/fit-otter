# Entwickeln und veröffentlichen

## Alltag

Beschreib Claude Code im Projektordner, was sich ändern soll, oder starte einen Ablauf direkt:

| Befehl | Wofür |
| --- | --- |
| `/feature <Wunsch>` | Funktion oder Fehlerbehebung: Branch, Test, Umsetzung, Prüfung, Pull Request |
| `/db-migration` | Tabellen oder Spalten ändern, ohne Trainingsdaten zu verlieren |
| `/release minor` | Neue Version veröffentlichen |

Zwei Agenten prüfen dabei mit: `code-reviewer` liest die Änderungen, `app-tester` bedient die Web-Version in Handygröße.

`npm run check` prüft Typen, Lint und Tests. Nach `npm install` läuft es automatisch vor jedem Commit. Auf GitHub laufen dieselben Prüfungen und ein Web-Build bei jedem Pull Request und jedem Push auf `main` (`.github/workflows/ci.yml`).

Regeln für Claude stehen in `CLAUDE.md` und `.claude/`. `AGENTS.md` stammt von Expo und wird von dessen Werkzeug teilweise neu geschrieben, eigene Regeln gehören deshalb nicht hinein.

## Onboarding und Plan

`src/screens/OnboardingScreen.tsx` stellt beim ersten Start die Fragen und dient später auch „Neuen Plan erstellen“. Die Regeln dazu stehen in `src/lib/onboarding.ts`: Aus den Wünschen (`whys`, mehrere möglich) folgen Ziel und Schwerpunkte, aus Ort und Kurzhanteln der Ort des Plans. Nach der Erfahrung fragt die App nicht, ohne Angabe im Profil gilt „Einsteiger“.

Ob das Onboarding erledigt ist, steht in `settings.onboarded`. Solange es fehlt, leitet die Startseite dorthin um. Wer schon einen Plan hat, kann es schließen und wird beim nächsten Start wieder gefragt. Ohne Plan leiten auch die Bildschirme um, die einen brauchen.

Die Regeln in `src/lib/planRules.ts` legen Tage, Muskelgruppen, Übungen, Sätze und Gewichte fest. Bekannte Gewichte und erreichte Stufen der Leitern übernehmen sie.

Jede Woche soll Beine, Hüfte, Drücken, Ziehen und Rumpf abdecken, soweit Ort, Zeit und Beschwerden es zulassen. `tests/plan.test.ts` prüft das ohne Beschwerden für alle Kombinationen und Schwerpunkte ab zwei Trainings zu 20 Minuten. Was in der Woche noch fehlt, rückt am nächsten Tag nach vorn. Fehlt für Schultern, Brust, Beinbeuger oder Gesäß eine Übung, übernimmt eine mit derselben Bewegung den Platz.

Woher die Regeln kommen:

- Ganzkörper an wenigen Tagen und zwei bis drei Sätze passen zu den [ACSM-Empfehlungen von 2026](https://acsm.org/resistance-training-guidelines-update-2026/): jede große Muskelgruppe möglichst zweimal pro Woche, dranbleiben ist wichtiger als ein ausgefeilter Plan. Gelesen wurde die Zusammenfassung, nicht der Volltext. Kurze Pläne erreichen die dort genannten Satzzahlen für Muskelaufbau nicht.
- Ausdauer steht nicht im Plan. Die [WHO](https://www.who.int/news-room/fact-sheets/detail/physical-activity) empfiehlt mindestens 150 Minuten mäßige Bewegung pro Woche zusätzlich zu Kraft an zwei Tagen. Für „Treppen“ und „Abnehmen“ rät die App deshalb zu zügigem Gehen (`enduranceTip`).
- 90 Sekunden Pause: Für Muskelaufbau bringt mehr [kaum Zusatznutzen](https://pubmed.ncbi.nlm.nih.gov/39205815/).
- Eigene Festlegungen ohne Quelle: Reihenfolge der Muskelgruppen, Startgewichte, Kniebeuge mit der Langhantel und klassisches Kreuzheben nicht am selben Tag, sehr schwere Sätze nicht mit Kurzhanteln.

Bis 0.4.0 half dabei ein Sprachmodell auf dem Gerät. Die Datei mit 1,1 GB löscht `src/update/updater.ts` beim ersten Start nach dem Update.

## Woche und Tag

- Pläne haben keine Wochentage mehr. `suggestDay` in `src/lib/week.ts` nimmt das nächste Training in der Reihe. Die alte Spalte `weekday` bestimmt nur noch die Reihenfolge in Plänen aus früheren Versionen.
- Das Wochenziel steht in `workout_plans.target_days_per_week`. Jeder Tag mit einem Satz, einem Ausdauertraining oder eingetragener Bewegung (Tabelle `activities`) zählt einmal.
- Ort, „Kürzer“, „Leichter“, „Etwas zwickt“ und das Mini sind Schalter (`DaySetup`). `arrangeDay` in `src/lib/daySetup.ts` rechnet bei jedem Tipp alles neu ab dem Plan und speichert Schalter und Folgen als einen Eintrag `setup` in `day_changes`. Begonnene Übungen und Änderungen aus Coach oder Kennenlernen bleiben erhalten.
- Selbst ausgesuchte Übungen (`chooseExercise`) sind ein Tausch mit `chosen`. Darin stehen die Übungen, die vorher in der Zeile standen, mit ihren schon gemachten Sätzen, damit die mitzählen. Einstellungen wie „Leichter“ ändern daran Gewicht und Sätze, tauschen die Übung aber nur weg, wenn sie am neuen Ort nicht geht oder eine neu gemeldete Stelle belastet.
- Beim Ortswechsel bleibt die Bewegung (`movementOf`), bei Leitern gilt die zuletzt trainierte Stufe.
- Sätze von einem leichteren Tag oder einem Mini zählen für Verlauf und Wochenziel, aber nicht für Vorschläge und Gewichte (Spalte `eased` in `workout_logs`). Ein Mini rückt die Reihe nicht weiter, das volle Training kommt danach noch dran.
- `avgDurationMin` im Katalog gilt für drei Sätze, `minutesFor` rechnet um.

## Zusammen trainieren

Zwei Handys gleichen sich über einen QR-Code ab, ohne Netz und ohne Konto. Beide sind gleichberechtigt, es gilt, was zuletzt gescannt wurde.

- `src/lib/shareCode.ts` schreibt und prüft den Code: `FITAROO/<Version>/<JSON>`. Darin stehen Name, Ort, Übungen, Sätze und Wiederholungen. Gewichte, Beschwerden und Verlauf kommen nie hinein. Ändert sich das Format so, dass ältere Apps es falsch läsen, erhöhe `VERSION`. Sie melden dann, dass ein Update fehlt, ebenso bei einer unbekannten Übung. Lösch deshalb keine Übung aus dem Katalog.
- `src/lib/together.ts` passt das Gescannte an die Person an: eigenes Gewicht oder leichter Startwert, eigene Stufe auf der Leiter, Ersatz bei Beschwerden. Steht die Übung im eigenen Plan, gilt der eigene Wiederholungsbereich.
- „Nur heute“ ist ein Eintrag `shared` in `day_changes`, der den Trainingstag ersetzt. `from` merkt sich die Übung aus dem Code, damit beim Zurückzeigen nicht die eigene Stufe oder der eigene Ersatz weitergegeben wird. Auch was heute wegen „Etwas zwickt“ getauscht ist oder fehlt, steht im Code wie ursprünglich.
- „Etwas zwickt“ und „Leichter“ bleiben beim Übernehmen eingeschaltet, Ort und Dauer kommen aus dem Code. `readScan` rechnet das fertig aus, die Vorschau zeigt genau das, was `adoptDay` speichert.
- Das Training zählt an dem Tag des eigenen Plans, der genauso heißt (`dayFor`). So bleibt die Reihe auf beiden Handys gleich.
- „Ganzer Plan“ legt einen neuen Plan an. Das eigene Wochenziel bleibt.

Gescannt wird mit `expo-camera`. Den Code liest ML Kit auf dem Gerät. `plugins/withoutScanReports.js` entfernt den Dienst, mit dem ML Kit sonst Nutzungsdaten an Google schickt. Im Browser geht das Scannen auch, lädt dort aber beim ersten Mal einen Baustein aus dem Netz.

## Übungen erklären

- `src/content/exercises` enthält je Übung Posen, drei Schritte, Merksatz, häufigsten Fehler, zwei Fragen zum Selbst-Check und die Quelle. `related` steht an Quellen, die nur eine ähnliche Variante beschreiben. Jede Übung im Katalog hat einen Eintrag, `tests/ladders.test.ts` prüft das. Was Einsteiger von sich aus vorgeschlagen bekommen, regelt davon unabhängig `suitsBeginners` in `planRules.ts`.
- Eine Pose nennt Hüfte, Rumpf, Hand und Fuß, `src/lib/figure.ts` berechnet Ellenbogen und Knie. Ohne `farHand` und `farFoot` bewegen sich beide Seiten gleich. Mit `front` sieht man die Figur von vorn, die linke Bildhälfte ist dann gespiegelt. `tests/figure.test.ts` prüft jede Übung auf gleich lange Gliedmaßen und Sprünge, das Aussehen prüfst du im Browser.
- `src/lib/ladders.ts` ordnet Übungen von leicht nach schwer. Alle Stufen einer Leiter belasten dieselben Gelenke.
- Eine neue Übung kommt hinten in den Katalog in `src/db/seed.ts`. Prüf dazu in `planRules.ts` Startgewicht, `COMPOUND`, `MAKESHIFT` und `SPARE` und in `ladders.ts`, ob sie gehalten oder je Seite gezählt wird und ob sie erst ab einer Stufe passt (`NEEDS`).
- `jointStress` in `src/db/seed.ts` nennt die Gelenke, die eine Übung deutlich belastet. Danach lässt die App bei Beschwerden Übungen weg und sucht Ersatz. Gleiche Bewegungen tragen gleiche Angaben, `tests/joints.test.ts` prüft das. Die Angaben sind eigene Einschätzungen ohne Quelle. Vor dem Play Store soll sie eine Fachperson prüfen.
- Halteübungen speichern Sekunden im Feld für Wiederholungen. Welche das sind, sagt `isHold`.
- Neue Übungen kommen in `EXERCISES` in `src/db/seed.ts`, der Katalog wird bei jedem Start aktualisiert.

## Module

Die Startseite (`src/screens/HomeScreen.tsx`) zeigt je Modul eine Kachel mit einer Statuszeile aus `src/lib/modules.ts`. Ein neues Modul braucht eine Route, einen Bildschirm mit `ScreenHeader` und eine Kachel. Es erscheinen nur Module, die funktionieren. Profil und Einstellungen sind kleine Tasten oben, die Woche (`WeekStrip`) teilt sich die Startseite mit der Trainingsseite. Was unten steht, legt `homeMoment` fest: Startknopf mit „Nur 5 Minuten“, am Ruhetag „Bewegung eintragen“, nach dem Training das nächste.

Taros Weltreise (Postkarten und Outfits) und die Stimme im Training wurden nach 0.6.0 zurückgebaut, der Code steht im Git-Verlauf bei Tag `v0.6.0`. Die Tabelle `reached_weeks` und die Spalten `seen_stops`, `seen_outfits`, `outfit` und `voice` in `settings` bleiben ungenutzt in der Datenbank.

Navigiert wird in einem `Stack`. Zurück zum Start führt `router.dismissTo('/')`, sonst bliebe das fertige Training im Verlauf.

Profil, Körpergewicht und Einstellungen liegen in der SQLite-Datenbank. Eine Änderung im Profil ändert den laufenden Plan nicht. Ein neuer Plan schreibt die Antworten aus dem Onboarding ins Profil zurück.

## Ernährung

`src/lib/nutrition.ts` berechnet grobe Richtwerte, eingetragen wird nichts:

- Grundumsatz nach [Mifflin-St Jeor](https://pubmed.ncbi.nlm.nih.gov/2305711/), ohne Angabe zum Geschlecht der Mittelwert beider Formeln
- Alltag als PAL 1,4, 1,6 oder 1,8 nach der [DGE](https://www.dge.de/wissenschaft/referenzwerte/energie/)
- Ausdauer aus der eingetragenen Bewegung der letzten vier Wochen, Kraft aus den trainierten Tagen oder dem Rest des Wochenziels, mindestens aber das geplante Krafttraining. Die MET-Werte stammen aus dem [Compendium of Physical Activities 2024](https://pacompendium.com/), abgezogen ist der Verbrauch in Ruhe
- Beim Wunsch „Abnehmen“ 15 % weniger, höchstens 500 kcal und nicht unter 1500 kcal. Die [Adipositas-Leitlinie](https://register.awmf.org/de/leitlinien/detail/050-001) nennt etwa 500 bis 600 kcal, die App bleibt darunter. Unter BMI 20 und ab 65 Jahren wird nichts abgezogen. Diese Grenzen sind eigene, vorsichtige Festlegungen. Bei Untergewicht (BMI unter 18,5) verweist die App an die Arztpraxis
- Eiweiß 1,6 g je kg mit Krafttraining ([Morton 2018](https://pubmed.ncbi.nlm.nih.gov/28698222/)), sonst 0,8 g, ab 65 Jahren 1 g. Es zählt höchstens das Gewicht bei BMI 30, ebenfalls eine eigene Festlegung

Unter 18 Jahren gibt es keine Richtwerte. Bekannt ist nur das Geburtsjahr, deshalb zählt das ganze Jahr des 18. Geburtstags noch dazu.

## Training

`src/screens/TodayScreen.tsx` zeigt immer nur eine Ansicht: Satz, „Wie war’s?“, Pause oder Abschluss. Der Hauptknopf liegt überall an derselben Stelle, deshalb reagiert `BigButton` nach jedem Wechsel 350 ms nicht, mit `careful` 600 ms (Antworten auf „Wie war’s?“ und endgültiges Löschen). Bildschirme lesen den Store mit `useStorePart(…)` und nennen ihre Felder. Ohne Auswahl zeichnen bei jedem Tipp auf Plus oder Minus auch alle verdeckten Bildschirme neu. Die Antwort auf „Wie war’s?“ steht als RIR in `workout_logs` (Leicht 4, Genau richtig 2, Schwer 0). Am Ende der Pause vibriert das Handy (`RestBuzz`), auch während „Wie war’s?“ noch offen ist. Listen zeigen `ExerciseThumb`, ein Standbild ohne Animation, damit auch viele davon nicht bremsen. Pause, „Wie war’s?“ und zusätzliche Sätze liegen als `workoutView` im Store, damit sie beim Verlassen des Bildschirms erhalten bleiben. Ohne halb Getipptes steht der Stand auch in `settings.workout_view` und übersteht einen Neustart (`keptView`, `restoredView`). Die Länge der Pause steht in den Einstellungen, ohne Auswahl gilt `REST_SECONDS`.

## Aussehen

Taro, das Känguru, steht in `src/components/Taro.tsx`. Klotz, die Kugelhantel, reist in seinem Beutel mit. `src/lib/taro.ts` legt fest, welches Gesicht und welche Grundfarbe zu welchem Moment gehören. Bei gemeldetem Schmerz, bei Fehlern und im Coach erscheint er nicht.

Die Farben in `src/lib/theme.ts` stammen aus Sanzo Wadas Farbkatalog „Haishoku Sōkan“ (1933–34), heute als „A Dictionary of Color Combinations“ erhältlich. Neue Farben kommen möglichst auch von dort. `tests/theme.test.ts` prüft, dass jede Schriftfarbe lesbar bleibt.

## Erinnerungen

Wann erinnert wird, rechnet `src/lib/reminders.ts` aus. Die App wacht nicht von selbst auf. Deshalb plant sie bei jeder Änderung an Ziel, Training oder Datum alle Erinnerungen bis zum Ende der stillen Zeit neu (`src/reminders/notifier.ts`). Alles bleibt auf dem Gerät: `expo-notifications` bringt zwar Firebase mit, ohne `google-services.json` startet es aber nicht. Ergänze diese Datei nicht. Im Browser gibt es keine Erinnerungen.

## Vorschläge

`src/lib/suggestions.ts` bewertet nach jedem Satz und bei jedem Start die Einheiten des aktiven Plans. Je Übung und Trainingstag gibt es höchstens einen Vorschlag, der erste zutreffende gilt. Außer bei Schmerz zählen nur Einheiten mit allen geplanten Sätzen:

1. Schmerz gemeldet: Ersatzübung für dieselbe Muskelgruppe, die das Gelenk nicht belastet, sonst 10 % weniger Gewicht.
2. Alle geplanten Sätze am oberen Ziel oder jeder Satz mit RIR 4 und mehr („Leicht“): mehr Gewicht, ohne Gewicht mehr Sätze oder Wiederholungen. War es „Schwer“, muss das obere Ziel zweimal hintereinander gelingen. Auf Leitern geht es nach zwei guten oder leichten Einheiten eine Stufe höher. War es dabei einmal „Schwer“, kommt vorher ein Satz dazu, bis es vier sind.
3. Zweimal hintereinander meist unter dem Zielbereich: 10 % weniger Gewicht.
4. Drei Einheiten mit gleichem Gewicht ohne Fortschritt: eine andere Übung. Gelingt der Zielbereich nicht mehr in allen Sätzen, kommen beim ersten Mal stattdessen 10 % weniger Gewicht. Wer „Leicht“ oder „Genau richtig“ antwortet, steckt nicht fest. Ohne Antwort zählt eine Einheit nur, wenn das untere Ziel nicht gelang.

Damit es vorangeht, belegt `suggestSet` in `src/lib/workout.ts` den Satz mit einer Wiederholung mehr als letztes Mal vor, nach „Leicht“ mit zwei, beim Halten mit 5 oder 10 Sekunden. Nach „Schwer“ oder Schmerz bleibt es gleich. Das ist eine doppelte Progression, erst mehr Wiederholungen, dann mehr Gewicht. [Beide Wege wirken ähnlich gut](https://pubmed.ncbi.nlm.nih.gov/36199287/).

Das obere Ziel rechnet `repsBeforeMore` in `src/lib/progression.ts` aus. Ist der nächste Gewichtssprung im Verhältnis groß, etwa von 5 auf 6 kg, liegt es über dem Zielbereich aus dem Plan, höchstens bei 20. Listen zeigen dasselbe Ziel über `goalReps`. Auch „Leicht“ bringt dann erst mehr Gewicht, wenn die Wiederholungen plus vier in Reserve dafür reichen. Das ACSM nannte 2009 [Sprünge von 2 bis 10 %](https://pubmed.ncbi.nlm.nih.gov/19204579/), die viele Geräte nicht hergeben.

Wer im Profil seine Kurzhanteln angibt (`dumbbell_kg`), bekommt zu Hause nur diese Gewichte. `src/lib/dumbbells.ts` hängt sie als `weights` an die Übungen, `progression.ts` rechnet damit. Gespeicherte Pläne bleiben unverändert, erst `useToday` und `planSuggestions` passen sie an. Eine Hantel, die mehr als die Hälfte schwerer ist, schlägt die App nie von selbst vor. Dann geht es über Sätze und Wiederholungen weiter, vor dem Wechsel bis höchstens 30. Die Grenze ist eine eigene, vorsichtige Festlegung ohne Quelle.

Gemeldeter Schmerz sperrt Stufen und Ersatzübungen, bis die Stelle in drei Einheiten ohne Schmerz belastet war. Leichtere Tage zählen dabei nicht. Die drei Einheiten, die 10 %, die drei Einheiten bis zum Plateau und die zwei Einheiten bis zur nächsten Stufe sind eigene, vorsichtige Festlegungen ohne Quelle.

Offene Vorschläge werden jedes Mal neu berechnet. Eine Entscheidung gilt für die Einheit, auf der der Vorschlag beruht, und ändert nur diesen Trainingstag. Ein Ersatz belastet nie ein Gelenk, das der Plan bisher ausspart.

## Coach

„Etwas anderes beschreiben“ unter „Etwas zwickt“ und während des Trainings „Heute anpassen“ unter „Problem?“ liest einen kurzen Text und schlägt Änderungen vor, die nur an diesem Datum für diesen Trainingstag gelten (Tabelle `day_changes`). Der Plan wird dabei nie geändert.

1. `src/lib/dayRules.ts` erkennt Zeitangaben, Müdigkeit und eindeutige Sätze wie „Beinpresse ist besetzt“ selbst.
2. Unklare Begriffe bekommen eine Vorauswahl (`readDayNote`), die Person prüft sie.
3. `proposeDay` berechnet die Vorschläge: erst Ersatz oder Auslassen, dann ein Satz weniger bei Müdigkeit, zuletzt Kürzen auf die Zeit. Zusatzübungen verlieren ihre Sätze vor den Grundübungen, gemachte Sätze bleiben immer erhalten.

Nach jeder Entscheidung wird neu gerechnet.

## Sicherung

`plugins/withDataBackup.js` legt beim Prebuild fest, was Android sichert: nur den Ordner `SQLite/` mit der Datenbank. Bei mehr als 25 MB sichert Android gar nichts. In die Cloud gehen die Daten nur Ende-zu-Ende verschlüsselt, also ab Android 9 mit Displaysperre und eingeschaltetem Google-Backup. Dieselbe Auswahl gilt für die direkte Übertragung auf ein neues Handy.

Android sichert etwa einmal am Tag, wenn das Handy ruht und im WLAN ist. Zurückgespielt wird bei der Installation, vor dem ersten Start. Danach laufen die Migrationen wie bei einem Update. Dass es auch bei einer APK aus dem Browser klappt, sichert die Android-Doku nicht zu, das zeigt nur ein Test auf dem Handy.

Zum Testen die Sicherung sofort auslösen:

```powershell
adb shell bmgr backupnow de.fitaroo.app
```

Lösche die App erst, wenn dort `Package de.fitaroo.app with result: Success` steht (die Schlusszeile allein genügt nicht), und am besten auf einem Handy ohne echte Trainingsdaten. Danach die APK neu installieren: Plan und Sätze sind wieder da.

Android behält nur die neueste Sicherung. Begrüßt dich Taro nach der Neuinstallation wie beim ersten Mal, lösche die App gleich wieder, sonst kann die nächste Sicherung die alten Daten ersetzen. Prüfe dann Google-Konto und App-Version (eine ältere APK bekommt keine Daten einer neueren, dabei zählt der `versionCode`) und installiere erneut.

## Update aus der App

Beim Release entsteht neben der Webseite `update.json` mit Version, `versionCode`, Größe, Prüfsumme und Neuerungen. Die App fragt die Datei höchstens einmal am Tag von selbst ab (`src/update/updater.ts`) und vergleicht den `versionCode` mit ihrem eigenen. Ohne Netz bleibt sie still und versucht es beim nächsten Öffnen wieder.

Die APK kommt aus dem GitHub-Release der gefundenen Version. Stimmen Größe und SHA-256, öffnet die App den Installationsdialog von Android. Dafür braucht sie die Berechtigung `REQUEST_INSTALL_PACKAGES`, die man beim ersten Mal erteilt. Ohne Nachfrage kann sich die App nicht aktualisieren. Web, iOS und Expo Go zeigen nur die Version.

Zum Testen auf dem Handy den Workflow „Release“ von Hand starten, solange der `versionCode` noch dem letzten Release entspricht. Die Test-APK lässt sich darüber installieren und findet danach das nächste Release.

Kommt die App in den Play Store:

- Google verbietet dort eigene Updates. Die Play-Version braucht einen Build ohne `REQUEST_INSTALL_PACKAGES` und mit `installedCode = null`, dann verschwinden Suche und Hinweis.
- Lade bei Play App Signing den vorhandenen Signaturschlüssel hoch. Mit einem neuen Schlüssel müsste man die App deinstallieren und verlöre die Trainingsdaten.

Google weitet die Entwicklerprüfung für Apps von außerhalb des Play Stores [ab 2027 weltweit aus](https://developer.android.com/developer-verification). Einen Termin für Deutschland gab es im Dezember 2026 noch nicht. Für kleine Projekte gibt es kostenlose Konten für bis zu 50 Geräte.

## Versionen

Bis die App ausgereift ist, zählen die Versionen ab 0.1.0:

| Änderung | Bis 1.0 | Beispiel | Ab 1.0 |
| --- | --- | --- | --- |
| Nur Fehlerbehebungen | `patch` | 0.1.0 → 0.1.1 | `patch` |
| Neue oder geänderte Funktionen | `minor` | 0.1.1 → 0.2.0 | `minor` |
| Großer Umbau | `minor` | 0.2.0 → 0.3.0 | `major`, nur auf Ansage |

Nach 0.9.0 kommt 0.10.0, nicht automatisch 1.0.0. Nicht jeder Pull Request wird ein Release: Änderungen sammeln sich, bis Deevi eines verlangt.

1.0.0 gibt es auf Ansage, wenn sich die App im Alltag bewährt hat:

- einige Wochen echtes Training auf dem Handy ohne Datenverlust
- Update über eine ältere Version und Wiederherstellung aus dem Backup auf dem Handy getestet
- keine schweren Fehler offen

Android vergleicht nicht diese Nummer, sondern den `versionCode` in `app.json`. Er steigt mit jedem Release um eins und wird nie zurückgesetzt. Deshalb ließ sich 0.1.0 über die frühere Testversion 1.3.0 installieren, ohne dass Daten verloren gingen.

Bis 0.1.0 hieß die App „Fitness“ und hatte die Paket-ID `de.offlinefitness.app`. 0.2.0 hatte die Paket-ID `de.fitotter.app`, seit 0.3.0 ist es Fitaroo mit `de.fitaroo.app`. Für Android sind das drei verschiedene Apps: Sie installieren sich nebeneinander und übernehmen weder Daten noch Backup voneinander. Ändere die Paket-ID deshalb nicht noch einmal.

## Release

1. Einträge sammeln sich in `CHANGELOG.md` unter „Unveröffentlicht“.
2. `/release minor` oder von Hand auf `main`:

   ```
   npm version minor -m "Release %s"
   git push --follow-tags
   ```

3. Der Tag startet `.github/workflows/release.yml`. Der Workflow prüft alles noch einmal, baut die APK, legt das GitHub-Release mit dem Changelog-Text an und stellt die APK auf https://deevilius.github.io/fitaroo/ zum Herunterladen bereit.

Die Webseite entsteht in `scripts/downloadPage.mjs`, die Bilder aus der App liegen in `assets/web`. Eine Änderung daran geht nach dem Merge auf `main` von selbst online, ohne neues Release (`.github/workflows/page.yml`). Sie enthält immer nur die neueste APK. Ältere stehen in den GitHub-Releases. GitHub Pages braucht mit dem kostenlosen Konto ein öffentliches Repo: Wird es wieder privat, ist die Seite offline.

Das GitHub-Release bleibt ein Entwurf, bis die APK vollständig hochgeladen ist. Hängt der Upload, versucht der Workflow es bis zu dreimal. Klappt es dann immer noch nicht, genügt „Re-run failed jobs“.

Ohne Signaturschlüssel bricht der Workflow vor dem Bau ab. Ist er nachgetragen, genügt „Re-run“. Im Actions-Tab lässt sich „Release“ auch von Hand starten, dann gibt es nur eine Test-APK als Artefakt und keine Veröffentlichung. Auch dafür muss der Schlüssel hinterlegt sein.

Am längsten dauert dabei der C++-Code der Pakete. `.github/workflows/native-cache.yml` hält das Ergebnis auf `main` bereit, das Release lädt es nur noch. Nach neuen Paketversionen füllt sich der Speicher auf `main` von selbst neu. Ein Release direkt danach oder ohne Speicher klappt auch, dauert aber bis zu einer halben Stunde.

Die APK ist für 64-Bit-ARM gebaut, also für praktisch alle Android-Handys der letzten Jahre. Sie läuft nicht im x86-Emulator.

## Signaturschlüssel einmalig anlegen

Android installiert ein Update nur, wenn es mit demselben Schlüssel signiert ist wie die installierte App. Geht der Schlüssel verloren, muss man die App deinstallieren und verliert dabei die Trainingsdaten. Auch das Android-Backup lässt sich nur mit demselben Schlüssel zurückspielen. Bewahre Datei und Passwort deshalb zusätzlich im Passwortmanager auf.

`keytool` gehört zum JDK. Die Befehle laufen in PowerShell im Projektordner, das Passwort wird abgefragt:

```powershell
keytool -genkeypair -v -storetype PKCS12 -keystore "$HOME\fitness-release.jks" -alias fitness -keyalg RSA -keysize 4096 -validity 10000
```

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\fitness-release.jks")) | gh secret set ANDROID_KEYSTORE_BASE64
```

```powershell
gh secret set ANDROID_KEYSTORE_PASSWORD
```

Datei und Alias heißen aus der Zeit vor der Umbenennung noch „fitness“. Das bleibt so, denn der Workflow sucht den Schlüssel unter diesem Alias.

Der Schlüssel gehört nicht ins Repo.
