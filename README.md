# openSenseMap für den Calliope mini

MakeCode-Erweiterung für den **Calliope mini** mit dem **Grove – UART WiFi V2** (ESP8285).
Der Calliope mini verbindet sich damit über WLAN und lädt Messwerte auf
[openSenseMap](https://opensensemap.org) hoch.

## Hardware

* Calliope mini
* Grove – UART WiFi V2 (Seeed Studio), angeschlossen an der Grove-Buchse **A1**
  (TX = `C17`, RX = `C16`, 115200 Baud)

## Vorbereitung auf openSenseMap

Du brauchst **keine senseBox-Hardware**. Auf openSenseMap heisst jede angemeldete Messstation
„senseBox“, egal welches Gerät die Daten schickt. Dein Calliope mini wird dort einfach als eigene Station angemeldet.

1. Auf [opensensemap.org](https://opensensemap.org) ein Konto anlegen und eine neue Station registrieren.
   Bei der Hardware „Eigenbau“ bzw. „Manuelle Konfiguration“ wählen.
2. Für jeden Messwert einen Sensor anlegen (z. B. Temperatur, Helligkeit).
3. Nach dem Anlegen findest du im Dashboard unter „Meine senseBoxen“:
   * die **Box-ID** deiner Station,
   * die **Sensor-IDs** jedes Sensors,
   * den **Zugangsschlüssel** (Access Token), falls die Authentifizierung aktiviert ist.

## Verwendung

### WLAN verbinden

```blocks
opensensemap.setupWifi(SerialPin.C17, SerialPin.C16, BaudRate.BaudRate115200, "SSID", "Passwort")
```

Mit `opensensemap.wifiOK()` lässt sich prüfen, ob die Verbindung steht.

### openSenseMap einrichten

```blocks
opensensemap.configure("Box-ID", "Zugangsschlüssel")
```

Ist für die Station keine Authentifizierung aktiviert, kann der Zugangsschlüssel leer bleiben.

### Einen einzelnen Wert senden

```blocks
opensensemap.sendValue("Sensor-ID", input.temperature())
```

### Mehrere Werte gemeinsam senden

Messwerte werden gesammelt und dann mit einer einzigen Anfrage hochgeladen.
Das spart Zeit und schont das Upload-Limit von openSenseMap.

```blocks
opensensemap.addMeasurement("Sensor-ID Temperatur", input.temperature())
opensensemap.addMeasurement("Sensor-ID Helligkeit", input.lightLevel())
opensensemap.uploadMeasurements()
```

### Ergebnis prüfen

* `opensensemap.uploadOK()` – `wahr`, wenn openSenseMap den letzten Upload gespeichert hat (HTTP 201).
* `opensensemap.lastStatus()` – HTTP-Status des letzten Uploads (unter „mehr“), z. B.
  `201` = gespeichert, `401`/`403` = falscher Zugangsschlüssel, `404` = Box-ID unbekannt,
  `0` = keine Antwort (WLAN/Verbindung prüfen).

## Beispiel

```blocks
opensensemap.setupWifi(SerialPin.C17, SerialPin.C16, BaudRate.BaudRate115200, "SSID", "Passwort")
opensensemap.configure("Box-ID", "Zugangsschlüssel")
basic.forever(function () {
    if (opensensemap.wifiOK()) {
        opensensemap.addMeasurement("Sensor-ID Temperatur", input.temperature())
        opensensemap.addMeasurement("Sensor-ID Helligkeit", input.lightLevel())
        opensensemap.uploadMeasurements()
        if (opensensemap.uploadOK()) {
            basic.showIcon(IconNames.Yes)
        } else {
            basic.showIcon(IconNames.No)
        }
    } else {
        basic.showIcon(IconNames.Sad)
    }
    basic.pause(60000)
})
```

## Hinweise

* Die Daten werden per HTTP (Port 80) an `ingress.opensensemap.org` gesendet, da das
  WiFi-Modul kein zuverlässiges HTTPS unterstützt. Der Zugangsschlüssel wird dabei unverschlüsselt übertragen.
* openSenseMap nimmt pro Station höchstens einen Upload alle paar Sekunden an.
  Ein Intervall von mindestens 10 Sekunden (besser 1 Minute) wird empfohlen.
* Während das WiFi-Modul verwendet wird, ist die serielle Schnittstelle auf die Grove-Pins umgeleitet;
  `serial`-Ausgaben über USB sind dann nicht möglich.

## Herkunft

Basiert auf [calliope-edu/pxt-grove](https://github.com/calliope-edu/pxt-grove) (MIT).

## Lizenz

MIT

## Unterstützte Targets

* for PXT/calliopemini
