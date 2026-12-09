/**
 * Grove - UART WiFi V2 (ESP8285, AT firmware) for the Calliope mini
 * with upload of measurements to openSenseMap (https://opensensemap.org).
 */
//% weight=10 color=#4EAF47 icon="" block="openSenseMap"
//% groups='["WiFi","openSenseMap"]'
namespace opensensemap {
    // openSenseMap ingress endpoint that accepts plain HTTP on port 80
    const OSEM_HOST = "ingress.opensensemap.org"
    const OSEM_PORT = 80
    const CRLF = "\u000D\u000A"

    let isWifiConnected = false
    let boxId = ""
    let accessToken = ""
    let lastUploadOk = false
    let lastStatusCode = 0

    // measurements collected with addMeasurement, sent with uploadMeasurements
    let pendingSensorIds: string[] = []
    let pendingValues: number[] = []

    /**
     * Connect the Grove - UART WiFi V2 module to a Wi-Fi network.
     * @param txPin TX pin of the Calliope mini, eg: SerialPin.C17
     * @param rxPin RX pin of the Calliope mini, eg: SerialPin.C16
     * @param baudRate baud rate of the module, eg: BaudRate.BaudRate115200
     * @param ssid name of the Wi-Fi network
     * @param passwd password of the Wi-Fi network
     */
    //% blockId=osem_setup_wifi
    //% block="connect WiFi|TX %txPin|RX %rxPin|baud rate %baudRate|SSID = %ssid|password = %passwd"
    //% group="WiFi" weight=100
    //% txPin.defl=SerialPin.C17
    //% rxPin.defl=SerialPin.C16
    //% baudRate.defl=BaudRate.BaudRate115200
    //% ssid.defl="SSID"
    //% passwd.defl="password"
    export function setupWifi(txPin: SerialPin, rxPin: SerialPin, baudRate: BaudRate, ssid: string, passwd: string): void {
        isWifiConnected = false

        serial.redirect(txPin, rxPin, baudRate)
        serial.setRxBufferSize(128)

        sendAtCmd("AT")
        waitAtResponse("OK", "ERROR", "None", 1000)

        // no echo of commands, keeps the receive buffer clean
        sendAtCmd("ATE0")
        waitAtResponse("OK", "ERROR", "None", 1000)

        // station mode
        sendAtCmd("AT+CWMODE=1")
        waitAtResponse("OK", "ERROR", "None", 1000)

        // single connection mode
        sendAtCmd("AT+CIPMUX=0")
        waitAtResponse("OK", "ERROR", "None", 1000)

        sendAtCmd(`AT+CWJAP="${ssid}","${passwd}"`)
        const result = waitAtResponse("WIFI GOT IP", "FAIL", "ERROR", 20000)
        if (result == 1) {
            // the module answers "OK" after "WIFI GOT IP"
            waitAtResponse("OK", "ERROR", "None", 2000)
            isWifiConnected = true
        }
    }

    /**
     * Returns true if the WiFi module is connected to a Wi-Fi network.
     */
    //% blockId=osem_wifi_ok
    //% block="WiFi connected?"
    //% group="WiFi" weight=90
    export function wifiOK(): boolean {
        return isWifiConnected
    }

    /**
     * Set the senseBox ID and the access token of your senseBox on openSenseMap.
     * @param id senseBox ID, eg: "your senseBox ID"
     * @param token access token of the senseBox (leave empty if authentication is disabled), eg: "your access token"
     */
    //% blockId=osem_configure
    //% block="configure openSenseMap|senseBox ID %id|access token %token"
    //% group="openSenseMap" weight=80
    //% id.defl="your senseBox ID"
    //% token.defl="your access token"
    export function configure(id: string, token: string): void {
        boxId = trim(id)
        accessToken = trim(token)
    }

    /**
     * Upload a single measurement to openSenseMap.
     * @param sensorId sensor ID from openSenseMap, eg: "sensor ID"
     * @param value measured value
     */
    //% blockId=osem_send_value
    //% block="send to openSenseMap|sensor ID %sensorId|value %value"
    //% group="openSenseMap" weight=70
    //% sensorId.defl="sensor ID"
    export function sendValue(sensorId: string, value: number): void {
        upload(trim(sensorId) + "," + value + "\n")
    }

    /**
     * Collect a measurement. All collected measurements are uploaded
     * together with "upload measurements".
     * @param sensorId sensor ID from openSenseMap, eg: "sensor ID"
     * @param value measured value
     */
    //% blockId=osem_add_measurement
    //% block="add measurement|sensor ID %sensorId|value %value"
    //% group="openSenseMap" weight=60
    //% sensorId.defl="sensor ID"
    export function addMeasurement(sensorId: string, value: number): void {
        const id = trim(sensorId)
        // replace an existing value for the same sensor
        for (let i = 0; i < pendingSensorIds.length; i++) {
            if (pendingSensorIds[i] == id) {
                pendingValues[i] = value
                return
            }
        }
        pendingSensorIds.push(id)
        pendingValues.push(value)
    }

    /**
     * Upload all collected measurements to openSenseMap in one request.
     */
    //% blockId=osem_upload_measurements
    //% block="upload measurements to openSenseMap"
    //% group="openSenseMap" weight=50
    export function uploadMeasurements(): void {
        if (pendingSensorIds.length == 0) return
        let body = ""
        for (let i = 0; i < pendingSensorIds.length; i++) {
            body += pendingSensorIds[i] + "," + pendingValues[i] + "\n"
        }
        upload(body)
        if (lastUploadOk) {
            pendingSensorIds = []
            pendingValues = []
        }
    }

    /**
     * Returns true if the last upload to openSenseMap was successful.
     */
    //% blockId=osem_upload_ok
    //% block="last upload successful?"
    //% group="openSenseMap" weight=40
    export function uploadOK(): boolean {
        return lastUploadOk
    }

    /**
     * HTTP status code of the last upload (201 = saved, 0 = no answer).
     */
    //% blockId=osem_status_code
    //% block="HTTP status of last upload"
    //% group="openSenseMap" weight=30
    //% advanced=true
    export function lastStatus(): number {
        return lastStatusCode
    }

    /**
     * POST measurements as CSV ("sensorId,value" per line) to
     * /boxes/<boxId>/data
     */
    function upload(body: string): void {
        lastUploadOk = false
        lastStatusCode = 0
        if (!isWifiConnected || boxId.length == 0) return

        let request = "POST /boxes/" + boxId + "/data HTTP/1.1" + CRLF
        request += "Host: " + OSEM_HOST + CRLF
        request += "Content-Type: text/csv" + CRLF
        if (accessToken.length > 0) {
            request += "Authorization: " + accessToken + CRLF
        }
        request += "Content-Length: " + body.length + CRLF
        request += "Connection: close" + CRLF
        request += CRLF
        request += body

        let retry = 2
        while (retry > 0) {
            retry--

            // close a previous TCP connection, if any
            sendAtCmd("AT+CIPCLOSE")
            waitAtResponse("OK", "ERROR", "None", 1000)

            sendAtCmd(`AT+CIPSTART="TCP","${OSEM_HOST}",${OSEM_PORT}`)
            let result = waitAtResponse("OK", "ALREADY CONNECTED", "ERROR", 5000)
            if (result == 0 || result == 3) continue

            sendAtCmd("AT+CIPSEND=" + request.length)
            result = waitAtResponse(">", "ERROR", "None", 2000)
            if (result != 1) continue

            // the request is sent without additional CRLF
            serial.writeString(request)
            result = waitAtResponse("SEND OK", "SEND FAIL", "ERROR", 5000)
            if (result != 1) continue

            lastStatusCode = waitHttpStatus(10000)
            lastUploadOk = lastStatusCode == 201

            sendAtCmd("AT+CIPCLOSE")
            waitAtResponse("OK", "ERROR", "None", 1000)

            if (lastStatusCode > 0) return
        }
    }

    // waits for "HTTP/1.1 <code>" in the response and returns the code
    function waitHttpStatus(timeout: number): number {
        let buffer = ""
        const start = input.runningTime()
        while ((input.runningTime() - start) < timeout) {
            buffer += serial.readString()
            const idx = buffer.indexOf("HTTP/1.1 ")
            if (idx >= 0 && buffer.length >= idx + 12) {
                return parseInt(buffer.substr(idx + 9, 3))
            }
            if (buffer.includes("CLOSED")) return 0
            // keep the buffer small
            if (buffer.length > 200) buffer = buffer.substr(buffer.length - 20)
            basic.pause(20)
        }
        return 0
    }

    function waitAtResponse(target1: string, target2: string, target3: string, timeout: number): number {
        let buffer = ""
        const start = input.runningTime()

        while ((input.runningTime() - start) < timeout) {
            buffer += serial.readString()

            if (buffer.includes(target1)) return 1
            if (buffer.includes(target2)) return 2
            if (buffer.includes(target3)) return 3

            basic.pause(20)
        }

        return 0
    }

    function sendAtCmd(cmd: string): void {
        serial.writeString(cmd + CRLF)
    }

    function trim(s: string): string {
        let start = 0
        let end = s.length
        while (start < end && s.charAt(start) == " ") start++
        while (end > start && s.charAt(end - 1) == " ") end--
        return s.substr(start, end - start)
    }
}
