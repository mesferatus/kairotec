import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { cartaDoDia } from '../lib/carta'
import { ornato, simboloUri } from '../lib/ornatos'
import { useStore } from '../lib/store'
import { play } from '../lib/sound'
import { kaiDo } from './Kai'
import { Icon } from './ui'

/** Carta do dia: vira na tela e mostra o recado da Kai, com a mandala e o símbolo do tema em uso. */
export function CartaDoDia() {
  const { data } = useStore(), tema = data.settings.theme
  const [aberta, setAberta] = useState(false), botao = useRef<HTMLButtonElement>(null), antes = useRef<Element | null>(null)
  useEffect(() => {
    const abre = () => { antes.current = document.activeElement; setAberta(true); play('chime'); kaiDo('cartas') }
    window.addEventListener('kairotec:carta', abre); return () => window.removeEventListener('kairotec:carta', abre)
  }, [])
  useEffect(() => {
    if (!aberta) return
    botao.current?.focus()
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberta(false); if (e.key === 'Tab') { e.preventDefault(); botao.current?.focus() } } // só há um botão
    window.addEventListener('keydown', tecla)
    return () => { window.removeEventListener('keydown', tecla); (antes.current as HTMLElement | null)?.focus?.() }
  }, [aberta])
  const c = cartaDoDia()
  return createPortal(<AnimatePresence>{aberta && <motion.div className="carta-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setAberta(false)}>
    <motion.div className="carta" role="dialog" aria-modal="true" aria-label={`Carta do dia: ${c.nome}`} onClick={e => e.stopPropagation()}
      initial={{ rotateY: 180, y: 40, scale: .8 }} animate={{ rotateY: 0, y: 0, scale: 1 }} exit={{ y: 24, scale: .92 }} transition={{ duration: .9, ease: [.2, .8, .2, 1] }}>
      <div className="carta-costas" aria-hidden style={{ backgroundImage: ornato(tema) }} />
      <div className="carta-frente">
        <span className="carta-sel" aria-hidden style={{ '--m': ornato(tema) } as React.CSSProperties}><i style={{ backgroundImage: simboloUri(tema) }} /></span>
        <small>Carta do dia</small><h2>{c.nome}</h2><p>{c.recado}</p>
        <div className="carta-gesto"><b>Para hoje</b>{c.gesto}</div>
        <button ref={botao} className="btn ghost icon" aria-label="Fechar a carta" onClick={() => setAberta(false)}><Icon n="x" /></button>
      </div>
    </motion.div>
  </motion.div>}</AnimatePresence>, document.body)
}
