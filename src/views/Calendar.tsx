import { useState } from 'react'
import { Seg, useIsMobile } from '../components/ui'
import { useStore } from '../lib/store'
import { today } from '../lib/date'
import Planner from './Planner'
import Agenda from './Agenda'
import Ano from './Ano'

type Mode = 'mes' | 'semana' | 'ano'
const read = (): Mode => { try { return (localStorage.getItem('kairotec:cal') as Mode) || 'mes' } catch { return 'mes' } }

/** Calendário único: visão de mês (planner estilo planilha) ou semana (horários, estilo Outlook). */
export default function Calendar() {
  const [mode, setMode] = useState<Mode>(read)
  const set = (m: Mode) => { setMode(m); try { localStorage.setItem('kairotec:cal', m) } catch { /* ignore */ } }
  const sw = <Seg value={mode} onChange={set} options={[{ v: 'mes', l: 'Mês' }, { v: 'semana', l: 'Semana' }, { v: 'ano', l: 'Ano' }]} />
  const [inicio, setInicio] = useState<{ y: number; m: number }>()
  const mobile = useIsMobile()
  if (mode === 'ano') return <Ano switcher={sw} abrirMes={(y, m) => { setInicio({ y, m }); set('mes') }} />
  return <>{mode === 'mes' ? <Planner switcher={sw} inicio={inicio} /> : <Agenda switcher={sw} />}{!mobile && <Bandeja />}</>
}

/** PC: bandeja de tarefas para arrastar até um dia do calendário (o prazo muda para aquele dia). */
function Bandeja() {
  const { data } = useStore()
  const [aberta, setAberta] = useState(() => { try { return localStorage.getItem('kairotec:bandeja') === '1' } catch { return false } })
  const tog = () => setAberta(a => { try { localStorage.setItem('kairotec:bandeja', a ? '0' : '1') } catch { /* ignore */ } return !a })
  const t = today()
  const abertas = data.tasks.filter(x => x.status !== 'done')
  const grupos: [string, typeof abertas][] = [
    ['Sem prazo', abertas.filter(x => !x.due)],
    ['Atrasadas', abertas.filter(x => x.due && x.due < t)],
    ['Próximas', abertas.filter(x => x.due && x.due >= t).sort((a, b) => a.due!.localeCompare(b.due!)).slice(0, 15)],
  ]
  if (!aberta) return <button className="bandeja-b" onClick={tog} title="Arraste tarefas para um dia do calendário">📥 Tarefas</button>
  return <aside className="bandeja" aria-label="Tarefas para arrastar até o calendário">
    <div className="bandeja-h"><b>📥 Arraste para um dia</b><button className="btn ghost sm icon" onClick={tog} aria-label="Fechar a bandeja">✕</button></div>
    <div className="bandeja-l">{grupos.filter(([, xs]) => xs.length).map(([nome, xs]) => <div key={nome}><small className="muted">{nome}</small>
      {xs.map(x => <div key={x.id} className="bandeja-i" draggable onDragStart={e => { e.dataTransfer.setData('text', 't:' + x.id); e.dataTransfer.effectAllowed = 'move' }} title="Arraste até um dia">
        <span className="dot" style={{ background: data.projects.find(p => p.id === x.projectId)?.color ?? 'var(--accent)' }} />{x.title}</div>)}</div>)}
      {!abertas.length && <small className="muted">Nenhuma tarefa aberta 🎉</small>}</div>
  </aside>
}
