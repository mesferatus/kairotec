import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { EV_MENU, type PedidoMenu } from '../lib/menuContexto'
import { comIcones } from '../lib/comIcones'

export function MenuContexto() {
  const [m, setM] = useState<PedidoMenu | null>(null)
  useEffect(() => {
    const h = (e: Event) => setM((e as CustomEvent<PedidoMenu>).detail)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setM(null)
    addEventListener(EV_MENU, h); addEventListener('keydown', esc)
    return () => { removeEventListener(EV_MENU, h); removeEventListener('keydown', esc) }
  }, [])
  const W = 220, left = m ? Math.max(8, Math.min(m.x, innerWidth - W - 8)) : 0, top = m ? Math.max(8, Math.min(m.y, innerHeight - 40 - m.itens.length * 38)) : 0
  return createPortal(<AnimatePresence>{m && <div className="mt-bg" onMouseDown={() => setM(null)} onContextMenu={e => { e.preventDefault(); setM(null) }}>
    <motion.div className="mt" role="menu" aria-label={m.titulo} style={{ left, top, width: W }} initial={{ opacity: 0, scale: .94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: .12 }} onMouseDown={e => e.stopPropagation()}>
      <div className="mt-t">{m.titulo}</div>
      {m.itens.map(i => <button key={i.label} role="menuitem" className={i.perigo ? 'mt-del' : undefined} onClick={() => { setM(null); i.run() }}>{comIcones(i.label)}</button>)}
    </motion.div></div>}</AnimatePresence>, document.body)
}
