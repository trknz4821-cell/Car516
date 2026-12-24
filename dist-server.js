// server.ts
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import JSZip from "jszip";
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var isProd = process.env.NODE_ENV === "production";
function mapWmoWeather(code) {
  if (code === 0) return { ar: "\u0635\u062D\u0648", en: "Clear sky" };
  if (code === 1 || code === 2) return { ar: "\u063A\u0627\u0626\u0645 \u062C\u0632\u0626\u064A\u0627\u064B", en: "Partly cloudy" };
  if (code === 3) return { ar: "\u063A\u0627\u0626\u0645", en: "Overcast" };
  if (code === 45 || code === 48) return { ar: "\u0636\u0628\u0627\u0628 / \u0639\u0627\u0644\u0642", en: "Fog / Mist" };
  if (code >= 51 && code <= 57) return { ar: "\u0631\u0630\u0627\u0630 \u062E\u0641\u064A\u0641", en: "Drizzle" };
  if (code >= 61 && code <= 65) return { ar: "\u0623\u0645\u0637\u0627\u0631", en: "Rain" };
  if (code >= 66 && code <= 67) return { ar: "\u0645\u0637\u0631 \u0645\u062A\u062C\u0645\u062F", en: "Freezing rain" };
  if (code >= 71 && code <= 77) return { ar: "\u062B\u0644\u0648\u062C", en: "Snow" };
  if (code >= 80 && code <= 82) return { ar: "\u0632\u062E\u0627\u062A \u0645\u0637\u0631", en: "Rain showers" };
  if (code >= 95) return { ar: "\u0639\u0627\u0635\u0641\u0629 \u0631\u0639\u062F\u064A\u0629", en: "Thunderstorm" };
  return { ar: "\u0645\u0633\u062A\u0642\u0631", en: "Fair" };
}
function buildAndroidProjectZip(configJson, appUrl) {
  const zip = new JSZip();
  const root = zip.folder("DRIVE_OS_Android");
  root.file(
    "settings.gradle.kts",
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "DRIVE_OS"
include(":app")
`
  );
  root.file(
    "build.gradle.kts",
    `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`
  );
  root.file(
    "app/build.gradle.kts",
    `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.driveos.launcher"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.driveos.launcher"
        minSdk = 28
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
        buildConfigField("String", "DRIVE_OS_WEB_URL", "\\"${appUrl.replace(/"/g, "")}\\"")
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.11.0")
    implementation("androidx.leanback:leanback:1.0.0")
}
`
  );
  root.file("app/proguard-rules.pro", "# Keep WebView JS bridge\n-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }\n");
  root.file(
    "app/src/main/AndroidManifest.xml",
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />

    <!-- Android TV / Automotive compatibility declarations -->
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />
    <uses-feature android:name="android.software.leanback" android:required="false" />
    <uses-feature android:name="android.hardware.location.gps" android:required="false" />

    <!-- Modern package visibility for launching common navigation & media apps -->
    <queries>
        <intent>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.LAUNCHER" />
        </intent>
        <package android:name="com.google.android.apps.maps" />
        <package android:name="com.waze" />
        <package android:name="com.google.android.youtube" />
        <package android:name="com.spotify.music" />
        <package android:name="com.quran.labs.androidquran" />
        <package android:name="com.android.chrome" />
    </queries>

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.DriveOS"
        android:usesCleartextTraffic="false">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTask"
            android:screenOrientation="sensorLandscape"
            android:configChanges="orientation|screenSize|keyboardHidden|keyboard|navigation">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
            </intent-filter>
            <!-- Optional Default Home Launcher capability on compatible Android head units -->
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.HOME" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
        </activity>

        <receiver
            android:name=".BootReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.QUICKBOOT_POWERON" />
            </intent-filter>
        </receiver>
    </application>
</manifest>
`
  );
  root.file(
    "app/src/main/java/com/driveos/launcher/BootReceiver.kt",
    `package com.driveos.launcher

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (action == Intent.ACTION_BOOT_COMPLETED || action == "android.intent.action.QUICKBOOT_POWERON") {
            val prefs = context.getSharedPreferences("driveos_prefs", Context.MODE_PRIVATE)
            val autoLaunch = prefs.getBoolean("auto_launch_on_boot", true)
            if (autoLaunch) {
                val launchIntent = Intent(context, MainActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                }
                context.startActivity(launchIntent)
            }
        }
    }
}
`
  );
  root.file(
    "app/src/main/java/com/driveos/launcher/MainActivity.kt",
    `package com.driveos.launcher

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.provider.Settings
import android.view.KeyEvent
import android.view.WindowManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        webView = WebView(this)
        setContentView(webView)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            setGeolocationEnabled(true)
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(
                origin: String?,
                callback: GeolocationPermissions.Callback?
            ) {
                callback?.invoke(origin, true, false)
            }
        }

        webView.webViewClient = WebViewClient()
        webView.addJavascriptInterface(DriveOsNativeBridge(this), "DriveOsNative")

        val baseUrl = BuildConfig.DRIVE_OS_WEB_URL.ifBlank { "https://example.com" }
        webView.loadUrl("$baseUrl/?view=cockpit")
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_BACK && webView.canGoBack()) {
            webView.goBack()
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    inner class DriveOsNativeBridge(private val context: Context) {

        @JavascriptInterface
        fun getInstalledApps(): String {
            val pm = context.packageManager
            val intent = Intent(Intent.ACTION_MAIN, null).apply {
                addCategory(Intent.CATEGORY_LAUNCHER)
            }
            val resolved = pm.queryIntentActivities(intent, PackageManager.MATCH_ALL)
            val arr = JSONArray()
            for (info in resolved) {
                val obj = JSONObject()
                obj.put("name", info.loadLabel(pm).toString())
                obj.put("packageName", info.activityInfo.packageName)
                arr.put(obj)
            }
            return arr.toString()
        }

        @JavascriptInterface
        fun launchPackage(packageName: String): Boolean {
            return try {
                val launch = context.packageManager.getLaunchIntentForPackage(packageName)
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    context.startActivity(launch)
                    true
                } else {
                    false
                }
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun openHomeLauncherSettings() {
            val intent = Intent(Settings.ACTION_HOME_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }

        @JavascriptInterface
        fun setAutoLaunchOnBoot(enabled: Boolean) {
            context.getSharedPreferences("driveos_prefs", Context.MODE_PRIVATE)
                .edit()
                .putBoolean("auto_launch_on_boot", enabled)
                .apply()
        }

        @JavascriptInterface
        fun getEmbeddedConfigJson(): String {
            return try {
                context.assets.open("driveos-config.json").bufferedReader().use { it.readText() }
            } catch (_: Exception) {
                "{}"
            }
        }
    }
}
`
  );
  root.file(
    "app/src/main/res/values/strings.xml",
    `<resources>
    <string name="app_name">DRIVE OS</string>
</resources>
`
  );
  root.file(
    "app/src/main/res/values/themes.xml",
    `<resources>
    <style name="Theme.DriveOS" parent="Theme.AppCompat.NoActionBar">
        <item name="android:windowFullscreen">true</item>
        <item name="android:windowBackground">@android:color/black</item>
    </style>
</resources>
`
  );
  root.file("app/src/main/assets/driveos-config.json", configJson);
  root.file(
    "README_AR.md",
    `# \u0645\u0634\u0631\u0648\u0639 DRIVE OS \u0644\u062A\u0637\u0628\u064A\u0642 Android APK

\u0647\u0630\u0627 \u0627\u0644\u0645\u0634\u0631\u0648\u0639 \u062D\u0642\u064A\u0642\u064A \u0648\u062C\u0627\u0647\u0632 \u0644\u0644\u0641\u062A\u062D \u0645\u0628\u0627\u0634\u0631\u0629 \u062F\u0627\u062E\u0644 **Android Studio** \u0644\u0628\u0646\u0627\u0621 \u0645\u0644\u0641 APK \u0645\u0648\u0642\u0651\u0639 \u0644\u0634\u0627\u0634\u0627\u062A \u0627\u0644\u0633\u064A\u0627\u0631\u0627\u062A \u0648\u0623\u062C\u0647\u0632\u0629 Android TV \u0627\u0644\u0645\u062A\u0648\u0627\u0641\u0642\u0629.

## \u0644\u0645\u0627\u0630\u0627 \u0645\u0644\u0641 \u0645\u0634\u0631\u0648\u0639 \u0645\u0635\u062F\u0631\u064A\u061F
\u0628\u064A\u0626\u0629 \u0627\u0644\u0627\u0633\u062A\u0636\u0627\u0641\u0629 \u0627\u0644\u0633\u062D\u0627\u0628\u064A\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0644\u0627 \u062A\u062D\u062A\u0648\u064A \u0639\u0644\u0649 \u0623\u062F\u0648\u0627\u062A Android SDK / Gradle \u0644\u0628\u0646\u0627\u0621 \u0645\u0644\u0641 APK \u062B\u0646\u0627\u0626\u064A \u0645\u0648\u0642\u0651\u0639. \u0644\u0630\u0644\u0643 \u0646\u0648\u0641\u0651\u0631 \u0644\u0643 \u0647\u0646\u0627 \u0627\u0644\u0643\u0648\u062F \u0627\u0644\u0645\u0635\u062F\u0631\u064A \u0627\u0644\u0643\u0627\u0645\u0644 \u0648\u0627\u0644\u0646\u0638\u064A\u0641 \u0627\u0644\u0645\u062A\u0648\u0627\u0641\u0642 \u0645\u0639 Android 9.0+.

## \u062E\u0637\u0648\u0627\u062A \u0628\u0646\u0627\u0621 \u0645\u0644\u0641 APK
1. \u062B\u0628\u0651\u062A **Android Studio** (\u0627\u0644\u0625\u0635\u062F\u0627\u0631 \u0627\u0644\u062D\u062F\u064A\u062B) \u0645\u0639 SDK 34.
2. \u0641\u0643 \u0627\u0644\u0636\u063A\u0637 \u0639\u0646 \u0647\u0630\u0627 \u0627\u0644\u0645\u0644\u0641 \u0648\u0627\u0641\u062A\u062D \u0645\u062C\u0644\u062F \`DRIVE_OS_Android\`.
3. \u0627\u0646\u062A\u0638\u0631 \u0627\u0643\u062A\u0645\u0627\u0644 \u0645\u0632\u0627\u0645\u0646\u0629 Gradle.
4. \u0645\u0646 \u0627\u0644\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0639\u0644\u0648\u064A\u0629 \u0627\u062E\u062A\u0631 **Build \u2192 Build Bundle(s) / APK(s) \u2192 Build APK(s)**.
5. \u0633\u064A\u0638\u0647\u0631 \u0645\u0644\u0641 \`app-debug.apk\` \u0627\u0644\u062C\u0627\u0647\u0632 \u0644\u0644\u062A\u062B\u0628\u064A\u062A \u0639\u0644\u0649 \u0634\u0627\u0634\u0629 \u0627\u0644\u0633\u064A\u0627\u0631\u0629 \u0623\u0648 Android TV.
6. \u0644\u0625\u0635\u062F\u0627\u0631 \u0645\u062A\u062C\u0631 \u0623\u0648 \u0646\u0633\u062E\u0629 \u0631\u0633\u0645\u064A\u0629\u060C \u0627\u062E\u062A\u0631 **Generate Signed Bundle / APK**.

## \u0627\u0644\u0645\u0632\u0627\u064A\u0627 \u0627\u0644\u0645\u0636\u0645\u0651\u0646\u0629 \u0641\u0639\u0644\u064A\u0627\u064B \u0641\u064A \u0627\u0644\u0645\u0634\u0631\u0648\u0639
- \u062F\u0639\u0645 \u0627\u0644\u0634\u0627\u0634\u0627\u062A \u0627\u0644\u0623\u0641\u0642\u064A\u0629 \u0627\u0644\u0643\u0627\u0645\u0644\u0629 (\`sensorLandscape\`).
- \u062C\u0633\u0631 Kotlin \u0641\u0639\u0644\u064A \u0644\u0639\u0631\u0636 \u0627\u0644\u062A\u0637\u0628\u064A\u0642\u0627\u062A \u0627\u0644\u0645\u062B\u0628\u062A\u0629 (\`getInstalledApps\`) \u0648\u0641\u062A\u062D\u0647\u0627 (\`launchPackage\`).
- \u062F\u0639\u0645 \u062A\u0639\u064A\u064A\u0646 DRIVE OS \u0643\u0648\u0627\u062C\u0647\u0629 \u0631\u0626\u064A\u0633\u064A\u0629 (\`CATEGORY_HOME\`) \u0639\u0644\u0649 \u0627\u0644\u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u062A\u064A \u062A\u0633\u0645\u062D \u0628\u0630\u0644\u0643 \u0645\u0639 \u0625\u0645\u0643\u0627\u0646\u064A\u0629 \u0627\u0644\u0639\u0648\u062F\u0629 \u0644\u0644\u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629.
- \u062F\u0639\u0645 \`BOOT_COMPLETED\` \u0644\u0644\u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A \u0639\u0646\u062F \u0625\u0642\u0644\u0627\u0639 \u0627\u0644\u0634\u0627\u0634\u0629.
- \u062F\u0639\u0645 \`LEANBACK_LAUNCHER\` \u0644\u0623\u062C\u0647\u0632\u0629 Android TV \u0627\u0644\u0645\u062A\u0648\u0627\u0641\u0642\u0629.
- \u062A\u0636\u0645\u064A\u0646 \u0645\u0644\u0641 \u062A\u0635\u0645\u064A\u0645\u0643 \u0627\u0644\u062D\u0627\u0644\u064A \u062F\u0627\u062E\u0644 \`app/src/main/assets/driveos-config.json\`.
`
  );
  return zip;
}
async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "DRIVE OS API", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app.get("/api/weather", async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      res.status(400).json({ error: "Invalid coordinates" });
      return;
    }
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`;
      const response = await fetch(url, { signal: AbortSignal.timeout(8e3) });
      if (!response.ok) {
        throw new Error(`Weather API responded with ${response.status}`);
      }
      const data = await response.json();
      const current = data.current || {};
      const code = Number(current.weather_code ?? 0);
      const labels = mapWmoWeather(code);
      res.json({
        temperatureC: Number(current.temperature_2m ?? 0),
        humidityPct: Number(current.relative_humidity_2m ?? 0),
        windKmh: Number(current.wind_speed_10m ?? 0),
        conditionCode: code,
        conditionAr: labels.ar,
        conditionEn: labels.en,
        fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
        isFallback: false
      });
    } catch (error) {
      res.status(502).json({
        error: "Weather service unavailable",
        detail: error instanceof Error ? error.message : "Network error"
      });
    }
  });
  app.get("/api/android-project.zip", async (req, res) => {
    try {
      const appUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
      const zip = buildAndroidProjectZip(JSON.stringify({ app: "DRIVE OS", version: "1.0.0" }, null, 2), appUrl);
      const buffer = await zip.generateAsync({ type: "nodebuffer" });
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", 'attachment; filename="DRIVE_OS_Android_Project.zip"');
      res.send(buffer);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to build zip" });
    }
  });
  app.post("/api/android-project.zip", async (req, res) => {
    try {
      const appUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
      const configPayload = req.body?.config ?? { app: "DRIVE OS", version: "1.0.0" };
      const zip = buildAndroidProjectZip(JSON.stringify(configPayload, null, 2), appUrl);
      const buffer = await zip.generateAsync({ type: "nodebuffer" });
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", 'attachment; filename="DRIVE_OS_Android_Project.zip"');
      res.send(buffer);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to build zip" });
    }
  });
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build missing. Run npm run build.");
      }
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`DRIVE OS server listening on http://localhost:${PORT}`);
  });
}
startServer();
