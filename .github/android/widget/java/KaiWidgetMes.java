package com.kairotec.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.widget.RemoteViews;
import java.util.Calendar;
import java.util.Locale;
import org.json.JSONObject;

/** Widget do mês: calendário com bolinhas nos dias com evento (lilás) e entrega (laranja). Desenhado como imagem. */
public class KaiWidgetMes extends AppWidgetProvider {
  static final String[] MESES = { "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro" };

  @Override
  public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
    for (int id : ids) mgr.updateAppWidget(id, build(ctx));
  }

  static RemoteViews build(Context ctx) {
    RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.kai_widget_mes);
    JSONObject marcas = new JSONObject();
    try {
      String raw = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).getString("widget", null);
      if (raw != null) { JSONObject j = new JSONObject(raw).optJSONObject("marcas"); if (j != null) marcas = j; }
    } catch (Exception ignored) { }
    v.setImageViewBitmap(R.id.kwm_img, desenhar(marcas));
    Intent open = new Intent(ctx, MainActivity.class).setAction("com.kairotec.app.ATALHO").setData(android.net.Uri.parse("kairotec://agenda"));
    v.setOnClickPendingIntent(R.id.kwm_root, PendingIntent.getActivity(ctx, 3, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    return v;
  }

  static Bitmap desenhar(JSONObject marcas) {
    int W = 700, H = 640, cw = W / 7;
    Bitmap b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
    Canvas c = new Canvas(b);
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    Calendar hoje = Calendar.getInstance();
    int ano = hoje.get(Calendar.YEAR), mes = hoje.get(Calendar.MONTH), dia = hoje.get(Calendar.DAY_OF_MONTH);
    p.setColor(Color.parseColor("#FFFBFF")); p.setTextSize(44); p.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
    c.drawText(MESES[mes] + " " + ano, 10, 50, p);
    String[] wd = { "D", "S", "T", "Q", "Q", "S", "S" };
    p.setTextSize(28); p.setTypeface(Typeface.DEFAULT); p.setColor(Color.parseColor("#C9B8AE")); p.setTextAlign(Paint.Align.CENTER);
    for (int i = 0; i < 7; i++) c.drawText(wd[i], cw * i + cw / 2f, 104, p);
    Calendar x = Calendar.getInstance(); x.set(ano, mes, 1);
    int pri = x.get(Calendar.DAY_OF_WEEK) - 1, n = x.getActualMaximum(Calendar.DAY_OF_MONTH), rh = 84;
    for (int d = 1; d <= n; d++) {
      int k = pri + d - 1, col = k % 7, lin = k / 7;
      float cx = cw * col + cw / 2f, cy = 150 + lin * rh;
      if (d == dia) { p.setColor(Color.parseColor("#F1DABF")); c.drawCircle(cx, cy - 10, 30, p); p.setColor(Color.parseColor("#362417")); }
      else p.setColor(Color.parseColor("#FFFBFF"));
      p.setTextSize(32); p.setTypeface(Typeface.create(Typeface.DEFAULT, d == dia ? Typeface.BOLD : Typeface.NORMAL));
      c.drawText(String.valueOf(d), cx, cy, p);
      String m = marcas.optString(String.format(Locale.US, "%04d-%02d-%02d", ano, mes + 1, d), "");
      float dx = m.length() == 2 ? -8 : 0;
      if (m.contains("e")) { p.setColor(Color.parseColor("#B79CFF")); c.drawCircle(cx + dx, cy + 18, 6, p); dx += 16; }
      if (m.contains("t")) { p.setColor(Color.parseColor("#FF9F5A")); c.drawCircle(cx + dx, cy + 18, 6, p); }
    }
    return b;
  }

  public static void refresh(Context ctx) {
    AppWidgetManager m = AppWidgetManager.getInstance(ctx);
    int[] ids = m.getAppWidgetIds(new ComponentName(ctx, KaiWidgetMes.class));
    for (int id : ids) m.updateAppWidget(id, build(ctx));
  }
}
