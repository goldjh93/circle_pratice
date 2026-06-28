const form = document.querySelector("[data-weather-form]");
const input = document.querySelector("#location-input");
const statusMessage = document.querySelector("[data-status]");
const matchList = document.querySelector("[data-match-list]");
const currentCard = document.querySelector("[data-current-card]");
const recommendButton = document.querySelector("[data-recommend-button]");
const recommendationResult = document.querySelector("[data-recommendation-result]");

const OPENAI_MODEL = "gpt-4.1-mini";
const OPENAI_API_KEY = "";
let currentWeatherContext = null;

const fields = {
  location: document.querySelector("[data-location-label]"),
  temperature: document.querySelector("[data-temperature]"),
  weather: document.querySelector("[data-weather-label]"),
  localTime: document.querySelector("[data-local-time]"),
  coordinate: document.querySelector("[data-coordinate]"),
  apparent: document.querySelector("[data-apparent]"),
  humidity: document.querySelector("[data-humidity]"),
  wind: document.querySelector("[data-wind]"),
  precipitation: document.querySelector("[data-precipitation]"),
  cloud: document.querySelector("[data-cloud]"),
  pressure: document.querySelector("[data-pressure]"),
};

const weatherCodeMap = {
  0: "맑음",
  1: "대체로 맑음",
  2: "부분적으로 흐림",
  3: "흐림",
  45: "안개",
  48: "서리 안개",
  51: "약한 이슬비",
  53: "이슬비",
  55: "강한 이슬비",
  56: "약한 어는 이슬비",
  57: "강한 어는 이슬비",
  61: "약한 비",
  63: "비",
  65: "강한 비",
  66: "약한 어는 비",
  67: "강한 어는 비",
  71: "약한 눈",
  73: "눈",
  75: "강한 눈",
  77: "싸락눈",
  80: "약한 소나기",
  81: "소나기",
  82: "강한 소나기",
  85: "약한 눈 소나기",
  86: "강한 눈 소나기",
  95: "뇌우",
  96: "우박을 동반한 뇌우",
  99: "강한 우박 뇌우",
};

const koreanLocationAliases = {
  서울: "Seoul",
  서울시: "Seoul",
  서울특별시: "Seoul",
  부산: "Busan",
  부산시: "Busan",
  부산광역시: "Busan",
  대구: "Daegu",
  인천: "Incheon",
  광주: "Gwangju",
  대전: "Daejeon",
  울산: "Ulsan",
  세종: "Sejong",
  제주: "Jeju",
  제주도: "Jeju",
  수원: "Suwon",
  성남: "Seongnam",
  고양: "Goyang",
  용인: "Yongin",
  청주: "Cheongju",
  전주: "Jeonju",
  천안: "Cheonan",
  포항: "Pohang",
  창원: "Changwon",
  강릉: "Gangneung",
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = input.value.trim();

  if (!query) {
    setStatus("위치를 입력해 주세요.", true);
    return;
  }

  await searchLocation(query);
});

recommendButton.addEventListener("click", async () => {
  if (!currentWeatherContext) {
    renderRecommendationMessage("날씨를 먼저 조회해 주세요.", true);
    return;
  }

  setRecommendationLoading(true);

  try {
    const recommendation = await requestAiRecommendation(currentWeatherContext);
    renderRecommendation(recommendation);
  } catch (error) {
    const fallback = createRuleBasedRecommendation(currentWeatherContext);
    renderRecommendation(fallback, error.message);
  } finally {
    setRecommendationLoading(false);
  }
});

async function searchLocation(query) {
  setLoading(true);
  setStatus("위치를 찾는 중입니다.");
  matchList.innerHTML = "<p>검색 중입니다.</p>";

  try {
    const locations = await fetchLocations(query);

    if (locations.length === 0) {
      setStatus("검색된 위치가 없습니다. 도시명이나 지역명을 다시 입력해 주세요.", true);
      matchList.innerHTML = "<p>표시할 위치 후보가 없습니다.</p>";
      return;
    }

    renderMatches(locations);
    await loadWeather(locations[0]);
  } catch (error) {
    setStatus(error.message || "잠시 후 다시 시도해 주세요.", true);
  } finally {
    setLoading(false);
  }
}

async function fetchLocations(query) {
  const searchTerms = getSearchTerms(query);

  for (const term of searchTerms) {
    const geocodingUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
    geocodingUrl.search = new URLSearchParams({
      name: term,
      count: "5",
      language: "ko",
      format: "json",
    }).toString();

    const response = await fetch(geocodingUrl);

    if (!response.ok) {
      throw new Error("위치 검색에 실패했습니다.");
    }

    const data = await response.json();

    if (data.results?.length) {
      return data.results;
    }
  }

  return [];
}

function getSearchTerms(query) {
  const normalized = query.replace(/\s+/g, "");
  const alias = koreanLocationAliases[normalized];
  return alias && alias.toLowerCase() !== query.toLowerCase() ? [query, alias] : [query];
}

async function loadWeather(location) {
  setStatus(`${formatLocationName(location)}의 현재 날씨를 불러오는 중입니다.`);

  const forecastUrl = new URL("https://api.open-meteo.com/v1/forecast");
  forecastUrl.search = new URLSearchParams({
    latitude: location.latitude,
    longitude: location.longitude,
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "is_day",
      "precipitation",
      "weather_code",
      "cloud_cover",
      "pressure_msl",
      "wind_speed_10m",
      "wind_direction_10m",
      "wind_gusts_10m",
    ].join(","),
    timezone: "auto",
    forecast_days: "1",
  }).toString();

  const response = await fetch(forecastUrl);

  if (!response.ok) {
    throw new Error("날씨 정보를 불러오지 못했습니다.");
  }

  const data = await response.json();
  renderWeather(location, data);
  setStatus("최신 현재 날씨를 불러왔습니다.");
}

function renderMatches(locations) {
  matchList.innerHTML = "";

  locations.forEach((location, index) => {
    const button = document.createElement("button");
    const name = document.createElement("strong");
    const coordinate = document.createElement("small");

    button.type = "button";
    button.className = index === 0 ? "active" : "";
    name.textContent = formatLocationName(location);
    coordinate.textContent = `${location.latitude.toFixed(2)}, ${location.longitude.toFixed(2)}`;
    button.append(name, coordinate);

    button.addEventListener("click", async () => {
      document.querySelectorAll(".match-list button").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");

      try {
        setLoading(true);
        await loadWeather(location);
      } catch (error) {
        setStatus(error.message || "날씨 정보를 불러오지 못했습니다.", true);
      } finally {
        setLoading(false);
      }
    });

    matchList.append(button);
  });
}

function renderWeather(location, data) {
  const current = data.current;
  const units = data.current_units || {};
  const weatherLabel = weatherCodeMap[current.weather_code] || "알 수 없음";
  currentWeatherContext = createWeatherContext(location, data, weatherLabel);
  recommendButton.disabled = false;

  fields.location.textContent = formatLocationName(location);
  fields.temperature.textContent = `${round(current.temperature_2m)}${units.temperature_2m || "°C"}`;
  fields.weather.textContent = weatherLabel;
  fields.localTime.textContent = formatTime(current.time, data.timezone);
  fields.coordinate.textContent = `${location.latitude.toFixed(3)}, ${location.longitude.toFixed(3)}`;
  fields.apparent.textContent = `${round(current.apparent_temperature)}${units.apparent_temperature || "°C"}`;
  fields.humidity.textContent = `${current.relative_humidity_2m}${units.relative_humidity_2m || "%"}`;
  fields.wind.textContent = `${round(current.wind_speed_10m)} ${units.wind_speed_10m || "km/h"} · ${windDirection(
    current.wind_direction_10m
  )}`;
  fields.precipitation.textContent = `${current.precipitation ?? 0} ${units.precipitation || "mm"}`;
  fields.cloud.textContent = `${current.cloud_cover}${units.cloud_cover || "%"}`;
  fields.pressure.textContent = `${round(current.pressure_msl)} ${units.pressure_msl || "hPa"}`;

  updateWeatherVisual(current);
  renderRecommendationMessage("현재 날씨에 맞는 나들이 추천을 받을 수 있습니다.");
}

function createWeatherContext(location, data, weatherLabel) {
  const current = data.current;
  const units = data.current_units || {};

  return {
    locationName: formatLocationName(location),
    localTime: formatTime(current.time, data.timezone),
    weatherLabel,
    temperature: `${round(current.temperature_2m)}${units.temperature_2m || "°C"}`,
    apparentTemperature: `${round(current.apparent_temperature)}${units.apparent_temperature || "°C"}`,
    humidity: `${current.relative_humidity_2m}${units.relative_humidity_2m || "%"}`,
    wind: `${round(current.wind_speed_10m)} ${units.wind_speed_10m || "km/h"}`,
    precipitation: `${current.precipitation ?? 0} ${units.precipitation || "mm"}`,
    cloudCover: `${current.cloud_cover}${units.cloud_cover || "%"}`,
    isDay: current.is_day === 1 ? "낮" : "밤",
  };
}

async function requestAiRecommendation(weatherContext) {
  if (!OPENAI_API_KEY) {
    throw new Error("OpenAI API key가 코드에 설정되어 있지 않아 규칙 기반 추천으로 표시합니다.");
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      input: [
        {
          role: "developer",
          content:
            "너는 날씨 기반 나들이 코스를 추천하는 한국어 여행 큐레이터다. 과장하지 말고 현재 날씨 조건에 맞는 현실적인 추천만 한다.",
        },
        {
          role: "user",
          content: buildRecommendationPrompt(weatherContext),
        },
      ],
      temperature: 0.7,
      max_output_tokens: 520,
    }),
  });

  if (!response.ok) {
    throw new Error("OpenAI 추천을 불러오지 못해 규칙 기반 추천으로 표시합니다.");
  }

  const data = await response.json();
  return extractResponseText(data);
}

function buildRecommendationPrompt(weatherContext) {
  return `
현재 날씨 데이터를 보고 오늘 어디로 놀러가면 좋을지 추천해줘.

위치: ${weatherContext.locationName}
현지 시간: ${weatherContext.localTime}
날씨: ${weatherContext.weatherLabel}
시간대: ${weatherContext.isDay}
기온: ${weatherContext.temperature}
체감 온도: ${weatherContext.apparentTemperature}
습도: ${weatherContext.humidity}
바람: ${weatherContext.wind}
강수량: ${weatherContext.precipitation}
구름량: ${weatherContext.cloudCover}

응답 형식:
1. 한 줄 결론
2. 추천 장소 유형 3개
3. 준비물 또는 주의사항 2개

실제 특정 상호명은 알 수 없으면 만들지 말고, 장소 유형 중심으로 추천해줘.
`.trim();
}

function extractResponseText(data) {
  if (data.output_text) {
    return data.output_text;
  }

  const textItems = data.output
    ?.flatMap((item) => item.content || [])
    .filter((content) => content.type === "output_text")
    .map((content) => content.text);

  return textItems?.join("\n").trim() || "추천 결과를 읽지 못했습니다.";
}

function createRuleBasedRecommendation(weatherContext) {
  const temperature = Number.parseInt(weatherContext.temperature, 10);
  const precipitation = Number.parseFloat(weatherContext.precipitation);
  const isRainy = precipitation > 0 || /비|소나기|뇌우|눈/.test(weatherContext.weatherLabel);
  const isHot = temperature >= 28;
  const isCold = temperature <= 5;

  if (isRainy) {
    return [
      "비나 눈이 있어 실내 중심 코스가 좋습니다.",
      "대형 서점이나 북카페에서 오래 머물기",
      "전시관, 박물관, 실내 체험 공간 방문",
      "역세권 쇼핑몰이나 실내 맛집 코스",
      "방수 신발과 접이식 우산을 챙기세요.",
      "이동 동선은 짧게 잡는 편이 좋습니다.",
    ].join("\n");
  }

  if (isHot) {
    return [
      "더운 날씨라 그늘과 냉방이 있는 코스를 섞는 게 좋습니다.",
      "강변 산책은 짧게, 카페 휴식은 길게 잡기",
      "수목원이나 공원 그늘길 방문",
      "실내 전시와 저녁 야외 산책 조합",
      "물과 자외선 차단제를 챙기세요.",
      "한낮 장시간 야외 활동은 피하는 편이 좋습니다.",
    ].join("\n");
  }

  if (isCold) {
    return [
      "추운 날씨라 따뜻하게 머물 수 있는 실내 코스가 좋습니다.",
      "온실 식물원이나 실내 정원 방문",
      "따뜻한 음식이 있는 시장 또는 맛집 거리",
      "전시관과 카페를 연결한 짧은 동선",
      "목도리와 장갑처럼 체온 유지용품을 챙기세요.",
      "바람이 강하면 야외 체류 시간을 줄이세요.",
    ].join("\n");
  }

  return [
    "야외 활동하기 무난한 날씨라 가벼운 산책 코스가 좋습니다.",
    "공원이나 호수 주변 산책",
    "전망 좋은 카페와 동네 골목 탐방",
    "가벼운 등산로나 역사 거리 걷기",
    "걷기 편한 신발을 신으세요.",
    "해가 지는 시간 이후에는 겉옷을 준비하세요.",
  ].join("\n");
}

function renderRecommendation(text, fallbackReason = "") {
  const lines = text
    .split("\n")
    .map((line) => line.replace(/^\d+\.\s*/, "").replace(/^[-*]\s*/, "").trim())
    .filter(Boolean);
  const title = lines[0] || "오늘의 추천";
  const items = lines.slice(1);

  recommendationResult.innerHTML = "";

  if (fallbackReason) {
    const notice = document.createElement("p");
    notice.textContent = fallbackReason;
    recommendationResult.append(notice);
  }

  const heading = document.createElement("h3");
  heading.textContent = title;
  recommendationResult.append(heading);

  if (items.length > 0) {
    const list = document.createElement("ul");
    items.forEach((item) => {
      const listItem = document.createElement("li");
      listItem.textContent = item;
      list.append(listItem);
    });
    recommendationResult.append(list);
  }
}

function renderRecommendationMessage(message, isError = false) {
  recommendationResult.innerHTML = "";
  const paragraph = document.createElement("p");
  paragraph.textContent = message;
  paragraph.style.color = isError ? "#b53030" : "";
  recommendationResult.append(paragraph);
}

function setRecommendationLoading(isLoading) {
  recommendButton.disabled = isLoading || !currentWeatherContext;
  recommendButton.textContent = isLoading ? "추천 중" : "추천 받기";
}

function updateWeatherVisual(current) {
  const code = current.weather_code;
  currentCard.classList.remove("rainy", "snowy", "cloudy", "night");

  if (current.is_day === 0) {
    currentCard.classList.add("night");
  }

  if ([2, 3, 45, 48].includes(code) || current.cloud_cover >= 60) {
    currentCard.classList.add("cloudy");
  }

  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    currentCard.classList.add("rainy");
  }

  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    currentCard.classList.add("snowy");
  }
}

function formatLocationName(location) {
  const parts = [location.name, location.admin1, location.country].filter(Boolean);
  return [...new Set(parts)].join(", ");
}

function formatTime(time, timezone) {
  if (!time || !time.includes("T")) {
    return time;
  }

  const [date, clock] = time.split("T");
  const timezoneLabel = timezone ? ` · ${timezone}` : "";
  return `${date} ${clock}${timezoneLabel}`;
}

function windDirection(degree) {
  if (typeof degree !== "number") {
    return "--";
  }

  const directions = ["북", "북동", "동", "남동", "남", "남서", "서", "북서"];
  const index = Math.round(degree / 45) % directions.length;
  return directions[index];
}

function round(value) {
  return Math.round(Number(value));
}

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

function setLoading(isLoading) {
  const button = form.querySelector("button");
  button.disabled = isLoading;
  button.textContent = isLoading ? "조회 중" : "날씨 보기";
}

searchLocation("서울");
