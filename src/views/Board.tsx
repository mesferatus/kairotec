import { MenuMais } from '../components/MenuMais'
import { useEffect, useMemo, useRef, useState } from 'react'
import { medirAtePintar } from '../lib/desempenho'
import { motion, AnimatePresence } from 'framer-motion'
import { useStore } from '../lib/store'
import { Page, Icon, Seg, spring, Empty, DoneToggle, useIsMobile } from '../components/ui'
import { useEditors } from '../components/editors'
import { Projects } from '../components/Projects'
import { menuTarefa, EV_ARRASTO, type Arrasto } from '../lib/menuTarefa'
import { corEtiqueta, textoEtiqueta, etiquetasPorGrupo } from '../lib/tarefasExtra'
import type { Status, Task } from '../lib/types'
import { STATUS_LABEL } from '../lib/types'
import { fmt, today, daysBetween, iso, addDays } from '../lib/date'
import { clicavel } from '../lib/clicavel'
import { passaFiltro, pesoTopo, escondeNoDescanso, foraDoExpediente, naEntrada, semanaAtual, AREAS_VIDA } from '../lib/tarefasExtra'
import { perguntar } from '../components/Dialogo'
import { Tabela, Raias, Gantt, MultiBarra, type Sel } from './BoardExtras'
import { Ic } from '../components/Ic'
import { comIcones } from '../lib/comIcones'

const COLS: Status[] = ['backlog', 'todo', 'doing', 'review', 'done']
const CC: Record<Status, string> = { backlog: 'var(--c4)', todo: 'var(--faint)', doing: 'var(--info)', review: 'var(--warn)', done: 'var(--ok)' }
const PR = { alta: 'var(--bad)', media: 'var(--warn)', baixa: 'var(--muted)' }

export default function Board() {
  const t0 = useRef(performance.now()); useEffect(() => { medirAtePintar('Entregas', t0.current) }, [])
  const { data, upsertTask, removeTask, toast, startTimer, setSettings } = useStore(); const { editTask, quick } = useEditors()
  const [over, setOver] = useState<Status>()
  const [pf, setPf] = useState<string>('all')
  const [etq, setEtq] = useState('')
  const [view, setView] = useState<'quadro' | 'lista' | 'projetos' | 'matriz' | 'linha'>('quadro')
  const [selIds, setSelIds] = useState<string[]>([])
  const [ancora, setAncora] = useState<string>()
  const sel: Sel = { ids: selIds, tem: id => selIds.includes(id), limpar: () => setSelIds([]),
    alternar: (id, faixa) => { if (faixa && ancora) { const a = faixa.indexOf(ancora), b = faixa.indexOf(id); if (a >= 0 && b >= 0) { const f = faixa.slice(Math.min(a, b), Math.max(a, b) + 1); setSelIds(x => [...new Set([...x, ...f])]); return } }
      setAncora(id); setSelIds(x => x.includes(id) ? x.filter(y => y !== id) : [...x, id]) } }
  useEffect(() => { if (!selIds.length) return; const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelIds([]) }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [selIds.length])
  const [q, setQ] = useState('')
  const t = today()
  const mobile = useIsMobile()
  // celular: abas das colunas em cima; abre direto em "A fazer"
  const boardRef = useRef<HTMLDivElement>(null)
  const [colVista, setColVista] = useState<Status>('todo')
  const irCol = (c: Status) => { setColVista(c); boardRef.current?.querySelector<HTMLElement>(`[data-status="${c}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }) }
  useEffect(() => { if (mobile && view === 'quadro') { const el = boardRef.current?.querySelector<HTMLElement>('[data-status="todo"]'); if (el && boardRef.current) boardRef.current.scrollLeft = el.offsetLeft - 16 } }, [mobile, view])
  // segurar e arrastar (celular): o cartão segue o dedo e cai na coluna ou na aba embaixo dele
  const [arr, setArr] = useState<{ id: string; x: number; y: number; alvo?: Status }>()
  const ultimaAba = useRef<{ c?: Status; t: number }>({ t: 0 })
  useEffect(() => {
    const alvoEm = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest('[data-col-aba], [data-status]') as HTMLElement | null)
    const h = (e: Event) => {
      const d = (e as CustomEvent<Arrasto>).detail, el = alvoEm(d.x, d.y)
      const alvo = (el?.dataset.colAba ?? el?.dataset.status) as Status | undefined
      if (d.fase === 'move') {
        setArr({ id: d.id, x: d.x, y: d.y, alvo })
        // parou em cima de uma aba: a coluna aparece
        const ab = el?.dataset.colAba as Status | undefined
        if (ab && ultimaAba.current.c !== ab) ultimaAba.current = { c: ab, t: Date.now() }
        else if (ab && Date.now() - ultimaAba.current.t > 450) { irCol(ab); ultimaAba.current.t = Infinity }
        if (!ab) ultimaAba.current = { t: 0 }
        return
      }
      setArr(undefined); ultimaAba.current = { t: 0 }
      const x = data.tasks.find(k => k.id === d.id)
      if (!x || !alvo || alvo === x.status) return
      const lim = data.settings.limiteAndamento
      if (alvo === 'doing' && lim && data.tasks.filter(k => k.status === 'doing').length >= lim) toast(`🚦 Limite de ${lim} em andamento`)
      upsertTask({ id: x.id, status: alvo }); navigator.vibrate?.([12, 40, 12]); toast(`Movida para ${STATUS_LABEL[alvo]}`)
    }
    window.addEventListener(EV_ARRASTO, h); return () => window.removeEventListener(EV_ARRASTO, h)
  })
  useEffect(() => {
    if (!arr) return
    const trava = (e: TouchEvent) => e.preventDefault() // a tela não rola enquanto o cartão está no dedo
    document.addEventListener('touchmove', trava, { passive: false }); return () => document.removeEventListener('touchmove', trava)
  }, [!!arr]) // eslint-disable-line react-hooks/exhaustive-deps
  // PC: arrastar arquivos (ou e-mails salvos) do Explorer para uma coluna: cada um vira uma tarefa com o anexo
  const arquivosViramTarefas = async (files: File[], status: Status) => {
    const { guardarAnexo } = await import('../lib/anexos')
    let n = 0
    for (const f of files.slice(0, 20)) {
      try {
        const a = await guardarAnexo(f, f.name)
        upsertTask({ title: f.name.replace(/\.[^.]{1,5}$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 140) || f.name, status, priority: 'media', start: t, projectId: pf !== 'all' ? pf : undefined, anexos: [a] }); n++
      } catch (err) { toast(err instanceof Error ? err.message : 'Não deu para anexar ' + f.name) }
    }
    if (n) toast(n === 1 ? '📎 Arquivo virou tarefa' : `📎 ${n} arquivos viraram tarefas`)
  }
  const [verTrabalho, setVerTrabalho] = useState(false)
  const descanso = !verTrabalho && foraDoExpediente(data.settings.fimExpediente)
  const focoP = data.settings.focoProjeto && data.settings.focoProjeto.ate > new Date().toISOString() ? data.settings.focoProjeto.id : undefined
  const nEntrada = data.tasks.filter(naEntrada).length
  const tres = data.settings.tresDaSemana?.semana === semanaAtual() ? data.settings.tresDaSemana.ids : []
  const areaDe = (x: Task) => data.projects.find(p => p.id === x.projectId)?.areaVida
  const passaPf = (x: Task) => pf === 'all' || (pf === 'entrada' ? naEntrada(x) : pf === 'semana' ? tres.includes(x.id) : pf.startsWith('area:') ? areaDe(x) === pf.slice(5) : x.projectId === pf)
  const tasks = data.tasks.filter(x => !(descanso && escondeNoDescanso(x, data.settings.fimExpediente)) && (!focoP || x.projectId === focoP) && passaPf(x) && (!etq || x.tags?.includes(etq)) && passaFiltro(x, q))
  const ocultas = !!data.settings.ocultarFeitas, nFeitas = tasks.filter(x => x.status === 'done').length
  const visiveis = ocultas ? tasks.filter(x => x.status !== 'done') : tasks
  const trocaFeitas = () => setSettings({ ocultarFeitas: !ocultas || undefined })
  const filtros = data.settings.filtrosSalvos ?? []
  const campoNome = (id: string) => data.settings.camposTarefa?.find(c => c.id === id)?.nome
  // mapas prontos: evita procurar projeto e subtarefas em cada cartão (lista grande fica leve)
  const projMap = useMemo(() => new Map(data.projects.map(p => [p.id, p])), [data.projects])
  const filhosMap = useMemo(() => { const m = new Map<string, Task[]>(); for (const y of data.tasks) if (y.paiId) m.set(y.paiId, [...(m.get(y.paiId) ?? []), y]); return m }, [data.tasks])
  const proj = (id?: string) => id ? projMap.get(id) : undefined
  // coluna cheia: desenha aos poucos, conforme você rola (o cartão focado pelo teclado sempre aparece)
  const [qtd, setQtd] = useState<Partial<Record<Status, number>>>({}), [focado, setFocado] = useState('')
  // o cartão muda de coluna (e é recriado na animação): tenta focar algumas vezes até ele existir
  const focusTask = (id: string, st?: Status) => { setFocado(id); [30, 120, 300, 600].forEach(ms => setTimeout(() => {
    const el = document.querySelector<HTMLElement>(`${st ? `.col[data-status="${st}"] ` : ''}.tcard[data-task="${id}"]`); if (el && document.activeElement !== el) el.focus()
  }, ms)) }
  // teclado: ←/→ muda de coluna, ↑/↓ navega, Espaço conclui, Enter abre, Delete exclui, F inicia foco
  const onCardKey = (e: React.KeyboardEvent, x: Task, s: Status, items: Task[]) => {
    const i = COLS.indexOf(s), k = items.findIndex(t => t.id === x.id)
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault(); const ni = i + (e.key === 'ArrowRight' ? 1 : -1); if (ni < 0 || ni >= COLS.length) return
      upsertTask({ id: x.id, status: COLS[ni] }); toast(`→ ${STATUS_LABEL[COLS[ni]]}`); focusTask(x.id, COLS[ni])
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); const n = items[k + (e.key === 'ArrowDown' ? 1 : -1)]; if (n) focusTask(n.id)
    } else if (e.key === ' ') {
      e.preventDefault(); upsertTask({ id: x.id, status: s === 'done' ? 'todo' : 'done' }); toast(s === 'done' ? 'Reaberta' : 'Concluída ✓')
      const viz = items[k + 1] ?? items[k - 1]
      if (s === 'done' || !ocultas) focusTask(x.id, s === 'done' ? 'todo' : 'done'); else if (viz) focusTask(viz.id)
    } else if (e.key === 'Enter') { e.preventDefault(); editTask(x) }
    else if (e.key === 'Delete') { e.preventDefault(); const n = items[k + 1] ?? items[k - 1]; removeTask(x.id); if (n) focusTask(n.id) }
    else if (e.key.toLowerCase() === 'f' && s !== 'done') { e.preventDefault(); startTimer(x.id); toast('Foco iniciado 🍅') }
  }

  return <Page wide>
    <div className="head"><div><h1>Entregas</h1><p>{descanso ? <><Ic n="moon" /> Fim de expediente: as tarefas do trabalho estão escondidas · <button className="link" onClick={() => setVerTrabalho(true)}>mostrar</button></> : view === 'quadro' ? 'Arraste entre as colunas' : view === 'linha' ? 'Início e prazo de cada uma' : 'Tudo o que falta entregar'}</p></div><div className="sp" />
      <input className="input board-filtro" placeholder={mobile ? 'Filtrar' : 'Filtrar entregas'} aria-label="Filtrar entregas" title="Filtra por nome, pessoa ou área" value={q} onChange={e => setQ(e.target.value)} style={{ width: 170 }} />
      <select className="input board-proj" aria-label="Filtrar por projeto" value={pf} onChange={e => setPf(e.target.value)} style={{ width: 170 }}><option value="all">Todos os projetos</option><option value="entrada">Caixa de entrada{nEntrada ? ` (${nEntrada})` : ''}</option>{tres.length > 0 && <option value="semana">As 3 da semana</option>}
        <optgroup label="Áreas da vida">{AREAS_VIDA.map(a => <option key={a} value={'area:' + a}>{a}</option>)}</optgroup>
        <optgroup label="Projetos">{data.projects.filter(p => !p.arquivado).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup></select>
      {etq && <button className="chip on" title="Tirar o filtro de etiqueta" onClick={() => setEtq('')}>{textoEtiqueta(etq)} ✕</button>}
      <MenuMais rotulo="Mais de Entregas" ativo={ocultas && (view === 'linha' || (view === 'quadro' && !!data.settings.raias && !mobile))}>
      <select className="input" aria-label="Filtros salvos" value="" style={{ width: '100%' }} onChange={async e => {
        const v = e.target.value
        if (v === '+') { const nome = await perguntar('Nome deste filtro (ex.: Doca 2 atrasadas)', { ok: 'Salvar' }); if (nome?.trim()) { setSettings({ filtrosSalvos: [...filtros.filter(f => f.nome !== nome.trim()), { nome: nome.trim(), q, proj: pf }] }); toast('🔖 Filtro salvo') } }
        else if (v.startsWith('x:')) { setSettings({ filtrosSalvos: filtros.filter(f => f.nome !== v.slice(2)) }); toast('Filtro apagado') }
        else { const f = filtros.find(f => f.nome === v); if (f) { setQ(f.q); setPf(f.proj) } } }}>
        <option value="">Filtros salvos</option>
        {filtros.map(f => <option key={f.nome} value={f.nome}>{f.nome}</option>)}
        {(q || pf !== 'all') && <option value="+">＋ Salvar o filtro atual…</option>}
        {filtros.map(f => <option key={'x' + f.nome} value={'x:' + f.nome}>Apagar “{f.nome}”</option>)}
      </select>
      {(() => { const gr = etiquetasPorGrupo(data.tasks); return Object.keys(gr).length > 0 && <select className="input" aria-label="Filtrar por etiqueta" value={etq} onChange={e => setEtq(e.target.value)} style={{ width: '100%' }}>
        <option value="">Todas as etiquetas</option>{Object.entries(gr).map(([k, l]) => <optgroup key={k} label={k}>{l.map(g => <option key={g} value={g}>{textoEtiqueta(g)}</option>)}</optgroup>)}</select> })()}
        <button aria-pressed={ocultas} onClick={trocaFeitas}><Ic n={ocultas ? 'eye' : 'eye-off'} /> {ocultas ? 'Mostrar concluídas' : 'Ocultar concluídas'}</button>
        <button onClick={() => window.dispatchEvent(new Event('kairotec:pessoas'))} title="Quem está com o quê, o que você espera de quem"><Ic n="users" /> Pessoas e follow-up</button>
        <button onClick={() => window.dispatchEvent(new Event('kairotec:ocorrencia'))} title="Atraso, avaria… com tarefa de ação"><Ic n="triangle-alert" /> Registrar ocorrência</button>
        {view === 'quadro' && !mobile && <button aria-pressed={!!data.settings.raias} onClick={() => setSettings({ raias: !data.settings.raias || undefined })}><Ic n="list" /> {data.settings.raias ? 'Tirar as raias por projeto' : 'Dividir em raias por projeto'}</button>}
        <button onClick={() => window.dispatchEvent(new Event('kairotec:import'))}><Ic n="inbox" /> Importar planilha</button>
        {!mobile && <button onClick={() => void import('../lib/printreport').then(m => m.printTarefas(data, visiveis, pf !== 'all' ? `Entregas · ${data.projects.find(p => p.id === pf)?.name ?? ''}` : 'Minhas entregas'))}><Ic n="printer" /> Imprimir esta lista</button>}
      </MenuMais>
      <Seg value={view} onChange={setView} options={[{ v: 'quadro', l: 'Quadro' }, { v: 'lista', l: 'Tabela' }, { v: 'matriz', l: 'Matriz' }, { v: 'linha', l: 'Linha' }, { v: 'projetos', l: 'Projetos' }]} />
      </div>

    {view === 'quadro' && mobile && <div className="col-abas" role="tablist" aria-label="Colunas">{COLS.map(c => <button key={c} role="tab" aria-selected={colVista === c} data-col-aba={c} className={`chip ${colVista === c ? 'on' : ''} ${arr?.alvo === c ? 'alvo' : ''}`} onClick={() => irCol(c)}>
      <span className="dot" style={{ background: CC[c] }} />{STATUS_LABEL[c]} <b>{tasks.filter(x => x.status === c).length}</b></button>)}</div>}
    <div className="fill">{view === 'matriz' ? <Matriz tasks={tasks} /> : view === 'linha' ? <Gantt tasks={visiveis} /> : view === 'quadro' && data.settings.raias && !mobile ? <Raias tasks={visiveis} sel={sel} /> : view === 'projetos' ? <div className="scroll" tabIndex={0} style={{ height: '100%' }}><Projects filter={pf} /></div> : view === 'quadro' ? <div className={`board ${ocultas ? 'sem-feitas' : ''}`} ref={boardRef} onScroll={e => { if (!mobile) return; const el = e.currentTarget, w = el.clientWidth; const i = Math.round(el.scrollLeft / ((el.scrollWidth - w) / (COLS.length - 1) || 1)); if (COLS[i] && COLS[i] !== colVista) setColVista(COLS[i]) }}>{COLS.map(s => {
      const items = tasks.filter(x => x.status === s).sort((a, b) => pesoTopo(b, t) - pesoTopo(a, t) || (a.due ?? '9').localeCompare(b.due ?? '9'))
      const ate = Math.max(qtd[s] ?? PASSO, items.findIndex(x => x.id === focado) + 1), fechada = s === 'done' && ocultas
      const lim = s === 'doing' ? data.settings.limiteAndamento : undefined, cheio = !!lim && items.length >= lim
      return <div key={s} data-status={s} style={{ '--cc': CC[s] } as React.CSSProperties} className={`col ${fechada ? 'col-fechada' : ''} ${over === s || arr?.alvo === s ? 'drop' : ''}`} onDragOver={e => { e.preventDefault(); setOver(s) }} onDragLeave={() => setOver(undefined)}
        onDrop={e => { setOver(undefined); if (e.dataTransfer.files.length) { e.preventDefault(); void arquivosViramTarefas([...e.dataTransfer.files], s); return } const id = e.dataTransfer.getData('text'); if (cheio && !items.some(i => i.id === id)) toast(`🚦 Limite de ${lim} em andamento: termine uma antes de puxar outra (toque no número da coluna para mudar o limite)`); upsertTask({ id, status: s }) }}>
        <div className="col-h"><span className="dot" style={{ background: CC[s] }} />{STATUS_LABEL[s]}{s === 'doing'
            ? <button className={`wip-n ${cheio ? 'wip-cheio' : 'muted'}`} title="Limite de tarefas em andamento ao mesmo tempo (toque para mudar)" aria-label={`${items.length}${lim ? `/${lim}` : ""} em andamento: mudar o limite`} onClick={() => { const n = lim ? (lim >= 5 ? undefined : lim + 1) : 2; setSettings({ limiteAndamento: n }); toast(n ? `🚦 No máximo ${n} em andamento ao mesmo tempo` : '🚦 Sem limite em andamento') }}>{items.length}{lim ? `/${lim}` : ''}</button>
            : <span className="muted" style={{ fontWeight: 500 }}>{items.length}</span>}
          {s === 'done' && <button className="btn ghost sm col-olho" style={{ marginLeft: 'auto' }} aria-pressed={ocultas} aria-label={ocultas ? 'Mostrar concluídas' : 'Ocultar concluídas'} title={ocultas ? 'Mostrar concluídas' : 'Ocultar concluídas'} onClick={trocaFeitas}><Ic n={ocultas ? 'eye' : 'eye-off'} /></button>}
          <button className="btn ghost sm col-mais" style={{ marginLeft: s === 'done' ? undefined : 'auto' }} aria-label={`Nova tarefa em ${STATUS_LABEL[s]}`} title="Nova tarefa" onClick={() => s === 'todo' ? quick({ kind: 'task' }) : editTask({ status: s, start: t })}><Icon n="plus" s={14} /></button></div>
        {fechada ? <div className="col-ocultas muted">{nFeitas === 1 ? '1 concluída oculta' : `${nFeitas} concluídas ocultas`}<button className="btn sm" onClick={trocaFeitas}><Ic n="eye" /> Mostrar</button></div> :
        <div className="scroll" tabIndex={0}>{items.length === 0 && <Empty icon={s === 'done' ? 'check' : 'board'} text={s === 'done' ? 'Nada concluído ainda' : 'Solte uma tarefa aqui'} />}<AnimatePresence initial={false}>{items.slice(0, ate).map(x => <motion.div key={x.id} layout layoutId={x.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: .96 }} transition={spring}>
          <div className={`tcard ${sel.tem(x.id) ? 'sel' : ''}`} {...menuTarefa(x.id)} data-task={x.id} tabIndex={0} role="group" aria-roledescription="tarefa" aria-label={`${x.title} — ${STATUS_LABEL[s]}. Setas ← → mudam a coluna, Espaço conclui, Enter abre`}
            draggable onDragStart={e => e.dataTransfer.setData('text', x.id)} onClick={e => { if (e.ctrlKey || e.metaKey || e.shiftKey) { sel.alternar(x.id, e.shiftKey ? items.map(i => i.id) : undefined); return } editTask(x) }} onKeyDown={e => onCardKey(e, x, s, items)}>
            <DoneToggle done={s === 'done'} color={proj(x.projectId)?.color} onToggle={() => { upsertTask({ id: x.id, status: s === 'done' ? 'todo' : 'done' }); if (s !== 'done') toast('Concluída ✓') }} />
            <div className="body">
            <div className="t" style={{ textDecoration: s === 'done' ? 'line-through' : undefined, opacity: s === 'done' ? .65 : 1 }}>{x.estrela && <span title="Fixada no topo"><Ic n="pin" /> </span>}{x.estrelaDia === t && <span title="Uma das minhas 3 de hoje"><Ic n="star" /> </span>}{x.title}</div>
            <div className="meta">
              {proj(x.projectId) && <span className="chip"><span className="dot" style={{ background: proj(x.projectId)!.color }} /><span className="chip-n">{proj(x.projectId)!.name}</span></span>}
              <Due due={x.due} done={s === 'done'} hora={x.prazoHora} />
              {x.resp && <span className="chip" title="Responsável"><Ic n="user" /> {x.resp}</span>}
              {x.area && <span className="chip" title="Área"><Ic n="tag" /> {x.area}</span>}
              {x.tags?.filter(g => g && g !== 'rotina').slice(0, 3).map(g => <span key={g} className="chip etq" style={{ '--etq': corEtiqueta(g, data.settings.coresEtiquetas) } as React.CSSProperties}>{textoEtiqueta(g)}</span>)}
              {Object.entries(x.campos ?? {}).filter(([k, v]) => v && campoNome(k)).slice(0, 2).map(([k, v]) => <span key={k} className="chip" title={campoNome(k)}>{campoNome(k)}: {v}</span>)}
              {x.repeat && <span title="Repete">↻</span>}
              {(() => { const f = filhosMap.get(x.id) ?? []; return f.length ? <span className="chip" title="Subtarefas">↳ {f.filter(y => y.status === 'done').length}/{f.length}</span> : null })()}
              {x.paiId && <span className="chip" title={`Subtarefa de ${data.tasks.find(y => y.id === x.paiId)?.title ?? ''}`}>↳</span>}
              {x.checklist?.length ? <span className="chip"><Ic n="square-check" /> {x.checklist.filter(c => c.done).length}/{x.checklist.length}</span> : null}
              <span title={`Prioridade ${x.priority}`} style={{ color: PR[x.priority], fontWeight: 800 }}>{'▮'.repeat(x.priority === 'alta' ? 3 : x.priority === 'media' ? 2 : 1)}</span>
              {x.estimate ? <span className="mono" style={{ marginLeft: 'auto' }}>{x.estimate}h</span> : null}
              {s !== 'done' && <button className="play" title="Iniciar foco (pomodoro 25 min)" onClick={e => { e.stopPropagation(); startTimer(x.id); toast('Foco iniciado 🍅') }}><Ic n="play" /></button>}
            </div>
            {x.checklist?.length ? <div className="ck-barra" role="progressbar" aria-label="Checklist" aria-valuemin={0} aria-valuemax={x.checklist.length} aria-valuenow={x.checklist.filter(c => c.done).length}><i style={{ width: `${Math.round(x.checklist.filter(c => c.done).length / x.checklist.length * 100)}%` }} /></div> : null}
          </div></div></motion.div>)}</AnimatePresence>{items.length > ate && <MaisCartoes key={ate} falta={items.length - ate} onVer={() => setQtd(q => ({ ...q, [s]: ate + PASSO }))} />}</div>}
      </div>
    })}</div> :
      <Tabela tasks={visiveis} sel={sel} />}</div>
    <MultiBarra sel={sel} />
    {arr && <div className="arr-fantasma" style={{ left: arr.x, top: arr.y }} aria-hidden>{data.tasks.find(k => k.id === arr.id)?.title}{arr.alvo && <small>→ {STATUS_LABEL[arr.alvo]}</small>}</div>}
  </Page>
}

/** cartões desenhados de cada vez em cada coluna do quadro */
const PASSO = 25
/** Fim da parte já desenhada: chegando perto dele, pede mais cartões. */
function MaisCartoes({ falta, onVer }: { falta: number; onVer: () => void }) {
  const ref = useRef<HTMLButtonElement>(null), ver = useRef(onVer); ver.current = onVer
  useEffect(() => {
    const el = ref.current; if (!el || typeof IntersectionObserver === 'undefined') return
    const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) ver.current() }, { root: el.closest('.scroll'), rootMargin: '500px 0px' })
    o.observe(el); return () => o.disconnect()
  }, [])
  return <button ref={ref} className="btn ghost sm" style={{ width: '100%' }} onClick={onVer}>Mostrar mais {falta}</button>
}

/** Matriz urgente × importante (Eisenhower). Urgente = vence em até 2 dias; importante = prioridade alta ou fixada. */
function Due({ due, done, hora }: { due?: string; done: boolean; hora?: string }) {
  if (!due) return null
  const d = daysBetween(today(), due), venceu = !done && d === 0 && !!hora && hora < new Date().toTimeString().slice(0, 5), late = !done && (d < 0 || venceu)
  return <span className="chip" style={{ color: late ? 'var(--bad)' : d <= 2 && !done ? 'var(--warn)' : undefined }}>{d < 0 && !done ? `${-d}d atrasada` : venceu ? `venceu às ${hora}` : (d === 0 ? 'hoje' : fmt(due)) + (hora ? ` ${hora}` : '')}</span>
}

function Matriz({ tasks }: { tasks: Task[] }) {
  const { data, upsertTask, toast } = useStore(); const { editTask } = useEditors()
  const t = today(), lim = iso(addDays(new Date(), 2))
  const abertas = tasks.filter(x => x.status !== 'done')
  const urg = (x: Task) => !!x.due && x.due <= lim, imp = (x: Task) => x.priority === 'alta' || !!x.estrela || x.estrelaDia === t
  const Q: [string, string, string, (x: Task) => boolean][] = [
    ['agora', '🔥 Fazer agora', 'urgente e importante', x => urg(x) && imp(x)],
    ['agendar', '📅 Agendar', 'importante, sem pressa', x => !urg(x) && imp(x)],
    ['delegar', '🤝 Delegar ou resolver rápido', 'urgente, menos importante', x => urg(x) && !imp(x)],
    ['depois', '🧺 Depois (ou nunca)', 'nem urgente nem importante', x => !urg(x) && !imp(x)],
  ]
  return <div className="matriz">{Q.map(([k, nome, sub, f]) => { const xs = abertas.filter(f).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'))
    return <div key={k} className={`mq mq-${k}`}><div className="mq-h"><b>{comIcones(nome)}</b><small className="muted">{sub} · {xs.length}</small></div>
      <div className="scroll">{xs.length === 0 && <small className="muted">Nada aqui</small>}{xs.map(x => <div key={x.id} className="mq-i" {...clicavel(() => editTask(x))} {...menuTarefa(x.id)}>
        <DoneToggle done={false} color={data.projects.find(p => p.id === x.projectId)?.color} onToggle={() => { upsertTask({ id: x.id, status: 'done' }); toast('Concluída ✓') }} />
        <span className="mq-t">{x.title}</span>{x.due && <Due due={x.due} done={false} />}</div>)}</div></div> })}</div>
}
