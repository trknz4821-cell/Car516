import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePrayerTimes,
  formatCountdown,
  getNextPrayer,
} from './prayerTimes';
import {
  createInitialQueueState,
  filterAdhkarByCategory,
  pickNextDhikr,
} from './adhkarEngine';
import { parseDesignConfigJson, serializeDesignConfig, generatePairingCode } from './designSync';
import type { DhikrEntry, DriveDesignConfig } from '../types/driveos';

test('prayer times for Riyadh follow strict chronological order', () => {
  const times = calculatePrayerTimes({
    date: new Date(2026, 11, 24, 12, 0, 0),
    latitude: 24.7136,
    longitude: 46.6753,
    timezoneOffsetHours: 3,
    method: 'umm_al_qura',
    asrSchool: 'shafi',
  });

  assert.equal(times.length, 6);
  for (let i = 1; i < times.length; i += 1) {
    assert.ok(
      times[i].minutesSinceMidnight > times[i - 1].minutesSinceMidnight,
      `Expected ${times[i].key} after ${times[i - 1].key}`,
    );
  }
  // Riyadh Fajr in late December is around 05:00-05:30, Maghrib around 17:00-17:30
  assert.ok(times[0].minutesSinceMidnight >= 290 && times[0].minutesSinceMidnight <= 345);
  assert.ok(times[4].minutesSinceMidnight >= 1015 && times[4].minutesSinceMidnight <= 1065);
});

test('manual prayer offset shifts time by exact minutes', () => {
  const base = calculatePrayerTimes({
    date: new Date(2026, 11, 24),
    latitude: 24.7136,
    longitude: 46.6753,
    timezoneOffsetHours: 3,
    method: 'umm_al_qura',
    asrSchool: 'shafi',
  });
  const shifted = calculatePrayerTimes({
    date: new Date(2026, 11, 24),
    latitude: 24.7136,
    longitude: 46.6753,
    timezoneOffsetHours: 3,
    method: 'umm_al_qura',
    asrSchool: 'shafi',
    offsets: { maghrib: 5 },
  });
  assert.equal(shifted[4].minutesSinceMidnight - base[4].minutesSinceMidnight, 5);
});

test('next prayer rolls over to tomorrow Fajr after Isha', () => {
  const lateNight = new Date(2026, 11, 24, 23, 30, 0);
  const next = getNextPrayer(lateNight, {
    latitude: 24.7136,
    longitude: 46.6753,
    timezoneOffsetHours: 3,
    method: 'umm_al_qura',
    asrSchool: 'shafi',
  });
  assert.equal(next.prayer.key, 'fajr');
  assert.equal(next.isTomorrow, true);
  assert.ok(next.remainingSeconds > 0);
  assert.equal(formatCountdown(2535), '00:42:15');
});

test('Adhkar queue exhausts full list before repeating and never repeats back-to-back', () => {
  const sample: DhikrEntry[] = [
    { id: 'd1', category: 'tasbeeh', textAr: 'سبحان الله', textEn: 'SubhanAllah', sourceNote: 'ذكر', sourceNoteEn: 'Dhikr' },
    { id: 'd2', category: 'tasbeeh', textAr: 'الحمد لله', textEn: 'Alhamdulillah', sourceNote: 'ذكر', sourceNoteEn: 'Dhikr' },
    { id: 'd3', category: 'istighfar', textAr: 'أستغفر الله', textEn: 'Astaghfirullah', sourceNote: 'ذكر', sourceNoteEn: 'Dhikr' },
  ];

  let state = createInitialQueueState();
  const seen = new Set<string>();
  let previousId: string | null = null;

  for (let i = 0; i < sample.length; i += 1) {
    const res = pickNextDhikr(sample, state, 'shuffle', () => 0.25);
    assert.notEqual(res.entry.id, previousId);
    seen.add(res.entry.id);
    previousId = res.entry.id;
    state = res.nextState;
  }

  assert.equal(seen.size, 3);
  // Next cycle must not immediately repeat lastId
  const afterReset = pickNextDhikr(sample, state, 'shuffle', () => 0.0);
  assert.notEqual(afterReset.entry.id, previousId);

  const onlyTasbeeh = filterAdhkarByCategory(sample, 'tasbeeh');
  assert.equal(onlyTasbeeh.length, 2);
});

test('designSync validates proper config and rejects invalid payloads', () => {
  const validConfig: DriveDesignConfig = {
    id: 'cfg-1',
    schemaVersion: '1.0.0',
    name: 'My Luxury Screen',
    updatedAt: '2026-12-24T12:00:00.000Z',
    language: 'ar',
    themeId: 'mercedes-luxury',
    accentColor: '#3B82F6',
    secondaryAccent: '#D4AF37',
    backgroundStyle: 'carbon',
    wallpaperUrl: '',
    speedometerStyle: 'luxury',
    clockStyle: 'minimal',
    clockFormat: '12h',
    uiScale: 'normal',
    nightMode: true,
    splitLayout: 'speed-left',
    gpsEnabled: false,
    iconShape: 'squircle',
    menuLayout: 'dock-bottom',
    splashTitle: 'DRIVE OS',
    splashSubtitle: 'Welcome',
    splashEnabled: true,
    carSelection: null,
    widgets: {
      speedometer: true,
      clock: true,
      date: true,
      hijriDate: true,
      carName: true,
      carImage: true,
      weather: true,
      prayerTimes: true,
      adhkar: true,
      music: true,
      maps: true,
      connectivity: true,
      battery: true,
      quickActions: true,
    },
    widgetSizes: {
      speedometer: 'lg',
      clock: 'md',
      prayer: 'md',
      music: 'md',
      maps: 'sm',
    },
    apps: [],
    folders: [],
    adhkar: {
      enabled: true,
      intervalSeconds: 20,
      fontSize: 'md',
      textColor: '#F1F3F6',
      position: 'bottom',
      bgStyle: 'glass',
      displayCount: 1,
      orderMode: 'shuffle',
      categoryFilter: 'all',
    },
    prayer: {
      enabled: true,
      method: 'umm_al_qura',
      asrSchool: 'shafi',
      displayStyle: 'bar',
      fontSize: 'md',
      useGps: false,
      cityId: 'riyadh',
      manualCityName: 'الرياض',
      latitude: 24.7136,
      longitude: 46.6753,
      timezoneOffsetHours: 3,
      offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
    },
    travelDua: { enabled: true, showButtonOnHome: true, autoReadAloud: false },
    androidPrefs: {
      autoLaunchOnBoot: true,
      setAsDefaultLauncher: false,
      tvRemoteMode: false,
      keepScreenAwake: true,
      allowAccEventsWhenSupported: true,
      drivingSafetyMode: true,
    },
  };

  const json = serializeDesignConfig(validConfig);
  const parsedOk = parseDesignConfigJson(json);
  assert.equal(parsedOk.ok, true);

  const badJson = parseDesignConfigJson('{ "name": 123 }');
  assert.equal(badJson.ok, false);

  const code = generatePairingCode('cfg-1');
  assert.match(code, /^DRV-\d{6}$/);
});

import {
  cleanIcyField,
  filterRadioStations,
  parseIcyMetadataBlock,
  repairUtf8Mojibake,
} from './radioMeta';
import { VERIFIED_RADIO_STATIONS } from '../data/radioStations';
import { MORNING_ADHKAR, EVENING_ADHKAR } from '../data/morningEveningAdhkar';
import {
  createEmptyProgress,
  getSectionStats,
  hydrateProgress,
  incrementDhikrCount,
  resetSectionProgress,
} from './adhkarProgress';

test('radio metadata parser cleans placeholder titles and parses StreamTitle', () => {
  assert.equal(cleanIcyField("Mini2's Broadcast"), '');
  assert.equal(cleanIcyField('N/A'), '');
  assert.equal(cleanIcyField('BBC Arabic'), 'BBC Arabic');
  assert.equal(
    parseIcyMetadataBlock("StreamTitle='سورة البقرة - عبدالباسط';StreamUrl='';"),
    'سورة البقرة - عبدالباسط',
  );
  // UTF-8 bytes erroneously interpreted as Latin-1
  const latin1Mojibake = Buffer.from('إذاعة القرآن', 'utf8').toString('latin1');
  assert.equal(repairUtf8Mojibake(latin1Mojibake), 'إذاعة القرآن');
});

test('radio station catalog contains verified HTTPS Saudi/Quran/News/Arab/World stations and filters accurately', () => {
  assert.ok(VERIFIED_RADIO_STATIONS.length >= 25);
  for (const s of VERIFIED_RADIO_STATIONS) {
    assert.ok(s.streamUrl.startsWith('https://'), `Station ${s.id} must use HTTPS`);
  }
  const saudi = filterRadioStations(VERIFIED_RADIO_STATIONS, 'saudi', '', []);
  assert.ok(saudi.length >= 8);
  const quranSearch = filterRadioStations(VERIFIED_RADIO_STATIONS, 'all', 'القرآن', []);
  assert.ok(quranSearch.length >= 8);
  const favs = filterRadioStations(VERIFIED_RADIO_STATIONS, 'favorites', '', ['sa-quran-sba', 'news-bbc-ar']);
  assert.equal(favs.length, 2);
});

test('Morning & Evening Adhkar progress increments, completes, persists per day, and resets', () => {
  assert.ok(MORNING_ADHKAR.length >= 12);
  assert.ok(EVENING_ADHKAR.length >= 12);

  const now = new Date(2026, 11, 24, 8, 0, 0);
  const item = MORNING_ADHKAR.find((x) => x.targetCount === 3)!;
  let prog = createEmptyProgress(now);

  const r1 = incrementDhikrCount(prog, item);
  assert.equal(r1.justCompleted, false);
  prog = r1.next;

  const r2 = incrementDhikrCount(prog, item);
  assert.equal(r2.justCompleted, false);
  prog = r2.next;

  const r3 = incrementDhikrCount(prog, item);
  assert.equal(r3.justCompleted, true);
  prog = r3.next;

  // Should cap at targetCount
  const r4 = incrementDhikrCount(prog, item);
  assert.equal(r4.justCompleted, false);
  assert.equal(r4.next.counts[item.id], 3);

  const stats = getSectionStats(prog, MORNING_ADHKAR);
  assert.equal(stats.completedItems, 1);
  assert.equal(stats.remainingItems, MORNING_ADHKAR.length - 1);

  // Hydration preserves same-day progress and resets on a new day
  const sameDay = hydrateProgress(JSON.stringify(prog), now);
  assert.equal(sameDay.counts[item.id], 3);
  const nextDay = hydrateProgress(JSON.stringify(prog), new Date(2026, 11, 25, 8, 0, 0));
  assert.equal(nextDay.counts[item.id], undefined);

  const cleared = resetSectionProgress(prog, MORNING_ADHKAR);
  assert.equal(cleared.counts[item.id], undefined);
});

import {
  classifyAccuracy,
  formatAccuracyLabel,
  getGpsStatusMeta,
  GPS_CITY_CHANGE_THRESHOLD_KM,
  GPS_MAX_FIX_AGE_MS,
  isFixStale,
  isValidCoordinate,
  resolveCityFromGps,
  shouldAcceptFix,
  shouldUpdateLocationTarget,
} from './gpsEngine';
import {
  formatFmFrequency,
  isValidLogoUrl,
  KNOWN_OEM_FM_PACKAGES,
  parseFmFrequencyInput,
  upsertSavedFmFavorite,
} from './nativeFmRadio';

test('gpsEngine rejects invalid and stale fixes and classifies meter accuracy accurately', () => {
  const now = 1_700_000_000_000;
  assert.equal(isValidCoordinate(21.2703, 40.4158), true);
  assert.equal(isValidCoordinate(0, 0), false);
  assert.equal(isValidCoordinate(95, 40), false);
  assert.equal(isValidCoordinate(Number.NaN, 40), false);

  assert.equal(isFixStale(now - 5_000, now), false);
  assert.equal(isFixStale(now - GPS_MAX_FIX_AGE_MS - 1, now), true);

  assert.equal(classifyAccuracy(12), 'high');
  assert.equal(classifyAccuracy(55), 'medium');
  assert.equal(classifyAccuracy(150), 'low');
  assert.equal(classifyAccuracy(null), 'unknown');

  assert.equal(formatAccuracyLabel(14.7, 'ar'), '±15 م');
  assert.equal(formatAccuracyLabel(14.7, 'en'), '±15 m');
  assert.equal(formatAccuracyLabel(null, 'ar'), '');

  const highMeta = getGpsStatusMeta('active', 12, 'ar');
  assert.equal(highMeta.label, 'تم تحديد الموقع (±12 م)');
  assert.equal(highMeta.refining, false);

  const lowMeta = getGpsStatusMeta('active', 140, 'ar');
  assert.equal(lowMeta.refining, true);
  assert.equal(lowMeta.color, '#F59E0B');

  const deniedMeta = getGpsStatusMeta('denied', null, 'ar');
  assert.match(deniedMeta.label, /الإذن مرفوض/);

  const disabledMeta = getGpsStatusMeta('disabled', null, 'ar');
  assert.match(disabledMeta.label, /GPS مغلق/);
});

test('gpsEngine fuses fixes safely, prevents downgrades, and detects >=5km city travel', () => {
  const now = 1_700_000_000_000;
  const freshHigh = {
    latitude: 21.2703,
    longitude: 40.4158,
    accuracyM: 12,
    speedKmh: 65,
    headingDeg: 180,
    altitudeM: 1680,
    provider: 'gps',
    timestampMs: now - 2_000,
  };
  const freshCoarseNetwork = {
    ...freshHigh,
    accuracyM: 250,
    provider: 'network',
    timestampMs: now - 500,
  };
  const staleFix = {
    ...freshHigh,
    accuracyM: 8,
    timestampMs: now - GPS_MAX_FIX_AGE_MS - 10_000,
  };

  assert.equal(shouldAcceptFix(null, freshHigh, now), true);
  assert.equal(shouldAcceptFix(null, staleFix, now), false);
  // Do not replace fresh 12m GPS fix with coarse 250m network fix
  assert.equal(shouldAcceptFix(freshHigh, freshCoarseNetwork, now), false);
  // Replace stale high-accuracy fix with fresh network fix
  assert.equal(shouldAcceptFix(staleFix, freshCoarseNetwork, now), true);

  assert.equal(shouldUpdateLocationTarget(null, null, freshHigh.latitude, freshHigh.longitude), true);
  assert.equal(shouldUpdateLocationTarget(21.2703, 40.4158, 21.271, 40.416), false);
  // Move > 5 km (Taif to Al Hada) triggers automatic update
  assert.equal(GPS_CITY_CHANGE_THRESHOLD_KM, 5);
  assert.equal(shouldUpdateLocationTarget(21.2703, 40.4158, 21.365, 40.285), true);

  const resolvedHada = resolveCityFromGps(21.365, 40.285, CITIES);
  assert.equal(resolvedHada.city.id, 'al-hada');
  // Must preserve exact GPS coordinates rather than city centroid
  assert.equal(resolvedHada.city.latitude, 21.365);
  assert.equal(resolvedHada.city.longitude, 40.285);
});

test('native FM radio helpers validate real 87.5-108.0 MHz band and manage favorites without fakes', () => {
  assert.ok(KNOWN_OEM_FM_PACKAGES.some((p) => p.packageName === 'com.syu.radio'));
  assert.ok(KNOWN_OEM_FM_PACKAGES.some((p) => p.packageName === 'com.microntek.radio'));

  assert.equal(parseFmFrequencyInput('99.0'), 99.0);
  assert.equal(parseFmFrequencyInput('107.9 MHz'), 107.9);
  assert.equal(parseFmFrequencyInput('87,5'), 87.5);
  assert.equal(parseFmFrequencyInput('80.0'), null);
  assert.equal(parseFmFrequencyInput('109.1'), null);
  assert.equal(formatFmFrequency(null), '—');
  assert.equal(formatFmFrequency(99), '99.0 MHz');

  assert.equal(isValidLogoUrl('https://example.com/logo.png'), true);
  assert.equal(isValidLogoUrl('http://insecure.com/logo.png'), false);
  assert.equal(isValidLogoUrl('javascript:alert(1)'), false);
  assert.equal(isValidLogoUrl(''), true);

  let favs = upsertSavedFmFavorite([], 100.5, 'محطة محلية');
  favs = upsertSavedFmFavorite(favs, 99.0, 'إذاعة القرآن الكريم');
  assert.equal(favs.length, 2);
  assert.equal(favs[0].frequencyMhz, 99.0);
  // Upsert updates existing frequency in place
  favs = upsertSavedFmFavorite(favs, 99.0, 'إذاعة القرآن', 'https://example.com/q.png');
  assert.equal(favs.length, 2);
  assert.equal(favs[0].name, 'إذاعة القرآن');
  assert.equal(favs[0].logoUrl, 'https://example.com/q.png');
});

import { CITIES, SAUDI_REGIONS } from '../data/cities';
import {
  analyzeRainAndAlerts,
  buildWeatherFromOpenMeteo,
  findNearestCity,
  isWeatherStale,
  normalizeArabicSearch,
  searchCities,
} from './weatherLogic';
import { applyLivePrayerTimings } from './prayerTimes';

test('Saudi cities catalog covers all required cities and 13 regions with accurate coordinates', () => {
  const saudiCities = CITIES.filter((c) => c.countryEn === 'Saudi Arabia');
  assert.ok(saudiCities.length >= 90, `Expected 90+ Saudi cities, got ${saudiCities.length}`);
  assert.ok(SAUDI_REGIONS.length >= 14);

  const requiredNames = [
    'الطائف',
    'الهدا',
    'الشفا',
    'الباحة',
    'أبها',
    'تبوك',
    'حائل',
    'جازان',
    'نجران',
    'بريدة (القصيم)',
    'الأحساء (الهفوف)',
    'الجبيل',
    'ينبع',
    'مكة المكرمة',
    'جدة',
    'الرياض',
  ];
  for (const name of requiredNames) {
    assert.ok(
      saudiCities.some((c) => c.nameAr === name),
      `Missing required Saudi city: ${name}`,
    );
  }

  // Distinct coordinates for Taif, Al Hada, Al Shafa, Makkah, Jeddah, Riyadh
  const byId = (id: string) => CITIES.find((c) => c.id === id)!;
  assert.notEqual(byId('taif').latitude, byId('al-hada').latitude);
  assert.notEqual(byId('al-hada').latitude, byId('al-shafa').latitude);
  assert.notEqual(byId('makkah').longitude, byId('jeddah').longitude);
});

test('Arabic search normalization matches spelling variants naturally', () => {
  assert.equal(normalizeArabicSearch('الطّائِف'), normalizeArabicSearch('الطائف'));
  assert.equal(normalizeArabicSearch('جدة'), normalizeArabicSearch('جده'));
  assert.equal(searchCities('طايف', CITIES)[0]?.id, 'taif');
  assert.equal(searchCities('مكه', CITIES)[0]?.id, 'makkah');
  assert.equal(searchCities('ابها', CITIES)[0]?.id, 'abha');
  assert.equal(searchCities('الاحساء', CITIES)[0]?.id, 'al-ahsa');
  assert.equal(searchCities('القصيم', CITIES)[0]?.id, 'buraidah');
  assert.equal(searchCities('هدا', CITIES)[0]?.id, 'al-hada');
  assert.equal(searchCities('شفا', CITIES)[0]?.id, 'al-shafa');
});

test('findNearestCity resolves Taif/Al Hada GPS coordinates accurately', () => {
  const nearHada = findNearestCity(21.365, 40.285, CITIES)!;
  assert.equal(nearHada.city.id, 'al-hada');
  assert.ok(nearHada.distanceKm < 2);

  const nearRiyadh = findNearestCity(24.71, 46.67, CITIES)!;
  assert.equal(nearRiyadh.city.id, 'riyadh');
});

test('analyzeRainAndAlerts strictly differentiates rain now, expected rain, dry weather, and alerts', () => {
  // Dry clear weather
  const dry = analyzeRainAndAlerts({
    conditionCode: 0,
    precipitationMm: 0,
    rainMm: 0,
    showersMm: 0,
    windKmh: 12,
    hourly: [
      {
        timeIso: '2026-12-25T18:00',
        label: '18:00',
        temperatureC: 20,
        rainProbabilityPct: 5,
        precipitationMm: 0,
        conditionCode: 0,
        conditionAr: 'صحو',
        conditionEn: 'Clear sky',
        isDay: false,
      },
    ],
  });
  assert.equal(dry.rainState, 'none');
  assert.equal(dry.weatherAlert, null);

  // Expected rain in upcoming hour (NOT raining now!)
  const expected = analyzeRainAndAlerts({
    conditionCode: 2,
    precipitationMm: 0,
    rainMm: 0,
    showersMm: 0,
    windKmh: 18,
    hourly: [
      {
        timeIso: '2026-12-25T19:00',
        label: '19:00',
        temperatureC: 16,
        rainProbabilityPct: 65,
        precipitationMm: 2.1,
        conditionCode: 61,
        conditionAr: 'أمطار خفيفة',
        conditionEn: 'Light rain',
        isDay: false,
      },
    ],
  });
  assert.equal(expected.rainState, 'expected');
  assert.equal(expected.expectedRainTimeIso, '2026-12-25T19:00');
  assert.equal(expected.expectedRainProbabilityPct, 65);
  assert.equal(expected.expectedRainMm, 2.1);

  // Observed thunderstorm right now triggers warning alert
  const stormNow = analyzeRainAndAlerts({
    conditionCode: 95,
    precipitationMm: 6.4,
    rainMm: 6.4,
    showersMm: 0,
    windKmh: 54,
    hourly: [],
  });
  assert.equal(stormNow.rainState, 'now');
  assert.equal(stormNow.rainSeverity, 'storm');
  assert.equal(stormNow.weatherAlert?.level, 'warning');
});

test('buildWeatherFromOpenMeteo extracts current, future hourly, daily, and stale checks cleanly', () => {
  const weather = buildWeatherFromOpenMeteo(
    {
      timezone: 'Asia/Riyadh',
      current: {
        time: '2026-12-25T12:00',
        temperature_2m: 19.4,
        apparent_temperature: 18.2,
        relative_humidity_2m: 44,
        is_day: 1,
        precipitation: 0,
        rain: 0,
        showers: 0,
        weather_code: 1,
        wind_speed_10m: 15,
      },
      hourly: {
        time: ['2026-12-25T12:00', '2026-12-25T13:00', '2026-12-25T14:00'],
        temperature_2m: [19, 20, 21],
        precipitation_probability: [0, 10, 40],
        precipitation: [0, 0, 0.6],
        weather_code: [1, 2, 80],
        is_day: [1, 1, 1],
      },
      daily: {
        time: ['2026-12-25'],
        temperature_2m_max: [22],
        temperature_2m_min: [11],
        precipitation_probability_max: [40],
        precipitation_sum: [0.6],
        weather_code: [80],
      },
    },
    'الطائف',
    21.2703,
    40.4158,
  );
  assert.equal(weather.temperatureC, 19.4);
  assert.equal(weather.apparentTemperatureC, 18.2);
  assert.equal(weather.rainState, 'expected');
  assert.equal(weather.hourly?.length, 2); // strictly future hours after 12:00
  assert.equal(weather.daily?.length, 1);

  const nowMs = Date.parse('2026-12-25T12:00:00Z');
  assert.equal(isWeatherStale('2026-12-25T11:45:00Z', nowMs, 30), false);
  assert.equal(isWeatherStale('2026-12-25T11:00:00Z', nowMs, 30), true);
});

test('applyLivePrayerTimings overrides fallback times and honors manual offsets', () => {
  const date = new Date(2026, 11, 25, 12, 0, 0);
  const fallback = calculatePrayerTimes({
    date,
    latitude: 21.2703,
    longitude: 40.4158,
    timezoneOffsetHours: 3,
    method: 'umm_al_qura',
    asrSchool: 'shafi',
  });
  const merged = applyLivePrayerTimings(
    fallback,
    {
      source: 'AlAdhan API',
      dateKey: '25-12-2026',
      coordKey: '21.27,40.42',
      method: 'umm_al_qura',
      asrSchool: 'shafi',
      timings: {
        fajr: '05:31',
        sunrise: '06:51',
        dhuhr: '12:18',
        asr: '15:24',
        maghrib: '17:44',
        isha: '19:14',
      },
      fetchedAt: '2026-12-25T09:00:00Z',
    },
    date,
    { maghrib: 2 },
  );
  assert.equal(merged.usingLive, true);
  assert.equal(merged.list[0].formatted24, '05:31');
  assert.equal(merged.list[4].formatted24, '17:46');
});

import { AUDIO_CATALOG, AUDIO_CATALOG_MAP } from '../data/audioCatalog';
import {
  compareRecitation,
  findActiveClauseIndex,
  normalizeArabicForRecitation,
  splitIntoHighlightClauses,
} from './recitationMatcher';

test('audioCatalog allowlists Travel Dua plus all Morning & Evening Adhkar with verbatim tashkeel', () => {
  assert.equal(AUDIO_CATALOG.length, 2 + MORNING_ADHKAR.length + EVENING_ADHKAR.length);
  assert.ok(AUDIO_CATALOG_MAP.has('travel-dua'));
  assert.ok(AUDIO_CATALOG_MAP.has('travel-dua-return'));
  assert.ok(AUDIO_CATALOG_MAP.has('am-kursi'));
  assert.ok(AUDIO_CATALOG_MAP.has('pm-kursi'));
  for (const item of AUDIO_CATALOG) {
    assert.ok(item.textAr.length > 10, `Expected authentic text for ${item.id}`);
  }
});

test('recitationMatcher normalizes Arabic diacritics and compares spoken words accurately', () => {
  assert.equal(
    normalizeArabicForRecitation('سُبْحَانَ اللَّهِ وَبِحَمْدِهِ،'),
    normalizeArabicForRecitation('سبحان الله وبحمده'),
  );
  const full = compareRecitation(
    'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ.',
    'اللهم بك اصبحنا وبك امسينا وبك نحيا وبك نموت واليك النشور',
  );
  assert.equal(full.accuracyPct, 100);
  assert.equal(full.missedCount, 0);
  assert.equal(full.grade, 'excellent');

  const partial = compareRecitation(
    'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ.',
    'اللهم بك اصبحنا وبك نحيا واليك النشور',
  );
  assert.ok(partial.missedCount >= 2);
  assert.ok(partial.accuracyPct >= 50 && partial.accuracyPct < 100);
  assert.equal(partial.tokens.filter((t) => t.status === 'missed').length, partial.missedCount);

  const empty = compareRecitation('سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', '');
  assert.equal(empty.accuracyPct, 0);
  assert.equal(empty.matchedCount, 0);
});

test('splitIntoHighlightClauses preserves complete authentic Arabic text and maps playback ratios', () => {
  const sample =
    'اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ. سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ، وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ.';
  const clauses = splitIntoHighlightClauses(sample);
  assert.ok(clauses.length >= 2);
  assert.equal(clauses[0].startRatio, 0);
  assert.equal(clauses[clauses.length - 1].endRatio, 1);
  // Every word must survive verbatim inside concatenated clauses
  const joined = clauses.map((c) => c.text).join(' ');
  assert.equal(joined, sample);
  assert.equal(findActiveClauseIndex(clauses, 0), 0);
  assert.equal(findActiveClauseIndex(clauses, 0.99), clauses.length - 1);
});

import {
  classifyRearCameraSupport,
  detectEnvironmentFromUA,
  hydrateRearCameraSettings,
  resolveEffectiveDisplayState,
  selectPreferredRearDevice,
  UNSUPPORTED_CONTINUOUS_MESSAGE_AR,
} from './rearCameraEngine';
import { DEFAULT_REAR_CAMERA_SETTINGS } from '../data/defaults';

test('rearCameraEngine auto-detects Android WebView environment from user agent', () => {
  const env = detectEnvironmentFromUA(
    'Mozilla/5.0 (Linux; Android 12; K) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0.0.0 Safari/537.36',
    true,
    true,
    true,
  );
  assert.equal(env.platform, 'android');
  assert.equal(env.androidVersion, '12');
  assert.equal(env.isWebView, true);
  assert.equal(env.isSecureContext, true);
  assert.equal(env.hasNativeBridge, true);
});

test('rearCameraEngine covers all 7 car & head-unit rear camera scenarios accurately', () => {
  const androidEnv = detectEnvironmentFromUA(
    'Mozilla/5.0 (Linux; Android 11; K) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/118.0.0.0 Safari/537.36',
    true,
    true,
    true,
  );

  // Scenario 1: Factory OEM camera with continuous native feed
  const factoryReport = classifyRearCameraSupport({
    env: androidEnv,
    nativeProbe: {
      available: true,
      hasRearCameraHardware: true,
      supportsContinuousFeed: true,
      reverseOnly: false,
      nativeCameraPackage: 'com.oem.camera',
      nativeCameraAppLabel: 'OEM 360 Cam',
      sources: [
        {
          id: 'oem-rear-0',
          label: 'Factory Rear Camera',
          kind: 'oem_factory',
          origin: 'native',
          isLikelyRear: true,
          supportsContinuous: true,
        },
      ],
    },
    webVideoDevices: [],
    streamActive: true,
  });
  assert.equal(factoryReport.status, 'supported_active');
  assert.equal(factoryReport.canAttemptStream, true);
  assert.equal(factoryReport.fallbackMessageAr, null);
  assert.equal(factoryReport.nativeCameraPackage, 'com.oem.camera');

  // Scenario 2: Aftermarket camera exposed via standard videoinput (prefers rear over webcam)
  const aftermarketReport = classifyRearCameraSupport({
    env: { ...androidEnv, hasNativeBridge: false },
    nativeProbe: null,
    webVideoDevices: [
      { deviceId: 'front-1', label: 'Integrated Front Webcam' },
      { deviceId: 'usb-rear-2', label: 'USB Video UVC Capture Rear' },
    ],
  });
  assert.equal(aftermarketReport.status, 'supported_active');
  const preferred = selectPreferredRearDevice(aftermarketReport.sources, null);
  assert.equal(preferred?.id, 'usb-rear-2');

  // Scenario 3: Independent AV-in screen requiring adapter when no digital feed is active
  const avInAdapterReport = classifyRearCameraSupport({
    env: androidEnv,
    nativeProbe: {
      available: true,
      hasDedicatedAvInput: true,
      supportsContinuousFeed: false,
      requiresExternalAdapter: true,
    },
    webVideoDevices: [],
  });
  assert.equal(avInAdapterReport.status, 'needs_adapter');
  assert.equal(avInAdapterReport.fallbackMessageAr, UNSUPPORTED_CONTINUOUS_MESSAGE_AR);
  assert.ok(avInAdapterReport.adapterGuidanceAr?.includes('UVC'));

  // Scenario 4: Unsupported screen with zero APIs / zero video sources
  const unsupportedEnv = detectEnvironmentFromUA('Mozilla/5.0 (X11; Linux x86_64)', false, false, false);
  const unsupportedReport = classifyRearCameraSupport({
    env: unsupportedEnv,
    nativeProbe: null,
    webVideoDevices: [],
  });
  assert.equal(unsupportedReport.status, 'unsupported');
  assert.equal(unsupportedReport.canAttemptStream, false);
  assert.equal(unsupportedReport.fallbackMessageAr, UNSUPPORTED_CONTINUOUS_MESSAGE_AR);

  const noSourceReport = classifyRearCameraSupport({
    env: { ...androidEnv, hasNativeBridge: false },
    nativeProbe: null,
    webVideoDevices: [],
  });
  assert.equal(noSourceReport.status, 'no_video_source');
  assert.equal(noSourceReport.fallbackMessageAr, UNSUPPORTED_CONTINUOUS_MESSAGE_AR);

  // Scenario 5: Reverse-only (R) camera + immediate Reverse Gear priority override
  const reverseOnlyReport = classifyRearCameraSupport({
    env: androidEnv,
    nativeProbe: {
      available: true,
      hasRearCameraHardware: true,
      supportsContinuousFeed: false,
      reverseOnly: true,
      reverseGearActive: true,
    },
    webVideoDevices: [],
  });
  assert.equal(reverseOnlyReport.status, 'detected_reverse_only');
  assert.equal(reverseOnlyReport.canAttemptStream, false);
  assert.equal(reverseOnlyReport.fallbackMessageAr, UNSUPPORTED_CONTINUOUS_MESSAGE_AR);

  const reverseOverrideDisplay = resolveEffectiveDisplayState({
    settings: { ...DEFAULT_REAR_CAMERA_SETTINGS, enabled: true, displayMode: 'fullscreen', respectReverseGear: true },
    supportStatus: 'supported_active',
    reverseGearActive: true,
    streamActive: true,
    streamDisconnected: false,
  });
  assert.equal(reverseOverrideDisplay.shouldMountVideo, false);
  assert.equal(reverseOverrideDisplay.reversePriorityActive, true);

  // Scenario 6: Disconnect during runtime drops cleanly without freezing fake video
  const disconnectedReport = classifyRearCameraSupport({
    env: androidEnv,
    nativeProbe: null,
    webVideoDevices: [{ deviceId: 'cam-1', label: 'Rear AV Capture' }],
    streamActive: false,
    streamDisconnected: true,
  });
  assert.equal(disconnectedReport.status, 'no_video_source');
  const disconnectedDisplay = resolveEffectiveDisplayState({
    settings: { ...DEFAULT_REAR_CAMERA_SETTINGS, enabled: true, displayMode: 'mini' },
    supportStatus: 'no_video_source',
    reverseGearActive: false,
    streamActive: false,
    streamDisconnected: true,
  });
  assert.equal(disconnectedDisplay.shouldMountVideo, false);
  assert.equal(disconnectedDisplay.showDisconnectedNotice, true);

  // Scenario 7: Restart persistence safely hydrates valid prefs and guards corrupt data
  const hydrated = hydrateRearCameraSettings(
    {
      enabled: true,
      autoStart: true,
      continuousMode: true,
      displayMode: 'mini',
      selectedDeviceId: 'usb-rear-2',
      mirrorHorizontal: false,
      respectReverseGear: true,
    },
    DEFAULT_REAR_CAMERA_SETTINGS,
  );
  assert.equal(hydrated.autoStart, true);
  assert.equal(hydrated.continuousMode, true);
  assert.equal(hydrated.displayMode, 'mini');
  assert.equal(hydrated.selectedDeviceId, 'usb-rear-2');
  assert.equal(hydrated.mirrorHorizontal, false);

  const corruptHydrated = hydrateRearCameraSettings(
    { displayMode: 'invalid' as 'mini', autoStart: 'yes' as unknown as boolean },
    DEFAULT_REAR_CAMERA_SETTINGS,
  );
  assert.equal(corruptHydrated.displayMode, 'hidden');
  assert.equal(corruptHydrated.autoStart, false);
});

test('video library utilities enforce formatting, low storage warning, driving safety lock, and offline honesty', async () => {
  const {
    formatBytesCompact,
    formatDuration,
    isStorageLow,
    isVideoLockedWhileDriving,
    getVehicleSyncStatusLabel,
  } = await import('./videoLibraryUtils');

  assert.equal(formatBytesCompact(0), '0 B');
  assert.equal(formatBytesCompact(1536), '1.5 KB');
  assert.equal(formatBytesCompact(1024 * 1024 * 12), '12.0 MB');
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(125), '2:05');
  assert.equal(formatDuration(3665), '1:01:05');

  assert.equal(isStorageLow(10 * 1024 ** 3, 2 * 1024 ** 3), false);
  assert.equal(isStorageLow(10 * 1024 ** 3, 400 * 1024 ** 2), true);
  assert.equal(isStorageLow(100 * 1024 ** 2, 5 * 1024 ** 2), true);

  // Driving safety lock strictly engages at >= 5 km/h real GPS speed when enabled
  assert.equal(isVideoLockedWhileDriving(null, true), false);
  assert.equal(isVideoLockedWhileDriving(0, true), false);
  assert.equal(isVideoLockedWhileDriving(4.9, true), false);
  assert.equal(isVideoLockedWhileDriving(5, true), true);
  assert.equal(isVideoLockedWhileDriving(80, true), true);
  assert.equal(isVideoLockedWhileDriving(80, false), false);

  // Offline honesty: never claim video is saved on an offline car
  assert.equal(getVehicleSyncStatusLabel('ready', false, 'ar').text, 'بانتظار اتصال السيارة');
  assert.equal(getVehicleSyncStatusLabel('pending_car', false, 'ar').text, 'بانتظار اتصال السيارة');
  assert.equal(getVehicleSyncStatusLabel('synced_car', false, 'ar').text, 'محفوظ في السيارة');
  assert.equal(getVehicleSyncStatusLabel('delete_pending', false, 'ar').text, 'حذف مجدول للسيارة');
});

test('vehicleStore enforces scrypt password hashing, unique non-sequential accounts, magic-byte validation, and path confinement', async () => {
  const {
    hashPassword,
    verifyPassword,
    generateVehicleId,
    generateRandomUsername,
    detectVideoContainerFromMagicBytes,
    resolveConfinedPath,
    VIDEOS_BASE_DIR,
  } = await import('../../server/vehicleStore');

  // scrypt password hashing with random salt + timing-safe verification
  const pw = 'Strong!Pass#2026_DriveOS';
  const h1 = hashPassword(pw);
  const h2 = hashPassword(pw);
  assert.notEqual(h1, h2, 'Random salt must produce distinct hashes');
  assert.ok(h1.startsWith('scrypt:'));
  assert.equal(verifyPassword(pw, h1), true);
  assert.equal(verifyPassword('wrong-password', h1), false);
  assert.equal(verifyPassword('', h1), false);

  // Unique non-sequential random identifiers
  const ids = new Set(Array.from({ length: 40 }, () => generateVehicleId()));
  const usernames = new Set(Array.from({ length: 40 }, () => generateRandomUsername()));
  assert.equal(ids.size, 40);
  assert.equal(usernames.size, 40);
  for (const u of usernames) {
    assert.match(u, /^DRV-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  }

  // Real binary container magic bytes accepted
  const mp4Header = Buffer.from([
    0x00, 0x00, 0x00, 0x18,
    0x66, 0x74, 0x79, 0x70, // 'ftyp'
    0x69, 0x73, 0x6f, 0x6d, // 'isom'
    0x00, 0x00, 0x02, 0x00,
  ]);
  assert.deepEqual(detectVideoContainerFromMagicBytes(mp4Header), {
    mimeType: 'video/mp4',
    extension: 'mp4',
  });

  const webmHeader = Buffer.concat([
    Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01]),
    Buffer.from('webm', 'ascii'),
  ]);
  assert.deepEqual(detectVideoContainerFromMagicBytes(webmHeader), {
    mimeType: 'video/webm',
    extension: 'webm',
  });

  const aviHeader = Buffer.from('RIFF\x24\x00\x00\x00AVI LIST', 'latin1');
  assert.deepEqual(detectVideoContainerFromMagicBytes(aviHeader), {
    mimeType: 'video/x-msvideo',
    extension: 'avi',
  });

  // Dangerous disguised files rejected strictly
  assert.equal(detectVideoContainerFromMagicBytes(Buffer.from('<html><script>alert(1)</script></html>')), null);
  assert.equal(detectVideoContainerFromMagicBytes(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
  assert.equal(detectVideoContainerFromMagicBytes(Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00])), null); // PE/EXE
  assert.equal(detectVideoContainerFromMagicBytes(Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00])), null); // ELF
  assert.equal(detectVideoContainerFromMagicBytes(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x08, 0x00, 0x00, 0x00])), null); // ZIP/APK
  assert.equal(detectVideoContainerFromMagicBytes(Buffer.from('not a video file at all')), null);

  // Path traversal guard strictly blocks escaping base directory
  assert.ok(resolveConfinedPath(VIDEOS_BASE_DIR, 'veh_abc', 'vid_123.mp4'));
  assert.equal(resolveConfinedPath(VIDEOS_BASE_DIR, '../etc', 'passwd'), null);
  assert.equal(resolveConfinedPath(VIDEOS_BASE_DIR, 'veh_abc', '../../secret.json'), null);
});

test('Quran catalog and audio engine enforce 114 Surahs, APK-safe MP3 URLs, and single-channel audio focus', async () => {
  const { QURAN_RECITERS, QURAN_SURAHS, buildQuranSurahUrl } = await import('../data/quranCatalog');
  const { dhikrAudioKey, quranAudioKey, resolveAudioApiUrl } = await import('./audioCache');
  const { driveAudioEngine } = await import('./driveAudioEngine');

  assert.equal(QURAN_SURAHS.length, 114);
  assert.equal(QURAN_SURAHS[0].nameAr, 'الفاتحة');
  assert.equal(QURAN_SURAHS[113].nameAr, 'الناس');
  assert.ok(QURAN_RECITERS.length >= 3);

  const kahfUrl = buildQuranSurahUrl('mishary-alafasy', 18);
  assert.equal(kahfUrl, 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/018.mp3');
  assert.equal(buildQuranSurahUrl('yasser-dosari', 1), 'https://cdn.mp3quran.net/audio/yasser-dosari/r1/001.mp3');
  assert.equal(dhikrAudioKey('travel-dua'), 'adhkar:travel-dua');
  assert.equal(quranAudioKey('mishary-alafasy', 1), 'quran:mishary-alafasy:001');
  assert.equal(resolveAudioApiUrl('/api/audio/tts?id=travel-dua'), '/api/audio/tts?id=travel-dua');

  // Single-channel focus guarantee: claiming focus for player B stops player A immediately
  let stoppedA = 0;
  let stoppedB = 0;
  const unsubA = driveAudioEngine.registerExternalSource('player-a', () => { stoppedA += 1; });
  const unsubB = driveAudioEngine.registerExternalSource('player-b', () => { stoppedB += 1; });

  driveAudioEngine.claimExternalFocus('player-a');
  assert.equal(stoppedA, 0);
  assert.equal(stoppedB, 1);

  driveAudioEngine.claimExternalFocus('player-b');
  assert.equal(stoppedA, 1);
  assert.equal(stoppedB, 1);

  unsubA();
  unsubB();
});

test('colorTheme converts HEX/RGB/HSL accurately, evaluates contrast warnings, fixes readability, and sanitizes corrupt values', async () => {
  const {
    BUILT_IN_COLOR_THEMES,
    DEFAULT_CUSTOM_THEME,
    applyAutoNightTint,
    applyContrastSuggestions,
    buildThemeCssVars,
    contrastRatio,
    evaluateThemeContrast,
    hexToHsl,
    hexToRgb,
    hslToHex,
    hydrateCustomColorTheme,
    hydrateSavedThemes,
    isLightColor,
    normalizeHex,
    rgbToHex,
  } = await import('./colorTheme');

  // HEX / RGB / HSL conversions & normalization
  assert.equal(normalizeHex('#abc'), '#AABBCC');
  assert.equal(normalizeHex('3b82f6'), '#3B82F6');
  assert.equal(normalizeHex('not-a-hex', '#112233'), '#112233');
  assert.deepEqual(hexToRgb('#3B82F6'), { r: 59, g: 130, b: 246 });
  assert.equal(rgbToHex(59, 130, 246), '#3B82F6');
  const hsl = hexToHsl('#FF0000');
  assert.deepEqual(hsl, { h: 0, s: 100, l: 50 });
  assert.equal(hslToHex(hsl.h, hsl.s, hsl.l), '#FF0000');
  assert.equal(hslToHex(120, 100, 50), '#00FF00');
  assert.equal(hslToHex(240, 100, 50), '#0000FF');

  // Contrast checks & one-click suggestion fix
  assert.ok(contrastRatio('#FFFFFF', '#000000') >= 20);
  assert.equal(contrastRatio('#111111', '#111111'), 1);
  assert.equal(isLightColor('#EDF1F6'), true);
  assert.equal(isLightColor('#060709'), false);

  const builtInOk = evaluateThemeContrast(DEFAULT_CUSTOM_THEME);
  assert.equal(builtInOk.length, 0, 'Default theme must have zero contrast warnings');

  const daylightTheme = BUILT_IN_COLOR_THEMES.find((t) => t.id === 'builtin-daylight-titanium')!.theme;
  assert.equal(evaluateThemeContrast(daylightTheme).length, 0, 'Daylight Titanium must have zero contrast warnings');

  const brokenTheme = {
    ...DEFAULT_CUSTOM_THEME,
    cardBg: '#0E121A',
    textColor: '#10141D',
    buttonBg: '#222222',
    buttonText: '#252525',
  };
  const issues = evaluateThemeContrast(brokenTheme);
  assert.ok(issues.length >= 2);
  const fixed = applyContrastSuggestions(brokenTheme, issues);
  assert.equal(evaluateThemeContrast(fixed).length, 0);

  // buttonUseBgColor mirrors bgColor into --drive-btn-bg
  const linkedVars = buildThemeCssVars({
    ...DEFAULT_CUSTOM_THEME,
    bgColor: '#123456',
    buttonBg: '#ABCDEF',
    buttonUseBgColor: true,
  });
  assert.equal(linkedVars['--drive-btn-bg'], '#123456');

  // Hydration safely repairs corrupt stored colors and themes
  const repaired = hydrateCustomColorTheme({ bgColor: 'zzz-invalid', cardBg: '#fff', buttonUseBgColor: true });
  assert.equal(repaired.bgColor, DEFAULT_CUSTOM_THEME.bgColor);
  assert.equal(repaired.cardBg, '#FFFFFF');
  assert.equal(repaired.buttonUseBgColor, true);

  assert.deepEqual(hydrateSavedThemes('{invalid'), []);
  const saved = hydrateSavedThemes(JSON.stringify([{ id: 't1', name: 'ثيم اختبار', theme: { bgColor: '#112233' } }]));
  assert.equal(saved.length, 1);
  assert.equal(saved[0].theme.bgColor, '#112233');

  // Auto-night smoothly dims light themes while leaving dark themes untouched
  const dimmed = applyAutoNightTint(daylightTheme, true, true);
  assert.equal(isLightColor(dimmed.bgColor), false);
  const unchangedDay = applyAutoNightTint(daylightTheme, false, true);
  assert.equal(unchangedDay.bgColor, daylightTheme.bgColor);
  const unchangedDisabled = applyAutoNightTint(daylightTheme, true, false);
  assert.equal(unchangedDisabled.bgColor, daylightTheme.bgColor);
});

test('smartPrefs handles midnight wrap, weak GPS speed suppression, performance tiers, action guards, and timestamps', async () => {
  const {
    DEFAULT_SMART_PREFS,
    createActionGuard,
    formatLastUpdatedTime,
    getReliableSpeedKmh,
    hydrateSmartPrefs,
    isNightTimeHour,
    resolveEffectivePerformanceTier,
  } = await import('./smartPrefs');

  // Midnight-wrapping night window (18:00 -> 06:00)
  assert.equal(isNightTimeHour(new Date(2026, 11, 25, 22, 0), 18, 6), true);
  assert.equal(isNightTimeHour(new Date(2026, 11, 25, 3, 0), 18, 6), true);
  assert.equal(isNightTimeHour(new Date(2026, 11, 25, 12, 0), 18, 6), false);
  assert.equal(isNightTimeHour(new Date(2026, 11, 25, 18, 0), 18, 6), true);
  assert.equal(isNightTimeHour(new Date(2026, 11, 25, 6, 0), 18, 6), false);

  // Weak GPS (>100m accuracy) suppresses unreliable speed
  assert.deepEqual(getReliableSpeedKmh(88, 12), { value: 88, weakSignal: false, suppressed: false });
  assert.deepEqual(getReliableSpeedKmh(88, 90), { value: 88, weakSignal: true, suppressed: false });
  assert.deepEqual(getReliableSpeedKmh(88, 150), { value: null, weakSignal: true, suppressed: true });
  assert.deepEqual(getReliableSpeedKmh(null, 150), { value: null, weakSignal: true, suppressed: false });

  // Adaptive performance tiers
  assert.equal(resolveEffectivePerformanceTier('lite', 8, 8), 'lite');
  assert.equal(resolveEffectivePerformanceTier('auto', 2, 4), 'lite');
  assert.equal(resolveEffectivePerformanceTier('auto', 4, 2), 'lite');
  assert.equal(resolveEffectivePerformanceTier('auto', 4, 4), 'balanced');
  assert.equal(resolveEffectivePerformanceTier('auto', 8, 8), 'high');

  // Hydration guards bad values
  const hydrated = hydrateSmartPrefs({ performanceMode: 'turbo' as 'auto', nightStartHour: 99, rememberLastView: true });
  assert.equal(hydrated.performanceMode, 'auto');
  assert.equal(hydrated.nightStartHour, 23);
  assert.equal(hydrated.rememberLastView, true);
  assert.equal(hydrated.autoNightMode, DEFAULT_SMART_PREFS.autoNightMode);

  // Rapid double-tap cooldown guard
  const guard = createActionGuard(500);
  assert.equal(guard.canRun(), true);
  assert.equal(guard.canRun(), false);
  guard.reset();
  assert.equal(guard.canRun(), true);

  // Freshness timestamp label
  assert.equal(formatLastUpdatedTime(new Date().toISOString(), 'ar'), 'الآن');
  assert.equal(formatLastUpdatedTime(new Date(Date.now() - 12 * 60_000).toISOString(), 'ar'), 'منذ 12 د');
  assert.equal(formatLastUpdatedTime(null, 'ar'), '');
});

test('releaseManager parses real binary AndroidManifest.xml, enforces versioned immutable naming, rejects corrupt APKs, and verifies SHA-256', async () => {
  const fs = await import('fs');
  const os = await import('os');
  const path = await import('path');
  const crypto = await import('crypto');
  const {
    buildVersionedApkFileName,
    inspectApkFile,
    isSafeVersionedApkFileName,
    publishApkRelease,
    resolveConfinedArchivePath,
    resolveLatestReleaseStatus,
  } = await import('../../server/releaseManager');

  // Versioned naming & path traversal protection
  const sampleName = buildVersionedApkFileName('2.0.1', 9, '220549e22c4aa9f50a4e46c0758f86e1542f3f9054f259f6b8d393691aa29fbe');
  assert.equal(sampleName, 'DRIVE-OS-v2.0.1-b9-220549e2.apk');
  assert.equal(isSafeVersionedApkFileName(sampleName), true);
  assert.equal(isSafeVersionedApkFileName('../DRIVE-OS-v2.0.1-b9-220549e2.apk'), false);
  assert.equal(isSafeVersionedApkFileName('DRIVE-OS.apk'), false);
  assert.equal(resolveConfinedArchivePath('/tmp/archive', '../../etc/passwd'), null);
  assert.ok(resolveConfinedArchivePath('/tmp/archive', sampleName));

  // Real binary inspection of releases/DRIVE-OS.apk
  const realApkPath = path.resolve('releases/DRIVE-OS.apk');
  const expectedSha = crypto.createHash('sha256').update(fs.readFileSync(realApkPath)).digest('hex');
  const inspected = await inspectApkFile(realApkPath);
  assert.equal(inspected.verified, true);
  assert.equal(inspected.manifest?.packageName, 'com.driveos.launcher');
  assert.equal(inspected.manifest?.versionName, '2.0.1');
  assert.equal(inspected.manifest?.versionCode, 9);
  assert.equal(inspected.manifest?.minSdkVersion, 21);
  assert.equal(inspected.manifest?.targetSdkVersion, 34);
  assert.equal(inspected.signed, true);
  assert.equal(inspected.signerCertSha256, 'd026b06835b929d4f0a5e40a30fec1b476eb1292c9ee6f3ed1d1788dab77d58d');
  assert.equal(inspected.sha256, expectedSha);

  // Isolated publish, corrupt-file rejection, backup integrity, signer guard, and tamper detection
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'driveos-rel-test-'));
  try {
    const fakeApk = path.join(tmpDir, 'fake.apk');
    fs.writeFileSync(fakeApk, 'not a real apk archive');
    const badRes = await publishApkRelease({ sourceApkPath: fakeApk, releasesDir: tmpDir });
    assert.equal(badRes.ok, false);

    const goodRes = await publishApkRelease({ sourceApkPath: realApkPath, releasesDir: tmpDir });
    assert.equal(goodRes.ok, true);
    if (!goodRes.ok) return;
    assert.equal(goodRes.entry.fileName, sampleName);
    assert.equal(goodRes.entry.sha256, expectedSha);
    assert.equal(goodRes.entry.signerCertSha256, 'd026b06835b929d4f0a5e40a30fec1b476eb1292c9ee6f3ed1d1788dab77d58d');

    // Simulate an existing manifest signed with a DIFFERENT key -> publisher must refuse overwrite!
    const manifestPath = path.join(tmpDir, 'release-manifest.json');
    const savedManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    savedManifest.current.signerCertSha256 = '0000000000000000000000000000000000000000000000000000000000000000';
    fs.writeFileSync(manifestPath, JSON.stringify(savedManifest, null, 2));
    const mismatchRes = await publishApkRelease({ sourceApkPath: realApkPath, releasesDir: tmpDir });
    assert.equal(mismatchRes.ok, false);
    if (!mismatchRes.ok) {
      assert.match(mismatchRes.error, /signing key mismatch/i);
    }
    // Restore real signer cert in temp manifest for tamper test below
    savedManifest.current.signerCertSha256 = 'd026b06835b929d4f0a5e40a30fec1b476eb1292c9ee6f3ed1d1788dab77d58d';
    fs.writeFileSync(manifestPath, JSON.stringify(savedManifest, null, 2));

    const statusOk = await resolveLatestReleaseStatus(tmpDir, path.resolve('dist'));
    assert.equal(statusOk.verified, true);
    assert.equal(statusOk.sha256, expectedSha);
    assert.equal(statusOk.downloadUrl, `/api/download/release/${sampleName}`);
    // Real APK currently bundles an older web JS file than dist/
    assert.equal(statusOk.webBuildParity.matches, false);

    // Tampering with archived binary must fail verification (never silently serve bad bytes!)
    const archivedPath = path.join(tmpDir, 'archive', sampleName);
    fs.writeFileSync(archivedPath, Buffer.concat([fs.readFileSync(archivedPath), Buffer.from([0x00])]));
    const statusTampered = await resolveLatestReleaseStatus(tmpDir, path.resolve('dist'));
    assert.equal(statusTampered.verified, false);
    assert.equal(statusTampered.resolvedPath, null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('vehicleStore writes atomic rolling backups and recovers intact user accounts from corrupted DB', async () => {
  const fs = await import('fs');
  const os = await import('os');
  const path = await import('path');
  const {
    createEmptyDb,
    loadDatabaseWithBackupRecovery,
    writeDatabaseAtomicWithBackup,
  } = await import('../../server/vehicleStore');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'driveos-db-bak-'));
  const dbPath = path.join(tmpDir, 'driveos-db.json');
  const backupDir = path.join(tmpDir, 'backups');
  try {
    const db = createEmptyDb();
    db.vehicles['veh_aaaaaaaaaaaaaaaaaaaa'] = {
      vehicleId: 'veh_aaaaaaaaaaaaaaaaaaaa',
      username: 'DRV-TEST-1234',
      deviceFingerprintHash: 'fp_hash',
      passwordHash: 'scrypt:16384:8:1:aa:bb',
      displayName: 'سيارة اختبار النسخة الاحتياطية',
      requireCarApproval: false,
      createdAt: '2026-12-27T00:00:00.000Z',
      updatedAt: '2026-12-27T00:00:00.000Z',
      lastSeenAt: '2026-12-27T00:00:00.000Z',
      reportedStorageTotalBytes: 1000,
      reportedStorageUsedBytes: 100,
      reportedStorageAvailableBytes: 900,
      reportedStorageSource: 'browser_quota',
      syncedVideoIds: ['vid_1234567890abcdef'],
      failedLoginAttempts: 0,
      lockedUntilMs: 0,
    };
    db.usernameIndex['drv-test-1234'] = 'veh_aaaaaaaaaaaaaaaaaaaa';

    const { backupPath } = writeDatabaseAtomicWithBackup(dbPath, backupDir, db);
    assert.equal(fs.existsSync(dbPath), true);
    assert.equal(fs.existsSync(backupPath), true);

    // Simulate sudden power-loss / truncated primary JSON file
    fs.writeFileSync(dbPath, '{ "vehicles": { corrupted');
    const recovered = loadDatabaseWithBackupRecovery(dbPath, backupDir);
    assert.equal(recovered.recoveredFromBackup, true);
    assert.ok(recovered.corruptPreservedPath && fs.existsSync(recovered.corruptPreservedPath));
    assert.equal(recovered.db.vehicles['veh_aaaaaaaaaaaaaaaaaaaa']?.username, 'DRV-TEST-1234');
    assert.deepEqual(recovered.db.vehicles['veh_aaaaaaaaaaaaaaaaaaaa']?.syncedVideoIds, ['vid_1234567890abcdef']);
    // Primary DB file should now be healthy JSON again
    const reloaded = loadDatabaseWithBackupRecovery(dbPath, backupDir);
    assert.equal(reloaded.recoveredFromBackup, false);
    assert.equal(reloaded.db.vehicles['veh_aaaaaaaaaaaaaaaaaaaa']?.displayName, 'سيارة اختبار النسخة الاحتياطية');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('connected Android project preserves package identity, upgrades versionCode, exposes DriveOsNative bridge, and matches dist/ bundle', async () => {
  const fs = await import('fs');
  const path = await import('path');

  const gradle = fs.readFileSync(path.resolve('android/app/build.gradle'), 'utf8');
  assert.match(gradle, /applicationId\s+["']com\.driveos\.launcher["']/);
  assert.match(gradle, /minSdk\s+21/);
  assert.match(gradle, /targetSdk\s+34/);
  const vcMatch = gradle.match(/versionCode\s+(\d+)/);
  assert.ok(vcMatch && Number(vcMatch[1]) > 9, 'versionCode must exceed published build 9');

  const bridge = fs.readFileSync(
    path.resolve('android/app/src/main/java/com/driveos/launcher/DriveOsNativeBridge.java'),
    'utf8',
  );
  for (const method of [
    'savePersistentValue',
    'loadPersistentValue',
    'removePersistentValue',
    'playAudio',
    'pauseAudio',
    'resumeAudio',
    'stopAudio',
    'seekAudio',
    'setAudioVolume',
    'startNativeLocation',
    'stopNativeLocation',
    'getInstalledApps',
    'launchPackage',
    'getStorageInfo',
    'discoverNativeFmRadios',
    'getRearCameraCapabilities',
  ]) {
    assert.ok(bridge.includes(`public `) && bridge.includes(` ${method}(`), `Missing bridge method: ${method}`);
  }

  const distAssets = fs.readdirSync(path.resolve('dist/assets')).filter((f) => /^index-.*\.js$/.test(f));
  const androidAssets = fs
    .readdirSync(path.resolve('android/app/src/main/assets/www/assets'))
    .filter((f) => /^index-.*\.js$/.test(f));
  assert.ok(distAssets.length > 0, 'dist/assets main JS bundle missing');
  assert.deepEqual(androidAssets.sort(), distAssets.sort(), 'Android assets/www must match dist/ bundle exactly');
});

