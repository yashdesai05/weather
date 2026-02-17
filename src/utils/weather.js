import axios from "axios";

// WMO Weather interpretation codes (http://www.wmo.int/pages/prog/www/IMOP/publications/CIMO-Guide/Updates/ON_M_08_04_208_en.pdf)
// Simplified for this app
const WMO_CODES = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing rime fog",
  51: "Light drizzle",
  53: "Moderate drizzle",
  55: "Dense drizzle",
  56: "Light freezing drizzle",
  57: "Dense freezing drizzle",
  61: "Slight rain",
  63: "Moderate rain",
  65: "Heavy rain",
  66: "Light freezing rain",
  67: "Heavy freezing rain",
  71: "Slight snow fall",
  73: "Moderate snow fall",
  75: "Heavy snow fall",
  77: "Snow grains",
  80: "Slight rain showers",
  81: "Moderate rain showers",
  82: "Violent rain showers",
  85: "Slight snow showers",
  86: "Heavy snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with slight hail",
  99: "Thunderstorm with heavy hail",
};

export const getWeatherDescription = (code) => WMO_CODES[code] || "Unknown";

export const fetchGeocoding = async (city) => {
  try {
    const response = await axios.get(
      `https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=1&language=en&format=json`,
    );
    if (response.data.results && response.data.results.length > 0) {
      return response.data.results[0];
    }
    return null;
  } catch (error) {
    console.error("Geocoding error:", error);
    return null;
  }
};

export const fetchWeather = async (lat, lon) => {
  try {
    const response = await axios.get(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m,is_day&timezone=auto`,
    );
    return response.data.current;
  } catch (error) {
    console.error("Weather error:", error);
    throw error;
  }
};

export const searchCities = async (query) => {
  try {
    if (query.length < 2) return [];
    const response = await axios.get(
      `https://geocoding-api.open-meteo.com/v1/search?name=${query}&count=5&language=en&format=json`,
    );
    return response.data.results || [];
  } catch (error) {
    console.error("Search error:", error);
    return [];
  }
};

// Curated list of global hubs for scanning
const SCAN_CITIES = [
  { name: "London", lat: 51.5074, lon: -0.1278 },
  { name: "New York", lat: 40.7128, lon: -74.006 },
  { name: "Tokyo", lat: 35.6762, lon: 139.6503 },
  { name: "Mumbai", lat: 19.076, lon: 72.8777 },
  { name: "Singapore", lat: 1.3521, lon: 103.8198 },
  { name: "Moscow", lat: 55.7558, lon: 37.6173 },
  { name: "Sydney", lat: -33.8688, lon: 151.2093 },
  { name: "Dubai", lat: 25.2048, lon: 55.2708 },
  { name: "Sapporo", lat: 43.0618, lon: 141.3545 }, // Snow?
  { name: "Reykjavik", lat: 64.1466, lon: -21.9426 },
  { name: "Cairo", lat: 30.0444, lon: 31.2357 },
  { name: "Seattle", lat: 47.6062, lon: -122.3321 }, // Rain?
  { name: "Bangkok", lat: 13.7563, lon: 100.5018 },
  { name: "Seoul", lat: 37.5665, lon: 126.978 },
  { name: "Sao Paulo", lat: -23.5505, lon: -46.6333 },
  { name: "Cape Town", lat: -33.9249, lon: 18.4241 },
  { name: "Antarctica", lat: -75.250973, lon: -0.071389 }, // Snow guaranteed usually
  { name: "Cherrapunji", lat: 25.2702, lon: 91.7323 }, // Rainiest place
];

export const scanGlobalWeather = async (targetType) => {
  // targetType: 'rain', 'snow', 'clear', 'thunder'
  const results = [];

  // We'll check 5 random cities + some tailored ones to save bandwidth, or just all since it's client side and 20 requests is okay-ish?
  // Let's take 10 random ones to be polite to the API
  const shuffled = SCAN_CITIES.sort(() => 0.5 - Math.random()).slice(0, 12);

  const promises = shuffled.map((city) =>
    fetchWeather(city.lat, city.lon).then((data) => ({
      ...city,
      weather: data,
    })),
  );

  const data = await Promise.all(promises);

  return data.filter((item) => {
    const code = item.weather.weather_code;
    if (targetType === "rain")
      return [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(
        code,
      );
    if (targetType === "snow") return [71, 73, 75, 77, 85, 86].includes(code);
    if (targetType === "thunder") return [95, 96, 99].includes(code);
    if (targetType === "clear") return [0, 1].includes(code);
    return false;
  });
};

export const fetchReverseGeocoding = async (lat, lon) => {
  try {
    const response = await axios.get(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
    );
    // BDC returns city, locality, principalSubdivision, countryName
    const city =
      response.data.city ||
      response.data.locality ||
      response.data.principalSubdivision ||
      "Unknown";
    const country = response.data.countryName || "";
    return `${city}, ${country}`;
  } catch (error) {
    console.error("Reverse Geocoding error:", error);
    return `Lat: ${lat.toFixed(2)}, Lon: ${lon.toFixed(2)}`;
  }
};
