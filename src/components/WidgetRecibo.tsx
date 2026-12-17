import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { dayLines, type Line } from './Receipt'
import { KaiFace } from './Kai'
import { KEY } from '../lib/persist'
import { lerDados, temaDe } from '../lib/lerdados'

/*
 * Widget do recibo (só no app de desktop): janelinha fixa no canto direito da tela com a impressorinha.
 * Só lê os dados (não grava nem sincroniza) — quem salva é a janela principal do app.
 */

export function WidgetRecibo() {
  const [lines, setLines] = useState<Line[]>([])
  const [shown, setShown] = useState(0)
  const [printing, setPrinting] = useState(false)
  const [recolhido, setRecolhido] = useState(false)
  const paper = useRef<HTMLDivElement>(null)

  const atualizar = useCallback(async () => {
    const d = await lerDados(); if (!d) return
    temaDe(d)
    const L = dayLines(d); setLines(L); setShown(s => (s >= L.length || s === 0 ? L.length : s))
  }, [])
  const imprimir = useCallback(() => { setShown(0); setPrinting(true) }, [])

  useEffect(() => {
    document.documentElement.classList.add('widget')
    const auto = new URLSearchParams(location.search).get('imprimir') === '1'
    void atualizar().then(() => { if (auto) imprimir() })
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) void atualizar() }
    window.addEventListener('storage', onStorage)
    const t = setInterval(() => void atualizar(), 60_000)
    window.kairotecDesktop?.onWidgetPrint?.(() => { void atualizar().then(imprimir) })
    return () => { window.removeEventListener('storage', onStorage); clearInterval(t) }
  }, [atualizar, imprimir])

  useEffect(() => {
    if (!printing) return
    if (shown >= lines.length) { setPrinting(false); return }
    const t = setTimeout(() => setShown(s => s + 1), lines[shown]?.k === 'sep' ? 70 : 120)
    return () => clearTimeout(t)
  }, [printing, shown, lines])
  useEffect(() => { const p = paper.current; if (p && printing) p.scrollTo({ top: p.scrollHeight }) }, [shown, printing])

  useEffect(() => { void window.kairotecDesktop?.widget?.({}).then(r => setRecolhido(!!r?.recolhido)) }, [])
  const recolher = () => { const v = !recolhido; setRecolhido(v); void window.kairotecDesktop?.widget?.({ recolher: v }) }

  return <div className={`wg ${recolhido ? 'recolhido' : ''}`}>
    <div className="wg-bar">
      <button className="wg-b" onClick={imprimir} disabled={printing} title="Imprimir de novo" aria-label="Imprimir de novo">↻</button>
      <button className="wg-b" onClick={recolher} title={recolhido ? 'Abrir o recibo' : 'Recolher (fica só a impressorinha)'} aria-label={recolhido ? 'Abrir o recibo' : 'Recolher o recibo'}>{recolhido ? '▾' : '▴'}</button>
      <button className="wg-b" onClick={() => window.kairotecDesktop?.widget?.({ abrir: true })} title="Abrir o Kairotec" aria-label="Abrir o Kairotec">⤢</button>
      <button className="wg-b" onClick={() => window.kairotecDesktop?.widget?.({ esconder: true })} title="Esconder até amanhã" aria-label="Esconder até amanhã">✕</button>
    </div>
    <div className="rc wg-rc">
      <div className="rc-printer">
        <div className="rc-kai"><motion.div animate={printing ? { y: [0, -4, 0], rotate: [0, -4, 4, 0] } : { y: [0, -2, 0] }} transition={{ repeat: Infinity, duration: printing ? .5 : 2.4 }}><KaiFace size={48} mood={printing || shown ? 'happy' : 'idle'} /></motion.div></div>
        <div className="rc-body" onDoubleClick={recolher} title="Clique duas vezes para recolher ou abrir">
          <span className={`rc-led ${printing ? 'on' : ''}`} />
          <span className="rc-label">{printing ? '₊ ⊹ imprimindo ⊹ ₊' : '✿ recibo do dia ✿'}</span>
        </div>
        <div className="rc-slot" />
      </div>
      <div className="rc-paper-wrap wg-paper" ref={paper}>
        <div className="rc-paper">
          {lines.slice(0, shown).map((l, i) => <div key={i} className={`rc-${l.k}`}>{l.k === 'sep' ? '- - - - - - - - - - - - - - - -' : l.t}</div>)}
          {shown > 0 && shown >= lines.length && <div className="rc-tear" />}
        </div>
      </div>
    </div>
  </div>
}
