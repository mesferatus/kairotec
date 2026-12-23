/** A agenda da semana como imagem (PNG) para mandar no WhatsApp/Teams. */
import type { Data } from './types'
import { eventsOn } from './recur'
import { iso } from './date'

export async function semanaComoImagem(d: Data, inicio: Date): Promise<Blob> {
  const W = 1400, H = 820, c = document.createElement('canvas'); c.width = W; c.height = H
  const x = c.getContext('2d')!, cs = getComputedStyle(document.documentElement), v = (k: string, f: string) => cs.getPropertyValue(k).trim() || f
  const bg = v('--bg', '#101418'), card = v('--card', '#1a2028'), txt = v('--text', '#f4f6fb'), muted = v('--muted', '#8a93a3'), acc = v('--accent', '#8fd1c4')
  const font = (w: number, s: number) => `${w} ${s}px Inter, "Segoe UI", system-ui, sans-serif`
  x.fillStyle = bg; x.fillRect(0, 0, W, H)
  const fim = new Date(inicio); fim.setDate(inicio.getDate() + 6)
  x.fillStyle = txt; x.font = font(800, 34); x.fillText('Minha semana', 40, 62)
  x.fillStyle = muted; x.font = font(500, 18); x.fillText(`${inicio.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })} – ${fim.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })}`, 40, 92)
  const colW = (W - 80 - 6 * 12) / 7, top = 120, hoje = iso(new Date())
  const corta = (s: string, max: number) => { if (x.measureText(s).width <= max) return s; let t = s; while (t && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…' }
  for (let i = 0; i < 7; i++) {
    const dia = new Date(inicio); dia.setDate(inicio.getDate() + i); const ds = iso(dia), cx = 40 + i * (colW + 12)
    x.fillStyle = card; x.beginPath(); x.roundRect(cx, top, colW, H - top - 40, 14); x.fill()
    if (ds === hoje) { x.strokeStyle = acc; x.lineWidth = 3; x.stroke() }
    x.fillStyle = ds === hoje ? acc : txt; x.font = font(800, 18); x.fillText(dia.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '').toUpperCase(), cx + 14, top + 30)
    x.fillStyle = muted; x.font = font(600, 16); x.fillText(String(dia.getDate()), cx + colW - 34, top + 30)
    let y = top + 58
    const evs = eventsOn(d.events, ds).filter(e => !e.excecoes?.includes(ds)).sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''))
    for (const e of evs.slice(0, 9)) {
      x.fillStyle = e.color || acc; x.fillRect(cx + 12, y - 14, 4, 34)
      x.fillStyle = muted; x.font = font(600, 13); x.fillText(e.ateDia ? 'dia todo' : `${e.start}–${e.end}`, cx + 22, y)
      x.fillStyle = txt; x.font = font(600, 15); x.fillText(corta(e.title, colW - 34), cx + 22, y + 18); y += 46
    }
    const ts = d.tasks.filter(t => t.due === ds && t.status !== 'done').slice(0, Math.max(0, Math.floor((H - 60 - y) / 26)))
    if (ts.length) { x.fillStyle = muted; x.font = font(700, 12); x.fillText('ENTREGAS', cx + 14, y + 4); y += 24 }
    for (const t of ts) { x.fillStyle = txt; x.font = font(500, 14); x.fillText(corta(`☐ ${t.title}`, colW - 28), cx + 14, y); y += 24 }
    if (!evs.length && !ts.length) { x.fillStyle = muted; x.font = font(500, 14); x.fillText('livre ✨', cx + 14, y) }
  }
  x.fillStyle = muted; x.font = font(500, 13); x.fillText('feito no Kairotec', W - 160, H - 14)
  return await new Promise<Blob>((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('sem imagem')), 'image/png'))
}
