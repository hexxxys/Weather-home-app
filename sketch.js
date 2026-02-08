// ===================================
// グローバル
// ===================================
let weatherType = "snow"; // clear, cloud, rain, snow
let city = "Locating...";
let temp = "--";

let lat = null;
let lon = null;

// 風
let windSpeed = 0;   // m/s
let windPower = 0;   // 描画用

// 降水量制御
let snowIntensity = 1; // 雪量（1〜3）
let rainIntensity = 1; // 雨量（1〜3）

// 積雪
let snowHeight = 0;
const MAX_SNOW_HEIGHT = 120;

// パーティクル
let snow = [];
let rain = [];

// 更新
let lastWeatherUpdate = 0;
const WEATHER_INTERVAL = 10 * 60 * 1000;

// 背景補間
let bgColor;
let targetBgColor;

// ===================================
// 初期化
// ===================================
function setup() {
  createCanvas(windowWidth, windowHeight);
  textFont("sans-serif");
  textAlign(LEFT, TOP);

  bgColor = color(0);
  targetBgColor = color(0);

  initParticles();
  requestGPS();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  initParticles();
}

// ===================================
// パーティクル初期化
// ===================================
function initParticles() {
  snow = [];
  rain = [];

  const baseSnow = floor(width * height / 8000);
  const baseRain = floor(width * height / 5000);

  for (let i = 0; i < baseSnow * snowIntensity; i++) {
    snow.push({
      x: random(width),
      y: random(height),
      size: random(2, 5),
      speed: random(0.5, 1.5),
      seed: random(1000)
    });
  }

  for (let i = 0; i < baseRain * rainIntensity; i++) {
    rain.push({
      x: random(width),
      y: random(height),
      speed: random(6, 10),
      seed: random(1000)
    });
  }
}

// ===================================
// メインループ
// ===================================
function draw() {
  bgColor = lerpColor(bgColor, targetBgColor, 0.05);
  background(bgColor);

  if (weatherType === "clear") drawClear();
  if (weatherType === "cloud") drawCloud();
  if (weatherType === "rain") drawRain();
  if (weatherType === "snow") drawSnow();

  drawSnowAccumulation();
  drawUI();

  if (lat && lon && millis() - lastWeatherUpdate > WEATHER_INTERVAL) {
    getWeatherByLatLon(lat, lon);
    lastWeatherUpdate = millis();
  }
}

// ===================================
// 時間帯
// ===================================
function getTimePeriod() {
  const h = hour();
  if (h >= 5 && h <= 10) return "morning";
  if (h >= 11 && h <= 16) return "day";
  if (h >= 17 && h <= 18) return "evening";
  return "night";
}

function setBgByTime(colors) {
  targetBgColor = colors[getTimePeriod()];
}

// ===================================
// GPS
// ===================================
function requestGPS() {
  navigator.geolocation.getCurrentPosition(
    pos => {
      lat = pos.coords.latitude;
      lon = pos.coords.longitude;
      getWeatherByLatLon(lat, lon);
      lastWeatherUpdate = millis();
    },
    () => getWeatherByCity("Tokyo")
  );
}

// ===================================
// 天気API
// ===================================
async function getWeatherByLatLon(lat, lon) {
  const API_KEY = "YOUR_API_KEY";
  const url =
    `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&lang=ja&appid=${API_KEY}`;

  const res = await fetch(url);
  const data = await res.json();

  temp = Math.round(data.main.temp);
  city = data.name || "Current";

  windSpeed = data.wind.speed;
  windPower = constrain(map(windSpeed, 0, 12, 0, 3), 0, 3);

  // 降水量（あれば）
  snowIntensity = data.snow ? constrain(data.snow["1h"] || 1, 1, 3) : 1;
  rainIntensity = data.rain ? constrain(data.rain["1h"] || 1, 1, 3) : 1;

  const main = data.weather[0].main;
  weatherType =
    main === "Snow" ? "snow" :
    main === "Rain" || main === "Drizzle" ? "rain" :
    main === "Clear" ? "clear" : "cloud";

  initParticles();
}

// フォールバック
async function getWeatherByCity(name) {
  const API_KEY = "YOUR_API_KEY";
  const url =
    `https://api.openweathermap.org/data/2.5/weather?q=${name}&units=metric&lang=ja&appid=${API_KEY}`;

  const res = await fetch(url);
  const data = await res.json();

  temp = Math.round(data.main.temp);
  city = data.name;

  windSpeed = data.wind.speed;
  windPower = constrain(map(windSpeed, 0, 12, 0, 3), 0, 3);

  weatherType = data.weather[0].main === "Clear" ? "clear" : "cloud";
}

// ===================================
// 背景描画
// ===================================
function drawClear() {
  setBgByTime({
    morning: color(255, 200, 120),
    day: color(100, 180, 255),
    evening: color(255, 140, 100),
    night: color(20, 30, 70)
  });
}

function drawCloud() {
  setBgByTime({
    morning: color(200),
    day: color(180),
    evening: color(140),
    night: color(90)
  });
}

function drawRain() {
  setBgByTime({
    morning: color(90, 110, 130),
    day: color(70, 90, 120),
    evening: color(50, 60, 90),
    night: color(30, 40, 60)
  });

  stroke(200);
  for (let r of rain) {
    const wind = noise(r.seed + frameCount * 0.01) * windPower * 2;
    line(r.x, r.y, r.x + wind, r.y + 12);
    r.y += r.speed + rainIntensity;
    r.x += wind;
    if (r.y > height - snowHeight) r.y = 0;
  }
}

function drawSnow() {
  setBgByTime({
    morning: color(120, 160, 200),
    day: color(180, 210, 240),
    evening: color(80, 100, 150),
    night: color(20, 30, 50)
  });

  noStroke();
  fill(255);
  for (let s of snow) {
    const wind = noise(s.seed + frameCount * 0.01) * windPower;
    circle(s.x, s.y, s.size);
    s.y += s.speed + snowIntensity * 0.2;
    s.x += wind;

    if (s.y > height - snowHeight) {
      s.y = 0;
      s.x = random(width);
      snowHeight = min(snowHeight + 0.05 * snowIntensity, MAX_SNOW_HEIGHT);
    }
  }
}

// ===================================
// 積雪描画
// ===================================
function drawSnowAccumulation() {
  if (snowHeight <= 0) return;

  noStroke();
  fill(255);
  rect(0, height - snowHeight, width, snowHeight);
}

// ===================================
// UI
// ===================================
function drawUI() {
  fill(255);
  noStroke();

  textSize(36);
  text(getTime(), 20, 20);

  textSize(16);
  text(`${city}  ${temp}°C`, 20, 70);

  textSize(12);
  text(getTimePeriod(), 20, 95);
  text(`wind ${windSpeed.toFixed(1)} m/s`, 20, 115);
  text(`snow ${snowIntensity} / rain ${rainIntensity}`, 20, 135);
}

function getTime() {
  return nf(hour(), 2) + ":" + nf(minute(), 2);
}
