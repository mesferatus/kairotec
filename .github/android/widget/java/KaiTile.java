package com.kairotec.app;

import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/** Bloco nas configurações rápidas (puxar a barra de cima): toca e abre o app já criando uma tarefa. */
public class KaiTile extends TileService {
  @Override
  public void onStartListening() {
    Tile t = getQsTile(); if (t == null) return;
    t.setState(Tile.STATE_ACTIVE); t.setLabel(getString(R.string.tile_kai)); t.updateTile();
  }

  @Override
  @SuppressWarnings("deprecation")
  public void onClick() {
    Intent it = new Intent(this, MainActivity.class).setAction("com.kairotec.app.ATALHO").setData(Uri.parse("kairotec://nova"))
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(PendingIntent.getActivity(this, 7, it, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    else startActivityAndCollapse(it);
  }
}
