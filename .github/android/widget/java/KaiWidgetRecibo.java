package com.kairotec.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.text.TextPaint;
import android.util.Base64;
import android.widget.RemoteViews;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Widget do recibo do dia: a impressorinha com o papel (resumo, agenda e entregas de hoje). Tocar abre o recibo no app.
 * É desenhado como imagem para ter o tema, o formato do papel e o da impressora escolhidos no app (lib/impressora.ts).
 */
public class KaiWidgetRecibo extends AppWidgetProvider {
  static final String[] DIAS = { "DOMINGO", "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO" };

  /** Uma linha do papel. tipo: t título, c centro, h seção, l texto, n nome + número, s separador. */
  static class Linha {
    final char tipo; final String a, b;
    Linha(char tipo, String a, String b) { this.tipo = tipo; this.a = a; this.b = b; }
  }

  @Override
  public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
    for (int id : ids) mgr.updateAppWidget(id, build(ctx, mgr.getAppWidgetOptions(id)));
  }

  /** Mudou de tamanho: redesenha com mais (ou menos) linhas. */
  @Override
  public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opcoes) {
    mgr.updateAppWidget(id, build(ctx, opcoes));
  }

  static RemoteViews build(Context ctx, Bundle op) {
    RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.kai_widget_recibo);
    int w = op == null ? 0 : op.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0), h = op == null ? 0 : op.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
    if (w <= 0) w = 280;
    if (h <= 0) h = 300;
    JSONObject o = null;
    try {
      String raw = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).getString("widget", null);
      if (raw != null) o = new JSONObject(raw);
    } catch (Exception ignored) { }
    List<Linha> linhas = papel(o, Calendar.getInstance());
    // imagem com até 1,2 milhão de pontos: o Android recusa widgets com imagem grande demais
    float d = (float) Math.min(ctx.getResources().getDisplayMetrics().density, Math.sqrt(1200000.0 / (w * (double) h)));
    v.setImageViewBitmap(R.id.kwr_img, desenhar(linhas, o == null ? null : o.optJSONObject("impressora"), w, h, d));
    v.setContentDescription(R.id.kwr_img, texto(linhas));
    Intent abrir = new Intent(ctx, MainActivity.class).setAction("com.kairotec.app.ATALHO").setData(Uri.parse("kairotec://recibo"));
    v.setOnClickPendingIntent(R.id.kwr_root, PendingIntent.getActivity(ctx, 6, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    return v;
  }

  static String texto(List<Linha> ls) {
    StringBuilder b = new StringBuilder("Recibo do dia. ");
    for (Linha l : ls) if (l.tipo != 's') b.append(l.a).append(l.b == null ? "" : ": " + l.b).append(". ");
    return b.toString();
  }

  /** O que sai no papel. "Hoje" vem do relógio do celular, então vira o dia mesmo com o app fechado. */
  static List<Linha> papel(JSONObject o, Calendar c) {
    List<Linha> ls = new ArrayList<>(), agenda = new ArrayList<>(), entregas = new ArrayList<>();
    ls.add(new Linha('t', "KAIROTEC", null));
    ls.add(new Linha('c', DIAS[c.get(Calendar.DAY_OF_WEEK) - 1] + String.format(Locale.US, " · %02d/%02d", c.get(Calendar.DAY_OF_MONTH), c.get(Calendar.MONTH) + 1), null));
    ls.add(new Linha('s', "", null));
    if (o == null) { ls.add(new Linha('c', "Abra o app uma vez", null)); ls.add(new Linha('c', "para imprimir o seu dia", null)); return ls; }
    String hoje = String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    JSONArray evs = o.optJSONArray("events"), its = o.optJSONArray("items");
    int atrasadas = 0;
    for (int i = 0; evs != null && i < evs.length(); i++) {
      JSONObject e = evs.optJSONObject(i);
      if (e != null && hoje.equals(e.optString("d"))) agenda.add(new Linha('l', e.optString("s") + "  " + e.optString("t"), null));
    }
    for (int i = 0; its != null && i < its.length(); i++) {
      JSONObject t = its.optJSONObject(i); if (t == null) continue;
      int q = t.optString("d").compareTo(hoje);
      if (q < 0) atrasadas++;
      else if (q == 0) entregas.add(new Linha('l', "[ ] " + t.optString("t"), null));
    }
    ls.add(new Linha('n', "Compromissos", "" + agenda.size()));
    ls.add(new Linha('n', "Entregas hoje", "" + entregas.size()));
    ls.add(new Linha('n', "Atrasadas", "" + atrasadas));
    ls.add(new Linha('s', "", null));
    ls.add(new Linha('h', "AGENDA", null));
    if (agenda.isEmpty()) ls.add(new Linha('l', "dia livre", null)); else ls.addAll(agenda);
    ls.add(new Linha('s', "", null));
    ls.add(new Linha('h', "ENTREGAS DE HOJE", null));
    if (entregas.isEmpty()) ls.add(new Linha('l', "nenhuma", null)); else ls.addAll(entregas);
    ls.add(new Linha('s', "", null));
    ls.add(new Linha('c', "obrigada pela visita — Kai", null));
    return ls;
  }

  static int cor(JSONObject e, String k, String padrao) {
    try { return Color.parseColor(e == null ? padrao : e.optString(k, padrao)); } catch (Exception x) { return Color.parseColor(padrao); }
  }

  /** Medidas em dp; `d` = pontos da imagem por dp. A Kai (40dp) fica por cima, no centro do topo. */
  static Bitmap desenhar(List<Linha> ls, JSONObject e, int w, int h, float d) {
    Bitmap b = Bitmap.createBitmap(Math.max(1, Math.round(w * d)), Math.max(1, Math.round(h * d)), Bitmap.Config.ARGB_8888);
    Canvas c = new Canvas(b); c.scale(d, d);
    String forma = e == null ? "classica" : e.optString("forma", "classica"), papel = e == null ? "serrilhado" : e.optString("papelForma", "serrilhado"), glifo = e == null ? "✦" : e.optString("glifo", "✦");
    int corpoA = cor(e, "corpoA", "#6B4A33"), corpoB = cor(e, "corpoB", "#3D2A1C"), tinta = cor(e, "tinta", "#1D1712"), apagada = cor(e, "apagada", "#6B625B"), corPapel = cor(e, "papel", "#FFFDF7");
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);

    // ----- papel (primeiro, para sair de baixo da impressora) -----
    float lh = 16, topo = 76, px = 26, pw = w - 2 * px, rodape = "pergaminho".equals(papel) ? 18 : 10, dentro = "caderno".equals(papel) ? 28 : 14;
    int cabem = Math.max(1, (int) ((h - topo - rodape - 16) / lh));
    boolean cortou = ls.size() > cabem;
    List<Linha> vis = cortou ? new ArrayList<>(ls.subList(0, Math.max(1, cabem))) : ls;
    if (cortou && vis.size() > 1) vis.set(vis.size() - 1, new Linha('c', "…", null));
    float fim = topo + 8 + vis.size() * lh + 8;
    Path f = new Path();
    f.addRect(px, topo - 4, px + pw, fim, Path.Direction.CW);
    if ("serrilhado".equals(papel) || "caderno".equals(papel) || "quadriculado".equals(papel)) {
      int n = Math.round(pw / 10); float q = pw / n;
      Path z = new Path(); z.moveTo(px, fim - .5f);
      for (int i = 0; i < n; i++) { z.lineTo(px + q * (i + .5f), fim + 6); z.lineTo(px + q * (i + 1), fim - .5f); }
      z.close(); f.op(z, Path.Op.UNION);
    } else if ("ondas".equals(papel) || "nuvem".equals(papel)) {
      int n = Math.round(pw / 16); float q = pw / n;
      Path o = new Path(); for (int i = 0; i < n; i++) o.addCircle(px + q * (i + .5f), fim, q / 2, Path.Direction.CW);
      if ("nuvem".equals(papel)) { int m = Math.max(1, Math.round((fim - topo) / 16)); float r = (fim - topo) / m; for (int i = 0; i < m; i++) { o.addCircle(px, topo + r * (i + .5f), r / 2, Path.Direction.CW); o.addCircle(px + pw, topo + r * (i + .5f), r / 2, Path.Direction.CW); } }
      f.op(o, Path.Op.UNION);
    } else if ("ticket".equals(papel)) {
      Path o = new Path(); for (float y = topo + 14; y < fim - 6; y += 24) { o.addCircle(px, y, 5, Path.Direction.CW); o.addCircle(px + pw, y, 5, Path.Direction.CW); }
      f.op(o, Path.Op.DIFFERENCE);
    }
    p.setColor(corPapel); c.drawPath(f, p);
    c.save(); c.clipPath(f);
    if ("quadriculado".equals(papel)) { p.setColor(0x22466EAA); for (float x = px; x < px + pw; x += 11) c.drawRect(x, topo, x + .8f, fim + 8, p); for (float y = topo; y < fim + 8; y += 11) c.drawRect(px, y, px + pw, y + .8f, p); }
    if ("caderno".equals(papel)) { p.setColor(0x38466EAA); for (int i = 1; i <= vis.size(); i++) c.drawRect(px, topo + 8 + i * lh, px + pw, topo + 8 + i * lh + .8f, p); p.setColor(0x73D65050); c.drawRect(px + 20, topo - 4, px + 21, fim + 8, p); }
    if ("pergaminho".equals(papel)) { p.setShader(new LinearGradient(px, 0, px + pw, 0, new int[] { 0x40785014, 0x00785014, 0x00785014, 0x40785014 }, new float[] { 0, .1f, .9f, 1 }, Shader.TileMode.CLAMP)); c.drawRect(px, topo - 4, px + pw, fim, p); p.setShader(null); }
    c.restore();
    if ("pergaminho".equals(papel)) { p.setShader(new LinearGradient(0, fim - 4, 0, fim + 12, new int[] { 0xFFD9C08E, corPapel, 0xFFC4A568 }, null, Shader.TileMode.CLAMP)); c.drawRoundRect(new RectF(px - 8, fim - 4, px + pw + 8, fim + 12), 8, 8, p); p.setShader(null); }

    // ----- texto -----
    TextPaint t = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    float esq = px + dentro, dir = px + pw - 14, larg = dir - esq, meio = (esq + dir) / 2, y = topo + 8;
    for (Linha l : vis) {
      float base = y + 12; y += lh;
      t.setTypeface(Typeface.create(Typeface.MONOSPACE, l.tipo == 't' || l.tipo == 'h' ? Typeface.BOLD : Typeface.NORMAL));
      t.setTextSize(l.tipo == 't' ? 13 : 11.5f); t.setColor(l.tipo == 's' || l.tipo == 'c' ? apagada : tinta);
      if (l.tipo == 's') {
        t.setTextAlign(Paint.Align.CENTER); c.drawText(glifo, meio, base, t);
        for (float x = 14; x < larg / 2; x += 9) { c.drawRect(meio + x - 2.5f, base - 4.5f, meio + x + 2.5f, base - 3.5f, t); c.drawRect(meio - x - 2.5f, base - 4.5f, meio - x + 2.5f, base - 3.5f, t); }
      } else if (l.tipo == 't' || l.tipo == 'c') {
        t.setTextAlign(Paint.Align.CENTER); String comEnfeite = glifo + " " + l.a + " " + glifo; c.drawText(l.tipo == 't' && t.measureText(comEnfeite) <= larg ? comEnfeite : corta(l.a, t, larg), meio, base, t);
      } else if (l.tipo == 'n') {
        t.setTextAlign(Paint.Align.LEFT); c.drawText(l.a, esq, base, t);
        float de = esq + t.measureText(l.a) + 6, ate = dir - t.measureText(l.b) - 6;
        t.setTextAlign(Paint.Align.RIGHT); c.drawText(l.b, dir, base, t);
        for (float x = ate; x > de; x -= 5) c.drawCircle(x, base - 1.5f, .8f, t);
      } else { t.setTextAlign(Paint.Align.LEFT); c.drawText(corta(l.a, t, larg), esq, base, t); }
    }

    // ----- impressora -----
    float ix = 8, iw = w - 16, iy = 28, ih = 44;
    p.setColor(0xE6000000); c.drawRoundRect(new RectF(px - 6, iy + ih - 4, px + pw + 6, iy + ih + 6), 4, 4, p);
    Path corpo = new Path(); RectF r = new RectF(ix, iy, ix + iw, iy + ih);
    float raio = "redonda".equals(forma) ? 22 : "retro".equals(forma) ? 6 : 16;
    corpo.addRoundRect(r, raio, raio, Path.Direction.CW);
    if ("gatinho".equals(forma)) {
      Path o = new Path(); o.moveTo(ix + 14, iy + 8); o.lineTo(ix + 22, iy - 14); o.lineTo(ix + 46, iy + 2); o.lineTo(ix + 46, iy + 8); o.close();
      float dx = ix + iw; o.moveTo(dx - 14, iy + 8); o.lineTo(dx - 22, iy - 14); o.lineTo(dx - 46, iy + 2); o.lineTo(dx - 46, iy + 8); o.close();
      corpo.op(o, Path.Op.UNION);
    } else if ("nuvem".equals(forma)) {
      Path o = new Path(); int n = Math.max(3, Math.round((iw - 20) / 52)); float q = (iw - 20) / n;
      for (int i = 0; i < n; i++) o.addCircle(ix + 10 + q * (i + .5f), iy + 10, q * .52f, Path.Direction.CW);
      Path lim = new Path(); lim.addRect(ix, iy - 20, ix + iw, iy + ih, Path.Direction.CW); o.op(lim, Path.Op.INTERSECT); corpo.op(o, Path.Op.UNION);
    }
    p.setShader(new LinearGradient(0, iy - 10, 0, iy + ih, corpoA, corpoB, Shader.TileMode.CLAMP)); c.drawPath(corpo, p); p.setShader(null);
    if ("retro".equals(forma)) {
      c.save(); c.clipPath(corpo); p.setColor(0x55000000); c.drawRect(ix, iy + ih - 8, ix + iw, iy + ih, p); c.restore();
      p.setColor(cor(e, "botao", "#F1DABF")); for (int i = 0; i < 4; i++) c.drawCircle(ix + 14 + i * 9, iy + ih - 4, 2, p);
    }
    t.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.NORMAL)); t.setTextSize(11.5f); t.setColor(cor(e, "rotulo", "#FFFFFF")); t.setTextAlign(Paint.Align.CENTER);
    c.drawText("recibo do dia", w / 2f, iy + ("retro".equals(forma) ? 27 : 31), t);
    try {
      byte[] png = e == null ? new byte[0] : Base64.decode(e.optString("simbolo", ""), Base64.DEFAULT);
      Bitmap s = png.length == 0 ? null : BitmapFactory.decodeByteArray(png, 0, png.length);
      if (s != null && w >= 220) { /* no widget estreito o selo cobriria o título */ float sy = iy + ("retro".equals(forma) ? 18 : 22); p.setFilterBitmap(true); p.setColor(corPapel); c.drawCircle(ix + iw - 28, sy, 14, p); c.drawBitmap(s, null, new RectF(ix + iw - 38, sy - 10, ix + iw - 18, sy + 10), p); }
    } catch (Exception ignored) { }
    return b;
  }

  static String corta(String s, TextPaint t, float larg) {
    if (t.measureText(s) <= larg) return s;
    int n = s.length();
    while (n > 0 && t.measureText(s.substring(0, n).trim() + "…") > larg) n--;
    if (n > 0 && Character.isHighSurrogate(s.charAt(n - 1))) n--; // não parte um emoji ao meio
    return s.substring(0, n).trim() + "…";
  }

  public static void refresh(Context ctx) {
    AppWidgetManager m = AppWidgetManager.getInstance(ctx);
    for (int id : m.getAppWidgetIds(new ComponentName(ctx, KaiWidgetRecibo.class))) m.updateAppWidget(id, build(ctx, m.getAppWidgetOptions(id)));
  }
}
