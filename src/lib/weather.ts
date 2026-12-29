export interface GeocodingPlace {
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface WeatherForecast {
  current: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
  };
}

export interface WeatherBundle {
  place: GeocodingPlace;
  forecast: WeatherForecast;
}

export type WeatherKind =
  | 'clear'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'thunder';

export function getWeatherKind(code: number): WeatherKind {
  if (code === 0) return 'clear';
  if (code === 1 || code === 2) return 'partly-cloudy';
  if (code === 3) return 'cloudy';
  if (code >= 45 && code <= 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if (code >= 71 && code <= 77) return 'snow';
  if (code >= 95) return 'thunder';
  return 'partly-cloudy';
}

export function getWeatherDescription(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code === 1) return 'Mainly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Cloudy';
  if (code >= 45 && code <= 48) return 'Foggy';
  if (code >= 51 && code <= 57) return 'Light drizzle';
  if (code >= 61 && code <= 67) return 'Rainy';
  if (code >= 71 && code <= 77) return 'Snowy';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Variable weather';
}

export function formatTemperature(celsius: number, isFahrenheit: boolean): string {
  const value = isFahrenheit ? (celsius * 9) / 5 + 32 : celsius;
  return `${Math.round(value)}°`;
}

export function formatHourLabel(isoTime: string, isNow: boolean): string {
  if (isNow) return 'Now';
  const match = isoTime.match(/T(\d{2}):(\d{2})/);
  if (!match) return isoTime;
  const hour24 = Number(match[1]);
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12} ${suffix}`;
}

export function formatDayLabel(isoDate: string, index: number): string {
  if (index === 0) return 'Today';
  const date = new Date(`${isoDate}T12:00:00`);
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

export async function fetchWeatherForCity(
  city: string,
  signal?: AbortSignal
): Promise<WeatherBundle> {
  const trimmed = city.trim();
  if (!trimmed) {
    throw new Error('Please enter a city name to search.');
  }

  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed
  )}&count=1&language=en&format=json`;

  const geoResponse = await fetch(geoUrl, { signal });
  if (!geoResponse.ok) {
    throw new Error('Unable to reach the location lookup service.');
  }

  const geoData = (await geoResponse.json()) as { results?: GeocodingPlace[] };
  const place = geoData.results?.[0];
  if (!place) {
    throw new Error(`Could not find "${trimmed}". Try a nearby city or check the spelling.`);
  }

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(String(place.latitude))}` +
    `&longitude=${encodeURIComponent(String(place.longitude))}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&hourly=temperature_2m,precipitation_probability,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&forecast_days=7&timezone=auto`;

  const forecastResponse = await fetch(forecastUrl, { signal });
  if (!forecastResponse.ok) {
    throw new Error('Unable to load forecast data right now. Please try again.');
  }

  const forecast = (await forecastResponse.json()) as WeatherForecast;
  return { place, forecast };
}
