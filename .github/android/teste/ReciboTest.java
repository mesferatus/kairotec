package com.kairotec.app;

import static org.junit.Assert.assertTrue;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import java.io.File;
import java.io.FileOutputStream;
import java.util.Calendar;
import java.util.Locale;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

/** Monta o widget do recibo como a tela inicial monta e salva a imagem (build/recibo) para conferir a olho. */
@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 34, application = android.app.Application.class, qualifiers = "w411dp-h891dp-xxhdpi")
public class ReciboTest {
  private String mostrar(String nome, String forma, String papel, String[] cores, boolean dados, int w, int h) throws Exception {
    Context ctx = RuntimeEnvironment.getApplication();
    Calendar c = Calendar.getInstance();
    String hoje = String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    JSONObject o = new JSONObject("{items:[{t:'Relatorio de estoque com um nome bem comprido',d:'" + hoje + "'},{t:'Velha',d:'2020-01-01'}],events:[{t:'Reunião diária',d:'" + hoje + "',s:'09:00'}]}");
    o.put("impressora", new JSONObject().put("forma", forma).put("papelForma", papel).put("glifo", "✦").put("corpoA", cores[0]).put("corpoB", cores[1]).put("rotulo", cores[2]).put("papel", cores[3]).put("simbolo", "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAZUlEQVR42mNgGAUEACOxCk9E9fxHF7NYVsJIsQXYDCbFIkZKDCbGIiZqGY5LHxOtI5mJWq7HpZ++PqDU9djMoX8cjFqA1wJiyhZSczT9g4hSX6DrH5hIJtcX2PQNXH1ArRpt6AMANXssIqvgjusAAAAASUVORK5CYII="));
    android.content.SharedPreferences.Editor ed = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).edit();
    if (dados) ed.putString("widget", o.toString()); else ed.remove("widget");
    ed.commit();
    Bundle op = new Bundle(); op.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, w); op.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, h);
    float d = ctx.getResources().getDisplayMetrics().density; int pw = Math.round(w * d), ph = Math.round(h * d);
    FrameLayout pai = new FrameLayout(ctx);
    View v = KaiWidgetRecibo.build(ctx, op).apply(ctx, pai); pai.addView(v);
    pai.measure(View.MeasureSpec.makeMeasureSpec(pw, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(ph, View.MeasureSpec.EXACTLY)); pai.layout(0, 0, pw, ph);
    Bitmap b = Bitmap.createBitmap(pw, ph, Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b); k.drawColor(Color.parseColor("#5B7C99")); pai.draw(k);
    File f = new File("build/recibo"); f.mkdirs();
    try (FileOutputStream s = new FileOutputStream(new File(f, nome + ".png"))) { b.compress(Bitmap.CompressFormat.PNG, 90, s); }
    // versão pequena: o CI escreve no log, para ver sem baixar o artefato
    try (FileOutputStream s = new FileOutputStream(new File(f, nome + ".jpg"))) { Bitmap.createScaledBitmap(b, w, h, true).compress(Bitmap.CompressFormat.JPEG, 85, s); }
    // o papel saiu mesmo? (cor do papel perto da borda, abaixo da impressora)
    assertTrue(nome + ": sem papel", Color.red(b.getPixel(Math.round(38 * d), Math.round(86 * d))) > 200);
    // nome comprido não pode vazar do papel para o fundo
    for (int y = Math.round(90 * d); y < ph; y++) assertTrue(nome + ": texto fora do papel", b.getPixel(pw - Math.round(6 * d), y) == Color.parseColor("#5B7C99"));
    return String.valueOf(((ImageView) v.findViewById(R.id.kwr_img)).getContentDescription());
  }

  static final String[] CAFE = { "#6B4A33", "#3D2A1C", "#FFFFFF", "#FEFBF4" }, ROXO = { "#6B2A8F", "#4A1D63", "#FFFFFF", "#F8E8C6" }, CEU = { "#BCD4FF", "#A5C4FF", "#1D1712", "#F9F9F7" };

  @Test public void mostraODia() throws Exception {
    String t = mostrar("1-classica-serrilhado", "classica", "serrilhado", CAFE, true, 320, 360);
    assertTrue(t, t.contains("Reunião diária") && t.contains("Relatorio") && t.contains("Atrasadas: 1"));
  }
  @Test public void formatos() throws Exception {
    mostrar("2-redonda-pergaminho", "redonda", "pergaminho", ROXO, true, 320, 360);
    mostrar("3-nuvem-nuvem", "nuvem", "nuvem", CEU, true, 320, 360);
    mostrar("4-gatinho-ondas", "gatinho", "ondas", CAFE, true, 320, 360);
    mostrar("5-retro-ticket", "retro", "ticket", ROXO, true, 320, 360);
    mostrar("6-classica-caderno", "classica", "caderno", CEU, true, 320, 360);
    mostrar("7-retro-quadriculado", "retro", "quadriculado", CAFE, true, 320, 360);
  }
  @Test public void pequenoESemDados() throws Exception {
    mostrar("8-pequeno", "classica", "serrilhado", CAFE, true, 180, 190);
    String t = mostrar("9-sem-dados", "classica", "serrilhado", CAFE, false, 280, 300);
    assertTrue(t, t.contains("Abra o app"));
  }
}
