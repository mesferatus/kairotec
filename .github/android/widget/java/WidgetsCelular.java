package com.kairotec.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Botão "Adicionar" da tela Widgets: pede ao Android para pôr um widget na tela inicial (a pessoa confirma). */
@CapacitorPlugin(name = "WidgetsCelular")
public class WidgetsCelular extends Plugin {
  private static Class<?> classe(String tipo) {
    switch (tipo == null ? "" : tipo) {
      case "recibo": return KaiWidgetRecibo.class;
      case "dia": return KaiWidget.class;
      case "proxima": return KaiWidgetSmall.class;
      case "mes": return KaiWidgetMes.class;
      case "foco": return KaiWidgetFoco.class;
      default: return null;
    }
  }

  /** Os dados mudaram: redesenha todos agora. */
  @PluginMethod
  public void atualizar(PluginCall call) {
    redesenhar(getContext());
    call.resolve();
  }

  static void redesenhar(Context ctx) {
    try { KaiWidget.refresh(ctx); KaiWidgetSmall.refresh(ctx); KaiWidgetMes.refresh(ctx); KaiWidgetFoco.refresh(ctx); KaiWidgetRecibo.refresh(ctx); } catch (Exception ignored) { }
  }

  /** pediu = o Android aceitou mostrar o pedido; false = a tela inicial deste celular não deixa pedir pelo app. */
  @PluginMethod
  public void adicionar(PluginCall call) {
    Class<?> c = classe(call.getString("tipo"));
    if (c == null) { call.reject("widget desconhecido"); return; }
    boolean pediu = false;
    if (Build.VERSION.SDK_INT >= 26) {
      AppWidgetManager m = AppWidgetManager.getInstance(getContext());
      pediu = m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(getContext(), c), null, null);
    }
    JSObject o = new JSObject(); o.put("pediu", pediu); call.resolve(o);
  }
}
