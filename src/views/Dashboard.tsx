import { abrirCarta } from '../lib/carta'
import { MenuMais } from '../components/MenuMais'
import { climaGuardado } from '../lib/clima'
import { corDoEvento } from '../lib/eventoTipo'
import { eventsOn } from '../lib/recur'
import { linkReuniao, nomeReuniao } from '../lib/outlook'
import { useMemo, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useStore, uid } from '../lib/store'
import { dependencyIssues, procrastinated } from '../lib/projetos'
import { splitSteps } from '../lib/texto'
import { metrics } from '../lib/metrics'
import { Card, Page, Icon, Empty, CountUp, plural, useIsMobile, DoneToggle, Modal } from '../components/ui'
import { Donut, Area, Burndown } from '../components/charts'
import { useEditors } from '../components/editors'
import { Receipt } from '../components/Receipt'
import { fmt, today, addDays, iso, daysBetween, WD, parse } from '../lib/date'
import { STATUS_LABEL } from '../lib/types'
import { planText, planWeek, plainReport, projectRisk, weeklyReport } from '../lib/plano'
import { applyActions } from '../lib/ai'
import { printMd } from '../lib/printreport'
import { clicavel } from '../lib/clicavel'
import { minhas3, escondeNoDescanso } from '../lib/tarefasExtra'
import { routineHints } from '../lib/kai'
import { menuTarefa } from '../lib/menuTarefa'
import { Ic } from '../components/Ic'
import { comIcones, iconePagina, semEmoji } from '../lib/comIcones'

const FRASES = ['Feito é melhor que perfeito.', 'Um passo de cada vez também chega.', 'Comece pelo mais difícil enquanto a energia está alta.', 'O que não está na agenda vira “depois”.', 'Pausa também é produtividade.', 'Pequenas entregas, grandes resultados.', 'Foco é dizer não para o resto por um tempo.', 'Organize o dia antes que ele organize você.', 'Progresso, não perfeição.', 'Hoje conta. Faça uma coisa que o você de amanhã vai agradecer.', 'Ninguém dá conta de tudo: escolha as 3 que importam.', 'Termine o que começou antes de abrir outra frente.', 'Pergunte cedo, entregue no prazo.', 'Respira. Uma tarefa por vez.', 'Celebre o que já foi feito, não só o que falta.']
/** Uma frase por dia, a mesma o dia todo. */
const fraseDoDia = (d = new Date()) => FRASES[(d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) % FRASES.length]
const iconeClima = (c: number) => c === 0 ? '☀️' : c <= 2 ? '🌤️' : c <= 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 67 ? '🌧️' : c <= 77 ? '❄️' : c <= 82 ? '🌦️' : '⛈️'
const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite' }

export default function Dashboard() {
  const { data, upsertTask, toast, replaceAll, setSettings, apagarExemplos } = useStore(); const { editTask, editEvent, quick } = useEditors()
  const m = useMemo(() => metrics(data), [data])
  const t = today()
  const nowHM = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`
  const proj = (id?: string) => data.projects.find(p => p.id === id)
  const [sel, setSel] = useState(t)
  const dep = useMemo(() => dependencyIssues(data), [data]), adiadas = useMemo(() => procrastinated(data), [data])
  const [rc, setRc] = useState(false)
  const riscos = useMemo(() => projectRisk(data), [data])
  const [plano, setPlano] = useState<ReturnType<typeof planWeek> | null>(null)
  const rel = () => weeklyReport(data)
  const copiar = async () => { try { await navigator.clipboard.writeText(plainReport(rel().body)); toast('📋 Relatório copiado — cole no e-mail ou Teams') } catch { toast('Não consegui copiar') } }
  const email = () => { const r = rel(); location.href = `mailto:?subject=${encodeURIComponent(r.title)}&body=${encodeURIComponent(plainReport(r.body))}` }
  const week = useMemo(() => { const d = new Date(); const back = (d.getDay() - data.settings.weekStart + 7) % 7; return Array.from({ length: 7 }, (_, i) => addDays(d, i - back)) }, [data.settings.weekStart])
  const selEvents = eventsOn(data.events, sel).sort((a, b) => a.start.localeCompare(b.start))
  const focoP = data.settings.focoProjeto && data.settings.focoProjeto.ate > new Date().toISOString() ? data.settings.focoProjeto.id : undefined
  const selTasks = data.tasks.filter(x => !escondeNoDescanso(x, data.settings.fimExpediente) && (!focoP || x.projectId === focoP) && x.due === sel && x.status !== 'done' && !(sel === t && x.estrelaDia === t))
  const tres = minhas3(data.tasks, t)
  // a Kai lembra o que você costuma fazer neste dia da semana (e ainda não está na lista de hoje)
  const doDia = useMemo(() => { const wd = new Date().getDay(), abertos = new Set(data.tasks.filter(x => x.status !== 'done' && x.due === t).map(x => x.title.toLowerCase()))
    return routineHints(data, data.settings.kaiDismissed ?? []).filter(h => h.weekday === wd && !abertos.has(h.title.toLowerCase())).slice(0, 2) }, [data, t])
  const upcoming = data.tasks.filter(x => x.status !== 'done' && x.due && x.due >= t && x.due <= iso(addDays(new Date(), 14))).sort((a, b) => a.due!.localeCompare(b.due!))

  // Burndown: open estimated hours over next 14 days vs ideal
  const burn = useMemo(() => {
    const open = data.tasks.filter(x => x.status !== 'done' && x.due)
    const total = open.reduce((s, x) => s + (x.estimate ?? 1), 0)
    const pts = Array.from({ length: 15 }, (_, i) => {
      const ds = iso(addDays(new Date(), i))
      const remaining = open.filter(x => x.due! >= ds).reduce((s, x) => s + (x.estimate ?? 1), 0)
      return { ideal: total * (1 - i / 14), real: remaining as number | null }
    })
    return { pts, total }
  }, [data])

  const recentes = useMemo(() => data.notes.filter(n => !n.trashed && !n.db && !n.privada).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6), [data.notes])
  const habitos = (data.habitos ?? []).filter(h => !h.archived)
  const ir = (v: string) => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: v }))
  const abrirNota = (id: string) => { ir('notas'); setTimeout(() => window.dispatchEvent(new CustomEvent('kairotec:open-note', { detail: id })), 350) }
  const COLORS = { backlog: 'var(--faint)', todo: 'var(--c3)', doing: 'var(--c4)', review: 'var(--c2)', done: 'var(--c1)' }
  const mob = useIsMobile()
  // no PC a tela é fixa: no máximo 6 cartões (2 fileiras), na ordem de importância; no celular mostra tudo
  const contagens = data.events.filter(e => e.contagem && e.date >= t).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4)
  // "continuar de onde parei": a última página e a última tarefa abertas
  const ultNota = (() => { try { const id = localStorage.getItem('kairotec:ultimaNota'); return data.notes.find(n => n.id === id && !n.trashed) } catch { return undefined } })()
  const ultTarefa = (() => { try { const id = localStorage.getItem('kairotec:ultimaTarefa'); return data.tasks.find(x => x.id === id && x.status !== 'done') } catch { return undefined } })()
  // a última página aberta vem primeiro, depois as editadas há pouco (sem repetir)
  const paginas = [...(ultNota && !ultNota.privada ? [ultNota] : []), ...recentes.filter(n => n.id !== ultNota?.id)].slice(0, mob ? 4 : 6)
  // celular: listas curtas, com o resto a um toque em Entregas
  const MAX_CEL = 5
  const verTodas = (n: number) => mob && n > MAX_CEL && <button className="btn ghost sm ver-todas" onClick={() => ir('entregas')}>Ver todas ({n})</button>
  const atencao = [...m.overdueList.map(x => ({ x, k: 'late' })), ...m.atRisk.map(x => ({ x, k: 'risk' }))]
  const tam = data.settings.tamanhoCartao ?? {}
  const cartoes: [string, boolean, ReactNode][] = [
    ['contagem', contagens.length > 0, <Card title="⏳ Contagem regressiva" sub="eventos marcados" delay={.08}>
      <div className="contagem">{contagens.map(e => { const n = daysBetween(t, e.date); return <div key={e.id} className="cont-i" {...clicavel(() => editEvent(e))}>
        <b className="cont-n">{n === 0 ? 'Hoje!' : n}</b><span>{n === 0 ? '' : n === 1 ? 'dia para' : 'dias para'} <b>{e.title}</b><small className="muted">{fmt(e.date)}</small></span></div> })}</div></Card>],
    ['ritmo', data.tasks.length > 0, <Card title="Ritmo de entregas" sub="últimas 8 semanas" delay={.1}><Area data={m.weeks.map(w => ({ label: w.label, a: w.onTime, b: w.done }))} /></Card>],
    ['status', data.tasks.length > 0, <Card title="Status" sub={`${data.tasks.length} tarefas`} delay={.14}>
        <Donut parts={m.byStatus.map(s => ({ v: s.n, c: COLORS[s.status], l: STATUS_LABEL[s.status] }))} label={`${data.tasks.length ? Math.round((m.done / data.tasks.length) * 100) : 0}%`} sub="concluído" />
      </Card>],
    ['burn', data.tasks.length > 0, <Card title="Burndown · 14 dias" sub={`${burn.total}h em aberto`} delay={.18}><Burndown points={burn.pts} /></Card>],
    ['proximas', true, <Card title="Próximas entregas" sub="14 dias" delay={.22}>
        <div className="scroll" tabIndex={0} style={{ height: '100%' }}>
          {upcoming.length === 0 ? <Empty icon="check" text="Nenhuma entrega nos próximos dias" action="Tarefa" onAction={() => quick({ kind: 'task' })} /> :
            (mob ? upcoming.slice(0, MAX_CEL) : upcoming).map(x => <div key={x.id} className="list-row" style={{ cursor: 'pointer' }} {...clicavel(() => editTask(x))}>
              <span className="dot" style={{ background: proj(x.projectId)?.color ?? 'var(--accent)' }} />
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.title}</span><span className="mono muted">{fmt(x.due)}</span></div>)}
          {verTodas(upcoming.length)}
        </div>
      </Card>],
    ['atencao', ([...m.overdueList, ...m.atRisk].length > 0 || dep.riscos.length > 0 || adiadas.length > 0 || !mob), <Card title="Atenção" sub="atrasadas e em risco" delay={.26}>
        <div className="scroll" tabIndex={0} style={{ height: '100%' }}>
          {[...m.overdueList, ...m.atRisk].length === 0 && !dep.riscos.length && !adiadas.length && <Empty icon="check" text="Tudo dentro do prazo" />}
          {dep.riscos.slice(0, 3).map(({ t: x, por }) => <div key={'d' + x.id} className="list-row" style={{ cursor: 'pointer' }} {...clicavel(() => editTask(x))}>
            <span className="chip" style={{ color: 'var(--warn)' }}><Ic n="link-2" /> espera</span><span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.title} <span className="muted">← {por.title}{por.due && por.due < t ? ' (atrasada)' : ''}</span></span></div>)}
          {adiadas.slice(0, 2).map(x => <div key={'a' + x.id} className="list-row">
            <span className="chip" style={{ color: 'var(--info)' }}>↻ {x.adiamentos}× adiada</span><span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.title}</span>
            <button className="btn sm ghost" title="A Kai quebra em passos pequenos" onClick={() => { upsertTask({ id: x.id, checklist: splitSteps(x.title).map(text => ({ id: uid(), text, done: false })), adiamentos: 0 }); toast('🧩 Quebrei em passos menores — comece pelo primeiro!') }}><Ic n="puzzle" /> Quebrar</button></div>)}
          {(mob ? atencao.slice(0, MAX_CEL) : atencao).map(({ x, k }) =>
            <div key={x.id} className="list-row" style={{ cursor: 'pointer' }} {...clicavel(() => editTask(x))}>
              <span className="chip" style={{ color: k === 'late' ? 'var(--bad)' : 'var(--warn)' }}>{k === 'late' ? `${daysBetween(x.due!, t)}d atraso` : 'risco'}</span>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.title}</span><span className="mono muted">{fmt(x.due)}</span></div>)}
          {verTodas(atencao.length)}
        </div>
      </Card>],
    ['projetos', m.byProject.length > 0, <Card title="Projetos" sub="progresso e risco" delay={.3}>
        <div className="scroll" tabIndex={0} style={{ height: '100%' }}>
          {m.byProject.map((p, i) => { const risco = riscos.find(x => x.id === p.id); return <div key={p.id} style={{ marginBottom: 12 }}>
            <div className="row" style={{ fontSize: 13, marginBottom: 5 }}><span className="dot" style={{ background: p.color }} /><b style={{ fontWeight: 600 }}>{p.name}</b><span className="muted" style={{ marginLeft: 'auto' }}>{p.done}/{p.total}</span></div>
            <div className="bar"><motion.i style={{ background: p.color }} initial={{ width: 0 }} animate={{ width: `${p.total ? (p.done / p.total) * 100 : 0}%` }} transition={{ delay: .3 + i * .06, duration: .8, ease: [.2, .8, .2, 1] }} /></div>
            {risco && <small className="muted" style={{ display: 'block', marginTop: 4 }}><span aria-hidden style={{ color: risco.nivel === 'risco' ? 'var(--bad)' : risco.nivel === 'atencao' ? 'var(--warn)' : 'var(--ok)' }}>●</span> {risco.motivo}{risco.prazo ? ` · até ${fmt(risco.prazo)}` : ''}</small>}
          </div> })}
        </div>
      </Card>],
    ['notas', true, <Card title="Continuar de onde parei" sub="" delay={.36}>
        <div className="scroll" tabIndex={0} style={{ height: '100%' }}>
          {ultTarefa && <div className="list-row" style={{ cursor: 'pointer' }} {...clicavel(() => editTask(ultTarefa))}>
            <span><Ic n="square-check" /></span><span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ultTarefa.title}</span><span className="mono muted">{ultTarefa.due ? fmt(ultTarefa.due) : ''}</span></div>}
          {paginas.length === 0 && !ultTarefa ? <Empty icon="note" text="Nenhuma nota ainda" action="Nota" onAction={() => quick({ kind: 'note' })} /> :
            paginas.map(n => <div key={n.id} className="list-row" style={{ cursor: 'pointer' }} {...clicavel(() => abrirNota(n.id))}>
              <span>{iconePagina(n.icon)}</span><span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.title || 'Sem título'}</span><span className="mono muted">{fmt(n.updatedAt.slice(0, 10))}</span></div>)}
        </div>
      </Card>],
    ['habitos', habitos.length > 0, <Card title="Hábitos de hoje" sub={`${habitos.filter(h => h.days.includes(t)).length}/${habitos.length} feitos`} delay={.38}>
        <div className="hab-hoje">{habitos.map(h => { const feito = h.days.includes(t)
            return <motion.button key={h.id} className={`hab-b ${feito ? 'on' : ''}`} whileTap={{ scale: .94 }} onClick={() => replaceAll({ ...data, habitos: (data.habitos ?? []).map(x => x.id === h.id ? { ...x, days: feito ? x.days.filter(d => d !== t) : [...x.days, t] } : x) })}>
              <span className="hab-i">{comIcones(h.icon)}</span><span className="hab-n">{h.name}</span><span className="hab-c">{comIcones(feito ? '✓' : '')}</span></motion.button> })}</div>
      </Card>],
    ['semana', true, <Card title="Semana" sub="a Kai planeja e relata" delay={.34}>
        <div className="semana-bts">
          <button className="btn sm" onClick={() => setPlano(planWeek(data))}><Ic n="calendar-days" /> Planejar semana</button>
          <MenuMais rotulo="Relatório da semana" texto={<><Ic n="clipboard-list" /> Relatório</>}>
            <button onClick={() => printMd(rel().title, rel().body)}><Ic n="download" /> Baixar em PDF</button>
            <button onClick={copiar}><Ic n="clipboard-list" /> Copiar</button>
            <button onClick={email}><Ic n="mail" /> Mandar por e-mail</button>
          </MenuMais>
        </div>
        {plano && <div style={{ marginTop: 10 }}>
          <div style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{planText(plano)}</div>
          {plano.acoes.length > 0 && <div className="row" style={{ gap: 6, marginTop: 8 }}>
            <button className="btn sm" onClick={() => { replaceAll(applyActions(data, plano.acoes)); toast(`✅ ${plano.acoes.length} blocos de foco na agenda`); setPlano(null) }}>Colocar na agenda</button>
            <button className="btn sm ghost" onClick={() => setPlano(null)}>Cancelar</button></div>}
        </div>}
      </Card>],
  ]
  const fechados = data.settings.inicioFechados ?? []
  const PADRAO = ['contagem', 'proximas', 'atencao', 'projetos', 'notas', 'habitos', 'semana', ...GRAFICOS]
  // os gráficos começam desligados (Insights já mostra o ritmo); quem já organizou os cartões fica como deixou
  // a ordem que você escolheu vale no PC e no celular; sem escolha, o PC usa a ordem de importância
  const minha = data.settings.ordemInicio?.filter(k => PADRAO.includes(k)), ocultos = data.settings.inicioOcultos ?? (minha ? [] : GRAFICOS)
  const ordem = minha ? [...minha, ...PADRAO.filter(k => !minha.includes(k))] : PADRAO
  const visiveis = cartoes.filter(c => c[1] && !ocultos.includes(c[0])).sort((x, y) => ordem.indexOf(x[0]) - ordem.indexOf(y[0])).slice(0, mob ? 99 : 6)
  const [organizar, setOrganizar] = useState(false)
  const clima = climaGuardado()
  return <Page>
    <Receipt open={rc} close={() => setRc(false)} />
    <div className="head home"><div><h1>{hello()}{data.settings.userName ? `, ${data.settings.userName}` : ''}</h1>
      <p>{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}{clima && <> · {comIcones(iconeClima(clima.codigo))} {clima.min}°–{clima.max}°{clima.chuva >= 40 ? ` · ${clima.chuva}% de chuva` : ''}</>}</p>
      <p className="frase-dia">“{fraseDoDia()}”</p></div></div>
    <div className="dash-top">
      <motion.div className="card planner" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
        <div className="wk-strip">{week.map((d, i) => {
          const ds = iso(d), n = eventsOn(data.events, ds).length + data.tasks.filter(x => x.due === ds && x.status !== 'done').length
          return <motion.button key={ds} className={`wk-day ${ds === sel ? 'on' : ''} ${ds === t ? 'today' : ''}`} onClick={() => setSel(ds)} whileTap={{ scale: .92 }}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .03 }}>
            {ds === sel && <motion.span layoutId="wkpill" className="wk-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <small>{WD[d.getDay()].slice(0, 3)}</small><b>{d.getDate()}</b><i>{Array.from({ length: Math.min(n, 3) }, (_, k) => <span key={k} />)}</i>
          </motion.button>
        })}</div>
        <div className="pl-h"><b>{sel === t ? 'Hoje' : `${WD[parse(sel).getDay()]}, ${fmt(sel)}`}</b><span className="muted">{plural(selEvents.length, 'compromisso', 'compromissos')} · {plural(selTasks.length, 'entrega', 'entregas')}</span>
          <div className="pl-atalhos"><motion.button className="rc-open di-open" whileTap={{ scale: .9 }} whileHover={{ y: -2 }} onClick={() => ir('diario')} title="Diário: todos os seus dias num lugar só" aria-label="Diário">
            <Ic n="notebook-pen" /><span className="rc-l">Diário</span></motion.button>
          <motion.button className="rc-open" whileTap={{ scale: .9 }} whileHover={{ y: -2 }} onClick={() => setRc(true)} title="Recibo do dia: a impressorinha imprime seu resumo" aria-label="Recibo do dia">
            <span className="mini-pr"><i className="mp-paper" /><i className="mp-body" /><i className="mp-led" /></span><span className="rc-l">Recibo</span></motion.button></div></div>
        <div className="scroll pl-body">
          {sel === t && doDia.map(h => <div key={h.key} className="kai-lembra"><span><Ic n="moon" /> {['Todo domingo', 'Toda segunda', 'Toda terça', 'Toda quarta', 'Toda quinta', 'Toda sexta', 'Todo sábado'][h.weekday]} você faz <b>{h.title}</b>.</span>
            <button className="btn sm" onClick={() => { upsertTask({ title: h.title, due: t, start: t, projectId: h.projectId, priority: 'media', status: 'todo' }); toast('Coloquei em hoje ✓') }}>Pôr em hoje</button>
            <button className="btn sm ghost icon" aria-label="Não lembrar mais" onClick={() => setSettings({ kaiDismissed: [...(data.settings.kaiDismissed ?? []), h.key] })}>✕</button></div>)}
          {sel === t && tres.length > 0 && <div className="tres" aria-label="Minhas 3 de hoje"><small><Ic n="star" /> Minhas 3 de hoje</small>
            {tres.map(x => <div key={x.id} className="tres-i"><DoneToggle done={false} color={proj(x.projectId)?.color} onToggle={() => { upsertTask({ id: x.id, status: 'done' }); toast('Concluída ✓') }} /><span {...clicavel(() => editTask(x))} {...menuTarefa(x.id)}>{x.title}</span></div>)}</div>}
          {selEvents.length + selTasks.length === 0 ? <Empty icon="cal" text={sel === t ? 'Dia livre — bom momento para foco' : 'Nada marcado neste dia'} action="Evento" onAction={() => quick({ kind: 'event', date: sel })} /> :
            <div className="tl">
              {selTasks.map(x => <motion.div key={x.id} className="tl-i" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }}>
                <span className="tl-t mono">entrega</span><span className="tl-d" style={{ borderColor: proj(x.projectId)?.color ?? 'var(--accent)' }} />
                <div className="tl-c" {...clicavel(() => editTask(x))} {...menuTarefa(x.id)}><b>{x.title}</b><small>{proj(x.projectId)?.name ?? 'sem projeto'}{x.estimate ? ` · ${x.estimate}h` : ''}</small></div>
              </motion.div>)}
              {selEvents.map((e, i) => {
                const past = sel < t || (sel === t && e.end < nowHM), live = sel === t && e.start <= nowHM && nowHM < e.end
                return <motion.div key={e.id} className={`tl-i ${past ? 'past' : ''} ${live ? 'live' : ''}`} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * .04 }}>
                  <span className="tl-t mono">{e.start}</span><span className="tl-d" style={{ background: corDoEvento(e, data.projects), borderColor: corDoEvento(e, data.projects) }} />
                  <div className="tl-c" {...clicavel(() => editEvent(e))}><b>{e.title}</b><small>{e.start}–{e.end}{live ? ' · agora' : ''}{e.location && !linkReuniao(e) ? ` · ${e.location}` : ''}</small></div>
                  {sel === t && !past && <div className="tl-acts">{linkReuniao(e) && <a className="meet-go entrar" href={linkReuniao(e)} target="_blank" rel="noreferrer" title={`Entrar no ${nomeReuniao(linkReuniao(e)!)}`}><Ic n="video" /> Entrar</a>}
                  <button className="meet-go" title="Começar reunião" onClick={() => window.dispatchEvent(new CustomEvent('kairotec:meeting', { detail: { title: e.title } }))}><Ic n="play" /> Reunião</button></div>}
                </motion.div>
              })}
              {sel === t && habitos.filter(h => !h.days.includes(t)).map(h => <div key={'h' + h.id} className="tl-i tl-hab">
                <span className="tl-t mono">hábito</span><span className="tl-d" />
                <div className="tl-c" {...clicavel(() => replaceAll({ ...data, habitos: (data.habitos ?? []).map(x => x.id === h.id ? { ...x, days: [...x.days, t] } : x) }))} title="Toque para marcar como feito hoje"><b>{comIcones(h.icon)} {h.name}</b><small>toque para marcar</small></div>
              </div>)}
            </div>}
        </div>
      </motion.div>
      <div className="dash-side">
        <motion.div className="hero" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
          <button className="carta-b no-print" onClick={abrirCarta} title="A Kai vira uma carta com um recado para hoje"><Ic n="sparkles" /> Carta do dia</button>
          <div className="k">Entregas no prazo</div>
          <div className="big">{m.done ? <CountUp value={m.onTimeRate} suffix="%" /> : '—'}</div>
          <div className="sub">{plural(m.open, 'tarefa ativa', 'tarefas ativas')} · {m.openHours}h planejadas</div>
          <div className="split">
            <div><span className="k">Próximos 7 dias</span><b className="gold">{plural(m.dueSoon, 'entrega', 'entregas')}</b></div>
            <div><span className="k">Precisam de atenção</span><b style={{ color: m.overdue ? 'var(--bad)' : undefined }}>{m.overdue} atrasada{m.overdue === 1 ? '' : 's'}{m.atRisk.length ? ` · ${m.atRisk.length} em risco` : ''}</b></div>
          </div>
        </motion.div>
        {/* no celular o ＋ da barra de baixo já cria tarefa, evento, nota e foto */}
        {!mob && <div className="actions">
          {[{ l: 'Tarefa', i: 'check', k: 'task' as const, c: 'var(--c1)' }, { l: 'Evento', i: 'cal', k: 'event' as const, c: 'var(--c4)' }, { l: 'Nota', i: 'note', k: 'note' as const, c: 'var(--c3)' }].map((a, i) =>
            <motion.button key={a.l} className="action" onClick={() => quick({ kind: a.k, ...(a.k === 'note' ? {} : { date: sel }) })} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .3 + i * .05, type: 'spring', stiffness: 300, damping: 24 }} whileHover={{ y: -3 }} whileTap={{ scale: .95 }}>
              <span className="circ" style={{ background: `color-mix(in srgb, ${a.c} 18%, transparent)`, color: a.c }}><Icon n={a.i} s={18} /></span>{a.l}
            </motion.button>)}
        </div>}
      </div>
    </div>

    {!data.settings.exemplosVistos && (data.tasks.some(t => t.exemplo) || data.notes.some(n => n.exemplo)) && <div className="exemplo-faixa" role="status">
      <span><Ic n="eye" /> Você está vendo <b>dados de exemplo</b>. O que você criar fica; os exemplos somem quando quiser.</span>
      <button className="btn sm primary" onClick={apagarExemplos}>Apagar exemplos</button>
      <button className="btn sm ghost" onClick={() => setSettings({ exemplosVistos: true })}>Manter</button>
    </div>}
    <div className={`dash n${visiveis.length}`}>
      {visiveis.map(([k, , el]) => mob ? <div key={k} className={`dob dsz-${tam[k] ?? 'm'} ${fechados.includes(k) ? 'fechado' : ''}`}>{el}
        <button className="dob-b" aria-expanded={!fechados.includes(k)} aria-label={fechados.includes(k) ? 'Abrir cartão' : 'Recolher cartão'} onClick={() => setSettings({ inicioFechados: fechados.includes(k) ? fechados.filter(x => x !== k) : [...fechados, k] })}>›</button></div>
        : <div key={k} className={`dsz dsz-${tam[k] ?? 'm'}`}>{el}</div>)}
    </div>
    <div className="dash-org"><button className="btn sm ghost no-print" title="Salvar o painel inteiro em PDF" onClick={() => { document.documentElement.classList.add('print-panel'); setTimeout(() => { window.print(); document.documentElement.classList.remove('print-panel') }, 80) }}><Ic n="download" /> PDF do painel</button><button className="btn ghost sm" onClick={() => setOrganizar(true)}><Ic n="arrow-down-up" /> Organizar cartões</button></div>
    <Modal open={organizar} onClose={() => setOrganizar(false)} title="⇅ Cartões do Início">
      <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>Escolha a ordem e quais aparecem.{mob ? '' : ' No PC cabem os 6 primeiros que tiverem conteúdo; um cartão grande ocupa duas colunas (aí cabem menos).'}</p>
      <div className="org-l">{ordem.map((k, i) => <div key={k} className="org-i">
        <input type="checkbox" checked={!ocultos.includes(k)} aria-label={`Mostrar ${semEmoji(NOMES_CARTAO[k] ?? k)}`} onChange={e => setSettings({ inicioOcultos: e.target.checked ? ocultos.filter(x => x !== k) : [...ocultos, k] })} />
        <span style={{ flex: 1 }}>{comIcones(NOMES_CARTAO[k] ?? k)}</span>
        <select className="input sm" aria-label={`Tamanho de ${semEmoji(NOMES_CARTAO[k] ?? k)}`} value={tam[k] ?? 'm'} style={{ width: 'auto' }} onChange={e => setSettings({ tamanhoCartao: { ...tam, [k]: e.target.value as 'p' | 'm' | 'g' } })}><option value="p">Pequeno</option><option value="m">Médio</option><option value="g">Grande</option></select>
        <button className="btn ghost sm icon" disabled={i === 0} aria-label="Subir" onClick={() => { const o = [...ordem]; [o[i - 1], o[i]] = [o[i], o[i - 1]]; setSettings({ ordemInicio: o, inicioOcultos: ocultos }) }}>↑</button>
        <button className="btn ghost sm icon" disabled={i === ordem.length - 1} aria-label="Descer" onClick={() => { const o = [...ordem]; [o[i + 1], o[i]] = [o[i], o[i + 1]]; setSettings({ ordemInicio: o, inicioOcultos: ocultos }) }}>↓</button>
      </div>)}</div>
      <button className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => setSettings({ ordemInicio: undefined, inicioOcultos: undefined })}>Voltar ao padrão</button>
    </Modal>
  </Page>
}

/** Cartões de gráfico: ficam desligados até você escolher em "Organizar cartões". */
const GRAFICOS = ['ritmo', 'status', 'burn']
const NOMES_CARTAO: Record<string, string> = { contagem: '⏳ Contagem regressiva', proximas: 'Próximas entregas', atencao: 'Atenção', ritmo: 'Gráfico: ritmo de entregas', status: 'Gráfico: status', notas: 'Continuar de onde parei', semana: 'Semana', habitos: 'Hábitos de hoje', projetos: 'Projetos e risco', burn: 'Gráfico: burndown' }
