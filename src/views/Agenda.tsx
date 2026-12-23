import { corDoEvento } from '../lib/eventoTipo'
import { eventsOn } from '../lib/recur'
import { linkReuniao, nomeReuniao } from '../lib/outlook'
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../lib/store'
import type { CalEvent } from '../lib/types'
import { Page, Btn, Icon, Modal, useIsMobile } from '../components/ui'
import { horariosLivres, planoFoco } from '../lib/livre'
import { abrirMenu } from '../lib/menuContexto'
import { useEditors } from '../components/editors'
import { WD, MONTHS, addDays, iso, startOfWeek, toMin, pad, today, plusHour, fmt, parse } from '../lib/date'

/** Distribui eventos sobrepostos lado a lado (como no Outlook). */
function lanes(evs: CalEvent[]) {
  const sorted = [...evs].sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end))
  const out: { e: CalEvent; lane: number; of: number }[] = []
  let group: typeof out = [], groupEnd = ''
  const flush = () => { const n = Math.max(...group.map(g => g.lane)) + 1; group.forEach(g => { g.of = n; out.push(g) }); group = [] }
  for (const e of sorted) {
    if (group.length && e.start >= groupEnd) flush()
    const used = new Set(group.filter(g => g.e.end > e.start).map(g => g.lane))
    let lane = 0; while (used.has(lane)) lane++
    group.push({ e, lane, of: 1 }); if (e.end > groupEnd || group.length === 1) groupEnd = group.length === 1 ? e.end : (e.end > groupEnd ? e.end : groupEnd)
  }
  if (group.length) flush()
  return out
}

const HOURS = Array.from({ length: 24 }, (_, i) => i), PX = 48
const FUSOS: [string, string][] = [['', 'Sem 2º fuso'], ['Europe/Berlin', '🇩🇪 Alemanha'], ['Europe/Lisbon', '🇵🇹 Portugal'], ['America/New_York', '🇺🇸 Nova York'], ['UTC', 'UTC'], ['Asia/Shanghai', '🇨🇳 China']]
/** Diferença em horas entre o fuso dado e o do aparelho, agora. */
const difFuso = (tz: string) => { const n = new Date(); const l = new Date(n.toLocaleString('en-US', { timeZone: tz })); return Math.round((l.getTime() - new Date(n.toLocaleString('en-US')).getTime()) / 36e5) }

export default function Agenda({ switcher }: { switcher?: ReactNode }) {
  const { data, upsertEvent, upsertTask, removeEvent, toast, setSettings } = useStore(); const { editEvent, editTask, quick } = useEditors()
  const [anchor, setAnchor] = useState(new Date())
  const [now, setNow] = useState(new Date())
  const scroller = useRef<HTMLDivElement>(null)
  const [livres, setLivres] = useState(false)
  const fuso = data.settings.fusoExtra, dif = fuso ? difFuso(fuso) : 0
  const sx = useRef<{ x: number; t: number }>()
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(i) }, [])
  useEffect(() => { scroller.current?.scrollTo({ top: 7 * PX }) }, [])
  // celular: "3 dias" mostra hoje e os dois seguintes com a grade de horários
  const [tres, setTres] = useState(() => { try { return localStorage.getItem('kairotec:cal3') === '1' } catch { return false } })
  const trocaTres = (v: boolean) => { setTres(v); try { localStorage.setItem('kairotec:cal3', v ? '1' : '0') } catch { /* ignore */ } }
  const mob = useIsMobile(), modo3 = mob && tres, passo = modo3 ? 3 : 7
  const ws = modo3 ? new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate()) : startOfWeek(anchor, data.settings.weekStart)
  const days = Array.from({ length: passo }, (_, i) => addDays(ws, i))
  const proj = (id?: string) => data.projects.find(p => p.id === id)
  const t = today()

  const create = (ds: string, e: React.MouseEvent<HTMLDivElement>) => {
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top
    const m = Math.floor((y / PX) * 2) * 30, h = Math.floor(m / 60)
    const st = `${pad(h)}:${pad(m % 60)}`; editEvent({ date: ds, start: st, end: plusHour(st) })
  }
  const onDrop = (ds: string, e: React.DragEvent<HTMLDivElement>) => {
    const id = e.dataTransfer.getData('text')
    if (id.startsWith('t:')) {
      const tk = data.tasks.find(x => x.id === id.slice(2)); if (!tk) return
      // soltou num horário da semana: vira um bloco de tempo para a tarefa (o prazo só muda se não tinha)
      const y = e.clientY - e.currentTarget.getBoundingClientRect().top, ini = Math.max(0, Math.round((y / PX) * 2) * 30), dur = Math.min(240, Math.max(30, Math.round((tk.estimate ?? 1) * 2) * 30))
      const f = (m: number) => `${pad(Math.floor(Math.min(m, 1439) / 60))}:${pad(Math.min(m, 1439) % 60)}`
      upsertEvent({ title: `◆ ${tk.title}`, date: ds, start: f(ini), end: f(ini + dur), projectId: tk.projectId })
      if (!tk.due) upsertTask({ id: tk.id, due: ds })
      toast(`⏰ Bloco ${f(ini)}–${f(ini + dur)} reservado para “${tk.title}”`); return
    }
    const ev = data.events.find(x => x.id === id); if (!ev) return
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top - Number(e.dataTransfer.getData('off') || 0)
    const start = Math.max(0, Math.round((y / PX) * 4) * 15), dur = toMin(ev.end) - toMin(ev.start)
    const f = (m: number) => `${pad(Math.floor(Math.min(m, 1439) / 60))}:${pad(Math.min(m, 1439) % 60)}`
    upsertEvent({ id, date: ds, start: f(start), end: f(start + dur) })
  }

  const mobile = useIsMobile()
  // celular: segure um item e arraste para outro dia
  const [drag, setDrag] = useState<{ kind: 'e' | 't'; id: string; title: string; x: number; y: number; over?: string }>()
  const moved = useRef(0)
  const press = (kind: 'e' | 't', id: string, title: string, open: () => void) => ({
    onPointerDown: (p: React.PointerEvent) => {
      const x0 = p.clientX, y0 = p.clientY; let on = false, over: string | undefined
      const timer = setTimeout(() => { on = true; navigator.vibrate?.(20); setDrag({ kind, id, title, x: x0, y: y0 }) }, 380)
      const dayAt = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest('[data-day]') as HTMLElement | null)?.dataset.day
      const mv = (e: PointerEvent) => { if (!on) { if (Math.abs(e.clientX - x0) + Math.abs(e.clientY - y0) > 10) clearTimeout(timer); return }
        e.preventDefault(); over = dayAt(e.clientX, e.clientY); setDrag(d => d && { ...d, x: e.clientX, y: e.clientY, over }) }
      const up = () => { clearTimeout(timer); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up)
        if (!on) return; moved.current = Date.now(); setDrag(undefined)
        if (!over) return
        if (kind === 'e') upsertEvent({ id, date: over }); else { const tk = data.tasks.find(x => x.id === id); if (tk) upsertTask({ id, due: over, adiamentos: tk.due && over > tk.due ? (tk.adiamentos ?? 0) + 1 : tk.adiamentos }) }
        navigator.vibrate?.(10) }
      window.addEventListener('pointermove', mv, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
    },
    onClick: () => { if (Date.now() - moved.current > 400) open() },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })
  const alternar3 = <button className={`chip ${tres ? 'on' : ''}`} onClick={() => trocaTres(!tres)} aria-pressed={tres} title="Hoje e os próximos 2 dias, com horários">{tres ? '☰ Lista da semana' : '▥ 3 dias'}</button>
  if (mobile && !tres) return <Page>
    {drag && <div className="wd-ghost" style={{ left: drag.x, top: drag.y }}>{drag.title}</div>}
    <div className="head"><div><h1>{MONTHS[ws.getMonth()]} <span className="muted" style={{ fontWeight: 500 }}>{ws.getFullYear()}</span></h1></div>
      {switcher}{alternar3}<div className="row" style={{ gap: 6, marginLeft: 'auto' }}><Btn variant="icon" onClick={() => setAnchor(addDays(anchor, -7))} aria-label="Semana anterior"><Icon n="left" /></Btn><Btn variant="icon" onClick={() => setAnchor(addDays(anchor, 7))} aria-label="Próxima semana"><Icon n="right" /></Btn></div></div>
    <div className="wlist" onTouchStart={e => { sx.current = { x: e.touches[0].clientX, t: Date.now() } }} onTouchEnd={e => { const a = sx.current; sx.current = undefined; if (!a || drag) return; const dx = e.changedTouches[0].clientX - a.x; if (Math.abs(dx) > 70 && Date.now() - a.t < 600) setAnchor(x => addDays(x, dx < 0 ? 7 : -7)) }}>{days.map((d, i) => {
      const ds = iso(d), evs = eventsOn(data.events, ds).sort((a, b) => a.start.localeCompare(b.start)), tks = data.tasks.filter(x => x.due === ds && x.status !== 'done')
      return <motion.div key={ds} data-day={ds} className={`wday ${ds === t ? 'today' : ''} ${drag?.over === ds ? 'drop' : ''}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .03 }}>
        <div className="wd-h"><b>{d.getDate()}</b><span>{WD[d.getDay()]}</span><button className="btn ghost sm icon" onClick={() => quick({ kind: 'event', date: ds })} aria-label="Adicionar"><Icon n="plus" s={15} /></button></div>
        {evs.length + tks.length === 0 ? <div className="wd-empty">Livre</div> : <div className="wd-items">
          {evs.map(e => <div key={e.id} className="wd-it" {...(e.repeat ? { onClick: () => editEvent(e) } : press('e', e.id, e.title, () => editEvent(e)))} style={{ borderColor: corDoEvento(e, data.projects) }}><span className="mono">{e.start}</span>{e.title}</div>)}
          {tks.map(x => <div key={x.id} className="wd-it task" {...press('t', x.id, x.title, () => editTask(x))} style={{ borderColor: proj(x.projectId)?.color ?? 'var(--muted)' }}><span className="mono">◆</span>{x.title}</div>)}
        </div>}
      </motion.div>
    })}</div>
  </Page>
  return <Page wide>
    <div className="head">
      <div><h1>{MONTHS[ws.getMonth()]} <span className="muted" style={{ fontWeight: 500 }}>{ws.getFullYear()}</span></h1><p>Clique num horário para criar · arraste para mover</p></div><div className="sp" />
      {switcher}{mobile && alternar3}
      {!mobile && <select className="input" aria-label="Segundo fuso horário" style={{ width: 'auto' }} value={fuso ?? ''} onChange={e => setSettings({ fusoExtra: e.target.value || undefined })}>{FUSOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
      {!mobile && <Btn onClick={() => setLivres(true)}>🔎 Horário livre</Btn>}
      <Btn variant="icon" onClick={() => setAnchor(addDays(anchor, -passo))} aria-label={modo3 ? 'Dias anteriores' : 'Semana anterior'}><Icon n="left" /></Btn>
      <Btn onClick={() => setAnchor(new Date())}>Hoje</Btn>
      <Btn variant="icon" onClick={() => setAnchor(addDays(anchor, passo))} aria-label={modo3 ? 'Próximos dias' : 'Próxima semana'}><Icon n="right" /></Btn>
    </div>
    <div className="card" ref={scroller} style={{ flex: 1, minHeight: 0, maxHeight: 'calc(100dvh - 160px)', overflow: 'auto', display: 'block' }}>
      <div className="week" style={modo3 ? { gridTemplateColumns: `44px repeat(3, minmax(0, 1fr))` } : undefined}>
        <div className="hcol" />
        {days.map(d => <div key={iso(d)} className={`hcol ${iso(d) === t ? 'today' : ''}`}>{WD[d.getDay()]}<b>{d.getDate()}</b>
          <div style={{ display: 'flex', gap: 3, justifyContent: 'center', flexWrap: 'wrap' }}>{data.tasks.filter(x => x.due === iso(d) && x.status !== 'done').slice(0, 3).map(x => <span key={x.id} className="chip" draggable onDragStart={ev => ev.dataTransfer.setData('text', 't:' + x.id)} title={`${x.title} · arraste para um horário`} style={{ cursor: 'grab', maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>◆ {x.title}</span>)}</div>
        </div>)}
        <div>{HOURS.map(h => <div key={h} className="tlabel">{h ? `${pad(h)}:00` : ''}{fuso && h ? <small className="tlabel2">{pad((h + dif + 24) % 24)}:00</small> : null}</div>)}</div>
        {days.map(d => {
          const ds = iso(d)
          return <div key={ds} className="slotcol" onClick={e => e.target === e.currentTarget && create(ds, e)} onDragOver={e => e.preventDefault()} onDrop={e => onDrop(ds, e)}>
            {HOURS.map(h => <div key={h} className="hour" style={{ pointerEvents: 'none' }} />)}
            {ds === t && <div className="nowline" style={{ top: ((now.getHours() * 60 + now.getMinutes()) / 60) * PX }} />}
            {lanes(eventsOn(data.events, ds)).map(({ e, lane, of }) => {
              const c = corDoEvento(e, data.projects)
              const top = (toMin(e.start) / 60) * PX, h = Math.max(22, ((toMin(e.end) - toMin(e.start)) / 60) * PX - 2)
              return <motion.div key={e.id} className="ev" draggable={false} initial={{ opacity: 0, scale: .95 }} animate={{ opacity: 1, scale: 1 }} whileHover={{ scale: 1.02, zIndex: 5 }}
                style={{ top, height: h, borderColor: c, left: `calc(${(lane / of) * 100}% + 3px)`, width: `calc(${100 / of}% - 6px)`, right: 'auto', background: `color-mix(in srgb, ${c} 18%, var(--card))` }} onClick={() => editEvent(e)}
                onContextMenu={x => abrirMenu(x, e.title, [
                  { label: '✏️ Editar', run: () => editEvent(e) },
                  { label: '⧉ Duplicar no dia seguinte', run: () => { const { id: _id, extId: _x, source: _s, ...resto } = e; void _id; void _x; void _s; upsertEvent({ ...resto, date: iso(addDays(parse(ds), 1)) }); toast('Evento duplicado') } },
                  ...(linkReuniao(e) ? [{ label: '🎥 Entrar na reunião', run: () => window.open(linkReuniao(e), '_blank') }] : []),
                  { label: '🗑 Apagar', perigo: true, run: () => removeEvent(e.id) },
                ])}>
                <div draggable onDragStart={x => { x.dataTransfer.setData('text', e.id); x.dataTransfer.setData('off', String(x.clientY - (x.currentTarget.parentElement as HTMLElement).getBoundingClientRect().top)) }} style={{ height: '100%' }}>
                  <b>{e.repeat ? '↻ ' : ''}{e.title}</b><span className="mono muted">{e.start}–{e.end}</span>{e.location && !linkReuniao(e) && <div className="muted" style={{ fontSize: 11 }}>{e.location}</div>}{linkReuniao(e) && <a className="ev-entrar" href={linkReuniao(e)} target="_blank" rel="noreferrer" onClick={x => x.stopPropagation()}>🎥 Entrar no {nomeReuniao(linkReuniao(e)!)}</a>}
                </div>
                <div className="ev-resize" title="Arraste para mudar a duração" onClick={x => x.stopPropagation()} onPointerDown={x => {
                  x.stopPropagation(); x.preventDefault()
                  const y0 = x.clientY, end0 = toMin(e.end), el = x.currentTarget.parentElement as HTMLElement, h0 = el.offsetHeight
                  let next = end0
                  const mv = (m: PointerEvent) => { next = Math.max(toMin(e.start) + 15, Math.min(1439, end0 + Math.round(((m.clientY - y0) / PX) * 4) * 15)); el.style.height = `${h0 + ((next - end0) / 60) * PX}px` }
                  const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (next !== end0) upsertEvent({ id: e.id, end: `${pad(Math.floor(next / 60))}:${pad(next % 60)}` }) }
                  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up)
                }} />
              </motion.div>
            })}
          </div>
        })}
      </div>
    </div>
    <Modal open={livres} onClose={() => setLivres(false)} title="🔎 Horários livres">{livres && <Livres fechar={() => setLivres(false)} />}</Modal>
  </Page>
}

/** Acha horários livres na semana e reserva blocos de foco para as tarefas que vencem logo. */
function Livres({ fechar }: { fechar: () => void }) {
  const { data, upsertEvent, toast } = useStore(); const { editEvent } = useEditors()
  const [dur, setDur] = useState(60)
  const vagas = horariosLivres(data.events, new Date(), 7, dur, 8, 18, 24)
  const plano = planoFoco(data.tasks, data.events, new Date())
  const porDia = vagas.reduce<Record<string, typeof vagas>>((m, v) => { (m[v.date] ??= []).push(v); return m }, {})
  return <div className="livres">
    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><span className="muted" style={{ fontSize: 13 }}>Duração:</span>{[30, 60, 90, 120].map(m => <button key={m} className={`chip ${dur === m ? 'on' : ''}`} onClick={() => setDur(m)}>{m < 60 ? `${m} min` : `${m / 60}h`.replace('.5', ',5')}</button>)}</div>
    {!vagas.length && <p className="muted">Nenhum horário livre entre 8h e 18h nos próximos 7 dias.</p>}
    {Object.entries(porDia).map(([d, vs]) => <div key={d}><b style={{ fontSize: 13 }}>{WD[parse(d).getDay()]} {fmt(d)}</b>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 4 }}>{vs.map(v => <button key={v.start} className="chip" onClick={() => { fechar(); editEvent({ date: v.date, start: v.start, end: v.end }) }}>{v.start}–{v.end}</button>)}</div></div>)}
    <div className="livres-foco"><b>🎯 Reservar tempo de foco</b>
      {plano.length ? <><p className="muted" style={{ fontSize: 13, margin: '4px 0 6px' }}>Encaixo um bloco antes do prazo de cada tarefa (pelo tempo estimado):</p>
        {plano.map(p => <div key={p.task.id} className="row" style={{ gap: 8, fontSize: 13 }}><span style={{ flex: 1 }}>{p.task.title}</span><span className="mono muted">{WD[parse(p.vaga.date).getDay()]} {fmt(p.vaga.date)} {p.vaga.start}–{p.vaga.end}</span></div>)}
        <Btn variant="primary" style={{ marginTop: 8 }} onClick={() => { plano.forEach(p => upsertEvent({ title: `🎯 Foco: ${p.task.title}`, date: p.vaga.date, start: p.vaga.start, end: p.vaga.end, projectId: p.task.projectId })); toast(`🎯 ${plano.length} blocos de foco na agenda`); fechar() }}>Reservar {plano.length} blocos</Btn></>
        : <p className="muted" style={{ fontSize: 13 }}>Nenhuma tarefa com prazo nos próximos dias (ou sem horário livre antes do prazo).</p>}
    </div>
  </div>
}
