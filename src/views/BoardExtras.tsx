import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { useEditors } from '../components/editors'
import { menuTarefa } from '../lib/menuTarefa'
import { clicavel } from '../lib/clicavel'
import { corEtiqueta, gruposPorDia } from '../lib/tarefasExtra'
import { STATUS_LABEL, PRIORITY_LABEL, type Status, type Task } from '../lib/types'
import { addDays, daysBetween, fmt, iso, startOfWeek, today, WD } from '../lib/date'
import { hoursOf } from '../lib/recur'
import { Empty } from '../components/ui'
import { Ic } from '../components/Ic'
import { comIcones } from '../lib/comIcones'

const COLS: Status[] = ['backlog', 'todo', 'doing', 'review', 'done']
const CC: Record<Status, string> = { backlog: 'var(--c4)', todo: 'var(--faint)', doing: 'var(--info)', review: 'var(--warn)', done: 'var(--ok)' }

/** Seleção de várias tarefas (Ctrl/Shift + clique). */
export type Sel = { tem: (id: string) => boolean; alternar: (id: string, faixa?: string[]) => void; ids: string[]; limpar: () => void }

function DueChip({ due, done }: { due?: string; done: boolean }) {
  if (!due) return null
  const d = daysBetween(today(), due), late = !done && d < 0
  return <span className="chip" style={{ color: late ? 'var(--bad)' : d <= 2 && !done ? 'var(--warn)' : undefined }}>{late ? `${-d}d atrasada` : d === 0 ? 'hoje' : fmt(due)}</span>
}

/* ---------------- Tabela (lista com colunas que você escolhe) ---------------- */
type Col = { id: string; nome: string; w: number; val: (t: Task) => string | number; cel?: (t: Task) => React.ReactNode }
export function Tabela({ tasks, sel }: { tasks: Task[]; sel: Sel }) {
  const { data, upsertTask, setSettings } = useStore(); const { editTask } = useEditors()
  const proj = (id?: string) => data.projects.find(p => p.id === id)
  const todas: Col[] = [
    { id: 'projeto', nome: 'Projeto', w: 150, val: t => proj(t.projectId)?.name ?? '', cel: t => <span className="row" title={proj(t.projectId)?.name}><span className="dot" style={{ background: proj(t.projectId)?.color ?? 'var(--line)' }} /><span className="chip-n">{proj(t.projectId)?.name ?? '—'}</span></span> },
    { id: 'status', nome: 'Status', w: 120, val: t => COLS.indexOf(t.status), cel: t => <span className="chip" style={{ color: CC[t.status] }}>{STATUS_LABEL[t.status]}</span> },
    { id: 'prazo', nome: 'Prazo', w: 100, val: t => t.due ?? '9', cel: t => <DueChip due={t.due} done={t.status === 'done'} /> },
    { id: 'inicio', nome: 'Início', w: 80, val: t => t.start ?? '9', cel: t => fmt(t.start) },
    { id: 'prioridade', nome: 'Prioridade', w: 90, val: t => ({ alta: 0, media: 1, baixa: 2 })[t.priority], cel: t => PRIORITY_LABEL[t.priority] },
    { id: 'horas', nome: 'Horas est.', w: 70, val: t => t.estimate ?? 0, cel: t => t.estimate ?? '' },
    { id: 'feitas', nome: 'Horas feitas', w: 80, val: t => hoursOf(t), cel: t => { const h = Math.round(hoursOf(t) * 10) / 10; return h || '' } },
    { id: 'resp', nome: 'Responsável', w: 110, val: t => t.resp ?? '' },
    { id: 'area', nome: 'Área', w: 110, val: t => t.area ?? '' },
    { id: 'criada', nome: 'Criada em', w: 90, val: t => t.createdAt ?? '', cel: t => t.createdAt ? fmt(t.createdAt.slice(0, 10)) : '' },
    { id: 'tags', nome: 'Etiquetas', w: 150, val: t => t.tags.join(','), cel: t => <span className="row" style={{ gap: 4, overflow: 'hidden' }}>{t.tags.filter(g => g !== 'rotina').slice(0, 3).map(g => <span key={g} className="chip etq" style={{ '--etq': corEtiqueta(g, data.settings.coresEtiquetas) } as React.CSSProperties}>#{g}</span>)}</span> },
    ...(data.settings.camposTarefa ?? []).map(c => ({ id: 'c:' + c.id, nome: c.nome, w: 110, val: (t: Task) => t.campos?.[c.id] ?? '' })),
  ]
  const escolhidas = data.settings.colunasLista ?? ['projeto', 'status', 'prazo', 'horas']
  const cols = escolhidas.map(id => todas.find(c => c.id === id)).filter(Boolean) as Col[]
  // a ordem e o agrupamento escolhidos ficam guardados para a próxima vez
  const [ord, setOrd0] = useState<{ id: string; desc: boolean }>(() => { try { return JSON.parse(localStorage.getItem('kairotec:ordLista') ?? '') } catch { return { id: 'prazo', desc: false } } })
  const setOrd = (o: { id: string; desc: boolean }) => { setOrd0(o); localStorage.setItem('kairotec:ordLista', JSON.stringify(o)) }
  const [porDia, setPorDia0] = useState(() => localStorage.getItem('kairotec:listaPorDia') === '1')
  const setPorDia = (v: boolean) => { setPorDia0(v); localStorage.setItem('kairotec:listaPorDia', v ? '1' : '0') }
  const [menu, setMenu] = useState(false)
  const oc = todas.find(c => c.id === ord.id) ?? (ord.id === 'titulo' ? { id: 'titulo', nome: '', w: 0, val: (t: Task) => t.title } : todas[2])
  const lista = [...tasks].sort((a, b) => { const x = oc.val(a), y = oc.val(b); const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR'); return ord.desc ? -r : r })
  const grupos = porDia ? gruposPorDia(lista) : [{ nome: '', ts: lista }]
  const ids = grupos.flatMap(g => g.ts.map(t => t.id))
  const trocar = (id: string) => setSettings({ colunasLista: escolhidas.includes(id) ? escolhidas.filter(x => x !== id) : [...escolhidas, id] })
  return <div className="card tabela" style={{ height: '100%' }}><div className="card-b scroll">
    <div className="list-row muted tab-h">
      <span style={{ width: 22 }} />
      <button className="tab-o" style={{ flex: 1 }} onClick={() => setOrd({ id: 'titulo', desc: ord.id === 'titulo' && !ord.desc })}>Tarefa</button>
      {cols.map(c => <button key={c.id} className="tab-o" style={{ width: c.w }} onClick={() => setOrd({ id: c.id, desc: ord.id === c.id && !ord.desc })}>{c.nome}{ord.id === c.id ? (ord.desc ? ' ↓' : ' ↑') : ''}</button>)}
      <span className="tab-cols"><button className="btn ghost sm icon" aria-label="Escolher colunas" title="Escolher colunas" onClick={() => setMenu(m => !m)}><Ic n="settings" /></button>
        {menu && <div className="pmenu tab-menu" onMouseLeave={() => setMenu(false)}>{todas.map(c => <label key={c.id} className="row" style={{ gap: 8, padding: '4px 8px' }}><input type="checkbox" checked={escolhidas.includes(c.id)} onChange={() => trocar(c.id)} />{c.nome}</label>)}</div>}</span>
    </div>
    {!lista.length && <Empty icon="board" text="Nenhuma tarefa com esse filtro" />}
    <div className="row wrap tab-ord" style={{ gap: 6, padding: '6px 4px' }}>
      <span className="muted" style={{ fontSize: 12 }}>Ordenar:</span>
      {[['prazo', 'Prazo'], ['prioridade', 'Prioridade'], ['projeto', 'Projeto'], ['criada', 'Criação']].map(([id, n]) => <button key={id} className={`chip ${ord.id === id ? 'on' : ''}`} onClick={() => setOrd({ id, desc: ord.id === id && !ord.desc })}>{n}{ord.id === id ? (ord.desc ? ' ↓' : ' ↑') : ''}</button>)}
      <button className={`chip tab-feitas ${data.settings.ocultarFeitas ? 'on' : ''}`} aria-pressed={!!data.settings.ocultarFeitas} onClick={() => setSettings({ ocultarFeitas: !data.settings.ocultarFeitas || undefined })}><Ic n="eye-off" /> Ocultar concluídas</button>
      <button className={`chip ${porDia ? 'on' : ''}`} aria-pressed={porDia} onClick={() => setPorDia(!porDia)}><Ic n="calendar" /> Agrupar por dia</button>
    </div>
    {grupos.map(g => <div key={g.nome || 'todas'}>{g.nome && <div className="lista-grupo">{comIcones(g.nome)} <span className="muted">{g.ts.length}</span></div>}
    {g.ts.map(x => <motion.div layout key={x.id} className={`list-row ${sel.tem(x.id) ? 'sel' : ''}`} style={{ cursor: 'pointer' }} {...clicavel(e => { if (e.ctrlKey || e.metaKey || e.shiftKey) { sel.alternar(x.id, e.shiftKey ? ids : undefined); return } editTask(x) })} {...menuTarefa(x.id)}>
      <input type="checkbox" checked={x.status === 'done'} aria-label={`Concluir ${x.title}`} onClick={e => e.stopPropagation()} onChange={e => upsertTask({ id: x.id, status: e.target.checked ? 'done' : 'todo' })} style={{ accentColor: 'var(--accent)', width: 16, height: 16 }} />
      <span style={{ flex: 1, minWidth: 0, textDecoration: x.status === 'done' ? 'line-through' : undefined }}>{x.paiId && <span className="muted">↳ </span>}{x.title}</span>
      {cols.map(c => <span key={c.id} style={{ width: c.w, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.cel ? c.cel(x) : c.val(x)}</span>)}
      <span style={{ width: 30 }} />
    </motion.div>)}</div>)}
  </div></div>
}

/* ---------------- Raias: quadro dividido por projeto ---------------- */
export function Raias({ tasks, sel }: { tasks: Task[]; sel: Sel }) {
  const { data, upsertTask, toast } = useStore(); const { editTask } = useEditors()
  const [over, setOver] = useState<string>()
  const raias = [...data.projects.filter(p => !p.arquivado), { id: '', name: 'Sem projeto', color: 'var(--faint)' }]
    .map(p => ({ ...p, ts: tasks.filter(t => (t.projectId ?? '') === p.id) })).filter(r => r.ts.length)
  if (!raias.length) return <Empty icon="board" text="Nenhuma tarefa com esse filtro" />
  return <div className="raias scroll" tabIndex={0}>
    <div className="raia-h"><span />{COLS.map(c => <b key={c}><span className="dot" style={{ background: CC[c] }} /> {STATUS_LABEL[c]}</b>)}</div>
    {raias.map(r => <div key={r.id} className="raia">
      <div className="raia-n"><b><span className="dot" style={{ background: r.color }} />{r.name}</b><small className="muted">{r.ts.filter(t => t.status !== 'done').length} abertas</small></div>
      {COLS.map(c => { const k = r.id + '|' + c; return <div key={c} className={`raia-c ${over === k ? 'drop' : ''}`} onDragOver={e => { e.preventDefault(); setOver(k) }} onDragLeave={() => setOver(undefined)}
        onDrop={e => { setOver(undefined); const id = e.dataTransfer.getData('text'); const t = data.tasks.find(x => x.id === id); if (!t) return; upsertTask({ id, status: c, projectId: r.id || undefined }); if ((t.projectId ?? '') !== r.id) toast(`→ ${r.name}`) }}>
        {r.ts.filter(t => t.status === c).map(x => <div key={x.id} className={`raia-t ${sel.tem(x.id) ? 'sel' : ''}`} draggable onDragStart={e => e.dataTransfer.setData('text', x.id)} {...menuTarefa(x.id)}
          {...clicavel(e => { if (e.ctrlKey || e.metaKey || e.shiftKey) { sel.alternar(x.id); return } editTask(x) })}>
          <span style={{ textDecoration: c === 'done' ? 'line-through' : undefined }}>{x.title}</span><DueChip due={x.due} done={c === 'done'} /></div>)}
      </div> })}
    </div>)}
  </div>
}

/* ---------------- Linha do tempo (Gantt) por projeto ---------------- */
const DIA = 30
export function Gantt({ tasks }: { tasks: Task[] }) {
  const { data } = useStore(); const { editTask } = useEditors()
  const ini = useMemo(() => addDays(startOfWeek(new Date(), data.settings.weekStart), -7), [data.settings.weekStart])
  const nDias = 56
  const dias = Array.from({ length: nDias }, (_, i) => addDays(ini, i))
  const hoje = daysBetween(iso(ini), today())
  const grupos = [...data.projects.filter(p => !p.arquivado), { id: '', name: 'Sem projeto', color: 'var(--faint)', milestones: [] as { id: string; title: string; date?: string }[] }]
    .map(p => ({ ...p, ts: tasks.filter(t => (t.projectId ?? '') === p.id && (t.due || t.start)).sort((a, b) => (a.start ?? a.due ?? '').localeCompare(b.start ?? b.due ?? '')) }))
    .filter(g => g.ts.length || g.milestones?.some(m => m.date))
  const pos = (ds: string) => daysBetween(iso(ini), ds)
  return <div className="card gantt" style={{ height: '100%' }}><div className="card-b scroll" tabIndex={0}>
    {!grupos.length && <Empty icon="board" text="Coloque início ou prazo nas tarefas para ver a linha do tempo" />}
    {!!grupos.length && <div className="gt" style={{ '--dia': `${DIA}px`, width: 220 + nDias * DIA } as React.CSSProperties}>
      <div className="gt-h"><span className="gt-n" />{dias.map((d, i) => <span key={i} className={`gt-d ${d.getDay() === 0 || d.getDay() === 6 ? 'fds' : ''} ${i === hoje ? 'hoje' : ''}`}>{d.getDate() === 1 || i === 0 || d.getDay() === data.settings.weekStart ? <b>{d.getDate()}/{d.getMonth() + 1}</b> : null}<small>{WD[d.getDay()][0]}</small></span>)}</div>
      {grupos.map(g => <div key={g.id} className="gt-g">
        <div className="gt-r gt-proj"><span className="gt-n"><span className="dot" style={{ background: g.color }} /> <b>{g.name}</b></span>
          {(g.milestones ?? []).filter(m => m.date && pos(m.date) >= 0 && pos(m.date) < nDias).map(m => <span key={m.id} className="gt-marco" style={{ left: 220 + pos(m.date!) * DIA + DIA / 2 - 6 }} title={`Marco: ${m.title} (${fmt(m.date)})`}>◆</span>)}</div>
        {g.ts.map(t => { const a = Math.max(0, pos(t.start ?? t.due!)), b = Math.min(nDias - 1, pos(t.due ?? t.start!)); const fora = b < 0 || a > nDias - 1
          const atrasada = t.status !== 'done' && t.due && t.due < today()
          return <div key={t.id} className="gt-r"><span className="gt-n gt-t" title={t.title}>{t.paiId ? '↳ ' : ''}{t.title}</span>
            {!fora && <button className={`gt-b ${t.status === 'done' ? 'feita' : ''} ${atrasada ? 'atrasada' : ''}`} style={{ left: 220 + a * DIA + 2, width: Math.max(1, b - a + 1) * DIA - 4, background: g.color }} title={`${t.title} · ${fmt(t.start)} → ${fmt(t.due)}`} onClick={() => editTask(t)}>{b - a < 3 ? '' : t.title}</button>}
            {!fora && b - a < 3 && <span className="gt-rot" style={{ left: 220 + (b + 1) * DIA + 2 }}>{t.title}</span>}
          </div> })}
      </div>)}
      {hoje >= 0 && hoje < nDias && <i className="gt-hoje" style={{ left: 220 + hoje * DIA + DIA / 2 }} />}
    </div>}
  </div></div>
}

/* ---------------- Barra de ações para várias tarefas ---------------- */
export function MultiBarra({ sel }: { sel: Sel }) {
  const { data, upsertTask, removeTask, toast } = useStore()
  if (!sel.ids.length) return null
  const todas = (p: Partial<Task>, msg: string) => { sel.ids.forEach(id => upsertTask({ id, ...p })); toast(`${msg} · ${sel.ids.length} tarefas`); sel.limpar() }
  return <motion.div className="multi-barra" role="toolbar" aria-label="Ações para as tarefas selecionadas" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
    <b>{sel.ids.length} selecionadas</b>
    <button className="btn sm" onClick={() => todas({ status: 'done' }, 'Concluídas ✓')}><Ic n="check" /> Concluir</button>
    <select className="input sm" aria-label="Mover para a coluna" value="" onChange={e => e.target.value && todas({ status: e.target.value as Status }, `→ ${STATUS_LABEL[e.target.value as Status]}`)}><option value="">Mover…</option>{COLS.map(c => <option key={c} value={c}>{STATUS_LABEL[c]}</option>)}</select>
    <button className="btn sm" onClick={() => todas({ due: today() }, 'Para hoje')}>Hoje</button>
    <button className="btn sm" onClick={() => todas({ due: iso(addDays(new Date(), 1)) }, 'Para amanhã')}>Amanhã</button>
    <select className="input sm" aria-label="Mudar o projeto" value="" onChange={e => { const v = e.target.value; if (v) todas({ projectId: v === '-' ? undefined : v }, 'Projeto trocado') }}><option value="">Projeto…</option><option value="-">Sem projeto</option>{data.projects.filter(p => !p.arquivado).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
    <select className="input sm" aria-label="Mudar a prioridade" value="" onChange={e => e.target.value && todas({ priority: e.target.value as Task['priority'] }, 'Prioridade trocada')}><option value="">Prioridade…</option>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
    <button className="btn sm" style={{ color: 'var(--bad)' }} onClick={() => { sel.ids.forEach(id => removeTask(id)); toast(`${sel.ids.length} tarefas na lixeira · Ctrl+Z desfaz`); sel.limpar() }}><Ic n="trash-2" /> Apagar</button>
    <button className="btn ghost sm icon" aria-label="Limpar seleção" onClick={sel.limpar}>✕</button>
  </motion.div>
}

