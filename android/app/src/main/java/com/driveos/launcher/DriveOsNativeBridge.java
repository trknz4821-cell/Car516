package com.driveos.launcher;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.StatFs;
import android.provider.Settings;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.util.List;

/**
 * Full JavaScript <-> Android bridge matching every method called by DRIVE OS web source:
 *  - Persistent SharedPreferences storage
 *  - Native MediaPlayer audio playback with AudioFocus (Quran, Adhkar, Travel Dua, MP3)
 *  - Real GPS LocationManager updates
 *  - Installed car apps launcher & settings intents
 *  - Storage telemetry (internal + SD/USB)
 *  - Honest FM radio & rear camera capability probes
 */
public class DriveOsNativeBridge {
    static final String PREFS_NAME = "driveos_prefs_v1";
    static final String KEY_AUTO_LAUNCH_BOOT = "auto_launch_on_boot";
    static final String KEY_KEEP_AWAKE = "keep_screen_awake";

    private static final String[] KNOWN_FM_PACKAGES = new String[] {
            "com.android.fmradio",
            "com.caf.fmradio",
            "com.mediatek.fmradio",
            "com.sec.android.app.fm",
            "com.xiaomi.fm",
            "com.microntek.radio",
            "com.ts.main.radio",
            "com.tw.radio"
    };

    private final MainActivity activity;
    private final WebView webView;
    private final SharedPreferences prefs;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final AudioManager audioManager;

    private MediaPlayer mediaPlayer;
    private AudioFocusRequest audioFocusRequest;
    private String audioState = "idle";
    private String currentAudioTitle = "";
    private String currentAudioSubtitle = "";
    private String currentAudioUrl = "";
    private float currentVolume = 1.0f;
    private int pendingSeekMs = 0;

    private LocationManager locationManager;
    private LocationListener locationListener;
    private Location lastFreshLocation;
    private boolean locationRunning = false;

    private final Runnable progressTicker = new Runnable() {
        @Override
        public void run() {
            if (mediaPlayer != null && "playing".equals(audioState)) {
                pushAudioState();
                mainHandler.postDelayed(this, 500);
            }
        }
    };

    private final AudioManager.OnAudioFocusChangeListener focusListener = focusChange -> {
        if (focusChange == AudioManager.AUDIOFOCUS_LOSS
                || focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
            pauseAudio();
        } else if (focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK && mediaPlayer != null) {
            try {
                mediaPlayer.setVolume(currentVolume * 0.25f, currentVolume * 0.25f);
            } catch (Exception ignored) {
            }
        } else if (focusChange == AudioManager.AUDIOFOCUS_GAIN && mediaPlayer != null) {
            try {
                mediaPlayer.setVolume(currentVolume, currentVolume);
            } catch (Exception ignored) {
            }
        }
    };

    public DriveOsNativeBridge(MainActivity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
        this.prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        this.audioManager = (AudioManager) activity.getSystemService(Context.AUDIO_SERVICE);
        this.locationManager = (LocationManager) activity.getSystemService(Context.LOCATION_SERVICE);
    }

    // ==================== PERSISTENT STORAGE ====================

    @JavascriptInterface
    public void savePersistentValue(String key, String value) {
        if (key == null) return;
        prefs.edit().putString("kv_" + key, value == null ? "" : value).apply();
    }

    @JavascriptInterface
    public String loadPersistentValue(String key) {
        if (key == null) return null;
        return prefs.getString("kv_" + key, null);
    }

    @JavascriptInterface
    public void removePersistentValue(String key) {
        if (key == null) return;
        prefs.edit().remove("kv_" + key).apply();
    }

    // ==================== NATIVE AUDIO ENGINE ====================

    @JavascriptInterface
    public boolean playAudio(String url, String title, String subtitle, int startMs) {
        if (url == null || url.trim().isEmpty()) return false;
        mainHandler.post(() -> startNativePlayback(url.trim(), title, subtitle, Math.max(0, startMs)));
        return true;
    }

    private void startNativePlayback(String url, String title, String subtitle, int startMs) {
        releasePlayer();
        currentAudioUrl = url;
        currentAudioTitle = title == null ? "" : title;
        currentAudioSubtitle = subtitle == null ? "" : subtitle;
        pendingSeekMs = startMs;
        audioState = "loading";
        pushAudioState();

        if (!requestAudioFocus()) {
            audioState = "error";
            pushAudioState("تعذر الحصول على أولوية الصوت من نظام السيارة.");
            return;
        }

        try {
            MediaPlayer mp = new MediaPlayer();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                mp.setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build());
            } else {
                mp.setAudioStreamType(AudioManager.STREAM_MUSIC);
            }
            mp.setVolume(currentVolume, currentVolume);
            mp.setDataSource(activity, Uri.parse(url));
            mp.setOnPreparedListener(player -> {
                if (pendingSeekMs > 0 && pendingSeekMs < Math.max(0, player.getDuration() - 1000)) {
                    try {
                        player.seekTo(pendingSeekMs);
                    } catch (Exception ignored) {
                    }
                }
                pendingSeekMs = 0;
                player.start();
                audioState = "playing";
                pushAudioState();
                mainHandler.removeCallbacks(progressTicker);
                mainHandler.postDelayed(progressTicker, 500);
            });
            mp.setOnCompletionListener(player -> {
                audioState = "ended";
                pushAudioState();
                mainHandler.removeCallbacks(progressTicker);
            });
            mp.setOnErrorListener((player, what, extra) -> {
                audioState = "error";
                pushAudioState("تعذر تشغيل ملف الصوت على النظام (رمز " + what + "/" + extra + ").");
                mainHandler.removeCallbacks(progressTicker);
                return true;
            });
            mediaPlayer = mp;
            mp.prepareAsync();
        } catch (Exception e) {
            audioState = "error";
            pushAudioState("فشل بدء مشغل الصوت الأصلي.");
        }
    }

    @JavascriptInterface
    public boolean pauseAudio() {
        mainHandler.post(() -> {
            if (mediaPlayer != null && mediaPlayer.isPlaying()) {
                try {
                    mediaPlayer.pause();
                    audioState = "paused";
                    mainHandler.removeCallbacks(progressTicker);
                    pushAudioState();
                } catch (Exception ignored) {
                }
            }
        });
        return true;
    }

    @JavascriptInterface
    public boolean resumeAudio() {
        mainHandler.post(() -> {
            if (mediaPlayer != null && requestAudioFocus()) {
                try {
                    mediaPlayer.start();
                    audioState = "playing";
                    pushAudioState();
                    mainHandler.removeCallbacks(progressTicker);
                    mainHandler.postDelayed(progressTicker, 500);
                } catch (Exception ignored) {
                }
            }
        });
        return true;
    }

    @JavascriptInterface
    public boolean stopAudio() {
        mainHandler.post(() -> {
            releasePlayer();
            audioState = "idle";
            pushAudioState();
        });
        return true;
    }

    @JavascriptInterface
    public boolean seekAudio(int positionMs) {
        mainHandler.post(() -> {
            if (mediaPlayer != null) {
                try {
                    mediaPlayer.seekTo(Math.max(0, positionMs));
                    pushAudioState();
                } catch (Exception ignored) {
                }
            }
        });
        return true;
    }

    @JavascriptInterface
    public boolean setAudioVolume(double volume) {
        float clamped = (float) Math.max(0.0, Math.min(1.0, volume));
        currentVolume = clamped;
        mainHandler.post(() -> {
            if (mediaPlayer != null) {
                try {
                    mediaPlayer.setVolume(clamped, clamped);
                } catch (Exception ignored) {
                }
            }
        });
        return true;
    }

    @JavascriptInterface
    public String getAudioState() {
        return buildAudioStateJson(null);
    }

    private boolean requestAudioFocus() {
        if (audioManager == null) return true;
        int res;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (audioFocusRequest == null) {
                audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                        .setAudioAttributes(new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_MEDIA)
                                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                                .build())
                        .setOnAudioFocusChangeListener(focusListener)
                        .build();
            }
            res = audioManager.requestAudioFocus(audioFocusRequest);
        } else {
            res = audioManager.requestAudioFocus(
                    focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
        }
        return res == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }

    private void abandonAudioFocus() {
        if (audioManager == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
            audioManager.abandonAudioFocusRequest(audioFocusRequest);
        } else {
            audioManager.abandonAudioFocus(focusListener);
        }
    }

    private String buildAudioStateJson(String errorMessage) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("state", audioState);
            obj.put("url", currentAudioUrl);
            obj.put("title", currentAudioTitle);
            obj.put("subtitle", currentAudioSubtitle);
            int cur = 0;
            int dur = 0;
            if (mediaPlayer != null) {
                try {
                    cur = mediaPlayer.getCurrentPosition();
                    dur = Math.max(0, mediaPlayer.getDuration());
                } catch (Exception ignored) {
                }
            }
            obj.put("positionMs", cur);
            obj.put("durationMs", dur);
            if (errorMessage != null) obj.put("error", errorMessage);
            return obj.toString();
        } catch (Exception e) {
            return "{\"state\":\"idle\"}";
        }
    }

    private void pushAudioState() {
        pushAudioState(null);
    }

    private void pushAudioState(String errorMessage) {
        final String payload = buildAudioStateJson(errorMessage);
        evalJs("window.__onDriveOsNativeAudioState && window.__onDriveOsNativeAudioState(" + JSONObject.quote(payload) + ");");
    }

    private void releasePlayer() {
        mainHandler.removeCallbacks(progressTicker);
        if (mediaPlayer != null) {
            try {
                mediaPlayer.stop();
            } catch (Exception ignored) {
            }
            try {
                mediaPlayer.release();
            } catch (Exception ignored) {
            }
            mediaPlayer = null;
        }
        abandonAudioFocus();
    }

    // ==================== GPS / LOCATION ====================

    @JavascriptInterface
    public boolean isLocationEnabled() {
        if (locationManager == null) return false;
        try {
            return locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)
                    || locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
        } catch (Exception e) {
            return false;
        }
    }

    @JavascriptInterface
    public boolean hasLocationPermission() {
        return ContextCompat.checkSelfPermission(activity, Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED
                || ContextCompat.checkSelfPermission(activity, Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public void requestLocationPermission() {
        mainHandler.post(activity::requestRuntimeLocationPermission);
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public boolean startNativeLocation() {
        if (!hasLocationPermission() || locationManager == null) {
            pushLocationStatus("denied", "permission_required");
            return false;
        }
        if (!isLocationEnabled()) {
            pushLocationStatus("disabled", "provider_disabled");
            return false;
        }
        mainHandler.post(() -> {
            if (locationRunning) return;
            locationListener = new LocationListener() {
                @Override
                public void onLocationChanged(Location loc) {
                    lastFreshLocation = loc;
                    pushLocationFix(loc);
                }

                @Override
                public void onStatusChanged(String provider, int status, Bundle extras) {
                }

                @Override
                public void onProviderEnabled(String provider) {
                    pushLocationStatus("searching", provider);
                }

                @Override
                public void onProviderDisabled(String provider) {
                    if (!isLocationEnabled()) pushLocationStatus("disabled", provider);
                }
            };
            try {
                if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                    locationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 1.0f, locationListener, Looper.getMainLooper());
                }
                if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                    locationManager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 3000L, 5.0f, locationListener, Looper.getMainLooper());
                }
                locationRunning = true;
                pushLocationStatus("searching", "native_location_started");
                Location last = locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER);
                if (last == null) last = locationManager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
                if (last != null) {
                    lastFreshLocation = last;
                    pushLocationFix(last);
                }
            } catch (Exception e) {
                pushLocationStatus("error", e.getMessage());
            }
        });
        return true;
    }

    @JavascriptInterface
    public void stopNativeLocation() {
        mainHandler.post(() -> {
            if (locationManager != null && locationListener != null) {
                try {
                    locationManager.removeUpdates(locationListener);
                } catch (Exception ignored) {
                }
            }
            locationRunning = false;
        });
    }

    @JavascriptInterface
    public String getLastFreshLocation() {
        if (lastFreshLocation == null) return "";
        return formatLocationJson(lastFreshLocation);
    }

    private String formatLocationJson(Location loc) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("lat", loc.getLatitude());
            obj.put("lon", loc.getLongitude());
            obj.put("accuracy", loc.hasAccuracy() ? loc.getAccuracy() : 999);
            obj.put("speed", loc.hasSpeed() ? loc.getSpeed() : 0);
            obj.put("heading", loc.hasBearing() ? loc.getBearing() : 0);
            obj.put("timestamp", loc.getTime());
            obj.put("provider", loc.getProvider() == null ? "gps" : loc.getProvider());
            return obj.toString();
        } catch (Exception e) {
            return "";
        }
    }

    private void pushLocationFix(Location loc) {
        String payload = formatLocationJson(loc);
        evalJs("window.__onDriveOsNativeLocation && window.__onDriveOsNativeLocation(" + JSONObject.quote(payload) + ");");
    }

    private void pushLocationStatus(String status, String reason) {
        evalJs("window.__onDriveOsNativeLocationStatus && window.__onDriveOsNativeLocationStatus("
                + JSONObject.quote(status) + "," + JSONObject.quote(reason == null ? "" : reason) + ");");
    }

    @JavascriptInterface
    public void openLocationSettings() {
        mainHandler.post(() -> safeStartIntent(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)));
    }

    @JavascriptInterface
    public void openAppSettings() {
        mainHandler.post(() -> {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + activity.getPackageName()));
            safeStartIntent(intent);
        });
    }

    // ==================== INSTALLED APPS & SYSTEM ====================

    @JavascriptInterface
    public String getInstalledApps() {
        JSONArray arr = new JSONArray();
        try {
            PackageManager pm = activity.getPackageManager();
            Intent main = new Intent(Intent.ACTION_MAIN, null);
            main.addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> apps = pm.queryIntentActivities(main, 0);
            for (ResolveInfo ri : apps) {
                String pkg = ri.activityInfo.packageName;
                if (pkg.equals(activity.getPackageName())) continue;
                JSONObject item = new JSONObject();
                item.put("name", String.valueOf(ri.loadLabel(pm)));
                item.put("packageName", pkg);
                arr.put(item);
            }
        } catch (Exception ignored) {
        }
        return arr.toString();
    }

    @JavascriptInterface
    public boolean launchPackage(String pkg) {
        if (pkg == null || pkg.trim().isEmpty()) return false;
        try {
            Intent intent = activity.getPackageManager().getLaunchIntentForPackage(pkg.trim());
            if (intent == null) return false;
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(intent);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    @JavascriptInterface
    public boolean openExternalUrl(String target) {
        if (target == null || target.trim().isEmpty()) return false;
        String clean = target.trim();
        if (!clean.startsWith("https://") && !clean.startsWith("http://") && !clean.startsWith("geo:")) {
            return false;
        }
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(clean));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return safeStartIntent(intent);
    }

    @JavascriptInterface
    public void setAutoLaunchOnBoot(boolean enabled) {
        prefs.edit().putBoolean(KEY_AUTO_LAUNCH_BOOT, enabled).apply();
    }

    @JavascriptInterface
    public void setKeepScreenAwake(boolean enabled) {
        prefs.edit().putBoolean(KEY_KEEP_AWAKE, enabled).apply();
        mainHandler.post(() -> {
            if (enabled) {
                activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
        });
    }

    @JavascriptInterface
    public void openHomeLauncherSettings() {
        mainHandler.post(() -> safeStartIntent(new Intent(Settings.ACTION_HOME_SETTINGS)));
    }

    @JavascriptInterface
    public String getStorageInfo() {
        try {
            StatFs stat = new StatFs(Environment.getDataDirectory().getPath());
            long total = stat.getTotalBytes();
            long avail = stat.getAvailableBytes();
            long used = Math.max(0, total - avail);
            JSONObject obj = new JSONObject();
            obj.put("totalBytes", total);
            obj.put("availableBytes", avail);
            obj.put("usedBytes", used);
            obj.put("source", "android_internal");
            JSONArray ext = new JSONArray();
            File[] dirs = activity.getExternalFilesDirs(null);
            if (dirs != null && dirs.length > 1) {
                for (int i = 1; i < dirs.length; i++) {
                    if (dirs[i] != null) ext.put(dirs[i].getAbsolutePath());
                }
            }
            obj.put("externalPathsAvailable", ext);
            return obj.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    // ==================== NATIVE FM RADIO DISCOVERY ====================

    @JavascriptInterface
    public String discoverNativeFmRadios() {
        JSONArray arr = new JSONArray();
        PackageManager pm = activity.getPackageManager();
        for (String pkg : KNOWN_FM_PACKAGES) {
            try {
                Intent launch = pm.getLaunchIntentForPackage(pkg);
                if (launch != null) {
                    JSONObject item = new JSONObject();
                    item.put("packageName", pkg);
                    item.put("name", String.valueOf(pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0))));
                    arr.put(item);
                }
            } catch (Exception ignored) {
            }
        }
        return arr.toString();
    }

    @JavascriptInterface
    public boolean launchNativeFmRadio(String pkg) {
        if (pkg != null && !pkg.trim().isEmpty()) {
            return launchPackage(pkg);
        }
        for (String candidate : KNOWN_FM_PACKAGES) {
            if (launchPackage(candidate)) return true;
        }
        return false;
    }

    @JavascriptInterface
    public boolean sendFmCommand(String cmd) {
        // Honest fallback: OEM FM chip control requires system signature permissions on stock Android
        return false;
    }

    @JavascriptInterface
    public String getFmRadioState() {
        return "{\"available\":false,\"playing\":false,\"frequencyMhz\":0}";
    }

    // ==================== REAR CAMERA CAPABILITIES ====================

    @JavascriptInterface
    public String getRearCameraCapabilities() {
        try {
            JSONObject obj = new JSONObject();
            JSONArray sources = discoverCameraSourcesInternal();
            obj.put("hasNativeCameraAccess", sources.length() > 0);
            obj.put("supportsAlwaysOn", false);
            obj.put("supportsReverseSignal", false);
            obj.put("sources", sources);
            obj.put("diagnosticNote", "Detected via Android Camera2 API (OEM AV-IN requires manufacturer SDK).");
            return obj.toString();
        } catch (Exception e) {
            return "{\"hasNativeCameraAccess\":false,\"sources\":[]}";
        }
    }

    @JavascriptInterface
    public String discoverRearCameras() {
        return discoverCameraSourcesInternal().toString();
    }

    private JSONArray discoverCameraSourcesInternal() {
        JSONArray sources = new JSONArray();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            try {
                CameraManager cm = (CameraManager) activity.getSystemService(Context.CAMERA_SERVICE);
                if (cm != null) {
                    for (String id : cm.getCameraIdList()) {
                        CameraCharacteristics cc = cm.getCameraCharacteristics(id);
                        Integer facing = cc.get(CameraCharacteristics.LENS_FACING);
                        if (facing != null && facing == CameraCharacteristics.LENS_FACING_BACK) {
                            JSONObject s = new JSONObject();
                            s.put("id", "cam2_back_" + id);
                            s.put("label", "Rear Camera #" + id);
                            s.put("kind", "camera2");
                            sources.put(s);
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }
        return sources;
    }

    @JavascriptInterface
    public boolean isReverseGearActive() {
        return false;
    }

    @JavascriptInterface
    public boolean launchNativeCameraApp(String packageName) {
        if (packageName != null && !packageName.trim().isEmpty()) {
            return launchPackage(packageName);
        }
        return safeStartIntent(new Intent("android.media.action.STILL_IMAGE_CAMERA"));
    }

    @JavascriptInterface
    public boolean openCameraSettings() {
        return safeStartIntent(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + activity.getPackageName())));
    }

    // ==================== HELPERS ====================

    private boolean safeStartIntent(Intent intent) {
        try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(intent);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private void evalJs(String script) {
        mainHandler.post(() -> {
            if (webView != null) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
                    webView.evaluateJavascript(script, null);
                } else {
                    webView.loadUrl("javascript:" + script);
                }
            }
        });
    }

    public void destroy() {
        releasePlayer();
        stopNativeLocation();
    }
}
