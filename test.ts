opensensemap.setupWifi(SerialPin.C17, SerialPin.C16, BaudRate.BaudRate115200, "SSID", "password")
opensensemap.configure("senseBoxId", "accessToken")
basic.forever(function () {
    if (opensensemap.wifiOK()) {
        opensensemap.addMeasurement("temperatureSensorId", input.temperature())
        opensensemap.addMeasurement("lightSensorId", input.lightLevel())
        opensensemap.uploadMeasurements()
        opensensemap.sendValue("accelerationSensorId", input.acceleration(Dimension.Strength))
        if (opensensemap.uploadOK()) {
            basic.showIcon(IconNames.Yes)
        } else {
            basic.showNumber(opensensemap.lastStatus())
        }
    }
    basic.pause(60000)
})
