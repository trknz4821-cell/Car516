import {
  CityOption,
  DailyWeatherPoint,
  HourlyWeatherPoint,
  RainSeverity,
  RainStatusKind,
  WeatherAlertInfo,
  WeatherData,
} from '../types/driveos';

export type WeatherVisualCategory =
  | 'clear'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'storm'
  | 'snow';

export function mapWmoCondition(code: number): {
  ar: string;
  en: string;
  category: WeatherVisualCategory;
} {
  if (code === 0) return { ar: 'صحو', en: 'Clear sky', category: 'clear' };
  if (code === 1) return { ar: 'صحو غالباً', en: 'Mainly clear', category: 'clear' };
  if (code === 2) return { ar: 'غائم جزئياً', en: 'Partly cloudy', category: 'partly-cloudy' };
  if (code === 3) return { ar: 'غائم', en: 'Overcast', category: 'cloudy' };
  if (code === 45 || code === 48) return { ar: 'ضباب / عالق', en: 'Fog / Mist', category: 'fog' };
  if (code >= 51 && code <= 55) return { ar: 'رذاذ مطري', en: 'Drizzle', category: 'rain' };
  if (code === 56 || code === 57) return { ar: 'رذاذ متجمد', en: 'Freezing drizzle', category: 'rain' };
  if (code === 61) return { ar: 'أمطار خفيفة', en: 'Light rain', category: 'rain' };
  if (code === 63) return { ar: 'أمطار متوسطة', en: 'Moderate rain', category: 'rain' };
  if (code === 65) return { ar: 'أمطار غزيرة', en: 'Heavy rain', category: 'rain' };
  if (code === 66 || code === 67) return { ar: 'مطر متجمد', en: 'Freezing rain', category: 'rain' };
  if (code >= 71 && code <= 77) return { ar: 'ثلوج', en: 'Snow', category: 'snow' };
  if (code === 80) return { ar: 'زخات مطر خفيفة', en: 'Light rain showers', category: 'rain' };
  if (code === 81) return { ar: 'زخات مطر متوسطة', en: 'Rain showers', category: 'rain' };
  if (code === 82) return { ar: 'زخات مطر غزيرة', en: 'Heavy rain showers', category: 'rain' };
  if (code === 85 || code === 86) return { ar: 'زخات ثلجية', en: 'Snow showers', category: 'snow' };
  if (code === 95) return { ar: 'عاصفة رعدية', en: 'Thunderstorm', category: 'storm' };
  if (code === 96 || code === 99) {
    return { ar: 'عاصفة رعدية مع بَرَد', en: 'Thunderstorm with hail', category: 'storm' };
  }
  return { ar: 'مستقر', en: 'Fair', category: 'clear' };
}

export function isPrecipitationWmoCode(code: number): boolean {
  return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
}

export function normalizeArabicSearch(input: string): string {
  return input
    .toLowerCase()
    .trim()
    // Remove Arabic tashkeel diacritics and tatweel
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    // Normalize alif variants
    .replace(/[أإآٱ]/g, 'ا')
    // Normalize ta marbuta & alif maqsura & hamza carriers
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ؤئ]/g, 'ء')
    // Remove leading spaces/punctuation
    .replace(/\s+/g, ' ');
}

export function searchCities(query: string, cities: CityOption[], limit = 20): CityOption[] {
  const norm = normalizeArabicSearch(query);
  if (!norm) return cities.slice(0, limit);

  const scored: Array<{ city: CityOption; score: number }> = [];
  for (const city of cities) {
    const ar = normalizeArabicSearch(city.nameAr);
    const en = normalizeArabicSearch(city.nameEn);
    const regAr = normalizeArabicSearch(city.regionAr || '');
    const regEn = normalizeArabicSearch(city.regionEn || '');
    const aliases = (city.aliases || []).map(normalizeArabicSearch);

    // Also compare with/without definite article "ال" for natural Saudi search (e.g. "طائف" matches "الطائف")
    const arNoAl = ar.startsWith('ال') ? ar.slice(2) : ar;
    const normNoAl = norm.startsWith('ال') ? norm.slice(2) : norm;

    let score = 0;
    if (ar === norm || arNoAl === normNoAl || en === norm || aliases.includes(norm)) {
      score = 100;
    } else if (ar.startsWith(norm) || arNoAl.startsWith(normNoAl) || en.startsWith(norm)) {
      score = 80;
    } else if (aliases.some((a) => a.startsWith(norm) || a.replace(/^ال/, '').startsWith(normNoAl))) {
      score = 72;
    } else if (ar.includes(norm) || arNoAl.includes(normNoAl) || en.includes(norm)) {
      score = 60;
    } else if (aliases.some((a) => a.includes(norm))) {
      score = 52;
    } else if (regAr.includes(norm) || regEn.includes(norm)) {
      score = 35;
    }

    if (score > 0) {
      // Slightly prefer Saudi cities on ties
      if (city.countryEn === 'Saudi Arabia') score += 5;
      scored.push({ city, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || a.city.nameAr.localeCompare(b.city.nameAr, 'ar'))
    .slice(0, limit)
    .map((item) => item.city);
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestCity(
  lat: number,
  lon: number,
  cities: CityOption[],
): { city: CityOption; distanceKm: number } | null {
  if (!cities.length) return null;
  let best: CityOption = cities[0];
  let bestDist = Infinity;
  for (const c of cities) {
    const d = haversineDistanceKm(lat, lon, c.latitude, c.longitude);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return { city: best, distanceKm: bestDist };
}

export interface RainAnalysisResult {
  rainState: RainStatusKind;
  rainSeverity?: RainSeverity;
  expectedRainTimeIso?: string;
  expectedRainProbabilityPct?: number;
  expectedRainMm?: number;
  weatherAlert: WeatherAlertInfo | null;
}

export function analyzeRainAndAlerts(params: {
  conditionCode: number;
  precipitationMm: number;
  rainMm: number;
  showersMm: number;
  windKmh: number;
  hourly: HourlyWeatherPoint[];
}): RainAnalysisResult {
  const { conditionCode, precipitationMm, rainMm, showersMm, windKmh, hourly } = params;
  const totalCurrentMm = Math.max(precipitationMm || 0, (rainMm || 0) + (showersMm || 0));
  const codeIsRain = isPrecipitationWmoCode(conditionCode);
  const isStormNow = conditionCode >= 95;
  const isRainingNow = totalCurrentMm >= 0.05 || codeIsRain;

  let rainSeverity: RainSeverity | undefined;
  if (isStormNow) {
    rainSeverity = 'storm';
  } else if (isRainingNow) {
    if (totalCurrentMm >= 5 || conditionCode === 65 || conditionCode === 82) {
      rainSeverity = 'heavy';
    } else if (totalCurrentMm >= 1.5 || conditionCode === 63 || conditionCode === 81) {
      rainSeverity = 'moderate';
    } else {
      rainSeverity = 'light';
    }
  }

  // Detect next upcoming rain slot strictly in the future (next 24 hours)
  let expectedSlot: HourlyWeatherPoint | undefined;
  let maxUpcomingMm = 0;
  let maxUpcomingProb = 0;
  let hasUpcomingStorm = false;

  for (const h of hourly.slice(0, 24)) {
    const slotRain = h.precipitationMm >= 0.2 || isPrecipitationWmoCode(h.conditionCode);
    const slotHighProb = h.rainProbabilityPct >= 35;
    if (h.conditionCode >= 95) hasUpcomingStorm = true;
    if (h.precipitationMm > maxUpcomingMm) maxUpcomingMm = h.precipitationMm;
    if (h.rainProbabilityPct > maxUpcomingProb) maxUpcomingProb = h.rainProbabilityPct;
    if (!expectedSlot && (slotRain || slotHighProb)) {
      expectedSlot = h;
    }
  }

  let weatherAlert: WeatherAlertInfo | null = null;
  if (isStormNow) {
    weatherAlert = {
      level: 'warning',
      titleAr: 'تنبيه جوي: عاصفة رعدية الآن',
      titleEn: 'Weather Warning: Thunderstorm Now',
      detailAr: 'يُنصح بتوخّي الحذر أثناء القيادة وتقليل السرعة وتجنّب مجاري السيول.',
      detailEn: 'Drive carefully, reduce speed, and avoid flood channels.',
    };
  } else if (rainSeverity === 'heavy') {
    weatherAlert = {
      level: 'warning',
      titleAr: 'تنبيه جوي: أمطار غزيرة الآن',
      titleEn: 'Weather Warning: Heavy Rain Now',
      detailAr: `هطول غزير (${totalCurrentMm.toFixed(1)} مم) — يرجى الحذر من انخفاض الرؤية وانزلاق الطريق.`,
      detailEn: `Heavy precipitation (${totalCurrentMm.toFixed(1)} mm) — watch for reduced visibility and wet roads.`,
    };
  } else if (windKmh >= 50) {
    weatherAlert = {
      level: 'warning',
      titleAr: 'تنبيه جوي: رياح نشطة قوية',
      titleEn: 'Weather Warning: Strong Winds',
      detailAr: `سرعة الرياح الحالية ${Math.round(windKmh)} كم/س — قد تُؤثر على ثبات المركبة ومدى الرؤية.`,
      detailEn: `Current wind speed ${Math.round(windKmh)} km/h — may affect stability and visibility.`,
    };
  } else if (hasUpcomingStorm || maxUpcomingMm >= 6) {
    weatherAlert = {
      level: 'watch',
      titleAr: hasUpcomingStorm
        ? 'تنبيه استباقي: احتمالية عواصف رعدية'
        : 'تنبيه استباقي: أمطار متوسطة إلى غزيرة متوقعة',
      titleEn: hasUpcomingStorm
        ? 'Weather Watch: Thunderstorms Possible'
        : 'Weather Watch: Heavy Rain Possible',
      detailAr: expectedSlot
        ? `بداية متوقعة قرابة ${formatHourLabel(expectedSlot.timeIso)} (ذروة الهطول حتى ${maxUpcomingMm.toFixed(1)} مم/س).`
        : `توقعات بهطول يصل إلى ${maxUpcomingMm.toFixed(1)} مم خلال الساعات القادمة.`,
      detailEn: expectedSlot
        ? `Expected around ${formatHourLabel(expectedSlot.timeIso)} (up to ${maxUpcomingMm.toFixed(1)} mm/h).`
        : `Up to ${maxUpcomingMm.toFixed(1)} mm expected in coming hours.`,
    };
  }

  if (isRainingNow) {
    return {
      rainState: 'now',
      rainSeverity,
      expectedRainTimeIso: expectedSlot?.timeIso,
      expectedRainProbabilityPct: expectedSlot?.rainProbabilityPct ?? (maxUpcomingProb || undefined),
      expectedRainMm: Number(totalCurrentMm.toFixed(1)),
      weatherAlert,
    };
  }

  if (expectedSlot) {
    return {
      rainState: 'expected',
      rainSeverity: expectedSlot.conditionCode >= 95 ? 'storm' : expectedSlot.precipitationMm >= 4 ? 'heavy' : expectedSlot.precipitationMm >= 1.5 ? 'moderate' : 'light',
      expectedRainTimeIso: expectedSlot.timeIso,
      expectedRainProbabilityPct: expectedSlot.rainProbabilityPct,
      expectedRainMm: Number(Math.max(expectedSlot.precipitationMm, 0).toFixed(1)),
      weatherAlert,
    };
  }

  return {
    rainState: 'none',
    weatherAlert,
  };
}

export function formatHourLabel(timeIso: string): string {
  const match = /T(\d{2}:\d{2})/.exec(timeIso);
  if (match) return match[1];
  const d = new Date(timeIso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function buildWeatherFromOpenMeteo(
  raw: Record<string, unknown>,
  cityName: string,
  latitude: number,
  longitude: number,
): WeatherData {
  const current = (raw.current || {}) as Record<string, unknown>;
  const hourlyRaw = (raw.hourly || {}) as Record<string, unknown[]>;
  const dailyRaw = (raw.daily || {}) as Record<string, unknown[]>;
  const tz = typeof raw.timezone === 'string' ? raw.timezone : undefined;

  const code = Number(current.weather_code ?? 0);
  const labels = mapWmoCondition(code);
  const currentTimeStr = typeof current.time === 'string' ? current.time : '';
  const precipitationMm = Number(current.precipitation ?? 0);
  const rainMm = Number(current.rain ?? 0);
  const showersMm = Number(current.showers ?? 0);
  const windKmh = Number(current.wind_speed_10m ?? 0);

  // Build next 24 future hourly points starting strictly from current local hour
  const hTimes = Array.isArray(hourlyRaw.time) ? (hourlyRaw.time as string[]) : [];
  const hTemps = Array.isArray(hourlyRaw.temperature_2m) ? (hourlyRaw.temperature_2m as number[]) : [];
  const hProbs = Array.isArray(hourlyRaw.precipitation_probability)
    ? (hourlyRaw.precipitation_probability as number[])
    : [];
  const hPrecip = Array.isArray(hourlyRaw.precipitation) ? (hourlyRaw.precipitation as number[]) : [];
  const hCodes = Array.isArray(hourlyRaw.weather_code) ? (hourlyRaw.weather_code as number[]) : [];
  const hIsDay = Array.isArray(hourlyRaw.is_day) ? (hourlyRaw.is_day as number[]) : [];

  let startIdx = 0;
  if (currentTimeStr) {
    const hourPrefix = currentTimeStr.slice(0, 13);
    const found = hTimes.findIndex((t) => typeof t === 'string' && t.slice(0, 13) >= hourPrefix);
    if (found >= 0) startIdx = found + 1;
  }

  const hourly: HourlyWeatherPoint[] = [];
  for (let i = startIdx; i < hTimes.length && hourly.length < 24; i += 1) {
    const hCode = Number(hCodes[i] ?? 0);
    const hLabel = mapWmoCondition(hCode);
    hourly.push({
      timeIso: String(hTimes[i]),
      label: formatHourLabel(String(hTimes[i])),
      temperatureC: Number(hTemps[i] ?? 0),
      rainProbabilityPct: Math.round(Number(hProbs[i] ?? 0)),
      precipitationMm: Number(Number(hPrecip[i] ?? 0).toFixed(1)),
      conditionCode: hCode,
      conditionAr: hLabel.ar,
      conditionEn: hLabel.en,
      isDay: Number(hIsDay[i] ?? 1) === 1,
    });
  }

  // Build daily 7-day forecast
  const dTimes = Array.isArray(dailyRaw.time) ? (dailyRaw.time as string[]) : [];
  const dMax = Array.isArray(dailyRaw.temperature_2m_max) ? (dailyRaw.temperature_2m_max as number[]) : [];
  const dMin = Array.isArray(dailyRaw.temperature_2m_min) ? (dailyRaw.temperature_2m_min as number[]) : [];
  const dProb = Array.isArray(dailyRaw.precipitation_probability_max)
    ? (dailyRaw.precipitation_probability_max as number[])
    : [];
  const dSum = Array.isArray(dailyRaw.precipitation_sum) ? (dailyRaw.precipitation_sum as number[]) : [];
  const dCode = Array.isArray(dailyRaw.weather_code) ? (dailyRaw.weather_code as number[]) : [];

  const daily: DailyWeatherPoint[] = [];
  for (let i = 0; i < dTimes.length && daily.length < 7; i += 1) {
    const dc = Number(dCode[i] ?? 0);
    const dl = mapWmoCondition(dc);
    daily.push({
      dateIso: String(dTimes[i]),
      tempMaxC: Number(dMax[i] ?? 0),
      tempMinC: Number(dMin[i] ?? 0),
      rainProbabilityPct: Math.round(Number(dProb[i] ?? 0)),
      precipitationSumMm: Number(Number(dSum[i] ?? 0).toFixed(1)),
      conditionCode: dc,
      conditionAr: dl.ar,
      conditionEn: dl.en,
    });
  }

  const rainAnalysis = analyzeRainAndAlerts({
    conditionCode: code,
    precipitationMm,
    rainMm,
    showersMm,
    windKmh,
    hourly,
  });

  return {
    temperatureC: Number(current.temperature_2m ?? 0),
    apparentTemperatureC: Number(current.apparent_temperature ?? current.temperature_2m ?? 0),
    humidityPct: Number(current.relative_humidity_2m ?? 0),
    windKmh,
    isDay: Number(current.is_day ?? 1) === 1,
    precipitationMm: Number(precipitationMm.toFixed(1)),
    rainMm: Number(rainMm.toFixed(1)),
    showersMm: Number(showersMm.toFixed(1)),
    conditionCode: code,
    conditionAr: labels.ar,
    conditionEn: labels.en,
    rainState: rainAnalysis.rainState,
    rainSeverity: rainAnalysis.rainSeverity,
    expectedRainTimeIso: rainAnalysis.expectedRainTimeIso,
    expectedRainProbabilityPct: rainAnalysis.expectedRainProbabilityPct,
    expectedRainMm: rainAnalysis.expectedRainMm,
    weatherAlert: rainAnalysis.weatherAlert,
    hourly,
    daily,
    latitude,
    longitude,
    timezone: tz,
    source: 'Open-Meteo (ECMWF/ICON)',
    cityName,
    fetchedAt: new Date().toISOString(),
    isFallback: false,
  };
}

export function isWeatherStale(fetchedAtIso: string, nowMs = Date.now(), maxAgeMinutes = 30): boolean {
  const ts = Date.parse(fetchedAtIso);
  if (Number.isNaN(ts)) return true;
  return nowMs - ts > maxAgeMinutes * 60_000;
}

export function formatLastUpdated(fetchedAtIso: string, lang: 'ar' | 'en'): string {
  const d = new Date(fetchedAtIso);
  if (Number.isNaN(d.getTime())) return lang === 'ar' ? 'غير معروف' : 'Unknown';
  const timeStr = d.toLocaleTimeString(lang === 'ar' ? 'ar-SA' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return lang === 'ar' ? `آخر تحديث ${timeStr}` : `Updated ${timeStr}`;
}
