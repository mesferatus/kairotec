package com.kairotec.app;

import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import org.json.JSONObject;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle saved) {
    registerPlugin(PastaBackup.class);
    registerPlugin(WidgetsCelular.class);
    super.onCreate(saved);
    keepShared(getIntent());
    keepShortcut(getIntent());
    keepInstaller();
    keepFontScale();
  }

  /** Tamanho de fonte do celular: a tela do app fica no tamanho dela (sem quebrar o layout) e o texto das notas
   *  acompanha a escala do sistema (Preferences "escalaFonte", lida pelo caderno). */
  private void keepFontScale() {
    try {
      float k = getResources().getConfiguration().fontScale;
      getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).edit().putString("escalaFonte", String.valueOf(k)).apply();
      if (getBridge() != null && getBridge().getWebView() != null) getBridge().getWebView().getSettings().setTextZoom(100);
    } catch (Exception ignored) { }
  }

  @Override
  public void onResume() {
    super.onResume();
    keepFontScale();
  }

  /** Instalado pela Play Store? (Preferences "loja" = "1": a loja cuida das atualizações, o app não mostra aviso de APK novo) */
  @SuppressWarnings("deprecation")
  private void keepInstaller() {
    try {
      String quem = android.os.Build.VERSION.SDK_INT >= 30
        ? getPackageManager().getInstallSourceInfo(getPackageName()).getInstallingPackageName()
        : getPackageManager().getInstallerPackageName(getPackageName());
      getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).edit().putString("loja", "com.android.vending".equals(quem) ? "1" : "0").apply();
    } catch (Exception ignored) { }
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    keepShared(intent);
    keepShortcut(intent);
  }

  /** Atalho do ícone (segurar o ícone do app): guarda a tela pedida (Preferences "atalho"). */
  private void keepShortcut(Intent it) {
    try {
      if (it == null || !"com.kairotec.app.ATALHO".equals(it.getAction()) || it.getData() == null) return;
      getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).edit().putString("atalho", it.getData().getHost()).apply();
    } catch (Exception ignored) { }
  }

  /** "Compartilhar → Kairotec" em outro app: guarda o texto para a Kai ler (Preferences "shared"). */
  private void keepShared(Intent it) {
    try {
      if (it != null && Intent.ACTION_SEND_MULTIPLE.equals(it.getAction())) { keepSharedFiles(it); return; }
      if (it == null || !Intent.ACTION_SEND.equals(it.getAction())) return;
      if (keepSharedFile(it)) return;
      String t = it.getStringExtra(Intent.EXTRA_TEXT), s = it.getStringExtra(Intent.EXTRA_SUBJECT);
      if (t == null || t.trim().isEmpty()) return;
      String all = (s != null && !s.trim().isEmpty() && !t.contains(s) ? s.trim() + " — " : "") + t.trim();
      getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).edit().putString("shared", all).apply();
    } catch (Exception ignored) { }
  }

  /** Foto ou PDF compartilhado: guarda nome, tipo e conteúdo (base64, até 8 MB) em Preferences "sharedFile". */
  private boolean keepSharedFile(Intent it) {
    try {
      Uri u = it.getParcelableExtra(Intent.EXTRA_STREAM);
      if (u == null) return false;
      String mime = it.getType() != null ? it.getType() : getContentResolver().getType(u), name = "arquivo";
      try (Cursor c = getContentResolver().query(u, null, null, null, null)) {
        if (c != null && c.moveToFirst()) { int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME); if (i >= 0) name = c.getString(i); }
      }
      ByteArrayOutputStream out = new ByteArrayOutputStream();
      try (InputStream in = getContentResolver().openInputStream(u)) {
        byte[] buf = new byte[65536]; int n;
        while (in != null && (n = in.read(buf)) > 0) { out.write(buf, 0, n); if (out.size() > 8_000_000) return true; }
      }
      JSONObject j = new JSONObject();
      j.put("name", name); j.put("mime", mime == null ? "" : mime); j.put("b64", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
      getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).edit().putString("sharedFile", j.toString()).apply();
      return true;
    } catch (Exception ignored) { return false; }
  }

  /** Várias fotos compartilhadas de uma vez: viram uma nota só (Preferences "sharedFiles", até 20 fotos / 16 MB). */
  private void keepSharedFiles(Intent it) {
    try {
      java.util.ArrayList<Uri> us = it.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
      if (us == null || us.isEmpty()) return;
      org.json.JSONArray l = new org.json.JSONArray(); long total = 0;
      for (Uri u : us) {
        if (l.length() >= 20) break;
        String mime = getContentResolver().getType(u);
        if (mime == null || !mime.startsWith("image/")) continue;
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (InputStream in = getContentResolver().openInputStream(u)) {
          byte[] buf = new byte[65536]; int n;
          while (in != null && (n = in.read(buf)) > 0) out.write(buf, 0, n);
        }
        total += out.size(); if (total > 16_000_000) break;
        JSONObject j = new JSONObject(); j.put("mime", mime); j.put("b64", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)); l.put(j);
      }
      if (l.length() > 0) getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).edit().putString("sharedFiles", l.toString()).apply();
    } catch (Exception ignored) { }
  }

  @Override
  public void onPause() {
    super.onPause();
    try { KaiWidget.refresh(this); KaiWidgetSmall.refresh(this); KaiWidgetMes.refresh(this); KaiWidgetFoco.refresh(this); KaiWidgetRecibo.refresh(this); } catch (Exception ignored) { }
    LugarAlerta.registrar(this);
  }
}
