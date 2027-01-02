import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ANDROID_RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
const MANIFEST_PATH = path.join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
const JAVA_PKG_DIR = path.join(
  ROOT,
  'android',
  'app',
  'src',
  'main',
  'java',
  'com',
  'teapaofan',
  'apocalypsedungeon'
);
const MAIN_ACTIVITY_PATH = path.join(JAVA_PKG_DIR, 'MainActivity.java');
const HOT_UPDATE_PLUGIN_PATH = path.join(JAVA_PKG_DIR, 'HotUpdatePlugin.java');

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

// 2. Patch AndroidManifest.xml for cleartext LAN multiplayer, hardware acceleration & largeHeap
if (fs.existsSync(MANIFEST_PATH)) {
  let manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');
  if (!manifest.includes('android:usesCleartextTraffic')) {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:usesCleartextTraffic="true"\n        android:hardwareAccelerated="true"\n        android:largeHeap="true"'
    );
  }
  fs.writeFileSync(MANIFEST_PATH, manifest, 'utf8');
}

// 3. Write native Capacitor HotUpdatePlugin.java (delta download, SHA-256 verification, atomic swap)
if (fs.existsSync(JAVA_PKG_DIR)) {
  const hotUpdateJava = `package com.teapaofan.apocalypsedungeon;

import android.content.Context;
import android.content.res.AssetManager;
import com.getcapacitor.Bridge;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "HotUpdate")
public class HotUpdatePlugin extends Plugin {
    private static final String DEFAULT_REMOTE_BASE = "https://teapaofan087-dotcom.github.io/apocalypse-dungeon";
    private static final Pattern SAFE_REL_PATH = Pattern.compile("^[a-zA-Z0-9._/-]+$");
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    private static File getHotUpdateRoot(Context ctx) {
        return new File(ctx.getFilesDir(), "hot-update");
    }

    private static File getBundlesDir(Context ctx) {
        return new File(getHotUpdateRoot(ctx), "bundles");
    }

    private static File getStateFile(Context ctx) {
        return new File(getHotUpdateRoot(ctx), "state.json");
    }

    private static boolean isSafeRelPath(String rel) {
        if (rel == null || rel.isEmpty() || rel.length() > 160) return false;
        if (rel.startsWith("/") || rel.contains("..") || rel.contains("\\\\")) return false;
        return SAFE_REL_PATH.matcher(rel).matches();
    }

    private static byte[] readAllBytes(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) >= 0) {
            if (n > 0) out.write(buf, 0, n);
        }
        return out.toByteArray();
    }

    private static byte[] readFileBytesSafe(File file) {
        if (file == null || !file.exists() || !file.isFile()) return null;
        try (FileInputStream fis = new FileInputStream(file)) {
            return readAllBytes(fis);
        } catch (Exception ignored) {
            return null;
        }
    }

    private static byte[] readBundledAssetBytesSafe(Context ctx, String relPath) {
        AssetManager am = ctx.getAssets();
        try (InputStream is = am.open("public/" + relPath)) {
            return readAllBytes(is);
        } catch (Exception ignored) {
            return null;
        }
    }

    private static JSONObject parseJsonBytes(byte[] bytes) {
        if (bytes == null || bytes.length == 0) return null;
        try {
            return new JSONObject(new String(bytes, StandardCharsets.UTF_8));
        } catch (Exception ignored) {
            return null;
        }
    }

    private static String sha256Hex(byte[] bytes) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] digest = md.digest(bytes);
        StringBuilder sb = new StringBuilder(digest.length * 2);
        for (byte b : digest) {
            sb.append(String.format("%02x", b & 0xff));
        }
        return sb.toString();
    }

    private static void writeBytes(File dst, byte[] data) throws IOException {
        File parent = dst.getParentFile();
        if (parent != null && !parent.exists()) {
            parent.mkdirs();
        }
        try (FileOutputStream fos = new FileOutputStream(dst)) {
            fos.write(data);
        }
    }

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) {
                for (File c : children) {
                    deleteRecursive(c);
                }
            }
        }
        f.delete();
    }

    private static JSONObject getBundledManifest(Context ctx) {
        JSONObject m = parseJsonBytes(readBundledAssetBytesSafe(ctx, "version.json"));
        if (m != null) return m;
        JSONObject fallback = new JSONObject();
        try {
            fallback.put("version", "3.3.0");
            fallback.put("buildId", "bundled");
        } catch (Exception ignored) {}
        return fallback;
    }

    public static String resolveStartupBundlePath(Context ctx) {
        JSONObject bundled = getBundledManifest(ctx);
        JSONObject st = parseJsonBytes(readFileBytesSafe(getStateFile(ctx)));
        if (st == null) return null;
        String activeBuildId = st.optString("activeBuildId", "");
        String savedBundledId = st.optString("bundledBuildId", "");
        String currentBundledId = bundled.optString("buildId", "");
        if (activeBuildId.isEmpty()) return null;
        // If user installed a newer APK whose bundled buildId >= stored activeBuildId, ignore obsolete hot update
        if (!currentBundledId.isEmpty()
            && !currentBundledId.equals(savedBundledId)
            && currentBundledId.compareTo(activeBuildId) >= 0) {
            return null;
        }
        File candidate = new File(getBundlesDir(ctx), activeBuildId);
        if (new File(candidate, "index.html").isFile() && new File(candidate, "version.json").isFile()) {
            return candidate.getAbsolutePath();
        }
        return null;
    }

    private static JSObject buildStatusObj(Context ctx) {
        JSONObject bundled = getBundledManifest(ctx);
        String activePath = resolveStartupBundlePath(ctx);
        JSONObject cur = bundled;
        boolean hasHot = false;
        if (activePath != null) {
            JSONObject activeManifest = parseJsonBytes(readFileBytesSafe(new File(activePath, "version.json")));
            if (activeManifest != null) {
                cur = activeManifest;
                hasHot = true;
            }
        }
        JSObject res = new JSObject();
        res.put("ok", true);
        res.put("supported", true);
        res.put("platform", "android");
        res.put("currentVersion", cur.optString("version", bundled.optString("version", "3.3.0")));
        res.put("currentBuildId", cur.optString("buildId", bundled.optString("buildId", "bundled")));
        res.put("bundledVersion", bundled.optString("version", "3.3.0"));
        res.put("bundledBuildId", bundled.optString("buildId", "bundled"));
        res.put("hasHotUpdate", hasHot);
        res.put("remoteBaseUrl", DEFAULT_REMOTE_BASE);
        return res;
    }

    private static byte[] httpGetBytes(String urlStr) throws IOException {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(urlStr);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(12000);
            conn.setReadTimeout(20000);
            conn.setUseCaches(false);
            conn.setRequestProperty("Cache-Control", "no-cache");
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                throw new IOException("http_" + code);
            }
            try (InputStream is = conn.getInputStream()) {
                return readAllBytes(is);
            }
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static JSONObject fetchRemoteManifest(String baseUrl) throws Exception {
        byte[] bytes = httpGetBytes(baseUrl + "/version.json?t=" + System.currentTimeMillis());
        JSONObject data = new JSONObject(new String(bytes, StandardCharsets.UTF_8));
        JSONArray files = data.optJSONArray("files");
        if (files == null || files.length() == 0 || data.optString("buildId", "").isEmpty()) {
            throw new IllegalStateException("invalid_remote_manifest");
        }
        for (int i = 0; i < files.length(); i++) {
            JSONObject f = files.getJSONObject(i);
            String rel = f.optString("path", "");
            String sha = f.optString("sha256", "");
            if (!isSafeRelPath(rel) || sha.length() != 64) {
                throw new IllegalStateException("invalid_manifest_entry:" + rel);
            }
        }
        return data;
    }

    private static class DiffItem {
        final String relPath;
        final String sha256;
        final long size;
        final byte[] reusedBytes;
        DiffItem(String relPath, String sha256, long size, byte[] reusedBytes) {
            this.relPath = relPath;
            this.sha256 = sha256;
            this.size = size;
            this.reusedBytes = reusedBytes;
        }
    }

    private static List<DiffItem> computePlan(Context ctx, JSONObject remote, File activeDir) throws Exception {
        JSONArray files = remote.getJSONArray("files");
        List<DiffItem> plan = new ArrayList<>(files.length());
        for (int i = 0; i < files.length(); i++) {
            JSONObject f = files.getJSONObject(i);
            String rel = f.getString("path");
            String sha = f.getString("sha256");
            long size = f.optLong("size", 0L);

            byte[] matched = null;
            if (activeDir != null) {
                byte[] activeBytes = readFileBytesSafe(new File(activeDir, rel));
                if (activeBytes != null && sha.equals(sha256Hex(activeBytes))) {
                    matched = activeBytes;
                }
            }
            if (matched == null) {
                byte[] bundledBytes = readBundledAssetBytesSafe(ctx, rel);
                if (bundledBytes != null && sha.equals(sha256Hex(bundledBytes))) {
                    matched = bundledBytes;
                }
            }
            plan.add(new DiffItem(rel, sha, size, matched));
        }
        return plan;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        call.resolve(buildStatusObj(getContext()));
    }

    @PluginMethod
    public void checkUpdate(PluginCall call) {
        Context ctx = getContext();
        EXECUTOR.execute(() -> {
            try {
                JSObject st = buildStatusObj(ctx);
                String activePath = resolveStartupBundlePath(ctx);
                File activeDir = activePath != null ? new File(activePath) : null;
                JSONObject remote = fetchRemoteManifest(DEFAULT_REMOTE_BASE);
                List<DiffItem> plan = computePlan(ctx, remote, activeDir);

                int changedCount = 0;
                long downloadBytes = 0;
                for (DiffItem it : plan) {
                    if (it.reusedBytes == null) {
                        changedCount++;
                        downloadBytes += it.size;
                    }
                }
                String curBuild = st.getString("currentBuildId", "");
                String remoteBuild = remote.optString("buildId", "");
                boolean hasUpdate = changedCount > 0 || (!remoteBuild.equals(curBuild) && remoteBuild.compareTo(curBuild) > 0);

                st.put("hasUpdate", hasUpdate);
                st.put("remoteVersion", remote.optString("version", st.getString("currentVersion", "3.3.0")));
                st.put("remoteBuildId", remoteBuild);
                st.put("releasedAt", remote.optString("releasedAt", ""));
                st.put("notes", remote.optString("notes", ""));
                st.put("changedCount", changedCount);
                st.put("totalFiles", plan.size());
                st.put("downloadBytes", downloadBytes);
                call.resolve(st);
            } catch (Exception e) {
                JSObject err = new JSObject();
                err.put("ok", false);
                err.put("error", e.getMessage() != null ? e.getMessage() : "check_failed");
                call.resolve(err);
            }
        });
    }

    @PluginMethod
    public void applyUpdate(PluginCall call) {
        Context ctx = getContext();
        EXECUTOR.execute(() -> {
            File stagingDir = null;
            try {
                JSONObject bundled = getBundledManifest(ctx);
                String activePath = resolveStartupBundlePath(ctx);
                File activeDir = activePath != null ? new File(activePath) : null;
                JSONObject remote = fetchRemoteManifest(DEFAULT_REMOTE_BASE);
                List<DiffItem> plan = computePlan(ctx, remote, activeDir);

                String rawBuildId = remote.optString("buildId", "");
                String safeBuildId = rawBuildId.replaceAll("[^a-zA-Z0-9._-]", "_");
                if (safeBuildId.isEmpty()) throw new IllegalStateException("invalid_build_id");

                File rootDir = getHotUpdateRoot(ctx);
                File bundlesDir = getBundlesDir(ctx);
                bundlesDir.mkdirs();
                stagingDir = new File(rootDir, "staging_" + System.currentTimeMillis());
                stagingDir.mkdirs();

                int updatedFiles = 0;
                long downloadedBytes = 0;
                String encodedVer = URLEncoder.encode(rawBuildId, "UTF-8");

                for (DiffItem it : plan) {
                    byte[] content;
                    if (it.reusedBytes != null) {
                        content = it.reusedBytes;
                    } else {
                        String fileUrl = DEFAULT_REMOTE_BASE + "/" + it.relPath + "?v=" + encodedVer;
                        content = httpGetBytes(fileUrl);
                        String actualSha = sha256Hex(content);
                        if (!it.sha256.equals(actualSha)) {
                            throw new IllegalStateException("checksum_mismatch_" + it.relPath);
                        }
                        updatedFiles++;
                        downloadedBytes += content.length;
                    }
                    writeBytes(new File(stagingDir, it.relPath), content);
                }

                if (!new File(stagingDir, "index.html").isFile()) {
                    throw new IllegalStateException("missing_index_html");
                }
                writeBytes(new File(stagingDir, "version.json"), remote.toString(2).getBytes(StandardCharsets.UTF_8));

                File targetDir = new File(bundlesDir, safeBuildId);
                deleteRecursive(targetDir);
                if (!stagingDir.renameTo(targetDir)) {
                    throw new IOException("rename_staging_failed");
                }
                stagingDir = null;

                JSONObject nextState = new JSONObject();
                nextState.put("activeBuildId", safeBuildId);
                nextState.put("activeVersion", remote.optString("version", "3.3.0"));
                nextState.put("bundledBuildId", bundled.optString("buildId", "bundled"));
                nextState.put("updatedAt", System.currentTimeMillis());
                File stateTmp = new File(rootDir, "state.json.tmp");
                writeBytes(stateTmp, nextState.toString(2).getBytes(StandardCharsets.UTF_8));
                File stateFile = getStateFile(ctx);
                if (stateFile.exists()) stateFile.delete();
                stateTmp.renameTo(stateFile);

                // Clean obsolete bundles
                File[] oldBundles = bundlesDir.listFiles();
                if (oldBundles != null) {
                    for (File b : oldBundles) {
                        if (!safeBuildId.equals(b.getName())) {
                            deleteRecursive(b);
                        }
                    }
                }

                JSObject res = new JSObject();
                res.put("ok", true);
                res.put("version", remote.optString("version", "3.3.0"));
                res.put("buildId", safeBuildId);
                res.put("updatedFiles", updatedFiles);
                res.put("downloadBytes", downloadedBytes);
                res.put("autoReloaded", true);
                call.resolve(res);

                final String nextBasePath = targetDir.getAbsolutePath();
                Bridge bridge = getBridge();
                if (bridge != null && getActivity() != null) {
                    getActivity().runOnUiThread(() -> bridge.setServerBasePath(nextBasePath));
                }
            } catch (Exception e) {
                deleteRecursive(stagingDir);
                JSObject err = new JSObject();
                err.put("ok", false);
                err.put("error", e.getMessage() != null ? e.getMessage() : "apply_failed");
                call.resolve(err);
            }
        });
    }

    @PluginMethod
    public void resetUpdate(PluginCall call) {
        Context ctx = getContext();
        EXECUTOR.execute(() -> {
            try {
                deleteRecursive(getHotUpdateRoot(ctx));
                JSObject res = buildStatusObj(ctx);
                res.put("autoReloaded", true);
                call.resolve(res);
                Bridge bridge = getBridge();
                if (bridge != null && getActivity() != null) {
                    getActivity().runOnUiThread(() -> bridge.setServerAssetPath("public"));
                }
            } catch (Exception e) {
                JSObject err = new JSObject();
                err.put("ok", false);
                err.put("error", e.getMessage() != null ? e.getMessage() : "reset_failed");
                call.resolve(err);
            }
        });
    }
}
`;
  fs.writeFileSync(HOT_UPDATE_PLUGIN_PATH, hotUpdateJava, 'utf8');
}

// 4. Patch MainActivity.java for immersive fullscreen, HotUpdatePlugin registration & startup hot-bundle load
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
        registerPlugin(HotUpdatePlugin.class);
        super.onCreate(savedInstanceState);

        String hotBundlePath = HotUpdatePlugin.resolveStartupBundlePath(this);
        if (hotBundlePath != null && getBridge() != null) {
            getBridge().setServerBasePath(hotBundlePath);
        }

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

// 5. Patch ic_launcher_background color to match dark theme
const bgXml = path.join(ANDROID_RES, 'values', 'ic_launcher_background.xml');
if (fs.existsSync(bgXml)) {
  fs.writeFileSync(
    bgXml,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#090D1A</color>\n</resources>\n`,
    'utf8'
  );
}

console.log('Configured Android project icons, manifest, HotUpdatePlugin, and immersive MainActivity');
