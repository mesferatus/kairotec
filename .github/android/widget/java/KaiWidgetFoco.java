package com.kairotec.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.SystemClock;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/** Widget de foco: começa e para o cronômetro sem abrir o app. As sessões entram no app na próxima vez que ele abrir
 *  (Preferences "focoWidgetFeito": [{start, end}] em ISO). */
public class KaiWidgetFoco extends AppWidgetProvider {
  static final String ALTERNAR = "com.kairotec.app.FOCO_ALTERNAR";

  @Override
  public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
    for (int id : ids) mgr.updateAppWidget(id, build(ctx));
  }

  @Override
  public void onReceive(Context ctx, Intent it) {
    super.onReceive(ctx, it);
    if (!ALTERNAR.equals(it.getAction())) return;
    SharedPreferences p = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
    long ini = p.getLong("focoWidgetIni", 0), agora = System.currentTimeMillis();
    if (ini == 0) p.edit().putLong("focoWidgetIni", agora).apply();
    else {
      try {
        JSONArray l = new JSONArray(p.getString("focoWidgetFeito", "[]"));
        if (agora - ini >= 60000) { JSONObject s = new JSONObject(); s.put("start", iso(ini)); s.put("end", iso(agora)); l.put(s); }
        p.edit().putString("focoWidgetFeito", l.toString()).remove("focoWidgetIni").apply();
      } catch (Exception e) { p.edit().remove("focoWidgetIni").apply(); }
    }
    refresh(ctx);
  }

  static String iso(long ms) {
    SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US); f.setTimeZone(TimeZone.getTimeZone("UTC"));
    return f.format(new Date(ms));
  }

  static RemoteViews build(Context ctx) {
    RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.kai_widget_foco);
    long ini = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).getLong("focoWidgetIni", 0);
    boolean rodando = ini > 0;
    long base = SystemClock.elapsedRealtime() - (rodando ? System.currentTimeMillis() - ini : 0);
    v.setChronometer(R.id.kwf_tempo, base, null, rodando);
    v.setTextViewText(R.id.kwf_btn, rodando ? "■ Parar" : "▶ Focar");
    v.setTextViewText(R.id.kwf_sub, rodando ? "Focando… a Kai guarda o tempo" : "Foco sem abrir o app");
    Intent t = new Intent(ctx, KaiWidgetFoco.class).setAction(ALTERNAR);
    v.setOnClickPendingIntent(R.id.kwf_btn, PendingIntent.getBroadcast(ctx, 4, t, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    return v;
  }

  public static void refresh(Context ctx) {
    AppWidgetManager m = AppWidgetManager.getInstance(ctx);
    int[] ids = m.getAppWidgetIds(new ComponentName(ctx, KaiWidgetFoco.class));
    for (int id : ids) m.updateAppWidget(id, build(ctx));
  }
}
