import type { CustomColorTheme } from '../utils/colorTheme';
import type { SmartPrefs } from '../utils/smartPrefs';

export type Language = 'ar' | 'en';

export type AppView =
  | 'home'
  | 'cars'
  | 'designer'
  | 'themes'
  | 'cockpit'
  | 'download'
  | 'guide'
  | 'faq'
  | 'settings'
  | 'camera'
  | 'pair'
  | 'remote'
  | 'videos'
  | 'account'
  | 'admin';

export type SpeedometerStyle = 'radial' | 'digital' | 'sport' | 'futuristic' | 'luxury';
export type ClockStyle = 'minimal' | 'split' | 'digital-bold' | 'editorial';
export type IconShape = 'squircle' | 'circle' | 'sharp';
export type AdhkarPosition = 'top' | 'bottom' | 'center' | 'side';
export type AdhkarBgStyle = 'glass' | 'solid' | 'transparent' | 'gradient';
export type WidgetSize = 'sm' | 'md' | 'lg';
export type PrayerMethodId = 'umm_al_qura' | 'mwl' | 'egyptian' | 'karachi' | 'isna' | 'gulf';
export type AsrSchool = 'shafi' | 'hanafi';
export type CarBodyType = 'sedan' | 'suv' | 'coupe' | 'hatchback' | 'truck' | 'electric';

export interface CarColorOption {
  id: string;
  nameAr: string;
  nameEn: string;
  hex: string;
}

export interface CarTrim {
  name: string;
  driveType?: string;
  power?: string;
  screenSize?: string;
}

export interface CarModel {
  id: string;
  brandId: string;
  name: string;
  nameAr: string;
  bodyType: CarBodyType;
  years: number[];
  trims: CarTrim[];
  colors: CarColorOption[];
  representativeImage?: string;
  isRepresentativeImage?: boolean;
}

export interface CarBrand {
  id: string;
  name: string;
  nameAr: string;
  origin: string;
  originAr: string;
}

export interface AppShortcut {
  id: string;
  name: string;
  nameAr: string;
  packageName: string;
  webUrl?: string;
  iconKey:
    | 'youtube'
    | 'maps'
    | 'spotify'
    | 'settings'
    | 'chrome'
    | 'music'
    | 'phone'
    | 'waze'
    | 'quran'
    | 'calendar'
    | 'radio'
    | 'messages';
  accent: string;
  favorite: boolean;
  folderId?: string | null;
  visible: boolean;
  isSystemShortcut?: boolean;
  iconDataUrl?: string;
}

export interface AppFolder {
  id: string;
  nameAr: string;
  nameEn: string;
}

export interface PrayerOffsets {
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
}

export interface PrayerSettings {
  enabled: boolean;
  method: PrayerMethodId;
  asrSchool: AsrSchool;
  displayStyle: 'bar' | 'card' | 'compact';
  fontSize: 'sm' | 'md' | 'lg';
  useGps: boolean;
  cityId: string;
  manualCityName: string;
  latitude: number;
  longitude: number;
  timezoneOffsetHours: number;
  offsets: PrayerOffsets;
}

export interface AdhkarSettings {
  enabled: boolean;
  intervalSeconds: number;
  fontSize: 'sm' | 'md' | 'lg' | 'xl';
  textColor: string;
  position: AdhkarPosition;
  bgStyle: AdhkarBgStyle;
  displayCount: 1 | 2;
  orderMode: 'shuffle' | 'sequential';
  categoryFilter: DhikrCategory | 'all';
}

export interface TravelDuaSettings {
  enabled: boolean;
  showButtonOnHome: boolean;
  autoReadAloud: boolean;
}

export type RearCameraDisplayMode = 'hidden' | 'mini' | 'fullscreen';

export type RearCameraSupportStatus =
  | 'supported_active'
  | 'detected_reverse_only'
  | 'no_video_source'
  | 'needs_adapter'
  | 'unsupported';

export interface RearCameraSettings {
  enabled: boolean;
  autoStart: boolean;
  continuousMode: boolean;
  displayMode: RearCameraDisplayMode;
  selectedDeviceId: string | null;
  mirrorHorizontal: boolean;
  showGuideLines: boolean;
  respectReverseGear: boolean;
}

export interface WidgetVisibility {
  speedometer: boolean;
  clock: boolean;
  date: boolean;
  hijriDate: boolean;
  carName: boolean;
  carImage: boolean;
  weather: boolean;
  prayerTimes: boolean;
  adhkar: boolean;
  music: boolean;
  maps: boolean;
  connectivity: boolean;
  battery: boolean;
  quickActions: boolean;
}

export interface WidgetSizes {
  speedometer: WidgetSize;
  clock: WidgetSize;
  prayer: WidgetSize;
  music: WidgetSize;
  maps: WidgetSize;
}

export interface DriveDesignConfig {
  id: string;
  schemaVersion: string;
  name: string;
  updatedAt: string;
  language: Language;
  themeId: string;
  accentColor: string;
  secondaryAccent: string;
  backgroundStyle: string;
  wallpaperUrl: string;
  speedometerStyle: SpeedometerStyle;
  clockStyle: ClockStyle;
  clockFormat: '12h' | '24h';
  uiScale: 'compact' | 'normal' | 'large';
  nightMode: boolean;
  splitLayout: 'speed-left' | 'speed-right';
  gpsEnabled: boolean;
  iconShape: IconShape;
  menuLayout: 'dock-bottom' | 'rail-side' | 'grid-minimal';
  splashTitle: string;
  splashSubtitle: string;
  splashEnabled: boolean;
  carSelection: {
    brandId: string;
    brandName: string;
    modelId: string;
    modelName: string;
    year: number;
    trim: string;
    colorHex: string;
    colorName: string;
    bodyType: CarBodyType;
    showRepresentativeImage: boolean;
    representativeImageUrl: string;
  } | null;
  widgets: WidgetVisibility;
  widgetSizes: WidgetSizes;
  apps: AppShortcut[];
  folders: AppFolder[];
  adhkar: AdhkarSettings;
  prayer: PrayerSettings;
  travelDua: TravelDuaSettings;
  rearCamera?: RearCameraSettings;
  customColors?: CustomColorTheme;
  smartPrefs?: SmartPrefs;
  androidPrefs: {
    autoLaunchOnBoot: boolean;
    setAsDefaultLauncher: boolean;
    tvRemoteMode: boolean;
    keepScreenAwake: boolean;
    allowAccEventsWhenSupported: boolean;
    drivingSafetyMode: boolean;
  };
}

export type DhikrCategory =
  | 'morning'
  | 'evening'
  | 'tasbeeh'
  | 'istighfar'
  | 'salawat'
  | 'general'
  | 'home';

export interface DhikrEntry {
  id: string;
  category: DhikrCategory;
  textAr: string;
  textEn: string;
  sourceNote: string;
  sourceNoteEn: string;
  repeatLabel?: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  nameAr: string;
  category: 'luxury' | 'sport' | 'minimal' | 'future';
  inspiredBy: string;
  accentColor: string;
  secondaryAccent: string;
  wallpaperUrl: string;
  backgroundCss: string;
  speedometerStyle: SpeedometerStyle;
  clockStyle: ClockStyle;
  iconShape: IconShape;
  isFree: boolean;
  popularity: number;
  createdAt: string;
  descriptionAr: string;
  descriptionEn: string;
}

export interface CityOption {
  id: string;
  nameAr: string;
  nameEn: string;
  regionAr?: string;
  regionEn?: string;
  countryAr: string;
  countryEn: string;
  latitude: number;
  longitude: number;
  timezoneOffsetHours: number;
  aliases?: string[];
}

export interface HourlyWeatherPoint {
  timeIso: string;
  label: string;
  temperatureC: number;
  rainProbabilityPct: number;
  precipitationMm: number;
  conditionCode: number;
  conditionAr: string;
  conditionEn: string;
  isDay: boolean;
}

export interface DailyWeatherPoint {
  dateIso: string;
  tempMaxC: number;
  tempMinC: number;
  rainProbabilityPct: number;
  precipitationSumMm: number;
  conditionCode: number;
  conditionAr: string;
  conditionEn: string;
}

export interface WeatherAlertInfo {
  level: 'watch' | 'warning';
  titleAr: string;
  titleEn: string;
  detailAr: string;
  detailEn: string;
}

export type RainStatusKind = 'now' | 'expected' | 'none';
export type RainSeverity = 'light' | 'moderate' | 'heavy' | 'storm';

export interface WeatherData {
  temperatureC: number;
  apparentTemperatureC?: number;
  humidityPct: number;
  windKmh: number;
  isDay?: boolean;
  precipitationMm?: number;
  rainMm?: number;
  showersMm?: number;
  conditionCode: number;
  conditionAr: string;
  conditionEn: string;
  rainState: RainStatusKind;
  rainSeverity?: RainSeverity;
  expectedRainTimeIso?: string;
  expectedRainProbabilityPct?: number;
  expectedRainMm?: number;
  weatherAlert?: WeatherAlertInfo | null;
  hourly?: HourlyWeatherPoint[];
  daily?: DailyWeatherPoint[];
  latitude?: number;
  longitude?: number;
  timezone?: string;
  source?: string;
  cityName: string;
  fetchedAt: string;
  isFallback: boolean;
}

export interface ApkRelease {
  id: string;
  version: string;
  releaseDate: string;
  fileSizeLabel: string;
  minAndroid: string;
  apkDownloadUrl: string;
  notesAr: string;
  notesEn: string;
  isBinaryAvailable: boolean;
}

export interface DesignPairingPayload {
  code: string;
  designName: string;
  createdAt: string;
  config: DriveDesignConfig;
}
