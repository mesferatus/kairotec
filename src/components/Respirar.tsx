import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { comIcones } from '../lib/comIcones'

/** Respiração guiada de 1 minuto: inspira 4 s, segura 2 s, solta 4 s (6 vezes). Abre pelo evento kairotec:respirar. */
const FASES = [{ t: 'Inspira…', s: 4, esc: 1.5 }, { t: 'Segura', s: 2, esc: 1.5 }, { t: 'Solta devagar…', s: 4, esc: 0.8 }]
export default function Respirar() {
  const [aberto, setAberto] = useState(false)
  const [passo, setPasso] = useState(0)
  useEffect(() => { const h = () => { setPasso(0); setAberto(true) }; window.addEventListener('kairotec:respirar', h); return () => window.removeEventListener('kairotec:respirar', h) }, [])
  useEffect(() => {
    if (!aberto) return
    if (passo >= FASES.length * 6) { const t = setTimeout(() => setAberto(false), 2500); return () => clearTimeout(t) }
    const t = setTimeout(() => setPasso(p => p + 1), FASES[passo % 3].s * 1000); return () => clearTimeout(t)
  }, [aberto, passo])
  useEffect(() => { if (!aberto) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [aberto])
  if (!aberto) return null
  const fim = passo >= FASES.length * 6, f = FASES[passo % 3]
  return createPortal(<div className="respirar" role="dialog" aria-label="Respiração guiada" onClick={() => setAberto(false)}>
    <motion.div className="resp-bola" animate={{ scale: fim ? 1 : f.esc }} transition={{ duration: fim ? .6 : f.s, ease: 'easeInOut' }} />
    <div className="resp-t" aria-live="polite">{comIcones(fim ? 'Pronto 💛 bom trabalho' : f.t)}</div>
    <small className="muted">{fim ? '' : `${Math.ceil((FASES.length * 6 - passo) / 3)} respirações · toque para sair`}</small>
  </div>, document.body)
}
