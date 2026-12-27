import type {
  RearCameraDisplayMode,
  RearCameraSettings,
  RearCameraSupportStatus,
} from '../types/driveos';

export const UNSUPPORTED_CONTINUOUS_MESSAGE_AR =
  'عذرًا، لا يمكن تشغيل الكاميرا الخلفية بشكل مستمر على سيارتك حاليًا. قد لا تدعم الشاشة استقبال بث الكاميرا خارج وضع الرجوع R.';

export const UNSUPPORTED_CONTINUOUS_MESSAGE_EN =
  'Sorry, continuous rear camera playback is not currently available on your vehicle. Your head unit may not allow video input outside Reverse gear (R).';

export type RearCameraSourceKind =
  | 'oem_factory'
  | 'aftermarket_camera'
  | 'av_in'
  | 'uvc_adapter'
  | 'web_videoinput';

export interface DetectedVideoSource {
  id: string;
  label: string;
  kind: RearCameraSourceKind;
  origin: 'native' | 'web';
  isLikelyRear: boolean;
  supportsContinuous: boolean;
  reverseOnly?: boolean;
  requiresAdapter?: boolean;
}

export interface NativeCameraProbePayload {
  available: boolean;
  /** True if OEM firmware exposes a factory or aftermarket rear camera */
  hasRearCameraHardware?: boolean;
  /** True if the head unit exposes a dedicated AV-in / CVBS / AHD input */
  hasDedicatedAvInput?: boolean;
  /** True if firmware allows reading video continuously outside Reverse (R) */
  supportsContinuousFeed?: boolean;
  /** True if hardware locks the rear camera strictly to Reverse gear (R) */
  reverseOnly?: boolean;
  /** True if an external USB/UVC or CAN/AV capture interface is required */
  requiresExternalAdapter?: boolean;
  /** Package name of factory camera / AV-in app if discovered on Android */
  nativeCameraPackage?: string | null;
  /** Optional human-readable OEM label (e.g., "AV-In Rear", "OEM 360 Cam") */
  nativeCameraAppLabel?: string | null;
  /** Whether Android reports active Reverse gear (R) via CAN/MCU */
  reverseGearActive?: boolean;
  /** Additional native sources exposed via Camera2 / Vendor SDK */
  sources?: DetectedVideoSource[];
  /** Diagnostic note from native Android bridge if available */
  diagnosticNote?: string;
}

/**
 * Optional native bridge interface exposed by compatible DRIVE OS Android head-unit builds
 * on `window.DriveOsNative`. Never assumed present on standard web browsers.
 */
export interface NativeRearCameraBridge {
  getRearCameraCapabilities?: () => NativeCameraProbePayload | string;
  discoverRearCameras?: () => DetectedVideoSource[] | string;
  isReverseGearActive?: () => boolean;
  launchNativeCameraApp?: (packageName?: string) => boolean;
  openCameraSettings?: () => boolean;
}

export interface CameraDeviceEnv {
  platform: 'android' | 'ios' | 'desktop' | 'unknown';
  androidVersion: string | null;
  isWebView: boolean;
  isSecureContext: boolean;
  hasMediaDevicesApi: boolean;
  hasNativeBridge: boolean;
  userAgent: string;
}

export interface WebVideoDeviceInput {
  deviceId: string;
  label: string;
}

export interface CompatibilityScenarioItem {
  id: 'factory_oem' | 'aftermarket' | 'av_in' | 'native_app' | 'adapter';
  labelAr: string;
  labelEn: string;
  state: 'detected' | 'available_via_adapter' | 'reverse_only' | 'not_detected';
  detailAr: string;
  detailEn: string;
}

export interface RearCameraCapabilityReport {
  status: RearCameraSupportStatus;
  statusLabelAr: string;
  statusLabelEn: string;
  headlineAr: string;
  headlineEn: string;
  detailAr: string;
  detailEn: string;
  /** Exact fallback message when continuous playback cannot run */
  fallbackMessageAr: string | null;
  fallbackMessageEn: string | null;
  adapterGuidanceAr: string | null;
  adapterGuidanceEn: string | null;
  canAttemptStream: boolean;
  sources: DetectedVideoSource[];
  nativeCameraPackage: string | null;
  nativeCameraAppLabel: string | null;
  reverseGearActive: boolean;
  env: CameraDeviceEnv;
  matrix: CompatibilityScenarioItem[];
  scannedAt: string;
}

export interface EffectiveRearCameraDisplay {
  shouldMountVideo: boolean;
  effectiveMode: RearCameraDisplayMode;
  reversePriorityActive: boolean;
  showUnsupportedNotice: boolean;
  showDisconnectedNotice: boolean;
  noticeAr: string | null;
  noticeEn: string | null;
}

export const REAR_CAMERA_STATUS_LABELS: Record<
  RearCameraSupportStatus,
  { ar: string; en: string; tone: 'emerald' | 'amber' | 'slate' | 'sky' | 'rose' }
> = {
  supported_active: {
    ar: 'مدعومة وتعمل',
    en: 'Supported & Active',
    tone: 'emerald',
  },
  detected_reverse_only: {
    ar: 'الكاميرا مكتشفة ولكن لا يمكن تشغيلها باستمرار',
    en: 'Camera detected (Reverse R only)',
    tone: 'amber',
  },
  no_video_source: {
    ar: 'لم يتم العثور على مصدر فيديو',
    en: 'No video source detected',
    tone: 'slate',
  },
  needs_adapter: {
    ar: 'تحتاج إلى وحدة أو واجهة متوافقة',
    en: 'Requires compatible adapter',
    tone: 'sky',
  },
  unsupported: {
    ar: 'غير مدعومة على هذه الشاشة',
    en: 'Unsupported on this display',
    tone: 'rose',
  },
};

const REAR_LABEL_PATTERN =
  /rear|back|reverse|backup|tail|av[\s_-]?in|cvbs|ahd|capture|hdmi|usb[\s_-]?video|uvc|خلفية|رجوع|التقاط/i;
const ADAPTER_LABEL_PATTERN = /uvc|usb[\s_-]?video|capture|easycap|av[\s_-]?in|cvbs|ahd|hdmi/i;
const FRONT_LABEL_PATTERN = /front|selfie|facetime|integrated\s*webcam|أمامية/i;

export function detectEnvironmentFromUA(
  userAgent: string,
  isSecureContext: boolean,
  hasMediaDevicesApi: boolean,
  hasNativeBridge: boolean
): CameraDeviceEnv {
  const ua = userAgent || '';
  const androidMatch = ua.match(/Android\s+([0-9]+(?:\.[0-9]+)*)/i);
  const isAndroid = Boolean(androidMatch);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isWebView = /; wv\)|\bVersion\/\d+\.\d+\s+Chrome\//i.test(ua) || hasNativeBridge;

  let platform: CameraDeviceEnv['platform'] = 'unknown';
  if (isAndroid) platform = 'android';
  else if (isIOS) platform = 'ios';
  else if (/Windows|Macintosh|Linux|X11|CrOS/i.test(ua)) platform = 'desktop';

  return {
    platform,
    androidVersion: androidMatch ? androidMatch[1] : null,
    isWebView,
    isSecureContext,
    hasMediaDevicesApi,
    hasNativeBridge,
    userAgent: ua,
  };
}

export function normalizeWebVideoDevices(devices: WebVideoDeviceInput[]): DetectedVideoSource[] {
  return devices.map((device, index) => {
    const rawLabel = (device.label || '').trim();
    const isLikelyAdapter = ADAPTER_LABEL_PATTERN.test(rawLabel);
    const isLikelyRear =
      REAR_LABEL_PATTERN.test(rawLabel) || (!FRONT_LABEL_PATTERN.test(rawLabel) && isLikelyAdapter);
    const kind: RearCameraSourceKind = isLikelyAdapter ? 'uvc_adapter' : 'web_videoinput';

    return {
      id: device.deviceId || `video-${index}`,
      label: rawLabel || `مصدر فيديو ${index + 1}`,
      kind,
      origin: 'web',
      isLikelyRear,
      supportsContinuous: true,
    };
  });
}

export function selectPreferredRearDevice(
  sources: DetectedVideoSource[],
  preferredDeviceId?: string | null
): DetectedVideoSource | null {
  if (sources.length === 0) return null;

  const continuousSources = sources.filter((s) => s.supportsContinuous && !s.reverseOnly);
  if (continuousSources.length === 0) return null;

  if (preferredDeviceId) {
    const exact = continuousSources.find((s) => s.id === preferredDeviceId);
    if (exact) return exact;
  }

  // Prefer native continuous AV-in/OEM rear/aftermarket first, then labeled rear/capture inputs
  const priorityOrder: RearCameraSourceKind[] = [
    'oem_factory',
    'aftermarket_camera',
    'av_in',
    'uvc_adapter',
    'web_videoinput',
  ];

  const sorted = [...continuousSources].sort((a, b) => {
    const rearScoreA = a.isLikelyRear ? 0 : 1;
    const rearScoreB = b.isLikelyRear ? 0 : 1;
    if (rearScoreA !== rearScoreB) return rearScoreA - rearScoreB;
    return priorityOrder.indexOf(a.kind) - priorityOrder.indexOf(b.kind);
  });

  return sorted[0] ?? null;
}

export function parseNativeProbeResult(raw: unknown): NativeCameraProbePayload | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as Partial<NativeCameraProbePayload>;
      if (parsed && typeof parsed === 'object') {
        return {
          available: Boolean(parsed.available),
          hasRearCameraHardware: parsed.hasRearCameraHardware,
          hasDedicatedAvInput: parsed.hasDedicatedAvInput,
          supportsContinuousFeed: parsed.supportsContinuousFeed,
          reverseOnly: parsed.reverseOnly,
          requiresExternalAdapter: parsed.requiresExternalAdapter,
          nativeCameraPackage: parsed.nativeCameraPackage ?? null,
          nativeCameraAppLabel: parsed.nativeCameraAppLabel ?? null,
          reverseGearActive: Boolean(parsed.reverseGearActive),
          sources: Array.isArray(parsed.sources) ? parsed.sources : [],
          diagnosticNote: parsed.diagnosticNote,
        };
      }
      return null;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') {
    const obj = raw as Partial<NativeCameraProbePayload>;
    return {
      available: Boolean(obj.available),
      hasRearCameraHardware: obj.hasRearCameraHardware,
      hasDedicatedAvInput: obj.hasDedicatedAvInput,
      supportsContinuousFeed: obj.supportsContinuousFeed,
      reverseOnly: obj.reverseOnly,
      requiresExternalAdapter: obj.requiresExternalAdapter,
      nativeCameraPackage: obj.nativeCameraPackage ?? null,
      nativeCameraAppLabel: obj.nativeCameraAppLabel ?? null,
      reverseGearActive: Boolean(obj.reverseGearActive),
      sources: Array.isArray(obj.sources) ? obj.sources : [],
      diagnosticNote: obj.diagnosticNote,
    };
  }
  return null;
}

export function classifyRearCameraSupport(params: {
  env: CameraDeviceEnv;
  nativeProbe?: NativeCameraProbePayload | null;
  webVideoDevices: WebVideoDeviceInput[];
  permissionState?: 'unknown' | 'granted' | 'denied';
  streamActive?: boolean;
  streamDisconnected?: boolean;
  scannedAt?: string;
}): RearCameraCapabilityReport {
  const {
    env,
    nativeProbe = null,
    webVideoDevices,
    permissionState = 'unknown',
    streamActive = false,
    streamDisconnected = false,
    scannedAt = new Date().toISOString(),
  } = params;

  const nativeSources = Array.isArray(nativeProbe?.sources) ? nativeProbe.sources : [];
  const webSources = normalizeWebVideoDevices(webVideoDevices);

  // Deduplicate by id while keeping native metadata priority
  const sourceMap = new Map<string, DetectedVideoSource>();
  for (const s of nativeSources) {
    sourceMap.set(s.id, s);
  }
  for (const s of webSources) {
    if (!sourceMap.has(s.id)) sourceMap.set(s.id, s);
  }
  const allSources = Array.from(sourceMap.values());
  const continuousSources = allSources.filter((s) => s.supportsContinuous && !s.reverseOnly);

  const hasNativeContinuous =
    Boolean(nativeProbe?.available) &&
    Boolean(nativeProbe?.supportsContinuousFeed) &&
    !nativeProbe?.reverseOnly;

  const hasReverseOnlySignal =
    Boolean(nativeProbe?.reverseOnly) ||
    (Boolean(nativeProbe?.hasRearCameraHardware) && nativeProbe?.supportsContinuousFeed === false);

  const hasAdapterNeededSignal =
    Boolean(nativeProbe?.requiresExternalAdapter) ||
    (Boolean(nativeProbe?.hasDedicatedAvInput) &&
      nativeProbe?.supportsContinuousFeed === false &&
      continuousSources.length === 0);

  const hasOemSource = allSources.some((s) => s.kind === 'oem_factory');
  const hasAftermarketSource = allSources.some((s) => s.kind === 'aftermarket_camera');
  const hasAvInSource =
    Boolean(nativeProbe?.hasDedicatedAvInput) || allSources.some((s) => s.kind === 'av_in');
  const hasUvcSource = allSources.some((s) => s.kind === 'uvc_adapter');

  let status: RearCameraSupportStatus;
  let headlineAr: string;
  let headlineEn: string;
  let detailAr: string;
  let detailEn: string;
  let adapterGuidanceAr: string | null = null;
  let adapterGuidanceEn: string | null = null;
  let canAttemptStream = false;

  // 1) Completely missing APIs & native bridge in an unsupported context (e.g., insecure HTTP WebView)
  if (!env.hasMediaDevicesApi && !nativeProbe?.available) {
    status = 'unsupported';
    headlineAr = 'هذه الشاشة لا تتيح واجهة استقبال بث فيديو للتطبيق';
    headlineEn = 'This display does not expose a video input API to DRIVE OS';
    detailAr = env.isSecureContext
      ? 'لم يوفّر المتصفح أو نظام الشاشة واجهة كاميرا أو تكامل مصنع (DriveOsNative) لاستقبال بث فيديو خارج وضع الرجوع.'
      : 'الاتصال الحالي غير آمن (HTTP)، لذلك تمنع المتصفحات وشاشات Android الوصول إلى الكاميرا. يلزم HTTPS أو تكامل أصلي داخل نظام الشاشة.';
    detailEn = env.isSecureContext
      ? 'Neither MediaDevices nor an OEM DriveOsNative bridge is exposed on this system.'
      : 'Insecure HTTP context blocks camera APIs. HTTPS or a native head-unit bridge is required.';
    adapterGuidanceAr =
      'إذا كانت الشاشة تدعم منفذ USB وتسمح بنظام Android، يمكن التحقق من استخدام وحدة التقاط فيديو UVC متوافقة أو تطبيق الشركة المصنّعة الأصلي.';
    adapterGuidanceEn =
      'If your Android unit supports USB host mode, a UVC video capture adapter or the OEM camera app may be required.';
  }
  // 2) Reverse-only OEM camera detected (no continuous stream allowed outside gear R)
  else if (hasReverseOnlySignal && continuousSources.length === 0) {
    status = 'detected_reverse_only';
    headlineAr = 'الكاميرا الخلفية مكتشفة لكنها محصورة في وضع الرجوع (R)';
    headlineEn = 'Rear camera hardware detected, locked to Reverse gear (R)';
    detailAr =
      'تستقبل الشاشة إشارة الكاميرا عبر دائرة الرجوع المباشرة (MCU/CAN) ولا تسمح للتطبيقات بقراءة البث أثناء القيادة الأمامية حفاظًا على القيود الأصلية للنظام.';
    detailEn =
      'The head unit routes the rear camera strictly through the MCU/CAN reverse circuit and blocks continuous app capture.';
    adapterGuidanceAr =
      'لا يتجاوز DRIVE OS قيود الشركة المصنّعة. لتشغيل بث مستمر خارج وضع الرجوع (R)، تحتاج إلى مدخل فيديو AV-In مستقل أو محول التقاط USB/UVC متوافق مع الشاشة.';
    adapterGuidanceEn =
      'DRIVE OS respects OEM limits. Continuous viewing outside gear R requires an independent AV-In port or a compatible USB/UVC capture adapter.';
  }
  // 3) Dedicated adapter explicitly required
  else if (hasAdapterNeededSignal && continuousSources.length === 0) {
    status = 'needs_adapter';
    headlineAr = 'تحتاج إلى وحدة أو واجهة التقاط فيديو متوافقة';
    headlineEn = 'A compatible external video capture adapter is required';
    detailAr =
      'تتوفر مؤشرات لإدخال فيديو أو كاميرا خارجية لكنها لا تظهر كبث رقمي قابل للقراءة المباشرة داخل DRIVE OS حاليًا.';
    detailEn =
      'Analog or external camera wiring may exist, but no digital video stream is currently exposed to DRIVE OS.';
    adapterGuidanceAr =
      'يمكن ربط الكاميرا عبر واجهة التقاط USB UVC متوافقة مع Android Camera/MediaDevices (مثل محول CVBS/AHD إلى USB) ثم الضغط على «إعادة فحص الكاميرا».';
    adapterGuidanceEn =
      'Connect the camera via an Android-compatible USB UVC capture adapter (CVBS/AHD-to-USB) and press Rescan.';
  }
  // 4) Real continuous source is present (either native continuous OR web videoinput devices)
  else if (hasNativeContinuous || continuousSources.length > 0) {
    if (permissionState === 'denied') {
      status = 'unsupported';
      headlineAr = 'تم رفض إذن الوصول إلى مصدر الكاميرا';
      headlineEn = 'Camera permission was denied';
      detailAr =
        'تم اكتشاف واجهة كاميرا، لكن المتصفح أو النظام رفض منح الإذن. اسمح بإذن الكاميرا من إعدادات الشاشة أو المتصفح ثم أعد الفحص.';
      detailEn = 'A camera interface exists, but access permission was denied by the browser or OS.';
      canAttemptStream = false;
    } else if (streamDisconnected) {
      status = 'no_video_source';
      headlineAr = 'انقطع بث الكاميرا أثناء التشغيل';
      headlineEn = 'Camera feed disconnected during playback';
      detailAr =
        'تم فقدان الاتصال بمصدر الفيديو الحالي. تحقق من الكابل أو وحدة الالتقاط أو أعد فحص الكاميرا للمحاولة من جديد.';
      detailEn =
        'The active video track ended unexpectedly. Check wiring or capture hardware, then rescan.';
      canAttemptStream = true;
    } else {
      status = 'supported_active';
      headlineAr = streamActive
        ? 'الكاميرا الخلفية متصلة وتبث بشكل مستمر'
        : 'تم اكتشاف مصدر فيديو متوافق وجاهز للتشغيل المستمر';
      headlineEn = streamActive
        ? 'Continuous camera stream is live'
        : 'Compatible video input detected and ready';
      detailAr = hasNativeContinuous
        ? 'تم اكتشاف تكامل مباشر مع واجهة الكاميرا/AV-In الخاصة بالشاشة. تبقى الأولوية دائمًا لكاميرا الرجوع الأصلية عند تفعيل وضع (R).'
        : 'تم اكتشاف مدخل فيديو حقيقي عبر واجهة النظام القياسية (MediaDevices). يمكنك اختيار المصدر المناسب وبدء العرض المباشر.';
      detailEn = hasNativeContinuous
        ? 'Direct head-unit camera/AV-In integration detected. Factory Reverse gear (R) always retains priority.'
        : 'Real standard video input detected via MediaDevices. Select your source to start live viewing.';
      canAttemptStream = true;
    }
  }
  // 5) MediaDevices exists, but zero video sources were found
  else {
    status = 'no_video_source';
    headlineAr = 'لم يتم العثور على مصدر فيديو متصل حاليًا';
    headlineEn = 'No video input source detected';
    detailAr =
      'لم يبلّغ النظام عن أي كاميرا خلفية أو مدخل AV-In أو وحدة التقاط فيديو متصلة في الوقت الحالي.';
    detailEn =
      'The browser/OS reported zero connected camera devices, AV-In ports, or capture adapters.';
    adapterGuidanceAr =
      'في شاشات Android التي لا تكشف الكاميرا الخلفية للتطبيقات، يلزم استخدام محول التقاط USB/UVC متوافق أو التحقق من إعدادات الشركة المصنّعة للشاشة.';
    adapterGuidanceEn =
      'On Android head units that hide the rear camera from apps, a compatible USB/UVC capture adapter or OEM SDK integration is required.';
    canAttemptStream = false;
  }

  const showFallback = status !== 'supported_active';
  const labels = REAR_CAMERA_STATUS_LABELS[status];

  const matrix: CompatibilityScenarioItem[] = [
    {
      id: 'factory_oem',
      labelAr: 'كاميرا المصنع الأصلية (OEM)',
      labelEn: 'Factory OEM Rear Camera',
      state: hasOemSource
        ? nativeProbe?.reverseOnly
          ? 'reverse_only'
          : 'detected'
        : hasReverseOnlySignal
          ? 'reverse_only'
          : 'not_detected',
      detailAr: hasOemSource
        ? nativeProbe?.reverseOnly
          ? 'مكتشفة لكنها مقيدة بوضع الرجوع (R) فقط من النظام.'
          : 'تم اكتشاف بث أصلي متاح عبر جسر الشاشة.'
        : 'غير مكشوفة للتطبيقات من قِبل الشركة المصنّعة للشاشة.',
      detailEn: hasOemSource
        ? nativeProbe?.reverseOnly
          ? 'Detected, locked to Reverse gear (R) only.'
          : 'Native stream exposed via head-unit bridge.'
        : 'Not exposed to third-party apps by OEM firmware.',
    },
    {
      id: 'aftermarket',
      labelAr: 'كاميرا خلفية إضافية (Aftermarket)',
      labelEn: 'Aftermarket Rear Camera',
      state: hasAftermarketSource
        ? 'detected'
        : continuousSources.some((s) => s.kind === 'web_videoinput')
          ? 'detected'
          : 'not_detected',
      detailAr:
        hasAftermarketSource || continuousSources.some((s) => s.kind === 'web_videoinput')
          ? 'تم اكتشاف مدخل فيديو قياسي قد يرتبط بكاميرا خارجية.'
          : 'لم يتم العثور على مصدر فيديو إضافي مكشوف للنظام.',
      detailEn:
        hasAftermarketSource || continuousSources.some((s) => s.kind === 'web_videoinput')
          ? 'Standard video input detected that may correspond to an external camera.'
          : 'No exposed aftermarket video source detected.',
    },
    {
      id: 'av_in',
      labelAr: 'مدخل الفيديو المستقل (AV-In / CVBS / AHD)',
      labelEn: 'Independent AV-In / CVBS / AHD',
      state: hasAvInSource
        ? nativeProbe?.supportsContinuousFeed
          ? 'detected'
          : 'reverse_only'
        : 'not_detected',
      detailAr: hasAvInSource
        ? nativeProbe?.supportsContinuousFeed
          ? 'مدخل AV-In متاح ويدعم القراءة المستمرة.'
          : 'تم اكتشاف مدخل AV-In لكنه لا يسمح بالبث المستمر خارج وضع (R).'
        : 'لا يبلّغ النظام عن مدخل AV-In مستقل متاح للتطبيق.',
      detailEn: hasAvInSource
        ? nativeProbe?.supportsContinuousFeed
          ? 'Independent AV-In input supports continuous viewing.'
          : 'AV-In detected but restricted from continuous viewing.'
        : 'No independent AV-In input reported by the system.',
    },
    {
      id: 'native_app',
      labelAr: 'تطبيق الكاميرا الأصلي للشاشة',
      labelEn: 'Native Head-Unit Camera App',
      state: nativeProbe?.nativeCameraPackage ? 'detected' : 'not_detected',
      detailAr: nativeProbe?.nativeCameraPackage
        ? `تم اكتشاف التطبيق: ${nativeProbe.nativeCameraAppLabel || nativeProbe.nativeCameraPackage}`
        : 'لم يتم اكتشاف حزمة تطبيق كاميرا أصلية عبر الجسر.',
      detailEn: nativeProbe?.nativeCameraPackage
        ? `Detected app: ${nativeProbe.nativeCameraAppLabel || nativeProbe.nativeCameraPackage}`
        : 'No OEM camera app package discovered via bridge.',
    },
    {
      id: 'adapter',
      labelAr: 'وحدة التقاط فيديو متوافقة (USB UVC)',
      labelEn: 'USB UVC Capture Adapter',
      state: hasUvcSource ? 'detected' : 'available_via_adapter',
      detailAr: hasUvcSource
        ? 'تم اكتشاف محول التقاط فيديو متصل وجاهز للتجربة.'
        : 'خيار بديل عند عدم دعم الشاشة للبث المباشر (يُشترى بشكل منفصل ويجب دعمه في Android).',
      detailEn: hasUvcSource
        ? 'Connected video capture adapter detected.'
        : 'Optional hardware path if the head unit lacks app-level video input.',
    },
  ];

  return {
    status,
    statusLabelAr: labels.ar,
    statusLabelEn: labels.en,
    headlineAr,
    headlineEn,
    detailAr,
    detailEn,
    fallbackMessageAr: showFallback ? UNSUPPORTED_CONTINUOUS_MESSAGE_AR : null,
    fallbackMessageEn: showFallback ? UNSUPPORTED_CONTINUOUS_MESSAGE_EN : null,
    adapterGuidanceAr,
    adapterGuidanceEn,
    canAttemptStream,
    sources: allSources,
    nativeCameraPackage: nativeProbe?.nativeCameraPackage ?? null,
    nativeCameraAppLabel: nativeProbe?.nativeCameraAppLabel ?? null,
    reverseGearActive: Boolean(nativeProbe?.reverseGearActive),
    env,
    matrix,
    scannedAt,
  };
}

/**
 * Resolves what the UI should actually render while enforcing:
 * 1. Reverse gear (R) safety priority (always yields immediately)
 * 2. Zero fake video when unsupported or disconnected
 */
export function resolveEffectiveDisplayState(params: {
  settings: RearCameraSettings;
  supportStatus: RearCameraSupportStatus;
  reverseGearActive: boolean;
  streamActive: boolean;
  streamDisconnected: boolean;
}): EffectiveRearCameraDisplay {
  const { settings, supportStatus, reverseGearActive, streamActive, streamDisconnected } = params;

  // User explicitly hid the overlay
  if (settings.displayMode === 'hidden') {
    return {
      shouldMountVideo: false,
      effectiveMode: 'hidden',
      reversePriorityActive: false,
      showUnsupportedNotice: false,
      showDisconnectedNotice: false,
      noticeAr: null,
      noticeEn: null,
    };
  }

  // SAFETY PRIORITY: Reverse gear (R) immediately yields to the factory camera
  if (settings.respectReverseGear && reverseGearActive) {
    return {
      shouldMountVideo: false,
      effectiveMode: settings.displayMode,
      reversePriorityActive: true,
      showUnsupportedNotice: false,
      showDisconnectedNotice: false,
      noticeAr: 'تم إعطاء الأولوية الفورية لكاميرا الرجوع الأصلية (وضع R).',
      noticeEn: 'Immediate priority yielded to factory Reverse camera (Gear R).',
    };
  }

  // Runtime disconnect state (never freeze or display a fake frame)
  if (streamDisconnected && supportStatus !== 'supported_active') {
    return {
      shouldMountVideo: false,
      effectiveMode: settings.displayMode,
      reversePriorityActive: false,
      showUnsupportedNotice: false,
      showDisconnectedNotice: true,
      noticeAr: 'انقطع اتصال الكاميرا الخلفية. تحقق من التوصيل أو أعد الفحص.',
      noticeEn: 'Rear camera disconnected. Check wiring or rescan.',
    };
  }

  // Unsupported / reverse-only / needs adapter / no source
  if (supportStatus !== 'supported_active') {
    return {
      shouldMountVideo: false,
      effectiveMode: settings.displayMode,
      reversePriorityActive: false,
      showUnsupportedNotice: true,
      showDisconnectedNotice: false,
      noticeAr: UNSUPPORTED_CONTINUOUS_MESSAGE_AR,
      noticeEn: UNSUPPORTED_CONTINUOUS_MESSAGE_EN,
    };
  }

  // Active supported hardware
  return {
    shouldMountVideo: streamActive,
    effectiveMode: settings.displayMode,
    reversePriorityActive: false,
    showUnsupportedNotice: false,
    showDisconnectedNotice: streamDisconnected && !streamActive,
    noticeAr:
      streamDisconnected && !streamActive
        ? 'انقطع اتصال الكاميرا الخلفية. اضغط لإعادة الاتصال.'
        : null,
    noticeEn:
      streamDisconnected && !streamActive
        ? 'Rear camera disconnected. Tap to reconnect.'
        : null,
  };
}

/**
 * Safely hydrates persisted rear camera settings on app restart.
 * Ensures invalid/missing values fall back cleanly without crashing DRIVE OS.
 */
export function hydrateRearCameraSettings(
  saved: Partial<RearCameraSettings> | null | undefined,
  defaults: RearCameraSettings
): RearCameraSettings {
  if (!saved || typeof saved !== 'object') {
    return { ...defaults };
  }

  const validModes: RearCameraDisplayMode[] = ['hidden', 'mini', 'fullscreen'];
  const displayMode = validModes.includes(saved.displayMode as RearCameraDisplayMode)
    ? (saved.displayMode as RearCameraDisplayMode)
    : defaults.displayMode;

  return {
    enabled: typeof saved.enabled === 'boolean' ? saved.enabled : defaults.enabled,
    autoStart: typeof saved.autoStart === 'boolean' ? saved.autoStart : defaults.autoStart,
    continuousMode:
      typeof saved.continuousMode === 'boolean' ? saved.continuousMode : defaults.continuousMode,
    displayMode,
    selectedDeviceId:
      typeof saved.selectedDeviceId === 'string' && saved.selectedDeviceId.trim()
        ? saved.selectedDeviceId
        : null,
    mirrorHorizontal:
      typeof saved.mirrorHorizontal === 'boolean'
        ? saved.mirrorHorizontal
        : defaults.mirrorHorizontal,
    showGuideLines:
      typeof saved.showGuideLines === 'boolean' ? saved.showGuideLines : defaults.showGuideLines,
    respectReverseGear:
      typeof saved.respectReverseGear === 'boolean'
        ? saved.respectReverseGear
        : defaults.respectReverseGear,
  };
}
