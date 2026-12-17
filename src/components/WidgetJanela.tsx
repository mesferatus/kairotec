import { useEffect, useState } from 'react'
import { WidgetVista } from './WidgetVista'
import { KEY } from '../lib/persist'
import { lerDados, temaDe } from '../lib/lerdados'
import type { Data, WidgetCfg } from '../lib/types'

/*
 * Janelinha de um widget na área de trabalho do PC (?widget=<id>). Recebe a configuração do processo do app
 * (muda na hora quando você mexe na tela Widgets) e só lê os dados — quem grava é a janela principal.
 */
export function WidgetJanela({ id }: { id: string }) {
  const [cfg, setCfg] = useState<WidgetCfg | null>(null)
  const [data, setData] = useState<Data | null>(null)
  const [foto, setFoto] = useState<string | null>(null)
  const d = window.kairotecDesktop

  useEffect(() => {
    document.documentElement.classList.add('widget')
    const ler = () => lerDados().then(x => { if (x) { temaDe(x); setData(x) } })
    void ler()
    void d?.widgetCfg?.(id).then(c => c && setCfg(c))
    d?.onWidgetCfg?.(c => { if (c.id === id) setCfg(c) })
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) void ler() }
    window.addEventListener('storage', onStorage)
    const t = setInterval(ler, 60_000)
    return () => { window.removeEventListener('storage', onStorage); clearInterval(t) }
  }, [id, d])

  // fotos: uma por vez, trocando no intervalo escolhido
  useEffect(() => {
    if (cfg?.tipo !== 'fotos' || !d?.foto) return
    let i = 0
    const prox = () => d.foto!(id, i++).then(r => setFoto(r?.url ?? null))
    void prox()
    const t = setInterval(prox, Math.max(5, cfg.intervalo ?? 30) * 1000)
    return () => clearInterval(t)
  }, [cfg?.tipo, cfg?.intervalo, cfg?.id, id, d])

  if (!cfg) return null
  return <div className="wj">
    <div className="wj-bar"><span className="wj-arrasta" title="Arraste para mover">⠿</span><button className="wj-x" onClick={() => d?.widgetFechar?.(id)} aria-label="Tirar da área de trabalho" title="Tirar da área de trabalho">✕</button></div>
    <WidgetVista cfg={cfg} data={data} foto={foto} />
  </div>
}
