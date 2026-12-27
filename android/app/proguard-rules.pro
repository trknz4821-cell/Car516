# Keep DRIVE OS JavaScript bridge methods intact if R8/ProGuard is enabled later
-keepclassmembers class com.driveos.launcher.DriveOsNativeBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.driveos.launcher.MainActivity { *; }
-keep class com.driveos.launcher.BootReceiver { *; }
