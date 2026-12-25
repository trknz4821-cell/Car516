import { AsrSchool, PrayerMethodId, PrayerOffsets } from '../types/driveos';

export type PrayerNameKey = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface PrayerMethodParams {
  id: PrayerMethodId;
  nameAr: string;
  nameEn: string;
  fajrAngle: number;
  ishaAngle?: number;
  ishaMinutesAfterMaghrib?: number;
}

export const PRAYER_METHODS: Record<PrayerMethodId, PrayerMethodParams> = {
  umm_al_qura: {
    id: 'umm_al_qura',
    nameAr: 'أم القرى (مكة المكرمة)',
    nameEn: 'Umm Al-Qura (Makkah)',
    fajrAngle: 18.5,
    ishaMinutesAfterMaghrib: 90,
  },
  mwl: {
    id: 'mwl',
    nameAr: 'رابطة العالم الإسلامي',
    nameEn: 'Muslim World League',
    fajrAngle: 18,
    ishaAngle: 17,
  },
  egyptian: {
    id: 'egyptian',
    nameAr: 'الهيئة المصرية العامة للمساحة',
    nameEn: 'Egyptian General Authority',
    fajrAngle: 19.5,
    ishaAngle: 17.5,
  },
  karachi: {
    id: 'karachi',
    nameAr: 'جامعة العلوم الإسلامية بكراتشي',
    nameEn: 'University of Islamic Sciences, Karachi',
    fajrAngle: 18,
    ishaAngle: 18,
  },
  isna: {
    id: 'isna',
    nameAr: 'الجمعية الإسلامية لأمريكا الشمالية (ISNA)',
    nameEn: 'ISNA (North America)',
    fajrAngle: 15,
    ishaAngle: 15,
  },
  gulf: {
    id: 'gulf',
    nameAr: 'توقيت الخليج',
    nameEn: 'Gulf Region',
    fajrAngle: 19.5,
    ishaMinutesAfterMaghrib: 90,
  },
};

export interface CalculatedPrayerTime {
  key: PrayerNameKey;
  labelAr: string;
  labelEn: string;
  minutesSinceMidnight: number;
  formatted24: string;
  formatted12Ar: string;
  formatted12En: string;
  dateObj: Date;
}

export interface NextPrayerInfo {
  prayer: CalculatedPrayerTime;
  isTomorrow: boolean;
  remainingSeconds: number;
  countdown: string;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function dsin(d: number) {
  return Math.sin(d * DEG_TO_RAD);
}
function dcos(d: number) {
  return Math.cos(d * DEG_TO_RAD);
}
function dtan(d: number) {
  return Math.tan(d * DEG_TO_RAD);
}
function darcsin(x: number) {
  return Math.asin(Math.max(-1, Math.min(1, x))) * RAD_TO_DEG;
}
function darccos(x: number) {
  return Math.acos(Math.max(-1, Math.min(1, x))) * RAD_TO_DEG;
}
function darctan2(y: number, x: number) {
  return Math.atan2(y, x) * RAD_TO_DEG;
}
function darccot(x: number) {
  return Math.atan(1 / x) * RAD_TO_DEG;
}
function fixAngle(a: number) {
  const res = a - 360 * Math.floor(a / 360);
  return res < 0 ? res + 360 : res;
}
function fixHour(a: number) {
  const res = a - 24 * Math.floor(a / 24);
  return res < 0 ? res + 24 : res;
}

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number): { declination: number; equation: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = darctan2(dcos(e) * dsin(L), dcos(L)) / 15;
  const eqt = q / 15 - fixHour(RA);
  const decl = darcsin(dsin(e) * dsin(L));
  return { declination: decl, equation: eqt };
}

function computeMidDay(jd: number, t: number): number {
  const eqt = sunPosition(jd + t).equation;
  return fixHour(12 - eqt);
}

function computeHourAngleTime(jd: number, lat: number, angle: number, t: number, ccw: boolean): number {
  const D = sunPosition(jd + t).declination;
  const Z = computeMidDay(jd, t);
  const numerator = -dsin(angle) - dsin(D) * dsin(lat);
  const denominator = dcos(D) * dcos(lat);
  const ratio = numerator / denominator;
  if (ratio > 1 || ratio < -1) {
    return ccw ? Z - 6 : Z + 6;
  }
  const V = darccos(ratio) / 15;
  return Z + (ccw ? -V : V);
}

function computeAsrTime(jd: number, lat: number, factor: number, t: number): number {
  const D = sunPosition(jd + t).declination;
  const G = -darccot(factor + dtan(Math.abs(lat - D)));
  return computeHourAngleTime(jd, lat, G, t, false);
}

export function formatMinutesTo24(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatMinutesTo12(totalMinutes: number, lang: 'ar' | 'en'): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const isPm = h24 >= 12;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const suffix = lang === 'ar' ? (isPm ? 'م' : 'ص') : isPm ? 'PM' : 'AM';
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function calculatePrayerTimes(options: {
  date: Date;
  latitude: number;
  longitude: number;
  timezoneOffsetHours: number;
  method: PrayerMethodId;
  asrSchool: AsrSchool;
  offsets?: Partial<PrayerOffsets>;
}): CalculatedPrayerTime[] {
  const { date, latitude, longitude, timezoneOffsetHours, method, asrSchool, offsets } = options;
  const params = PRAYER_METHODS[method];
  const jd = julianDate(date.getFullYear(), date.getMonth() + 1, date.getDate()) - longitude / (15 * 24);
  const asrFactor = asrSchool === 'hanafi' ? 2 : 1;

  // Iterative refinement for solar equation accuracy
  const tFajr = computeHourAngleTime(jd, latitude, params.fajrAngle, 5 / 24, true);
  const tSunrise = computeHourAngleTime(jd, latitude, 0.833, 6 / 24, true);
  const tDhuhr = computeMidDay(jd, 12 / 24);
  const tAsr = computeAsrTime(jd, latitude, asrFactor, 13 / 24);
  const tMaghrib = computeHourAngleTime(jd, latitude, 0.833, 18 / 24, false);
  const tIsha = params.ishaMinutesAfterMaghrib
    ? tMaghrib + params.ishaMinutesAfterMaghrib / 60
    : computeHourAngleTime(jd, latitude, params.ishaAngle ?? 17, 18 / 24, false);

  const tzShift = timezoneOffsetHours - longitude / 15;

  const entries: Array<{
    key: PrayerNameKey;
    labelAr: string;
    labelEn: string;
    rawHours: number;
  }> = [
    { key: 'fajr', labelAr: 'الفجر', labelEn: 'Fajr', rawHours: tFajr },
    { key: 'sunrise', labelAr: 'الشروق', labelEn: 'Sunrise', rawHours: tSunrise },
    { key: 'dhuhr', labelAr: 'الظهر', labelEn: 'Dhuhr', rawHours: tDhuhr },
    { key: 'asr', labelAr: 'العصر', labelEn: 'Asr', rawHours: tAsr },
    { key: 'maghrib', labelAr: 'المغرب', labelEn: 'Maghrib', rawHours: tMaghrib },
    { key: 'isha', labelAr: 'العشاء', labelEn: 'Isha', rawHours: tIsha },
  ];

  return entries.map((entry) => {
    const manualOffset = offsets?.[entry.key] ?? 0;
    const localHours = fixHour(entry.rawHours + tzShift);
    const totalMinutes = localHours * 60 + manualOffset;
    const wrappedMinutes = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setHours(Math.floor(wrappedMinutes / 60), wrappedMinutes % 60, 0, 0);
    return {
      key: entry.key,
      labelAr: entry.labelAr,
      labelEn: entry.labelEn,
      minutesSinceMidnight: wrappedMinutes,
      formatted24: formatMinutesTo24(wrappedMinutes),
      formatted12Ar: formatMinutesTo12(wrappedMinutes, 'ar'),
      formatted12En: formatMinutesTo12(wrappedMinutes, 'en'),
      dateObj: d,
    };
  });
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getNextPrayer(
  now: Date,
  options: {
    latitude: number;
    longitude: number;
    timezoneOffsetHours: number;
    method: PrayerMethodId;
    asrSchool: AsrSchool;
    offsets?: Partial<PrayerOffsets>;
  },
): NextPrayerInfo {
  const todayList = calculatePrayerTimes({ ...options, date: now });
  const nowMs = now.getTime();
  // Exclude sunrise from obligatory upcoming prayers? Show upcoming among the 5 daily prayers (or sunrise if desired).
  // Actually showing Sunrise if between Fajr and Sunrise is standard in Saudi car screens, OR obligatory 5. Let's pick all 5 obligatory prayers so countdown always targets the next prayer!
  const obligatory = todayList.filter((p) => p.key !== 'sunrise');
  const nextToday = obligatory.find((p) => p.dateObj.getTime() > nowMs);

  if (nextToday) {
    const remainingSeconds = Math.max(0, Math.floor((nextToday.dateObj.getTime() - nowMs) / 1000));
    return {
      prayer: nextToday,
      isTomorrow: false,
      remainingSeconds,
      countdown: formatCountdown(remainingSeconds),
    };
  }

  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowList = calculatePrayerTimes({ ...options, date: tomorrow });
  const fajrTomorrow = tomorrowList[0];
  const remainingSeconds = Math.max(0, Math.floor((fajrTomorrow.dateObj.getTime() - nowMs) / 1000));
  return {
    prayer: fajrTomorrow,
    isTomorrow: true,
    remainingSeconds,
    countdown: formatCountdown(remainingSeconds),
  };
}

export interface LivePrayerTimings {
  source: string;
  methodName?: string;
  timezone?: string;
  dateKey: string;
  coordKey: string;
  method: PrayerMethodId;
  asrSchool: AsrSchool;
  timings: Record<PrayerNameKey, string>;
  fetchedAt: string;
}

function parseHhMmToMinutes(value: string | undefined): number | null {
  if (!value) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h < 0 || h > 23 || min < 0 || min > 59) {
    return null;
  }
  return h * 60 + min;
}

export function applyLivePrayerTimings(
  fallbackList: CalculatedPrayerTime[],
  live: LivePrayerTimings | null | undefined,
  date: Date,
  offsets?: Partial<PrayerOffsets>,
): { list: CalculatedPrayerTime[]; usingLive: boolean } {
  if (!live || !live.timings) return { list: fallbackList, usingLive: false };
  const merged = fallbackList.map((entry) => {
    const baseMin = parseHhMmToMinutes(live.timings[entry.key]);
    if (baseMin === null) return entry;
    const manualOffset = offsets?.[entry.key] ?? 0;
    const wrappedMinutes = ((Math.round(baseMin + manualOffset) % 1440) + 1440) % 1440;
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setHours(Math.floor(wrappedMinutes / 60), wrappedMinutes % 60, 0, 0);
    return {
      ...entry,
      minutesSinceMidnight: wrappedMinutes,
      formatted24: formatMinutesTo24(wrappedMinutes),
      formatted12Ar: formatMinutesTo12(wrappedMinutes, 'ar'),
      formatted12En: formatMinutesTo12(wrappedMinutes, 'en'),
      dateObj: d,
    };
  });
  return { list: merged, usingLive: true };
}

export function getNextPrayerFromList(
  now: Date,
  todayList: CalculatedPrayerTime[],
  options: {
    latitude: number;
    longitude: number;
    timezoneOffsetHours: number;
    method: PrayerMethodId;
    asrSchool: AsrSchool;
    offsets?: Partial<PrayerOffsets>;
  },
): NextPrayerInfo {
  const nowMs = now.getTime();
  const obligatory = todayList.filter((p) => p.key !== 'sunrise');
  const nextToday = obligatory.find((p) => p.dateObj.getTime() > nowMs);

  if (nextToday) {
    const remainingSeconds = Math.max(0, Math.floor((nextToday.dateObj.getTime() - nowMs) / 1000));
    return {
      prayer: nextToday,
      isTomorrow: false,
      remainingSeconds,
      countdown: formatCountdown(remainingSeconds),
    };
  }

  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowList = calculatePrayerTimes({ ...options, date: tomorrow });
  const fajrTomorrow = tomorrowList[0];
  const remainingSeconds = Math.max(0, Math.floor((fajrTomorrow.dateObj.getTime() - nowMs) / 1000));
  return {
    prayer: fajrTomorrow,
    isTomorrow: true,
    remainingSeconds,
    countdown: formatCountdown(remainingSeconds),
  };
}

export function formatHijriDate(date: Date, lang: 'ar' | 'en'): string {
  try {
    const locale = lang === 'ar' ? 'ar-SA-u-ca-islamic-umalqura' : 'en-US-u-ca-islamic-umalqura';
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toLocaleDateString(lang === 'ar' ? 'ar-SA' : 'en-US');
  }
}

export function formatGregorianDate(date: Date, lang: 'ar' | 'en'): string {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}
