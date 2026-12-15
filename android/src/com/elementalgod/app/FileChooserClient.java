package com.elementalgod.app;

import android.content.Intent;
import android.net.Uri;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;

/** Permite escolher um arquivo de progresso para importar. */
public class FileChooserClient extends WebChromeClient {
    private final MainActivity act;
    FileChooserClient(MainActivity a) { act = a; }

    @Override
    public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (act.pending != null) act.pending.onReceiveValue(null);
        act.pending = cb;
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        try { act.startActivityForResult(Intent.createChooser(i, "Importar progresso"), MainActivity.PICK); }
        catch (Exception e) { act.pending = null; return false; }
        return true;
    }
}
