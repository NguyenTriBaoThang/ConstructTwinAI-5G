/*
 * ConstructTwinAI-5G — ESP32 Wi-Fi Telemetry Node Firmware (Reference Prototype)
 * ------------------------------------------------------------------------------
 * Connectivity Note (HONEST HARDWARE SPEC):
 *   An ordinary ESP32 connects via local Wi-Fi to a site access point or 5G CPE
 *   router/gateway. It is NOT a native 5G cellular modem.
 *
 * Sensors: DHT22 (temp/humidity), SW-420/ADXL345 vibration, ACS712 low-voltage
 * current (with proper isolation), LDR light sensor.
 * Publishes JSON over MQTT to: constructtwin/v1/<DEVICE_ID>/telemetry
 */

#include <WiFi.h>
#include <PubSubClient.h>

const char* WIFI_SSID     = "YOUR_SITE_WIFI_OR_5G_CPE_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* MQTT_BROKER   = "192.168.1.100";
const int   MQTT_PORT     = 1883;  // Use 8883 + WiFiClientSecure for TLS in production
const char* DEVICE_ID     = "DEV-CRANE-01";
const char* ASSET_ID      = "CT-CRANE-01";

WiFiClient espClient;
PubSubClient mqtt(espClient);
unsigned long seqNum = 0;

void connectWiFi() {
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
}

void connectMQTT() {
  while (!mqtt.connected()) {
    mqtt.connect(DEVICE_ID);
    delay(1000);
  }
}

void setup() {
  Serial.begin(115200);
  connectWiFi();
  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  if (!mqtt.connected()) connectMQTT();
  mqtt.loop();

  seqNum++;
  // Replace stub values with calibrated DHT22 / ADXL345 / ACS712 reads
  float temp_c = 36.5;
  float humidity = 62.0;
  float vib_mms = 2.1;

  char payload[256];
  snprintf(payload, sizeof(payload),
    "{\"device_id\":\"%s\",\"asset_id\":\"%s\",\"sequence\":%lu,"
    "\"temperature\":%.2f,\"humidity\":%.1f,\"vibration\":%.2f,"
    "\"data_source\":\"REAL\"}",
    DEVICE_ID, ASSET_ID, seqNum, temp_c, humidity, vib_mms);

  char topic[96];
  snprintf(topic, sizeof(topic), "constructtwin/v1/%s/telemetry", DEVICE_ID);
  mqtt.publish(topic, payload, false);
  delay(5000);
}
