import { MenuMais } from '../components/MenuMais'
import { useEffect, useRef, useState } from 'react'
import { Seg, useIsMobile, Page, Empty } from '../components/ui'
import { useEditors } from '../components/editors'
import { eventsOn } from '../lib/recur'
import { linkReuniao } from '../lib/outlook'
import type { ReactNode } from 'react'
import { useStore } from '../lib/store'
import { today, addDays, iso, WD, MONTHS } from '../lib/date'
import Planner from './Planner'
import Agenda from './Agenda'
import Ano from './Ano'
import { menuTarefa } from '../lib/menuTarefa'
import { useMenuEvento } from '../lib/menuEvento'
import { Ic } from '../components/Ic'

type Mode = 'mes' | 'semana' | 'lista' | 'ano'
const read = (): Mode => { try { return (localStorage.getItem('kairotec:cal') as Mode) || 'mes' } catch { return 'mes' } }

/** Calendário único: visão de mês (planner estilo planilha) ou semana (horários, estilo Outlook). */
export default function Calendar() {
  const [mode, setMode] = useState<Mode>(read)
  const set = (m: Mode) => { setMode(m); try { localStorage.setItem('kairotec:cal', m) } catch { /* ignore */ } }
  const { data } = useStore()
  const imagemSemana = async () => {
    const h = new Date(); h.setHours(12, 0, 0, 0); const ini = new Date(h); ini.setDate(h.getDate() - ((h.getDay() - (data.settings.weekStart ?? 1) + 7) % 7))
    const { semanaComoImagem } = await import('../lib/semanaImagem'); const b = await semanaComoImagem(data, ini), f = new File([b], 'minha-semana.png', { type: 'image/png' })
    try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'Minha semana' }); return } } catch { return }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'minha-semana.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  }
  const imprimirSemana = () => { const h = new Date(); h.setHours(12, 0, 0, 0); const ini = new Date(h); ini.setDate(h.getDate() - ((h.getDay() - (data.settings.weekStart ?? 1) + 7) % 7)); void import('../lib/printreport').then(m => m.printSemana(data, ini, eventsOn)) }
  const [bandeja, setBandeja] = useState(() => { try { return localStorage.getItem('kairotec:bandeja') === '1' } catch { return false } })
  const trocaBandeja = () => setBandeja(a => { try { localStorage.setItem('kairotec:bandeja', a ? '0' : '1') } catch { /* ignore */ } return !a })
  const sw = <Seg value={mode} onChange={set} options={[{ v: 'mes', l: 'Mês' }, { v: 'semana', l: 'Semana' }, { v: 'lista', l: 'Lista' }, { v: 'ano', l: 'Ano' }]} />
  const mais = <>
    <button className="desk-only" onClick={imprimirSemana}><Ic n="printer" /> Imprimir a semana</button>
    <button onClick={imagemSemana}><Ic n="image" /> Semana como imagem</button></>
  const [inicio, setInicio] = useState<{ y: number; m: number }>()
  const mobile = useIsMobile()
  // pinça com dois dedos: abrir = aproxima (ano → mês → semana), fechar = afasta
  const modoRef = useRef(mode); modoRef.current = mode
  useEffect(() => {
    let d0 = 0
    const dist = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
    const ini = (e: TouchEvent) => { d0 = e.touches.length === 2 ? dist(e) : 0 }
    const mov = (e: TouchEvent) => {
      if (!d0 || e.touches.length !== 2) return
      const r = dist(e) / d0, m = modoRef.current
      const prox = r > 1.35 ? (m === 'ano' ? 'mes' : m === 'mes' ? 'semana' : null) : r < .7 ? (m === 'semana' ? 'mes' : m === 'mes' ? 'ano' : null) : null
      if (prox) { d0 = 0; set(prox); navigator.vibrate?.(8) }
    }
    document.addEventListener('touchstart', ini, { passive: true }); document.addEventListener('touchmove', mov, { passive: true })
    return () => { document.removeEventListener('touchstart', ini); document.removeEventListener('touchmove', mov) }
  }, [])
  const comBandeja = <>{sw}{!mobile && <button className={`btn icon bandeja-b ${bandeja ? 'on' : ''}`} onClick={trocaBandeja} aria-pressed={bandeja} aria-label="Tarefas para arrastar" title="Arraste tarefas para um dia do calendário"><Ic n="inbox" /></button>}</>
  if (mode === 'lista') return <Lista switcher={<>{sw}<MenuMais rotulo="Mais do calendário">{mais}</MenuMais></>} />
  if (mode === 'ano') return <Ano switcher={<>{sw}<MenuMais rotulo="Mais do calendário">{mais}</MenuMais></>} abrirMes={(y, m) => { setInicio({ y, m }); set('mes') }} />
  return <>{mode === 'mes' ? <Planner switcher={comBandeja} mais={mais} inicio={inicio} /> : <Agenda switcher={comBandeja} mais={mais} />}{!mobile && bandeja && <Bandeja fechar={trocaBandeja} />}</>
}

/** PC: bandeja de tarefas para arrastar até um dia do calendário (o prazo muda para aquele dia). */
function Bandeja({ fechar }: { fechar: () => void }) {
  const { data } = useStore()
  const t = today()
  const abertas = data.tasks.filter(x => x.status !== 'done')
  const grupos: [string, typeof abertas][] = [
    ['Sem prazo', abertas.filter(x => !x.due)],
    ['Atrasadas', abertas.filter(x => x.due && x.due < t)],
    ['Próximas', abertas.filter(x => x.due && x.due >= t).sort((a, b) => a.due!.localeCompare(b.due!)).slice(0, 15)],
  ]
  return <aside className="bandeja" aria-label="Tarefas para arrastar até o calendário">
    <div className="bandeja-h"><b><Ic n="inbox" /> Arraste para um dia</b><button className="btn ghost sm icon" onClick={fechar} aria-label="Fechar a bandeja">✕</button></div>
    <div className="bandeja-l">{grupos.filter(([, xs]) => xs.length).map(([nome, xs]) => <div key={nome}><small className="muted">{nome}</small>
      {xs.map(x => <div key={x.id} className="bandeja-i" draggable onDragStart={e => { e.dataTransfer.setData('text', 't:' + x.id); e.dataTransfer.effectAllowed = 'move' }} title="Arraste até um dia">
        <span className="dot" style={{ background: data.projects.find(p => p.id === x.projectId)?.color ?? 'var(--accent)' }} /><span>{x.title}</span></div>)}</div>)}
      {!abertas.length && <small className="muted">Nenhuma tarefa aberta</small>}</div>
  </aside>
}

/** Agenda em lista corrida: os próximos 30 dias, só os dias que têm alguma coisa. */
function Lista({ switcher }: { switcher: ReactNode }) {
  const { data } = useStore(); const { editEvent, editTask } = useEditors()
  const menuEvento = useMenuEvento()
  const t = today()
  const dias = Array.from({ length: 30 }, (_, i) => addDays(new Date(), i)).map(d => {
    const ds = iso(d)
    return { d, ds, evs: eventsOn(data.events, ds).sort((a, b) => a.start.localeCompare(b.start)), tks: data.tasks.filter(x => x.due === ds && x.status !== 'done') }
  }).filter(x => x.evs.length || x.tks.length)
  const cor = (id?: string) => data.projects.find(p => p.id === id)?.color
  return <Page>
    <div className="head"><div><h1>Próximos dias</h1><p>Tudo o que vem pela frente, em ordem</p></div><div className="sp" />{switcher}</div>
    <div className="scroll cal-lista" tabIndex={0}>
      {!dias.length && <Empty icon="cal" text="Nada marcado nos próximos 30 dias" />}
      {dias.map(({ d, ds, evs, tks }) => <section key={ds} className={`cl-dia ${ds === t ? 'hoje' : ''}`}>
        <div className="cl-data"><b>{d.getDate()}</b><span>{ds === t ? 'Hoje' : WD[d.getDay()]}</span><small>{MONTHS[d.getMonth()].slice(0, 3)}</small></div>
        <div className="cl-itens">
          {evs.map(e => <button key={e.id + ds} className="cl-it" style={{ borderColor: cor(e.projectId) ?? 'var(--accent)' }} onClick={() => editEvent(e)} onContextMenu={menuEvento(e, ds)}><span className="mono">{e.ateDia ? 'vários dias' : `${e.start}–${e.end}`}</span><b>{e.title}</b>{linkReuniao(e) && <small><Ic n="video" /></small>}{e.location && <small className="muted">{e.location}</small>}</button>)}
          {tks.map(x => <button key={x.id} className="cl-it tarefa" style={{ borderColor: cor(x.projectId) ?? 'var(--muted)' }} onClick={() => editTask(x)} {...menuTarefa(x.id)}><span className="mono">◆ prazo</span><b>{x.title}</b></button>)}
        </div>
      </section>)}
    </div>
  </Page>
}
