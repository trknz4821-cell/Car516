import { z } from 'zod';
import { DriveDesignConfig } from '../types/driveos';

const appShortcutSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(60),
  nameAr: z.string().min(1).max(60),
  packageName: z.string().min(1).max(160),
  webUrl: z.string().max(300).optional(),
  iconKey: z.enum([
    'youtube',
    'maps',
    'spotify',
    'settings',
    'chrome',
    'music',
    'phone',
    'waze',
    'quran',
    'calendar',
    'radio',
    'messages',
  ]),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  favorite: z.boolean(),
  folderId: z.string().max(64).nullable().optional(),
  visible: z.boolean(),
  isSystemShortcut: z.boolean().optional(),
});

export const driveDesignConfigSchema = z.object({
  id: z.string().min(1).max(80),
  schemaVersion: z.string().min(1).max(16),
  name: z.string().min(1).max(80),
  updatedAt: z.string().min(1).max(40),
  language: z.enum(['ar', 'en']),
  themeId: z.string().min(1).max(64),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryAccent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  backgroundStyle: z.string().max(80),
  wallpaperUrl: z.string().max(400),
  speedometerStyle: z.enum(['radial', 'digital', 'sport', 'futuristic', 'luxury']),
  clockStyle: z.enum(['minimal', 'split', 'digital-bold', 'editorial']),
  iconShape: z.enum(['squircle', 'circle', 'sharp']),
  menuLayout: z.enum(['dock-bottom', 'rail-side', 'grid-minimal']),
  splashTitle: z.string().max(60),
  splashSubtitle: z.string().max(120),
  splashEnabled: z.boolean(),
  carSelection: z
    .object({
      brandId: z.string().min(1).max(64),
      brandName: z.string().min(1).max(80),
      modelId: z.string().min(1).max(64),
      modelName: z.string().min(1).max(80),
      year: z.number().int().min(1980).max(2035),
      trim: z.string().max(80),
      colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      colorName: z.string().max(60),
      bodyType: z.enum(['sedan', 'suv', 'coupe', 'hatchback', 'truck', 'electric']),
      showRepresentativeImage: z.boolean(),
      representativeImageUrl: z.string().max(400),
    })
    .nullable(),
  widgets: z.object({
    speedometer: z.boolean(),
    clock: z.boolean(),
    date: z.boolean(),
    hijriDate: z.boolean(),
    carName: z.boolean(),
    carImage: z.boolean(),
    weather: z.boolean(),
    prayerTimes: z.boolean(),
    adhkar: z.boolean(),
    music: z.boolean(),
    maps: z.boolean(),
    connectivity: z.boolean(),
    battery: z.boolean(),
    quickActions: z.boolean(),
  }),
  widgetSizes: z.object({
    speedometer: z.enum(['sm', 'md', 'lg']),
    clock: z.enum(['sm', 'md', 'lg']),
    prayer: z.enum(['sm', 'md', 'lg']),
    music: z.enum(['sm', 'md', 'lg']),
    maps: z.enum(['sm', 'md', 'lg']),
  }),
  apps: z.array(appShortcutSchema).max(32),
  folders: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        nameAr: z.string().min(1).max(40),
        nameEn: z.string().min(1).max(40),
      }),
    )
    .max(12),
  adhkar: z.object({
    enabled: z.boolean(),
    intervalSeconds: z.number().int().min(5).max(300),
    fontSize: z.enum(['sm', 'md', 'lg', 'xl']),
    textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    position: z.enum(['top', 'bottom', 'center', 'side']),
    bgStyle: z.enum(['glass', 'solid', 'transparent', 'gradient']),
    displayCount: z.union([z.literal(1), z.literal(2)]),
    orderMode: z.enum(['shuffle', 'sequential']),
    categoryFilter: z.enum([
      'all',
      'morning',
      'evening',
      'tasbeeh',
      'istighfar',
      'salawat',
      'general',
      'home',
    ]),
  }),
  prayer: z.object({
    enabled: z.boolean(),
    method: z.enum(['umm_al_qura', 'mwl', 'egyptian', 'karachi', 'isna', 'gulf']),
    asrSchool: z.enum(['shafi', 'hanafi']),
    displayStyle: z.enum(['bar', 'card', 'compact']),
    fontSize: z.enum(['sm', 'md', 'lg']),
    useGps: z.boolean(),
    cityId: z.string().max(64),
    manualCityName: z.string().max(80),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    timezoneOffsetHours: z.number().min(-12).max(14),
    offsets: z.object({
      fajr: z.number().int().min(-60).max(60),
      sunrise: z.number().int().min(-60).max(60),
      dhuhr: z.number().int().min(-60).max(60),
      asr: z.number().int().min(-60).max(60),
      maghrib: z.number().int().min(-60).max(60),
      isha: z.number().int().min(-60).max(60),
    }),
  }),
  travelDua: z.object({
    enabled: z.boolean(),
    showButtonOnHome: z.boolean(),
    autoReadAloud: z.boolean(),
  }),
  androidPrefs: z.object({
    autoLaunchOnBoot: z.boolean(),
    setAsDefaultLauncher: z.boolean(),
    tvRemoteMode: z.boolean(),
    keepScreenAwake: z.boolean(),
    allowAccEventsWhenSupported: z.boolean(),
    drivingSafetyMode: z.boolean(),
  }),
});

export function serializeDesignConfig(config: DriveDesignConfig): string {
  return JSON.stringify(config, null, 2);
}

export function parseDesignConfigJson(
  raw: string,
): { ok: true; data: DriveDesignConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw);
    const result = driveDesignConfigSchema.safeParse(parsed);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      return {
        ok: false,
        error: `ملف الإعدادات غير صالح (${firstIssue?.path.join('.') || 'root'}: ${firstIssue?.message || 'invalid'})`,
      };
    }
    return { ok: true, data: result.data as DriveDesignConfig };
  } catch {
    return { ok: false, error: 'تعذر قراءة ملف JSON. تأكد من سلامة التنسيق.' };
  }
}

export function generatePairingCode(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const positive = Math.abs(hash) % 900000 + 100000;
  return `DRV-${String(positive)}`;
}
