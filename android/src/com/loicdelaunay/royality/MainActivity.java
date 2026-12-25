package com.loicdelaunay.royality;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.OutputStream;

/** Le jeu en ligne, en plein écran et en paysage. Il reste donc à jour sans réinstaller l'application. */
public final class MainActivity extends Activity {
    private static final String HOST = "loicdelaunay.com", FOLDER = "/royality", HOME = "https://" + HOST + FOLDER + "/";
    private static final int SAVE = 1, MAX_FILE = 8 * 1024 * 1024;

    private FrameLayout root;
    private WebView web;
    private View offline;
    private boolean failed;
    private byte[] pending;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        WindowManager.LayoutParams p = getWindow().getAttributes();
        if (Build.VERSION.SDK_INT >= 28) p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        getWindow().setAttributes(p);
        // On regarde souvent ses héros sans toucher l'écran.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this);
        setContentView(root);
        // En plein écran, le clavier recouvrirait les champs du compte : la page se serre au-dessus de lui.
        if (Build.VERSION.SDK_INT >= 30) root.setOnApplyWindowInsetsListener((v, insets) -> { v.setPadding(0, 0, 0, insets.getInsets(WindowInsets.Type.ime()).bottom); return insets; });
        offline = offlineView();
        open();
        Uri link = ours(getIntent().getData());
        if (state == null || web.restoreState(state) == null) web.loadUrl(link != null ? link.toString() : HOME);
    }

    /** Une adresse du jeu, et rien d'autre : la page a le droit d'enregistrer un fichier, une page étrangère non. */
    private static Uri ours(Uri u) {
        if (u == null || !"https".equals(u.getScheme()) || !HOST.equals(u.getAuthority()) || u.getPath() == null) return null;
        String path = u.getPath();
        return path.equals(FOLDER) || path.startsWith(FOLDER + "/") ? u : null;
    }

    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.night));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100); // la taille de l'interface se règle dans le jeu
        web.addJavascriptInterface(new Bridge(), "RoyalityApp");
        web.setWebViewClient(new Client());
        root.addView(web, 0, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private final class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (!r.isForMainFrame() || ours(r.getUrl()) != null) return false;
            String scheme = r.getUrl().getScheme();
            if ("https".equals(scheme) || "http".equals(scheme) || "mailto".equals(scheme)) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { /* rien pour l'ouvrir */ }
            }
            return true;
        }
        @Override
        public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) { failed = false; }
        @Override
        public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
            if (!r.isForMainFrame()) return;
            Log.w("Royality", "page inaccessible : " + e.getErrorCode() + " " + e.getDescription());
            failed = true;
            offline.setVisibility(View.VISIBLE);
            again();
        }
        @Override
        public void onPageFinished(WebView v, String url) { if (!failed) offline.setVisibility(View.GONE); }
        /** Moteur arrêté par Android faute de mémoire : on rouvre le jeu, qui propose de reprendre la partie. */
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            root.removeView(web);
            web.destroy();
            open();
            web.loadUrl(HOME);
            return true;
        }
    }

    /** Hors ligne : on retente toutes les quatre secondes, tant que l'application est à l'écran. */
    private final Runnable retry = () -> { if (failed && awake) load(); };
    private boolean awake;
    private void again() { root.removeCallbacks(retry); root.postDelayed(retry, 4000); }
    private void load() { if (web.getUrl() == null || ours(Uri.parse(web.getUrl())) == null) web.loadUrl(HOME); else web.reload(); }

    /** Appelé par la page : une WebView ne sait pas enregistrer d'elle-même un fichier créé par le jeu. */
    private final class Bridge {
        @JavascriptInterface
        public void save(String name, String type, String base64) {
            if (name == null || type == null || base64 == null || base64.length() > MAX_FILE) return;
            final byte[] data;
            try { data = Base64.decode(base64, Base64.DEFAULT); } catch (IllegalArgumentException e) { return; }
            runOnUiThread(() -> {
                pending = data;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE);
                } catch (ActivityNotFoundException e) { pending = null; say(R.string.not_saved); }
            });
        }
    }
    @Override
    protected void onActivityResult(int request, int result, Intent back) {
        byte[] data = pending;
        if (request != SAVE) return;
        pending = null;
        if (result != RESULT_OK || back == null || back.getData() == null) return;
        try (OutputStream out = data == null ? null : getContentResolver().openOutputStream(back.getData())) {
            if (out == null) { say(R.string.not_saved); return; }
            out.write(data);
            say(R.string.saved);
        } catch (java.io.IOException | SecurityException e) { say(R.string.not_saved); }
    }
    private void say(int text) { Toast.makeText(this, text, Toast.LENGTH_LONG).show(); }

    private View offlineView() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(getColor(R.color.night));
        box.setClickable(true);
        float dp = getResources().getDisplayMetrics().density;
        TextView title = new TextView(this), text = new TextView(this);
        title.setText(R.string.offline_title);
        title.setTextSize(26);
        text.setText(R.string.offline_text);
        text.setTextSize(16);
        text.setGravity(Gravity.CENTER);
        text.setMaxWidth((int) (440 * dp));
        text.setPadding(0, (int) (10 * dp), 0, (int) (18 * dp));
        for (TextView t : new TextView[] { title, text }) t.setTextColor(0xFFF6EEDC);
        Button again = new Button(this);
        again.setText(R.string.retry);
        again.setOnClickListener((v) -> load());
        LinearLayout.LayoutParams wrap = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        box.addView(title, wrap); box.addView(text, wrap); box.addView(again, wrap);
        box.setVisibility(View.GONE);
        root.addView(box, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        return box;
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }
    @Override
    public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) hideBars(); }
    @Override
    protected void onNewIntent(Intent i) { super.onNewIntent(i); Uri u = ours(i.getData()); if (u != null) web.loadUrl(u.toString()); }
    /** Retour : l'écran précédent du jeu, qui retient lui-même le joueur en pleine partie. */
    @Override
    public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override
    protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    /** Le jeu se met en pause et sauvegarde quand la page devient cachée. */
    @Override
    protected void onPause() { awake = false; web.onPause(); CookieManager.getInstance().flush(); super.onPause(); }
    @Override
    protected void onResume() { super.onResume(); awake = true; web.onResume(); if (failed) again(); }
    @Override
    protected void onDestroy() { root.removeCallbacks(retry); root.removeView(web); web.destroy(); super.onDestroy(); }
}
