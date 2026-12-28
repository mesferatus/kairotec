import { MenuMais } from '../components/MenuMais'
import { eventsOn } from '../lib/recur'
import type { ReactNode } from 'react'
import { feriado } from '../lib/feriados'
import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useStore } from '../lib/store'
import { Page, Btn, Icon, Empty, useIsMobile } from '../components/ui'
import { useEditors } from '../components/editors'
import { MONTHS, WD, iso, monthGrid, today, parse } from '../lib/date'
import { buildWorkbook } from '../lib/excel'
import { download } from '../lib/sync'
import { clicavel } from '../lib/clicavel'
import { menuTarefa } from '../lib/menuTarefa'
import { useMenuEvento } from '../lib/menuEvento'
import { Ic } from '../components/Ic'
import { comIcones } from '../lib/comIcones'

export default function Planner({ switcher, mais, inicio }: { switcher?: ReactNode; mais?: ReactNode; inicio?: { y: number; m: number } }) {
  const { data, upsertTask, upsertEvent, toast, setSettings } = useStore(); const { editTask, editEvent, quick } = useEditors()
  const [cur, setCur] = useState(() => { if (inicio) return inicio; const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() } })
  const [show, setShow] = useState<'tudo' | 'tarefas' | 'eventos'>('tudo')
  const menuEvento = useMenuEvento()
  const [drop, setDrop] = useState<string>()
  const [dir, setDir] = useState(0)
  const ws = data.settings.weekStart
  const grid = monthGrid(cur.y, cur.m, ws)
  const order = ws === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6]
  const toque = useRef<{ x: number; y: number; t: number } | null>(null)
  const go = (n: number) => { setDir(n); setCur(c => { const d = new Date(c.y, c.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() } }) }
  const proj = (id?: string) => data.projects.find(p => p.id === id)
  const t = today()

  const onDrop = (ds: string, e: React.DragEvent) => {
    setDrop(undefined)
    const [kind, id] = e.dataTransfer.getData('text').split(':')
    if (kind === 't') upsertTask({ id, due: ds }); else if (kind === 'e') upsertEvent({ id, date: ds })
  }

  const mobile = useIsMobile()
  const ocultas = !!data.settings.ocultarFeitas
  const noDia = (ds: string) => data.tasks.filter(x => x.due === ds && !(ocultas && x.status === 'done'))
  const botaoFeitas = <button aria-pressed={ocultas} onClick={() => setSettings({ ocultarFeitas: !ocultas || undefined })}><Ic n={ocultas ? 'eye' : 'eye-off'} /> {ocultas ? 'Mostrar concluídas' : 'Ocultar concluídas'}</button>
  const [sel, setSel] = useState(t)
  const toqueDia = useRef({ ds: '', t: 0 }) // dois toques no mesmo dia = novo evento
  if (mobile) {
    const evs = eventsOn(data.events, sel).sort((a, b) => a.start.localeCompare(b.start))
    const tks = noDia(sel)
    return <Page>
      <div className="head"><div><h1>{MONTHS[cur.m]} <span className="muted" style={{ fontWeight: 500 }}>{cur.y}</span></h1>{data.settings.feriadosDE && <HoraAlemanha />}</div>
        {switcher}<div className="row" style={{ gap: 6, marginLeft: 'auto' }}><Btn variant="icon" onClick={() => go(-1)} aria-label="Mês anterior"><Icon n="left" /></Btn><Btn variant="icon" onClick={() => go(1)} aria-label="Próximo mês"><Icon n="right" /></Btn><MenuMais rotulo="Mais do calendário">{botaoFeitas}{mais}</MenuMais></div></div>
      <div className="card mcal">
        <div className="mcal-h">{order.map(i => <span key={i}>{WD[i][0]}</span>)}</div>
        <motion.div key={`${cur.y}-${cur.m}`} className="mcal-g" initial={{ opacity: 0, x: dir * 20 }} animate={{ opacity: 1, x: 0 }}>
          {grid.map(day => {
            const ds = iso(day), n = eventsOn(data.events, ds).length, k = data.tasks.filter(x => x.due === ds && x.status !== 'done').length
            return <motion.button whileTap={{ scale: .9 }} key={ds} className={`mday ${day.getMonth() !== cur.m ? 'out' : ''} ${ds === t ? 'today' : ''} ${ds === sel ? 'sel' : ''}`} onClick={() => { const a = toqueDia.current; toqueDia.current = { ds, t: Date.now() }; if (a.ds === ds && Date.now() - a.t < 380) { toqueDia.current = { ds: "", t: 0 }; quick({ kind: 'event', date: ds }); return } setSel(ds) }} aria-description="Toque duas vezes para criar um evento neste dia">
              <span title={feriado(ds)}>{day.getDate()}</span>{feriado(ds) && <em className="feriado-dot" aria-label={feriado(ds)} />}<i>{n > 0 && <b style={{ background: 'var(--c4)' }} />}{k > 0 && <b style={{ background: ds < t ? 'var(--bad)' : 'var(--accent)' }} />}</i>
            </motion.button>
          })}
        </motion.div>
      </div>
      <div className="mday-list">
        <div className="qa-sec" style={{ margin: '18px 4px 8px' }}>{WD[parse(sel).getDay()]}, {parse(sel).getDate()} de {MONTHS[parse(sel).getMonth()].toLowerCase()}{feriado(sel) && <> · <Ic n="party-popper" /> {feriado(sel)}</>}</div>
        {evs.length + tks.length === 0 ? <Empty icon="cal" text="Nada neste dia" action="Adicionar" onAction={() => quick({ kind: 'event', date: sel })} /> : <div className="card"><div className="card-b" style={{ paddingTop: 6, paddingBottom: 6 }}>
          {evs.map(e => <div key={e.id} className="list-row" style={{ cursor: 'pointer' }} {...clicavel(() => editEvent(e))} onContextMenu={menuEvento(e, sel)}><span className="mono muted">{e.start}</span><span className="dot" style={{ background: proj(e.projectId)?.color ?? 'var(--accent)' }} /><span style={{ flex: 1 }}>{e.title}</span></div>)}
          {tks.map(x => <div key={x.id} className="list-row" style={{ cursor: 'pointer' }} {...clicavel(() => editTask(x))} {...menuTarefa(x.id)}><span className="mono muted">◆</span><span className="dot" style={{ background: proj(x.projectId)?.color ?? 'var(--muted)' }} /><span style={{ flex: 1, textDecoration: x.status === 'done' ? 'line-through' : undefined }}>{x.title}</span></div>)}
        </div></div>}
      </div>
    </Page>
  }
  return <Page wide>
    <div className="head">
      <div><h1>{MONTHS[cur.m]} <span className="muted" style={{ fontWeight: 500 }}>{cur.y}</span></h1><p>{data.settings.feriadosDE && <><HoraAlemanha /> · </>}Duplo clique cria evento</p></div>
      <div className="sp" />
      {switcher}
      {show !== 'tudo' && <button className="chip on" title="Mostrar tudo de novo" onClick={() => setShow('tudo')}>só {show === 'tarefas' ? 'entregas' : 'eventos'} ✕</button>}
      <div className="row" style={{ gap: 4 }}>
        <Btn variant="icon" onClick={() => go(-1)} aria-label="Anterior"><Icon n="left" /></Btn>
        <Btn onClick={() => { const d = new Date(); setDir(0); setCur({ y: d.getFullYear(), m: d.getMonth() }) }}>Hoje</Btn>
        <Btn variant="icon" onClick={() => go(1)} aria-label="Próximo"><Icon n="right" /></Btn>
      </div>
      <MenuMais rotulo="Mais do calendário" ativo={show !== 'tudo'}>
        <select className="input" aria-label="O que mostrar" value={show} onChange={e => setShow(e.target.value as typeof show)} style={{ width: '100%' }}><option value="tudo">Mostrar tudo</option><option value="tarefas">Só entregas</option><option value="eventos">Só eventos</option></select>
        {botaoFeitas}
        {mais}
        <button onClick={async () => { download(await buildWorkbook(data), `Kairotec-${MONTHS[cur.m]}-${cur.y}.xlsx`); toast('Planilha gerada') }}><Ic n="download" /> Exportar em Excel</button>
      </MenuMais>
    </div>
    <div className="card planner-card" onTouchStart={e => { const p = e.touches[0]; toque.current = { x: p.clientX, y: p.clientY, t: Date.now() } }}
      onTouchEnd={e => { const s0 = toque.current; toque.current = null; if (!s0) return; const p = e.changedTouches[0], dx = p.clientX - s0.x, dy = p.clientY - s0.y; if (Math.abs(dx) > 60 && Math.abs(dy) < Math.abs(dx) * .6 && Date.now() - s0.t < 600) go(dx < 0 ? 1 : -1) }}>
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        <motion.table key={`${cur.y}-${cur.m}`} className="xl" custom={dir}
          initial={{ opacity: 0, x: dir * 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -30 }} transition={{ duration: .25, ease: [.2, .8, .2, 1] }}>
          <thead><tr>{order.map(i => <th key={i}>{WD[i]}</th>)}</tr></thead>
          <tbody>{Array.from({ length: 6 }, (_, w) => <tr key={w}>{grid.slice(w * 7, w * 7 + 7).map(day => {
            const ds = iso(day), out = day.getMonth() !== cur.m, we = day.getDay() === 0 || day.getDay() === 6
            const evs = show !== 'tarefas' ? eventsOn(data.events, ds).sort((a, b) => a.start.localeCompare(b.start)) : []
            const tks = show !== 'eventos' ? noDia(ds) : []
            const items = evs.length + tks.length
            return <td key={ds} className={`${out ? 'out' : ''} ${we ? 'we' : ''} ${drop === ds ? 'drop' : ''}`}
              onDragOver={e => { e.preventDefault(); setDrop(ds) }} onDragLeave={() => setDrop(undefined)} onDrop={e => onDrop(ds, e)}
              onDoubleClick={() => quick({ kind: 'event', date: ds })}><div className="cellwrap">
              <div className="n"><span className={ds === t ? 'today' : ''}>{day.getDate()}</span>{feriado(ds) && <small className="feriado" title={feriado(ds)}><Ic n="party-popper" /> {feriado(ds)}</small>}
                <span className="row" style={{ gap: 2 }}><button className="cellbtn" title="Nova entrega" onClick={() => quick({ kind: 'task', date: ds })}>◆</button><button className="cellbtn" title="Novo evento" onClick={() => quick({ kind: 'event', date: ds })}>+</button></span></div>
              {evs.slice(0, 2).map(e => <div key={e.id} className="it" draggable onDragStart={ev => ev.dataTransfer.setData('text', `e:${e.id}`)}
                style={{ borderColor: proj(e.projectId)?.color ?? 'var(--accent)' }} onClick={() => editEvent(e)} onContextMenu={menuEvento(e, ds)}><span className="mono">{e.start}</span> {e.title}</div>)}
              {tks.slice(0, 2).map(x => <div key={x.id} className="it" draggable onDragStart={ev => ev.dataTransfer.setData('text', `t:${x.id}`)}
                style={{ borderColor: proj(x.projectId)?.color ?? 'var(--muted)', textDecoration: x.status === 'done' ? 'line-through' : undefined, color: x.status !== 'done' && ds < t ? 'var(--bad)' : undefined }}
                onClick={() => editTask(x)} {...menuTarefa(x.id)}>{comIcones(x.status === 'done' ? '✓' : '◆')} {x.title}</div>)}
              {items > 4 && <div className="muted" style={{ fontSize: 11, padding: '0 10px' }}>+{items - 4} mais</div>}
            </div></td>
          })}</tr>)}</tbody>
        </motion.table>
      </AnimatePresence>
    </div>
  </Page>
}

/** Hora agora na Alemanha (fuso de Berlim, com horário de verão de lá). */
function HoraAlemanha() {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => { const i = setInterval(() => setAgora(new Date()), 30000); return () => clearInterval(i) }, [])
  const h = agora.toLocaleTimeString('pt-BR', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' })
  const hh = +h.slice(0, 2)
  return <small className="hora-de" title="Hora em Berlim">🇩🇪 {h}{hh < 8 || hh >= 18 ? ' (fora do expediente lá)' : ''}</small>
}
