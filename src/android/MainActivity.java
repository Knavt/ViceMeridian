package com.leonidamap.gtavi;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicReference;

public class MainActivity extends Activity {
    private static final String PREFS = "leonida_prefs";
    private static final String KEY_SERVER_URL = "server_url";
    private static final String KEY_UPD_URL = "upd_url";
    private static final String KEY_UPD_KEY = "upd_key";
    private static final String KEY_DATA_VER = "data_ver";
    private static final String DEFAULT_SERVER = "http://192.168.1.100:8787";
    private static final String HOST_LOCAL = "appassets.androidplatform.net";
    private static final int REQ_FILE_CHOOSER = 4102;

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private final ExecutorService executor = Executors.newCachedThreadPool();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#100e20"));
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        setContentView(webView);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            s.setSafeBrowsingEnabled(false);
        }

        webView.addJavascriptInterface(new AndroidBridge(), "LeonidaAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && HOST_LOCAL.equals(uri.getHost())) {
                    String path = uri.getPath();
                    if (path == null) return null;
                    if (path.startsWith("/")) path = path.substring(1);
                    if (path.isEmpty()) path = "ui/index.html";
                    return serveLocalOrAsset(path);
                }
                return super.shouldInterceptRequest(view, request);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = cb;
                try {
                    Intent intent = params.createIntent();
                    startActivityForResult(intent, REQ_FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }
        });

        webView.loadUrl("https://" + HOST_LOCAL + "/ui/index.html");
    }

    private WebResourceResponse serveLocalOrAsset(String relPath) {
        try {
            // Security check against path traversal
            if (relPath.contains("..")) return null;
            InputStream is = null;
            File otaFile = new File(new File(getFilesDir(), "ota"), relPath);
            if (otaFile.exists() && otaFile.isFile()) {
                is = new BufferedInputStream(new FileInputStream(otaFile));
            } else {
                is = new BufferedInputStream(getAssets().open(relPath));
            }
            String mime = guessMime(relPath);
            Map<String, String> headers = new HashMap<>();
            headers.put("Access-Control-Allow-Origin", "*");
            headers.put("Cache-Control", "no-cache");
            return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, is);
        } catch (Exception e) {
            return null;
        }
    }

    private String guessMime(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        return "application/octet-stream";
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE_CHOOSER && filePathCallback != null) {
            Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            filePathCallback.onReceiveValue(result);
            filePathCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        webView.evaluateJavascript(
            "(function(){ " +
            "var sm=document.getElementById('sync-modal-bg'); if(sm&&sm.classList.contains('open')){sm.classList.remove('open');return '1';}" +
            "var hm=document.getElementById('help-modal-bg'); if(hm&&hm.classList.contains('open')){hm.classList.remove('open');return '1';}" +
            "var lb=document.getElementById('photo-lightbox'); if(lb&&lb.classList.contains('open')){lb.classList.remove('open');return '1';}" +
            "var ic=document.getElementById('info-card'); if(ic&&ic.style.display==='block'){ic.style.display='none';return '1';}" +
            "var fd=document.getElementById('filter-drawer'); if(fd&&!fd.classList.contains('collapsed')){fd.classList.add('collapsed');var bd=document.getElementById('mob-drawer-backdrop');if(bd)bd.classList.remove('open');return '1';}" +
            "return '0'; })()",
            val -> {
                if (!"\"1\"".equals(val)) {
                    super.onBackPressed();
                }
            }
        );
    }

    private void emitProgress(int pct, String msg, boolean done, boolean isErr) {
        final String safe = msg.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ");
        runOnUiThread(() -> webView.evaluateJavascript(
            "window.__onAndroidUpdateProgress && window.__onAndroidUpdateProgress(" + pct + ",'" + safe + "'," + done + "," + isErr + ");",
            null
        ));
    }

    private JSONObject readLocalHashes() {
        try {
            File f = new File(new File(getFilesDir(), "ota"), "hashes.json");
            if (!f.exists()) return new JSONObject();
            byte[] b = readAllBytes(new FileInputStream(f));
            return new JSONObject(new String(b, StandardCharsets.UTF_8));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private void writeLocalHashes(JSONObject obj) {
        try {
            File dir = new File(getFilesDir(), "ota");
            dir.mkdirs();
            try (FileOutputStream fos = new FileOutputStream(new File(dir, "hashes.json"))) {
                fos.write(obj.toString().getBytes(StandardCharsets.UTF_8));
            }
        } catch (Exception ignored) {}
    }

    private byte[] readAllBytes(InputStream is) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        try (InputStream in = is) {
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        }
        return out.toByteArray();
    }

    private void downloadToFile(String urlStr, File dest, String apiKey) throws Exception {
        File parent = dest.getParentFile();
        if (parent != null) parent.mkdirs();
        File tmp = new File(dest.getAbsolutePath() + ".tmp");
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setConnectTimeout(10000);
        conn.setReadTimeout(25000);
        if (apiKey != null && !apiKey.trim().isEmpty()) {
            conn.setRequestProperty("X-Leonida-Key", apiKey.trim());
        }
        if (conn.getResponseCode() != 200) {
            throw new Exception("HTTP " + conn.getResponseCode() + " en " + urlStr);
        }
        try (InputStream in = new BufferedInputStream(conn.getInputStream());
             FileOutputStream fos = new FileOutputStream(tmp)) {
            byte[] buf = new byte[32768];
            int n;
            while ((n = in.read(buf)) > 0) fos.write(buf, 0, n);
        }
        if (dest.exists()) dest.delete();
        if (!tmp.renameTo(dest)) {
            throw new Exception("No se pudo guardar " + dest.getName());
        }
    }

    private JSONObject loadCloudPreload() {
        try {
            File otaFile = new File(new File(getFilesDir(), "ota"), "data/cloud_update.json");
            InputStream is = (otaFile.exists() && otaFile.isFile())
                ? new FileInputStream(otaFile)
                : getAssets().open("data/cloud_update.json");
            return new JSONObject(new String(readAllBytes(is), StandardCharsets.UTF_8));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    public class AndroidBridge {
        @JavascriptInterface
        public String getServerUrl() {
            return getSharedPreferences(PREFS, MODE_PRIVATE).getString(KEY_SERVER_URL, DEFAULT_SERVER);
        }

        @JavascriptInterface
        public void setServerUrl(String url) {
            getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(KEY_SERVER_URL, url).apply();
        }

        @JavascriptInterface
        public String getUpdateUrl() {
            String saved = getSharedPreferences(PREFS, MODE_PRIVATE).getString(KEY_UPD_URL, "");
            if (saved != null && !saved.trim().isEmpty()) return saved;
            String pre = loadCloudPreload().optString("url", "");
            return !pre.isEmpty() ? pre : getServerUrl();
        }

        @JavascriptInterface
        public String getUpdateKey() {
            String saved = getSharedPreferences(PREFS, MODE_PRIVATE).getString(KEY_UPD_KEY, "");
            if (saved != null && !saved.trim().isEmpty()) return saved;
            return loadCloudPreload().optString("key", "");
        }

        @JavascriptInterface
        public void setUpdateConfig(String url, String key) {
            getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                .putString(KEY_UPD_URL, url != null ? url.trim() : "")
                .putString(KEY_UPD_KEY, key != null ? key.trim() : "")
                .apply();
        }

        @JavascriptInterface
        public String getLocalDataVersion() {
            String saved = getSharedPreferences(PREFS, MODE_PRIVATE).getString(KEY_DATA_VER, "");
            if (saved != null && !saved.trim().isEmpty()) return saved.trim();
            try (InputStream is = getAssets().open("data/data_version.txt")) {
                String bundled = new String(readAllBytes(is), StandardCharsets.UTF_8).trim();
                if (!bundled.isEmpty()) return bundled;
            } catch (Exception ignored) {}
            return "Integrada (APK)";
        }

        // Fast 1-tap Wi-Fi LAN discovery so friends never have to type their PC's IP address!
        @JavascriptInterface
        public void discoverLanServer(int port) {
            final int targetPort = (port >= 1024 && port <= 65535) ? port : 8787;
            executor.execute(() -> {
                try {
                    String prefix = null;
                    for (NetworkInterface nif : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                        if (!nif.isUp() || nif.isLoopback()) continue;
                        for (InetAddress addr : Collections.list(nif.getInetAddresses())) {
                            if (addr instanceof Inet4Address && !addr.isLoopbackAddress()) {
                                String ip = addr.getHostAddress();
                                if (ip != null && (ip.startsWith("192.168.") || ip.startsWith("10.") || ip.startsWith("172."))) {
                                    int lastDot = ip.lastIndexOf('.');
                                    if (lastDot > 0) { prefix = ip.substring(0, lastDot + 1); break; }
                                }
                            }
                        }
                        if (prefix != null) break;
                    }
                    if (prefix == null) {
                        runOnUiThread(() -> webView.evaluateJavascript("window.__onLanServerFound && window.__onLanServerFound('');", null));
                        return;
                    }
                    final String netPrefix = prefix;
                    final AtomicReference<String> foundUrl = new AtomicReference<>(null);
                    ExecutorService pool = Executors.newFixedThreadPool(32);
                    CountDownLatch latch = new CountDownLatch(254);
                    for (int host = 1; host <= 254; host++) {
                        final String ip = netPrefix + host;
                        pool.execute(() -> {
                            try {
                                if (foundUrl.get() != null) return;
                                try (Socket sock = new Socket()) {
                                    sock.connect(new InetSocketAddress(ip, targetPort), 220);
                                }
                                String url = "http://" + ip + ":" + targetPort;
                                String res = fetchHttp(url + "/api/ping");
                                if (res != null && res.contains("\"ok\":true")) {
                                    foundUrl.compareAndSet(null, url);
                                }
                            } catch (Exception ignored) {
                            } finally {
                                latch.countDown();
                            }
                        });
                    }
                    latch.await();
                    pool.shutdownNow();
                    final String result = foundUrl.get() != null ? foundUrl.get() : "";
                    final String safe = result.replace("'", "\\'");
                    runOnUiThread(() -> webView.evaluateJavascript("window.__onLanServerFound && window.__onLanServerFound('" + safe + "');", null));
                } catch (Exception e) {
                    runOnUiThread(() -> webView.evaluateJavascript("window.__onLanServerFound && window.__onLanServerFound('');", null));
                }
            });
        }

        // Native HTTP GET/POST bridge so LAN GPS, Cloud R2 HTTPS & Waypoints NEVER get blocked by WebView
        @JavascriptInterface
        public String fetchHttp(String urlStr) {
            return fetchHttpWithKey(urlStr, "");
        }

        @JavascriptInterface
        public String fetchHttpWithKey(String urlStr, String apiKey) {
            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) new URL(urlStr).openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(4000);
                conn.setReadTimeout(6000);
                conn.setUseCaches(false);
                if (apiKey != null && !apiKey.trim().isEmpty()) {
                    conn.setRequestProperty("X-Leonida-Key", apiKey.trim());
                }
                if (conn.getResponseCode() != 200) return "";
                return new String(readAllBytes(conn.getInputStream()), StandardCharsets.UTF_8);
            } catch (Exception e) {
                return "";
            } finally {
                if (conn != null) conn.disconnect();
            }
        }

        @JavascriptInterface
        public String postHttp(String urlStr, String jsonBody) {
            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) new URL(urlStr).openConnection();
                conn.setRequestMethod("POST");
                conn.setDoOutput(true);
                conn.setConnectTimeout(3500);
                conn.setReadTimeout(4500);
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                byte[] payload = (jsonBody != null ? jsonBody : "{}").getBytes(StandardCharsets.UTF_8);
                try (java.io.OutputStream os = conn.getOutputStream()) {
                    os.write(payload);
                }
                int code = conn.getResponseCode();
                InputStream is = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
                return is != null ? new String(readAllBytes(is), StandardCharsets.UTF_8) : "";
            } catch (Exception e) {
                return "{\"ok\":false,\"error\":\"" + e.getMessage().replace("\"", "'") + "\"}";
            } finally {
                if (conn != null) conn.disconnect();
            }
        }

        @JavascriptInterface
        public void startOtaUpdate(String rawServerUrl) {
            startOtaUpdateWithKey(rawServerUrl, getUpdateKey());
        }

        @JavascriptInterface
        public void startOtaUpdateWithKey(String rawServerUrl, String apiKey) {
            final String base = rawServerUrl.replaceAll("/+$", "");
            final String key = apiKey != null ? apiKey.trim() : "";
            executor.execute(() -> {
                try {
                    final boolean isGh = base.contains("github.com");
                    String manUrl = isGh ? (base + "/manifest.json") : (base + "/api/manifest?refresh=1");
                    emitProgress(5, "Leyendo manifiesto de actualizaciones...", false, false);
                    HttpURLConnection conn = (HttpURLConnection) new URL(manUrl).openConnection();
                    conn.setInstanceFollowRedirects(true);
                    conn.setConnectTimeout(8000);
                    conn.setReadTimeout(15000);
                    if (!key.isEmpty()) conn.setRequestProperty("X-Leonida-Key", key);
                    if (conn.getResponseCode() != 200) {
                        throw new Exception("HTTP " + conn.getResponseCode());
                    }
                    JSONObject manifest = new JSONObject(new String(readAllBytes(conn.getInputStream()), StandardCharsets.UTF_8));

                    JSONObject localHashes = readLocalHashes();
                    File otaRoot = new File(getFilesDir(), "ota");
                    JSONArray files = manifest.optJSONArray("data_files");
                    int total = (files != null ? files.length() : 0) + 1;
                    int updated = 0;

                    if (files != null) {
                        for (int i = 0; i < files.length(); i++) {
                            JSONObject item = files.getJSONObject(i);
                            String rel = item.getString("path");
                            String sha = item.getString("sha256");
                            String keyPath = "data/" + rel;
                            File dst = new File(otaRoot, keyPath);
                            if (!sha.equals(localHashes.optString(keyPath, "")) || !dst.exists()) {
                                if (isGh) throw new java.io.IOException("Legacy channel disabled");
                                String fileUrl = base + "/data/" + rel;
                                downloadToFile(fileUrl, dst, key);
                                localHashes.put(keyPath, sha);
                                updated++;
                            }
                            if (i % 8 == 0 || i == files.length() - 1) {
                                int pct = 10 + (int) ((i + 1) * 80.0 / total);
                                emitProgress(pct, "Sincronizando datos y fotos (" + (i + 1) + "/" + files.length() + ")...", false, false);
                            }
                        }
                    }

                    JSONObject uiMod = manifest.optJSONObject("ui_mobile");
                    if (uiMod != null && !isGh) {
                        String uiSha = uiMod.optString("sha256", "");
                        File uiDst = new File(otaRoot, "ui/index.html");
                        if (!uiSha.equals(localHashes.optString("ui/index.html", "")) || !uiDst.exists()) {
                            emitProgress(94, "Actualizando interfaz móvil...", false, false);
                            downloadToFile(base + "/ui/mobile/index.html", uiDst, key);
                            localHashes.put("ui/index.html", uiSha);
                            updated++;
                        }
                    }

                    writeLocalHashes(localHashes);
                    String newVer = manifest.optString("data_version", "OTA");
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(KEY_DATA_VER, newVer).apply();
                    emitProgress(100, "✅ Actualización completa (" + updated + " archivos actualizados). Recargando...", true, false);
                } catch (Exception e) {
                    emitProgress(0, "Error en actualización OTA: " + e.getMessage(), true, true);
                }
            });
        }

        @JavascriptInterface
        public void openExternalUrl(String url) {
            if (url == null || (!url.startsWith("https://") && !url.startsWith("http://"))) return;
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void downloadAndInstallApk(String apkUrl) {
            downloadAndInstallApkWithKey(apkUrl, getUpdateKey());
        }

        @JavascriptInterface
        public void downloadAndInstallApkWithKey(String apkUrl, String apiKey) {
            final String key = apiKey != null ? apiKey.trim() : "";
            executor.execute(() -> {
                try {
                    emitProgress(5, "Descargando nuevo APK...", false, false);
                    File apkFile = new File(getExternalCacheDir(), "LeonidaMap-update.apk");
                    HttpURLConnection conn = (HttpURLConnection) new URL(apkUrl).openConnection();
                    conn.setInstanceFollowRedirects(true);
                    conn.setConnectTimeout(10000);
                    conn.setReadTimeout(60000);
                    if (!key.isEmpty()) conn.setRequestProperty("X-Leonida-Key", key);
                    if (conn.getResponseCode() != 200) {
                        throw new Exception("HTTP " + conn.getResponseCode() + " descargando APK");
                    }
                    long len = conn.getContentLengthLong();
                    try (InputStream in = new BufferedInputStream(conn.getInputStream());
                         FileOutputStream fos = new FileOutputStream(apkFile)) {
                        byte[] buf = new byte[65536];
                        long read = 0;
                        int n;
                        int lastPct = 5;
                        while ((n = in.read(buf)) > 0) {
                            fos.write(buf, 0, n);
                            read += n;
                            if (len > 0) {
                                int pct = (int) (5 + (read * 92L) / len);
                                if (pct >= lastPct + 3) {
                                    lastPct = pct;
                                    emitProgress(pct, "Descargando APK (" + (read / 1048576) + " MB / " + (len / 1048576) + " MB)...", false, false);
                                }
                            }
                        }
                    }
                    emitProgress(100, "APK descargado. Abriendo instalador de Android...", false, false);
                    runOnUiThread(() -> {
                        Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fileprovider", apkFile);
                        Intent intent = new Intent(Intent.ACTION_VIEW);
                        intent.setDataAndType(uri, "application/vnd.android.package-archive");
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(intent);
                    });
                } catch (Exception e) {
                    emitProgress(0, "Error descargando APK: " + e.getMessage(), true, true);
                }
            });
        }
    }
}
