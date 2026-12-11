// Smart Farm ESP32 board: one board per plot.
// Reads soil moisture, air temperature and humidity every minute, posts them to the web app,
// keeps readings in memory while the internet is down and sends them later, and runs the pump.
// Setup and wiring: firmware/README.md
//
// Libraries (Arduino Library Manager): "ArduinoJson" by Benoit Blanchon (v7), "DHT sensor library" by Adafruit.
// Board: "ESP32 Dev Module" (Espressif ESP32 core 3.x).

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <sys/time.h>
#include <time.h>

// ---------- change these ----------
const char *WIFI_SSID = "your-wifi";
const char *WIFI_PASS = "your-wifi-password";
const char *SERVER = "https://your-farm-app.example.com";  // the web app address, no trailing slash
const char *DEVICE_KEY = "dev_paste_the_key_from_the_app";    // Owner screen > ESP32 devices > Add device

// Soil sensor calibration: read the raw value in the Serial Monitor with the probe
// in dry air (SOIL_DRY) and in a glass of water (SOIL_WET). Every sensor differs.
const int SOIL_DRY = 3000;
const int SOIL_WET = 1300;
// ----------------------------------

const int PIN_SOIL = 34;      // capacitive soil sensor AOUT (ADC1 pin, works while Wi-Fi is on)
const int PIN_DHT = 4;        // DHT22 data
const int PIN_RELAY = 26;     // relay IN for the pump
const bool RELAY_ACTIVE_LOW = true;  // most 1-channel relay boards switch on with LOW

const unsigned long READ_EVERY_MS = 60UL * 1000;
const unsigned long MAX_PUMP_MS = 120UL * 60 * 1000;  // hard cut-off, whatever the server says
const int BUFFER_SIZE = 1440;  // 24 h of readings at one a minute
const int BATCH = 100;         // readings per post (server accepts up to 200)

DHT dht(PIN_DHT, DHT22);

struct Reading { int64_t at; float soil, temp, humidity; };
// shortcut: buffer is in RAM, so readings taken offline are lost if the board loses power; move to LittleFS if outages with power cuts are common
Reading buf[BUFFER_SIZE];
int head = 0, count = 0;  // ring buffer: oldest at head, drops the oldest when full

unsigned long lastRead = 0, pumpStart = 0, pumpMs = 0;
long pumpId = -1, doneId = -1, lastStartedId = -1;

void relay(bool on) { digitalWrite(PIN_RELAY, (on ^ RELAY_ACTIVE_LOW) ? HIGH : LOW); }

bool clockSet() { return time(nullptr) > 1700000000; }  // after Nov 2023 = real time, not boot time
int64_t nowMs() { struct timeval tv; gettimeofday(&tv, nullptr); return (int64_t)tv.tv_sec * 1000 + tv.tv_usec / 1000; }

void push(const Reading &r) {
  buf[(head + count) % BUFFER_SIZE] = r;
  if (count < BUFFER_SIZE) count++; else head = (head + 1) % BUFFER_SIZE;
}

void takeReading() {
  int raw = analogRead(PIN_SOIL);
  float soil = constrain(map(raw, SOIL_DRY, SOIL_WET, 0, 100), 0, 100);
  float t = dht.readTemperature(), h = dht.readHumidity();
  Serial.printf("soil raw %d -> %.0f%%, temp %.1f C, humidity %.0f%%\n", raw, soil, t, h);
  if (isnan(t) || isnan(h)) { Serial.println("DHT22 read failed, check wiring"); return; }
  // shortcut: readings before the clock is known are skipped; the first server reply or NTP sets it
  if (!clockSet()) { Serial.println("clock not set yet, reading skipped"); return; }
  push({ nowMs(), soil, t, h });
}

void startPump(long id, long minutes) {
  if (id == lastStartedId) return;  // the server repeats a command until we report it done
  lastStartedId = id;
  pumpId = id;
  pumpMs = min((unsigned long)minutes * 60UL * 1000, MAX_PUMP_MS);
  pumpStart = millis();
  relay(true);
  Serial.printf("pump ON for %ld min (command %ld)\n", minutes, id);
}

void checkPump() {
  if (pumpId >= 0 && millis() - pumpStart >= pumpMs) {
    relay(false);
    Serial.printf("pump OFF (command %ld done)\n", pumpId);
    doneId = pumpId;
    pumpId = -1;
  }
}

// Sends up to BATCH buffered readings; removes them only after the server confirms. True when sent.
bool sync() {
  if (WiFi.status() != WL_CONNECTED) { Serial.printf("offline, %d readings waiting\n", count); return false; }
  JsonDocument doc;
  JsonArray arr = doc["readings"].to<JsonArray>();
  int n = min(count, BATCH);
  for (int i = 0; i < n; i++) {
    const Reading &r = buf[(head + i) % BUFFER_SIZE];
    JsonObject o = arr.add<JsonObject>();
    o["at"] = r.at; o["soil"] = r.soil; o["temp"] = round(r.temp * 10) / 10.0; o["humidity"] = r.humidity;
  }
  if (doneId >= 0) doc["done"].add(doneId);
  String body; serializeJson(doc, body);

  WiFiClientSecure tls;
  // shortcut: TLS without checking the server certificate; pin the CA with tls.setCACert() before going to production
  tls.setInsecure();
  HTTPClient http;
  http.setTimeout(10000);
  http.begin(tls, String(SERVER) + "/api/device");
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", String("Bearer ") + DEVICE_KEY);
  int code = http.POST(body);
  String reply = http.getString();
  http.end();
  if (code != 200) { Serial.printf("server said %d: %s\n", code, reply.c_str()); return false; }

  head = (head + n) % BUFFER_SIZE; count -= n;
  doneId = -1;
  JsonDocument res;
  if (deserializeJson(res, reply)) return true;
  if (!clockSet()) {  // no NTP yet: use the server's clock
    int64_t t = res["time"].as<int64_t>();
    struct timeval tv = { (time_t)(t / 1000), (suseconds_t)((t % 1000) * 1000) };
    settimeofday(&tv, nullptr);
  }
  if (!res["pump"].isNull()) startPump(res["pump"]["id"], res["pump"]["minutes"]);
  return true;
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_RELAY, OUTPUT);
  relay(false);  // pump off at power-up, always
  analogReadResolution(12);
  dht.begin();
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  configTime(0, 0, "pool.ntp.org", "time.google.com");  // UTC; the app shows local time
}

void loop() {
  checkPump();
  if (lastRead == 0 || millis() - lastRead >= READ_EVERY_MS) {
    lastRead = millis();
    takeReading();
    while (sync() && count > 0) checkPump();  // send the whole backlog after an outage
  }
  delay(200);
}
