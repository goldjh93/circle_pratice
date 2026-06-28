const city = "Seoul";

const url =
    `https://geocoding-api.open-meteo.com/v1/search` +
    `?name=${encodeURIComponent(city)}` +
    `&count=1` +
    `&language=ko` +
    `&format=json`;

  const response = await fetch(url);
  const data = await response.json();

  console.log(data);