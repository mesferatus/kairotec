package com.kairotec.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Backup automático numa pasta do celular que você escolhe (Downloads, Drive, cartão…). */
@CapacitorPlugin(name = "PastaBackup")
public class PastaBackup extends Plugin {
  private static final String PREF = "pastaBackup";

  private Uri pasta() {
    String s = getContext().getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).getString(PREF, null);
    return s == null ? null : Uri.parse(s);
  }

  @PluginMethod
  public void escolher(PluginCall call) {
    Intent it = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
    it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
    startActivityForResult(call, it, "escolhida");
  }

  @ActivityCallback
  private void escolhida(PluginCall call, ActivityResult r) {
    if (call == null) return;
    if (r.getResultCode() != Activity.RESULT_OK || r.getData() == null || r.getData().getData() == null) { call.reject("cancelado"); return; }
    Uri u = r.getData().getData();
    getContext().getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
    getContext().getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).edit().putString(PREF, u.toString()).apply();
    JSObject o = new JSObject(); o.put("nome", nomeDe(u)); call.resolve(o);
  }

  @PluginMethod
  public void info(PluginCall call) {
    Uri u = pasta(); JSObject o = new JSObject(); o.put("nome", u == null ? null : nomeDe(u)); call.resolve(o);
  }

  @PluginMethod
  public void esquecer(PluginCall call) {
    Uri u = pasta();
    if (u != null) try { getContext().getContentResolver().releasePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception ignored) { }
    getContext().getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).edit().remove(PREF).apply();
    call.resolve();
  }

  /** Grava (ou regrava) o arquivo `nome` na pasta escolhida. */
  @PluginMethod
  public void salvar(PluginCall call) {
    Uri arvore = pasta(); String nome = call.getString("nome"), texto = call.getString("texto");
    if (arvore == null || nome == null || texto == null) { call.reject("sem pasta"); return; }
    try {
      String raiz = DocumentsContract.getTreeDocumentId(arvore);
      Uri pai = DocumentsContract.buildDocumentUriUsingTree(arvore, raiz), filhos = DocumentsContract.buildChildDocumentsUriUsingTree(arvore, raiz), alvo = null;
      try (Cursor c = getContext().getContentResolver().query(filhos, new String[] { DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME }, null, null, null)) {
        while (c != null && c.moveToNext()) if (nome.equals(c.getString(1))) { alvo = DocumentsContract.buildDocumentUriUsingTree(arvore, c.getString(0)); break; }
      }
      if (alvo == null) alvo = DocumentsContract.createDocument(getContext().getContentResolver(), pai, "application/json", nome);
      try (OutputStream out = getContext().getContentResolver().openOutputStream(alvo, "wt")) { out.write(texto.getBytes(StandardCharsets.UTF_8)); }
      call.resolve();
    } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
  }

  private String nomeDe(Uri u) {
    String id = DocumentsContract.getTreeDocumentId(u); int i = id.indexOf(':');
    return i >= 0 ? id.substring(i + 1).replace("primary", "").isEmpty() ? "Armazenamento" : id.substring(i + 1) : id;
  }
}
