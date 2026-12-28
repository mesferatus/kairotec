import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useStore } from '../lib/store'
import { useEditors } from './editors'
import { addDays, iso, parse, today, fmt } from '../lib/date'
import { STATUS_LABEL, type Status } from '../lib/types'
import { cabeMaisUma } from '../lib/tarefasExtra'

import { EV_MENU_TAREFA as EV, EV_MENU_FECHAR, type AbrirMenu as Abrir } from '../lib/menuTarefa'
import { Ic } from './Ic'
import { comIcones } from '../lib/comIcones'

const COLS: Status[] = ['backlog', 'todo', 'doing', 'review', 'done']

export function MenuTarefa() {
  const { data, upsertTask, removeTask, toast, startTimer } = useStore()
  const { editTask } = useEditors()
  const [m, setM] = useState<Abrir | null>(null)
  useEffect(() => {
    const h = (e: Event) => setM((e as CustomEvent<Abrir>).detail)
    const fecha = (e: KeyboardEvent) => e.key === 'Escape' && setM(null)
    const some = () => setM(null)
    window.addEventListener(EV, h); window.addEventListener('keydown', fecha); window.addEventListener(EV_MENU_FECHAR, some)
    return () => { window.removeEventListener(EV, h); window.removeEventListener('keydown', fecha); window.removeEventListener(EV_MENU_FECHAR, some) }
  }, [])
  const x = m ? data.tasks.find(t => t.id === m.id) : undefined
  const t = today()
  const feito = (msg: string) => { toast(msg); setM(null) }
  const adiar = (dias: number) => { const nd = iso(addDays(parse(x!.due && x!.due > t ? x!.due : t), dias)); upsertTask({ id: x!.id, due: nd, adiamentos: (x!.adiamentos ?? 0) + 1 }); feito(`Adiada para ${fmt(nd)}`) }
  // altura de verdade do menu: perto do fim da tela ele sobe para o Apagar não ficar de fora
  const [alt, setAlt] = useState(480)
  const W = 230, left = m ? Math.min(m.x, innerWidth - W - 8) : 0, top = m ? Math.min(m.y, innerHeight - alt - 8) : 0
  return createPortal(<AnimatePresence>{m && x && <div className="mt-bg" onMouseDown={() => setM(null)} onTouchStart={() => setM(null)}>
    <motion.div ref={el => { if (el) setAlt(el.offsetHeight) }} className="mt" role="menu" aria-label={`Ações de ${x.title}`} style={{ left: Math.max(8, left), top: Math.max(8, top), width: W, maxHeight: 'calc(100dvh - 16px)', overflowY: 'auto' }}
      initial={{ opacity: 0, scale: .94, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .12 }}
      onMouseDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}>
      <div className="mt-t">{x.title}</div>
      <button role="menuitem" onClick={() => { upsertTask({ id: x.id, status: x.status === 'done' ? 'todo' : 'done' }); feito(x.status === 'done' ? 'Reaberta' : 'Concluída ✓') }}>{comIcones(x.status === 'done' ? '↩ Reabrir' : '✓ Concluir')}</button>
      <button role="menuitem" onClick={() => { editTask(x); setM(null) }}><Ic n="pencil" /> Abrir</button>
      <button role="menuitem" onClick={() => { upsertTask({ id: x.id, due: t }); feito('Prazo: hoje') }}><Ic n="map-pin" /> Para hoje</button>
      <button role="menuitem" onClick={() => adiar(1)}><Ic n="skip-forward" /> Adiar 1 dia</button>
      <button role="menuitem" onClick={() => adiar(7)}><Ic n="calendar" /> Adiar 1 semana</button>
      <button role="menuitem" onClick={() => { if (x.estrelaDia !== t && !cabeMaisUma(data.tasks, t, x.id)) { feito('Já tem 3 de hoje: tire uma antes'); return } upsertTask({ id: x.id, estrelaDia: x.estrelaDia === t ? undefined : t }); feito(x.estrelaDia === t ? 'Saiu das 3 de hoje' : '⭐ Uma das 3 de hoje') }}><Ic n="star" /> {x.estrelaDia === t ? 'Tirar das 3 de hoje' : 'Minhas 3 de hoje'}</button>
      <button role="menuitem" onClick={() => { upsertTask({ id: x.id, estrela: !x.estrela }); feito(x.estrela ? 'Desafixada' : '📌 Fixada no topo') }}><Ic n="pin" /> {x.estrela ? 'Desafixar' : 'Fixar no topo'}</button>
      {x.status !== 'done' && <button role="menuitem" onClick={() => { startTimer(x.id); feito('Foco iniciado 🍅') }}><Ic n="play" /> Foco 25 min</button>}
      <div className="mt-cols">{COLS.filter(c => c !== x.status).map(c => <button key={c} role="menuitem" onClick={() => { upsertTask({ id: x.id, status: c }); feito(`Movida para ${STATUS_LABEL[c]}`) }}>→ {STATUS_LABEL[c]}</button>)}</div>
      <button role="menuitem" className="mt-del" onClick={() => { removeTask(x.id); feito('Tarefa apagada') }}><Ic n="trash-2" /> Apagar</button>
    </motion.div></div>}</AnimatePresence>, document.body)
}
