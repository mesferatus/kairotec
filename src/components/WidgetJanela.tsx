import { useEffect, useRef, useState, type PointerEvent as PE } from 'react'
import { WidgetVista } from './WidgetVista'
import { KEY } from '../lib/persist'
import { lerDados, temaDe } from '../lib/lerdados'
import type { Data, WidgetCfg } from '../lib/types'
import { comIcones } from '../lib/comIcones'

/*
 * Janelinha de um widget na área de trabalho do PC (?widget=<id>). Recebe a configuração do processo do app
 * (muda na hora quando você mexe na tela Widgets) e só lê os dados — quem grava é a janela principal.
 * Arraste em qualquer ponto para mover; puxe o canto ◢ para mudar o tamanho; 🔒 trava no lugar.
 */
export function WidgetJanela({ id }: { id: string }) {
  const [cfg, setCfg] = useState<WidgetCfg | null>(null)
  const [data, setData] = useState<Data | null>(null)
  const [foto, setFoto] = useState<string | null>(null)
  const [vez, setVez] = useState(0)
  const [movendo, setMovendo] = useState(false)
  const arraste = useRef<null | 'mover' | 'tamanho'>(null)
  const d = window.kairotecDesktop

  useEffect(() => {
    document.documentElement.classList.add('widget')
    const ler = () => lerDados().then(x => { if (x) { temaDe(x); setData(x) } })
    void ler()
    void d?.widgetCfg?.(id).then(c => c && setCfg(c))
    d?.onWidgetCfg?.(c => { if (c.id === id) setCfg(c) })
    d?.onWidgetPrint?.(() => { void ler(); setVez(v => v + 1) })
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
  const travado = !!cfg.travado
  const comecar = (modo: 'mover' | 'tamanho') => (e: PE<HTMLElement>) => {
    if (e.button !== 0 || (travado && modo === 'mover') || !d?.widgetArrastar) return
    const alvo = e.target as HTMLElement
    if (modo === 'mover' && alvo.closest('button, textarea, input, a')) return
    e.preventDefault(); e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    arraste.current = modo; setMovendo(true)
    d.widgetArrastar(id, modo, 'inicio')
  }
  const mover = () => { if (arraste.current) d?.widgetArrastar?.(id, arraste.current, 'mover') }
  const soltar = () => { if (!arraste.current) return; d?.widgetArrastar?.(id, arraste.current, 'fim'); arraste.current = null; setMovendo(false) }
  const eventos = { onPointerMove: mover, onPointerUp: soltar, onPointerCancel: soltar }

  return <div className={`wj ${travado ? 'travado' : ''} ${movendo ? 'movendo' : ''}`} onPointerDown={comecar('mover')} {...eventos}>
    <div className="wj-bar"><span className="wj-arrasta" title={travado ? 'Posição travada' : 'Arraste para mover'}>⠿</span>
      <div className="wj-bts">
        {cfg.tipo === 'recibo' && <button className="wj-x" onClick={() => setVez(v => v + 1)} aria-label="Imprimir de novo" title="Imprimir de novo">↻</button>}
        <button className={`wj-x trava ${travado ? 'on' : ''}`} onClick={() => { const t = !travado; setCfg({ ...cfg, travado: t }); d?.widgetMuda?.(id, { travado: t }) }} aria-label={travado ? 'Destravar posição' : 'Travar posição'} title={travado ? 'Destravar posição' : 'Travar posição'}>{comIcones(travado ? '🔒' : '🔓')}</button>
        <button className="wj-x" onClick={() => d?.widgetFechar?.(id)} aria-label="Tirar da área de trabalho" title="Tirar da área de trabalho">✕</button>
      </div>
    </div>
    <WidgetVista cfg={cfg} data={data} foto={foto} vez={vez} onTexto={t => d?.widgetMuda?.(id, { texto: t })} />
    {!travado && <span className="wj-tam" title="Puxe para mudar o tamanho" onPointerDown={comecar('tamanho')} {...eventos}>◢</span>}
  </div>
}
