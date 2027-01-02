import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ANDROID_RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
const MANIFEST_PATH = path.join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
const MAIN_ACTIVITY_PATH = path.join(
  ROOT,
  'android',
  'app',
  'src',
  'main',
  'java',
  'com',
  'teapaofan',
  'apocalypsedungeon',
  'MainActivity.java'
);

// 1. Copy generated game icons into Android mipmap densities
const mipmapMap = [
  ['mipmap-mdpi', 48],
  ['mipmap-hdpi', 72],
  ['mipmap-xhdpi', 96],
  ['mipmap-xxhdpi', 144],
  ['mipmap-xxxhdpi', 192]
];

for (const [folder, size] of mipmapMap) {
  const srcPng = path.join(ROOT, 'assets', `icon-${size}.png`);
  const dstDir = path.join(ANDROID_RES, folder);
  if (fs.existsSync(srcPng) && fs.existsSync(dstDir)) {
    fs.copyFileSync(srcPng, path.join(dstDir, 'ic_launcher.png'));
    fs.copyFileSync(srcPng, path.join(dstDir, 'ic_launcher_round.png'));
    fs.copyFileSync(srcPng, path.join(dstDir, 'ic_launcher_foreground.png'));
  }
}

// 2. Patch AndroidManifest.xml for cleartext LAN multiplayer + dark background
if (fs.existsSync(MANIFEST_PATH)) {
  let manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');
  if (!manifest.includes('android:usesCleartextTraffic')) {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:usesCleartextTraffic="true"'
    );
  }
  fs.writeFileSync(MANIFEST_PATH, manifest, 'utf8');
}

// 3. Patch MainActivity.java for immersive fullscreen + keep screen awake
if (fs.existsSync(MAIN_ACTIVITY_PATH)) {
  const javaCode = `package com.teapaofan.apocalypsedungeon;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window win = getWindow();
        win.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        win.setStatusBarColor(Color.parseColor("#06070c"));
        win.setNavigationBarColor(Color.parseColor("#06070c"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = win.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            win.setAttributes(lp);
        }
        enableImmersiveMode();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            enableImmersiveMode();
        }
    }

    private void enableImmersiveMode() {
        Window win = getWindow();
        WindowCompat.setDecorFitsSystemWindows(win, false);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(win, win.getDecorView());
        if (controller != null) {
            controller.hide(WindowInsetsCompat.Type.systemBars());
            controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } else {
            win.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            );
        }
    }
}
`;
  fs.writeFileSync(MAIN_ACTIVITY_PATH, javaCode, 'utf8');
}

// 4. Patch ic_launcher_background color to match dark theme
const bgXml = path.join(ANDROID_RES, 'values', 'ic_launcher_background.xml');
if (fs.existsSync(bgXml)) {
  fs.writeFileSync(
    bgXml,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#090D1A</color>\n</resources>\n`,
    'utf8'
  );
}

console.log('Configured Android project icons, manifest, and immersive MainActivity');
