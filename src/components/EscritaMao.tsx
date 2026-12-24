import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Ic } from './Ic'

/** Escrever com caneta (ou dedo/mouse) e virar texto pelo leitor de letras (OCR, roda no aparelho). */
export default function EscritaMao({ onTexto, fechar }: { onTexto: (t: string) => void; fechar: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const [lendo, setLendo] = useState(false)
  const [erro, setErro] = useState('')
  useEffect(() => {
    const c = cv.current!, ctx = c.getContext('2d')!, r = c.getBoundingClientRect(), k = devicePixelRatio || 1
    c.width = r.width * k; c.height = r.height * k; ctx.scale(k, k); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, r.width, r.height)
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#111'
    let desenhando = false
    const pos = (e: PointerEvent) => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] as const }
    const down = (e: PointerEvent) => { desenhando = true; c.setPointerCapture(e.pointerId); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y) }
    const move = (e: PointerEvent) => { if (!desenhando) return; ctx.lineWidth = e.pointerType === 'pen' ? 2 + e.pressure * 3 : 3.5; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke() }
    const up = () => { desenhando = false }
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up)
    return () => { c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up) }
  }, [])
  const limpar = () => { const c = cv.current!, ctx = c.getContext('2d')!; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.restore() }
  const ler = async () => {
    setLendo(true); setErro('')
    try { const { ocrImages } = await import('../lib/pdf'); const t = (await ocrImages([cv.current!])).trim(); if (t) { onTexto(t); fechar() } else setErro('Não consegui ler. Tente letra de forma, maior e mais espaçada.') }
    catch { setErro(navigator.onLine ? 'Não consegui ler agora.' : 'Na 1ª vez preciso de internet para baixar o leitor de letras.') }
    setLendo(false)
  }
  return createPortal(<div className="cita-esc-bg" onClick={fechar}><div className="cita-esc mao" role="dialog" aria-label="Escrever à mão" onClick={e => e.stopPropagation()}>
    <div className="slash-t"><Ic n="pen-line" /> Escreva aqui (caneta, dedo ou mouse)</div>
    <canvas ref={cv} className="mao-cv" style={{ touchAction: 'none' }} />
    {erro && <small style={{ color: 'var(--warn)' }}>{erro}</small>}
    <div className="row" style={{ gap: 6 }}><button className="btn ghost sm" onClick={limpar}>Limpar</button><span className="sp" style={{ flex: 1 }} /><button className="btn ghost sm" onClick={fechar}>Cancelar</button><button className="btn primary sm" disabled={lendo} onClick={() => void ler()}>{lendo ? 'Lendo…' : 'Virar texto'}</button></div>
    <small className="muted">Funciona melhor com letra de forma. A leitura acontece no aparelho.</small>
  </div></div>, document.body)
}
