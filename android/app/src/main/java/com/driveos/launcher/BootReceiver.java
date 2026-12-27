package com.driveos.launcher;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

/**
 * Optionally launches DRIVE OS when the car head unit boots, respecting the user toggle in Settings.
 */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action)
                && !"android.intent.action.QUICKBOOT_POWERON".equals(action)) {
            return;
        }
        SharedPreferences prefs = context.getSharedPreferences(
                DriveOsNativeBridge.PREFS_NAME, Context.MODE_PRIVATE);
        boolean autoLaunch = prefs.getBoolean(DriveOsNativeBridge.KEY_AUTO_LAUNCH_BOOT, false);
        if (!autoLaunch) return;

        Intent launch = new Intent(context, MainActivity.class);
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        try {
            context.startActivity(launch);
        } catch (Exception ignored) {
            // OEM head units may block background start after boot
        }
    }
}
