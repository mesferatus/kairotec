package com.kairotec.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.RemoteViews;
import java.util.Calendar;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Widget do recibo do dia: a impressorinha com o papel (resumo, agenda e entregas de hoje). Tocar abre o recibo no app. */
public class KaiWidgetRecibo extends AppWidgetProvider {
  static final String[] DIAS = { "DOMINGO", "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO" };
  static final int LARGURA = 24;

  @Override
  public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
    for (int id : ids) mgr.updateAppWidget(id, build(ctx, mgr.getAppWidgetOptions(id)));
  }

  /** Mudou de tamanho: cabem mais (ou menos) linhas no papel. */
  @Override
  public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opcoes) {
    mgr.updateAppWidget(id, build(ctx, opcoes));
  }

  static RemoteViews build(Context ctx, Bundle opcoes) {
    RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.kai_widget_recibo);
    int alt = opcoes == null ? 0 : opcoes.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
    float escala = Math.max(1f, ctx.getResources().getConfiguration().fontScale);
    // 84dp = impressora + margens do papel; cada linha tem uns 17dp
    if (alt > 0) v.setInt(R.id.kwr_papel, "setMaxLines", Math.max(3, (int) ((alt - 84) / (17 * escala))));
    try {
      String raw = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).getString("widget", null);
      if (raw != null) v.setTextViewText(R.id.kwr_papel, papel(new JSONObject(raw), Calendar.getInstance()));
    } catch (Exception ignored) { }
    Intent abrir = new Intent(ctx, MainActivity.class).setAction("com.kairotec.app.ATALHO").setData(Uri.parse("kairotec://recibo"));
    v.setOnClickPendingIntent(R.id.kwr_root, PendingIntent.getActivity(ctx, 6, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    return v;
  }

  static String linha(String nome, int n) {
    StringBuilder b = new StringBuilder(nome).append(' ');
    String fim = " " + n;
    while (b.length() + fim.length() < LARGURA) b.append('.');
    return b.append(fim).append('\n').toString();
  }

  /** O texto do papel. "Hoje" sai do relógio do celular, então vira o dia mesmo com o app fechado. */
  static String papel(JSONObject o, Calendar c) {
    String hoje = String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    JSONArray evs = o.optJSONArray("events"), its = o.optJSONArray("items");
    StringBuilder agenda = new StringBuilder(), entregas = new StringBuilder();
    int nEv = 0, nHoje = 0, atrasadas = 0;
    for (int i = 0; evs != null && i < evs.length(); i++) {
      JSONObject e = evs.optJSONObject(i);
      if (e != null && hoje.equals(e.optString("d"))) { nEv++; agenda.append(e.optString("s")).append("  ").append(e.optString("t")).append('\n'); }
    }
    for (int i = 0; its != null && i < its.length(); i++) {
      JSONObject t = its.optJSONObject(i); if (t == null) continue;
      int q = t.optString("d").compareTo(hoje);
      if (q < 0) atrasadas++;
      else if (q == 0) { nHoje++; entregas.append("[ ] ").append(t.optString("t")).append('\n'); }
    }
    String sep = "- - - - - - - - - - - -\n";
    return DIAS[c.get(Calendar.DAY_OF_WEEK) - 1] + String.format(Locale.US, " · %02d/%02d\n", c.get(Calendar.DAY_OF_MONTH), c.get(Calendar.MONTH) + 1)
      + linha("Compromissos", nEv) + linha("Entregas hoje", nHoje) + linha("Atrasadas", atrasadas)
      + sep + "AGENDA\n" + (nEv > 0 ? agenda : "dia livre ✿\n")
      + sep + "ENTREGAS DE HOJE\n" + (nHoje > 0 ? entregas : "nenhuma 🎉\n")
      + sep + "obrigada pela visita ✿";
  }

  public static void refresh(Context ctx) {
    AppWidgetManager m = AppWidgetManager.getInstance(ctx);
    for (int id : m.getAppWidgetIds(new ComponentName(ctx, KaiWidgetRecibo.class))) m.updateAppWidget(id, build(ctx, m.getAppWidgetOptions(id)));
  }
}
