const http = require("http");
const PORT = 3001;

const weatherCodes = {
  0: "맑음",
  1: "대체로 맑음",
  2: "부분적으로 흐림",
  3: "흐림",
  45: "안개",
  48: "서리 안개",
  51: "약한 이슬비",
  53: "이슬비",
  55: "강한 이슬비",
  61: "약한 비",
  63: "비",
  65: "강한 비",
  71: "약한 눈",
  73: "눈",
  75: "강한 눈",
  80: "약한 소나기",
  81: "소나기",
  82: "강한 소나기",
  95: "뇌우",
  96: "우박을 동반한 뇌우",
  99: "강한 우박을 동반한 뇌우",
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function getLocation(cityName) {
  const url =
    "https://geocoding-api.open-meteo.com/v1/search" +
    `?name=${encodeURIComponent(cityName)}` +
    "&count=1" +
    "&language=ko" +
    "&format=json";

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`도시 검색 실패: ${response.status}`);
  }

  const data = await response.json();
  const location = data.results?.[0];

  if (!location) {
    throw new Error(`도시를 찾을 수 없습니다: ${cityName}`);
  }

  return location;
}

async function getCurrentWeather(latitude, longitude) {
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${latitude}` +
    `&longitude=${longitude}` +
    "&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m" +
    "&timezone=auto";

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`날씨 조회 실패: ${response.status}`);
  }

  return response.json();
}

function renderPage(city, resultHtml = "") {
  return `
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>날씨 조회</title>
    <style>
      body {
        max-width: 720px;
        margin: 40px auto;
        padding: 0 20px;
        font-family: Arial, sans-serif;
        line-height: 1.6;
      }

      input, button {
        padding: 10px;
        font-size: 16px;
      }

      button {
        cursor: pointer;
      }

      .weather {
        margin-top: 24px;
        padding: 16px;
        border: 1px solid #ddd;
        border-radius: 8px;
      }

      .error {
        color: #c00;
      }
    </style>
  </head>
  <body>
    <h1>Open Meteo 날씨 조회</h1>
    <form method="GET" action="/">
      <input name="city" value="${escapeHtml(city)}" placeholder="Seoul">
      <button type="submit">날씨 조회</button>
    </form>
    ${resultHtml}
  </body>
</html>`;
}

async function renderWeather(city) {
  const location = await getLocation(city);
  const weather = await getCurrentWeather(location.latitude, location.longitude);
  const current = weather.current;
  const units = weather.current_units;

  return `
    <div class="weather">
      <h2>${escapeHtml(location.name)}, ${escapeHtml(location.country)}</h2>
      <p>시간: ${escapeHtml(current.time)}</p>
      <p>날씨: ${escapeHtml(weatherCodes[current.weather_code] || "알 수 없음")}</p>
      <p>기온: ${escapeHtml(current.temperature_2m)}${escapeHtml(units.temperature_2m)}</p>
      <p>습도: ${escapeHtml(current.relative_humidity_2m)}${escapeHtml(units.relative_humidity_2m)}</p>
      <p>풍속: ${escapeHtml(current.wind_speed_10m)}${escapeHtml(units.wind_speed_10m)}</p>
    </div>`;
}

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url, `http://localhost:${PORT}`);
  const city = requestUrl.searchParams.get("city") || "";

  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
  });

  if (!city.trim()) {
    res.end(renderPage(""));
    return;
  }

  try {
    const resultHtml = await renderWeather(city.trim());
    res.end(renderPage(city, resultHtml));
  } catch (error) {
    const errorHtml = `<p class="error">${escapeHtml(error.message)}</p>`;
    res.end(renderPage(city, errorHtml));
  }
});

server.listen(PORT, () => {
  console.log(`날씨 서버 실행 중: http://localhost:${PORT}`);
});
