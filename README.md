# Bewerbungsassistent

Lokale Netzwerk-App zum Erstellen, Vergleichen, Bearbeiten und Verwalten von Bewerbungsanschreiben. Unterlagen, Stammdaten, Einstellungen, API-Keys und gespeicherte Anschreiben liegen zentral auf dem eigenen Server in SQLite und lokalen Dateien.

## Von der Anzeige zum Gespräch

1. Link oder vollständige Anzeige einfügen. Bei blockierten Seiten (z. B. Indeed HTTP 403) den Text ergänzen oder Screenshots (PNG/JPEG) bzw. ein Text-PDF importieren. Dateien bis 10 MB werden lokal ausgelesen, der Text wird angehängt. Für Scans einen Screenshot verwenden.
2. „Analysieren“ sendet Anzeige und Profilbelege an den gewählten Anbieter. Treffer und Empfänger prüfen. Das Matching ist eine KI-Einschätzung, keine Einstellungswahrscheinlichkeit.
3. „Anschreiben erstellen“ oder Vergleich starten. Je Anbieter zwei KI-Anfragen für Entwurf und Prüfung; bei Fehlern keine Ersatzvorlage. Angaben vor Versand selbst prüfen.
4. „Gespräch vorbereiten“ in der Bewerbung oder im Archiv nutzt die Anzeige und das aktuelle Profil (eine weitere Anfrage). Über den Druckdialog als PDF speichern, bevor der Leitfaden geschlossen wird.

Für bestehende Ubuntu-Installationen: `sudo apt install tesseract-ocr tesseract-ocr-deu tesseract-ocr-eng`. Das Docker-Image enthält die OCR bereits.

## KI-Modell wählen

Unter Einstellungen → KI & Vorlagen den Anbieter auswählen und den API-Key speichern. Die App lädt den Modellkatalog des Anbieters, bei Ollama die installierten Modelle. Ein Wechsel wird sofort pro Anbieter gespeichert. Nicht alle gelisteten Modelle unterstützen Textanfragen. Das gewählte Modell gilt auch für Vergleiche, Analyse und Gesprächsvorbereitung. Die Kostenanzeige ist nur ein Rechenbeispiel.

## Qualität und Veröffentlichungen

`npm run verify` mit Node 22 nach `npm ci`: Tests mit temporärer Datenbank und simulierter KI, Lint, Produktionsbuild. GitHub Actions prüft Pull Requests und main, startet das Docker-Image zum Healthcheck und veröffentlicht nach erfolgreichem Push auf main `ghcr.io/schello805/bewerbungsassistent` mit Commit-SHA und `latest`. Für private Images benötigt CapRover Registry-Zugang. Kein automatischer Rollout. Änderungen im Footer verlinkt; bei Releases `public/aenderungen.html` ergänzen.

## Funktionen

- Stammdaten zentral in SQLite speichern
- API-Keys je KI-Anbieter zentral speichern und Anbieter frei wechseln
- Lebenslauf, Zeugnisse und weitere Unterlagen hochladen
- mehrere Dateien gleichzeitig hochladen
- sichtbares Upload-Feedback mit Fortschrittsanimation
- Stellenanzeige oder Link einfügen
- Stellenanzeigen-Link serverseitig auslesen
- Anschreiben per OpenAI, Gemini, Anthropic, Mistral, OpenRouter oder lokalem Llama/Ollama erzeugen
- mehrere KI-Anbieter vergleichen und die beste Version übernehmen
- KI-Vergleich mit Bewertung, kurzen Gründen und grober Kostenschätzung
- Bewerbungsunterlagen strukturiert nach Skills, Rollen, Ausbildung und Stärken analysieren
- Anschreiben mit Absenderdaten, Empfängerblock, Betreff und Schlussformel erstellen
- gewünschte Angaben wie Wunschgehalt, Eintrittstermin oder Referenznummer als Platzhalter erkennen
- Qualitätscheck für Betreff, Empfänger, Platzhalter, Länge und Profilbezug
- Anschreiben direkt bearbeiten
- fertige Versionen zentral in SQLite speichern
- Bewerbungshistorie mit Status, Job-Link, Notizen und Wiedervorlage
- DIN-A4-Vorschau neben dem Editor anzeigen
- DOCX herunterladen, Text kopieren oder per Google OAuth direkt in Google Docs erstellen
- gespeicherte Anschreiben öffnen, weiterbearbeiten und löschen
- Backup, Export und Restore für Datenbank, Unterlagen und Einstellungen
- Update-Prüfung und Update-Button im Footer
- Footer-Revision wird live aus dem aktuellen Git-Stand berechnet

## Installation auf Debian 13 oder Ubuntu 24.04

Als `root` oder mit einem Benutzer mit `sudo`-Rechten ausführen:

```bash
curl -fsSL https://raw.githubusercontent.com/Schello805/bewerbungsassistent/main/scripts/install.sh -o install-bewerbungsassistent.sh
sudo bash install-bewerbungsassistent.sh
```

Wenn du bereits als `root` angemeldet bist, funktioniert derselbe Befehl ebenfalls. Alternativ ohne `sudo`:

```bash
curl -fsSL https://raw.githubusercontent.com/Schello805/bewerbungsassistent/main/scripts/install.sh -o install-bewerbungsassistent.sh
bash install-bewerbungsassistent.sh
```

Wenn der Server bereits `curl`, `git`, `gnupg`, `build-essential` und Node.js hat und `apt-get update` bei `0% [Working]` hängen bleibt, kann der APT-Schritt übersprungen werden:

```bash
bash install-bewerbungsassistent.sh --no-apt
```

Wenn eine Installation teilweise vorhanden ist oder repariert werden soll:

```bash
bash install-bewerbungsassistent.sh --repair
```

Das Installationsscript führt die Einrichtung vollständig aus:

- System prüfen
- benötigte Pakete installieren
- Node.js installieren, falls nötig
- Repository nach `/opt/bewerbungsassistent` klonen
- Abhängigkeiten installieren
- Produktionsbuild erstellen
- systemd-Service einrichten und starten
- Healthcheck ausführen
- lokale URL und Netzwerk-URL ausgeben

Der Installer legt außerdem automatische tägliche Backups unter `data/backups/` an. Standardmäßig werden Backups `30 Tage` behalten. Über `AUTO_BACKUP=0` kann das deaktiviert werden; über `AUTO_BACKUP_RETENTION_DAYS=90` kann die Aufbewahrung geändert werden.

### Optionale Parameter

```bash
curl -fsSL https://raw.githubusercontent.com/Schello805/bewerbungsassistent/main/scripts/install.sh -o install-bewerbungsassistent.sh
sudo APP_DIR=/opt/bewerbungsassistent PORT=5173 SERVICE_USER=bewerbungsassistent bash install-bewerbungsassistent.sh
```

Weitere optionale Variablen:

```bash
REPO_URL=https://github.com/Schello805/bewerbungsassistent.git
NODE_MAJOR=22
```

## Installation unter CapRover

Das Repository enthält eine fertige `captain-definition` und ein `Dockerfile`. CapRover kann die App dadurch direkt aus GitHub bauen.

### App in CapRover anlegen

1. In CapRover eine neue App erstellen, z. B. `bewerbungsassistent`.
2. Unter **Deployment → Method 3: Deploy from Github/Bitbucket/Gitlab** dieses Repository hinterlegen:

```text
https://github.com/Schello805/bewerbungsassistent
```

3. Branch auswählen:

```text
main
```

4. Deployment starten.

### Persistente Daten einrichten

Damit Datenbank, Uploads, API-Keys, Backups und gespeicherte Anschreiben Updates überleben, muss ein persistentes Volume gesetzt werden:

```text
App Configs → Persistent Directories
Path in App: /app/storage
Label: bewerbungsassistent-storage
```

Die App nutzt im Docker-/CapRover-Betrieb automatisch:

```text
STORAGE_DIR=/app/storage
```

Darunter werden abgelegt:

```text
/app/storage/data        SQLite-Datenbank, Schlüssel und Backups
/app/storage/datenbasis  hochgeladene Unterlagen
/app/storage/anschreiben reservierter Ordner für Anschreiben-Dateien
```

### CapRover Environment Variables

Normalerweise reichen die Standardwerte aus:

```text
NODE_ENV=production
PORT=80
HOST=0.0.0.0
STORAGE_DIR=/app/storage
AUTO_BACKUP=1
AUTO_BACKUP_RETENTION_DAYS=30
```

Optional für lokales Llama/Ollama:

```text
OLLAMA_URL=http://DEIN-OLLAMA-SERVER:11434/api/generate
OLLAMA_MODEL=llama3.1
```

### Backup unter CapRover

In der App unter **Einstellungen → Backup** gibt es:

- Backup als Datei herunterladen
- Backup-Datei wieder einspielen
- Server-Backup direkt im persistenten Volume erstellen
- vorhandene Server-Backups wiederherstellen
- Aufbewahrung der Server-Backups: `30 Tage`, `90 Tage` oder freie Anzahl Tage

Automatische Backups werden täglich unter `/app/storage/data/backups/` gespeichert. Die Aufbewahrung kann in der App geändert werden und wird in SQLite gespeichert.

## Update

Auf einem installierten System:

```bash
sudo bash /opt/bewerbungsassistent/scripts/update.sh
```

Das Updatescript führt automatisch aus:

- aktuelle Version von GitHub holen
- Abhängigkeiten aktualisieren
- Produktionsbuild neu erstellen
- systemd-Service neu starten
- Healthcheck ausführen
- Status und URL ausgeben

Im Footer „Aktuell · Prüfen“ und bei verfügbarer Version „Update installieren“ wählen. Vorher Entwürfe speichern. Die App erstellt ein Server-Backup, aktualisiert den Git-Checkout auf main per Fast-Forward, baut die Anwendung und wartet auf die neue Revision. Voraussetzung: schreibbarer Checkout und systemd mit Restart=always wie im Installer. Bei Fehlern: journalctl -u bewerbungsassistent. Optional UPDATE_PASSWORD als Umgebungsvariable des Dienstes setzen, um die Installation zusätzlich abzufragen. App nur in geschütztem Netzwerk betreiben.

Die Rev.-Nummer im Footer wird beim Laden der App aus dem aktuellen Git-Stand des Servers berechnet (`r<Commit-Anzahl>-<Commit-Hash>`). Nach einem Update oder Push mit anschließendem Server-Update zeigt der Footer automatisch die neue Revision.

## Betrieb

```bash
systemctl status bewerbungsassistent --no-pager
journalctl -u bewerbungsassistent -f
systemctl restart bewerbungsassistent
sudo bash /opt/bewerbungsassistent/scripts/update.sh
```

Standard-Port: `5173`

Der Server lauscht standardmäßig auf allen Netzwerkinterfaces (`0.0.0.0`). Dadurch kann die App im lokalen Netzwerk über `http://SERVER-IP:5173/` von PC, Tablet, Handy oder Laptop genutzt werden.

## Lokale Ordner

```text
datenbasis/   hochgeladene Unterlagen
data/         SQLite-Datenbank, serverlokaler Schlüssel und gespeicherte Anschreiben
```

Persönliche Dateien in `datenbasis/` und SQLite-Dateien in `data/` werden nicht in das Repository übernommen. Nur `.gitkeep`-Dateien halten die Ordnerstruktur vor.

API-Keys können wahlweise nur für die aktuelle Browser-Sitzung genutzt oder serverseitig verschlüsselt gespeichert werden. Für die Verschlüsselung legt die App beim ersten Start `data/secret.key` an. Schütze Server, Datenbankdatei, Schlüsseldatei und Backups vor unbefugtem Zugriff.

Backups können direkt in der App unter `Einstellungen` heruntergeladen und wieder eingespielt werden. Die Backup-Datei enthält Stammdaten, Unterlagen, gespeicherte Anschreiben und Einstellungen. Serverseitig gespeicherte API-Keys liegen in der Datenbank verschlüsselt vor.

Für `Llama lokal` wird ein laufender Ollama-Server erwartet. Standard: `OLLAMA_URL=http://127.0.0.1:11434/api/generate` und `OLLAMA_MODEL=llama3.1`.

Für direktes Erstellen in Google Docs muss in den Einstellungen eine Google OAuth Client-ID hinterlegt werden. Ohne Client-ID öffnet die App `docs.new` und kopiert den Text in die Zwischenablage.

### Google OAuth

Für die Google-Docs-Integration wird eine OAuth Client-ID vom Typ Webanwendung benötigt. In der Google Cloud Console muss die tatsächlich genutzte App-Adresse als autorisierte JavaScript-Quelle eingetragen werden, zum Beispiel:

```text
http://localhost:5173
http://SERVER-IP:5173
```

Es wird die Client-ID benötigt, nicht der Clientschlüssel.

Zusätzlich muss im selben Google-Cloud-Projekt unter `APIs & Dienste → Bibliothek` die `Google Docs API` aktiviert sein. Nach der Aktivierung kann es einige Minuten dauern, bis Google die Änderung übernimmt.

Die Einstellungen zeigen eine Google-Ampel. Sie prüft lokal, ob eine Client-ID vorhanden und formal gültig ist. Wenn Google beim Export meldet, dass die Docs API deaktiviert ist, zeigt die App den passenden Aktivierungslink zum Projekt an.

## Entwicklung

```bash
npm install
npm run dev
npm run verify
npm run lint
npm run build
```

Die Entwicklungs-App läuft standardmäßig unter `http://localhost:5173/` und ist im lokalen Netzwerk unter der IP-Adresse des Rechners erreichbar.

## Technischer Stack

- React
- TypeScript
- Vite
- Express
- SQLite
- Multer
- pdf-parse
- Mammoth
- docx

## Lizenz

Dieses Projekt steht unter der Creative Commons Attribution-NonCommercial 4.0 International Lizenz (`CC-BY-NC-4.0`). Freie Nutzung, Änderung und Weitergabe sind erlaubt, kommerzielle Nutzung ist nicht erlaubt. Details siehe `LICENSE`.
