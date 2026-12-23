package com.kairotec.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Lembrete por lugar com o app fechado: usa o alerta de proximidade do próprio Android (sem Google Play Services).
 * O app grava os lembretes pendentes em Preferences "lugaresAlerta" ([{id, texto, lat, lon, raio}]); ao sair do app,
 * eles são registrados. Ao chegar, sai a notificação e o id vai para "lugaresDisparados" (o app marca como feito).
 * Com o app fechado, o Android exige a permissão de localização "Permitir o tempo todo".
 */
public class LugarAlerta extends BroadcastReceiver {
  static final String CANAL = "kai-lugar";

  static int codigo(String id) { return 7000 + Math.abs(id.hashCode() % 1000000); }

  static PendingIntent intencao(Context ctx, String id, String texto) {
    Intent it = new Intent(ctx, LugarAlerta.class).setAction("com.kairotec.app.LUGAR").setData(Uri.parse("kairotec-lugar://" + id)).putExtra("id", id).putExtra("texto", texto);
    return PendingIntent.getBroadcast(ctx, codigo(id), it, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
  }

  /** Registra (de novo) todos os alertas pendentes. Chamado ao sair do app. */
  @SuppressWarnings("MissingPermission")
  static void registrar(Context ctx) {
    try {
      if (ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
        && ctx.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) return;
      SharedPreferences p = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
      LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
      JSONArray antes = new JSONArray(p.getString("lugaresRegistrados", "[]"));
      for (int i = 0; i < antes.length(); i++) lm.removeProximityAlert(intencao(ctx, antes.getString(i), ""));
      JSONArray l = new JSONArray(p.getString("lugaresAlerta", "[]")), feitos = new JSONArray();
      for (int i = 0; i < l.length(); i++) {
        JSONObject a = l.getJSONObject(i); String id = a.getString("id");
        lm.addProximityAlert(a.getDouble("lat"), a.getDouble("lon"), (float) Math.max(100, a.optDouble("raio", 200)), -1, intencao(ctx, id, a.optString("texto")));
        feitos.put(id);
      }
      p.edit().putString("lugaresRegistrados", feitos.toString()).apply();
    } catch (Exception ignored) { }
  }

  @Override
  public void onReceive(Context ctx, Intent it) {
    if (!it.getBooleanExtra(LocationManager.KEY_PROXIMITY_ENTERING, false)) return;
    String id = it.getStringExtra("id"), texto = it.getStringExtra("texto");
    if (id == null) return;
    try {
      SharedPreferences p = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
      JSONArray d = new JSONArray(p.getString("lugaresDisparados", "[]")); d.put(id);
      p.edit().putString("lugaresDisparados", d.toString()).apply();
      LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
      lm.removeProximityAlert(intencao(ctx, id, ""));
      NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
      if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CANAL, "Lembretes por lugar", NotificationManager.IMPORTANCE_HIGH));
      PendingIntent abrir = PendingIntent.getActivity(ctx, codigo(id), new Intent(ctx, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
      android.app.Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new android.app.Notification.Builder(ctx, CANAL) : new android.app.Notification.Builder(ctx);
      b.setSmallIcon(R.drawable.ic_tile_kai).setContentTitle("📍 Kai lembrando").setContentText(texto == null ? "Você chegou" : texto).setAutoCancel(true).setContentIntent(abrir);
      nm.notify(codigo(id), b.build());
    } catch (Exception ignored) { }
  }
}
