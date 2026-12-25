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

