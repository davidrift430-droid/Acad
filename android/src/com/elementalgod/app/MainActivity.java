package com.elementalgod.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;

/** Elemental God: o jogo roda inteiro offline a partir de assets/www. */
public class MainActivity extends Activity {
    private WebView web;
    ValueCallback<Uri[]> pending;
    static final int PICK = 41;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xFF0B0A24);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(this), "AndroidBridge");
        web.setWebViewClient(new LocalOnlyClient());
        web.setWebChromeClient(new FileChooserClient(this));
        setContentView(web);
        if (state != null) web.restoreState(state);
        else web.loadUrl("file:///android_asset/www/index.html");
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == PICK && pending != null) {
            Uri u = (res == RESULT_OK && data != null) ? data.getData() : null;
            pending.onReceiveValue(u == null ? null : new Uri[]{u});
            pending = null;
            return;
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    public void onBackPressed() {
        String js = "(function(){var o=document.querySelector('#overlay:not(.hidden) [data-ok]');if(o){o.click();return 1;}"
            + "if(window.EG&&EG.Panels&&EG.Panels.isOpen()){EG.Panels.close();return 1;}"
            + "var m=document.querySelector('#menu.open');if(m){m.classList.remove('open');return 1;}return 0;})()";
        web.evaluateJavascript(js, r -> { if (!"1".equals(r)) finish(); });
    }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
