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

