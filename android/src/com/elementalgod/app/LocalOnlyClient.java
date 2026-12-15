package com.elementalgod.app;

import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Mantém a navegação dentro do jogo (somente arquivos locais). */
public class LocalOnlyClient extends WebViewClient {
    @Override
    public boolean shouldOverrideUrlLoading(WebView v, String url) { return !url.startsWith("file:"); }
}
