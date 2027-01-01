import { mdToHtml } from '../lib/printreport'
import { estimateBias } from '../lib/projetos'
import { linkReuniao, nomeReuniao } from '../lib/outlook'
import { msConnected, msCreateEvent } from '../lib/msgraph'
import { shareList } from '../lib/life'
import { canShareLive, createShared, shareUrl, stopShared, WEB_URL } from '../lib/sharelist'
const WEB = WEB_URL
import { hoursOf, repeatText } from '../lib/recur'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore, useAcoes, uid } from '../lib/store'
import type { Task, CalEvent, ModeloTarefa } from '../lib/types'
import { STATUS_LABEL, PRIORITY_LABEL, REPEAT_LABEL, type Repeat } from '../lib/types'
import { Btn, Icon, Modal, useIsMobile } from './ui'
import { today, parse, fmt, iso, addDays } from '../lib/date'
import { perguntar } from './Dialogo'
import { TIPOS_EVENTO, tipoDoEvento } from '../lib/eventoTipo'
import { QuickAdd } from './QuickAdd'
import { Anexos, arrumarAnexos } from './Anexos'
import { cabeMaisUma, cargaDoDia, estimativaParecidas, LIMITE_DIA, passosSugeridos, type CampoTarefa } from '../lib/tarefasExtra'
import type { Kind } from '../lib/parse'
import { Ic } from './Ic'
import { comIcones } from '../lib/comIcones'

const CHECKLISTS_PRONTOS: ModeloTarefa[] = [
  { id: 'pronto-viagem', nome: '✈️ Viagem a trabalho', titulo: 'Viagem a trabalho', checklist: ['Reservar passagem e hotel', 'Pedir adiantamento / cartão corporativo', 'Avisar a equipe e deixar cobertura', 'Separar documentos e crachá', 'Carregador, adaptador e notebook', 'Prestar contas na volta'] },
  { id: 'pronto-fechamento', nome: '📅 Fechamento do mês', titulo: 'Fechamento do mês', checklist: ['Conferir pendências abertas', 'Atualizar indicadores (OTIF, lead time, acuracidade)', 'Conciliar notas e fretes', 'Montar o relatório do mês', 'Mandar para o gestor', 'Planejar as prioridades do mês que vem'] },
  { id: 'pronto-auditoria', nome: '🔎 Auditoria / inventário', titulo: 'Auditoria', checklist: ['Definir escopo e locais', 'Separar documentos e procedimentos', 'Fazer a contagem / checagem', 'Registrar divergências com foto', 'Abrir plano de ação para cada divergência', 'Fechar o relatório'] },
]

type Ed = { editTask: (t?: Partial<Task>) => void; editEvent: (e?: Partial<CalEvent>) => void; quick: (p?: { kind?: Kind; date?: string }) => void }
const C = createContext<Ed>(null!)
export const useEditors = () => useContext(C)

export function EditorsProvider({ children }: { children: ReactNode }) {
  const [task, setTask] = useState<Partial<Task> | null>(null)
  const [ev, setEv] = useState<Partial<CalEvent> | null>(null)
  const [q, setQ] = useState<{ open: boolean; n: number; preset?: { kind?: Kind; date?: string } }>({ open: false, n: 0 })
  const { upsertNote } = useAcoes()
  return <C.Provider value={{ editTask: t => { if (t?.id) try { localStorage.setItem('kairotec:ultimaTarefa', t.id) } catch { /* ignore */ } setTask(t ?? { due: today(), start: today() }) }, editEvent: e => setEv(e ?? { date: today(), start: '09:00', end: '10:00' }), quick: preset => setQ(x => ({ open: true, n: x.n + 1, preset })) }}>
    {children}
    <TaskModal t={task} close={() => setTask(null)} />
    <EventModal e={ev} close={() => setEv(null)} />
    <QuickAdd n={q.n} open={q.open} preset={q.preset} close={() => setQ(x => ({ ...x, open: false }))} more={(k, f) => {
      if (k === 'task') setTask(f as Partial<Task>); else if (k === 'event') setEv(f as Partial<CalEvent>); else upsertNote(f)
    }} />
  </C.Provider>
}

/** Campos personalizados das tarefas (OTIF, fornecedor, nº do pedido…): valem para todas as tarefas. */
function CamposExtras({ campos, valores, onValor, onNovo }: { campos: CampoTarefa[]; valores: Record<string, string>; onValor: (id: string, v: string) => void; onNovo: (c: CampoTarefa) => void }) {
  const [novo, setNovo] = useState<string>()
  const [tipo, setTipo] = useState<CampoTarefa['tipo']>('texto')
  return <div className="field"><label>Campos extras</label>
    {!!campos.length && <div className="grid campos-g">{campos.map(c => <div key={c.id} className="field"><label style={{ fontWeight: 500 }}>{c.nome}</label>
      <input className="input" type={c.tipo === 'numero' ? 'number' : c.tipo === 'data' ? 'date' : 'text'} value={valores[c.id] ?? ''} onChange={e => onValor(c.id, e.target.value)} /></div>)}</div>}
    {novo === undefined ? <button type="button" className="chip" style={{ justifySelf: 'start' }} onClick={() => setNovo('')}>＋ Novo campo (ex.: Fornecedor, Nº do pedido, OTIF)</button>
      : <div className="row wrap" style={{ gap: 6 }}><input className="input" autoFocus placeholder="Nome do campo" value={novo} onChange={e => setNovo(e.target.value)} style={{ flex: 1, minWidth: 140 }} />
        <select className="input" value={tipo} onChange={e => setTipo(e.target.value as CampoTarefa['tipo'])} style={{ width: 'auto' }}><option value="texto">Texto</option><option value="numero">Número</option><option value="data">Data</option></select>
        <Btn variant="sm" onClick={() => { if (novo.trim()) onNovo({ id: uid(), nome: novo.trim(), tipo }); setNovo(undefined) }}>Criar</Btn></div>}
  </div>
}

const lerEtiquetas = (x: string) => x.split(',').map(y => y.trim()).filter(Boolean)
/** Etiquetas separadas por vírgula: guarda o texto digitado, senão a vírgula sumiria antes da próxima palavra. */
function Etiquetas({ valor, mudar }: { valor: string[]; mudar: (v: string[]) => void }) {
  const [txt, setTxt] = useState(valor.join(', '))
  return <input className="input" aria-label="Etiquetas" placeholder="separe por vírgula" title="Para agrupar, use grupo:valor (ex.: cliente:Volks)"
    value={lerEtiquetas(txt).join() === valor.join() ? txt : valor.join(', ')} onChange={e => { setTxt(e.target.value); mudar(lerEtiquetas(e.target.value)) }} />
}

const REPETICOES: Repeat[] = ['diaria', 'semanal', 'quinzenal', 'cada_n_semanas', 'mensal', 'mensal_semana', 'dia_util_mes', 'anual']
/** De quanto em quanto tempo repete: uma lista só, no lugar de nove botões. */
function Repetir({ valor, vezes, rotulo, mudar }: { valor?: Repeat; vezes?: number; rotulo: (r: Repeat) => string; mudar: (r?: Repeat, n?: number) => void }) {
  return <div className="row wrap" style={{ gap: 6 }}><select className="input" aria-label="Repetir" style={{ flex: '1 1 160px' }} value={valor ?? ''} onChange={e => mudar((e.target.value || undefined) as Repeat | undefined, vezes)}>
    <option value="">Não repete</option>{REPETICOES.map(r => <option key={r} value={r}>{rotulo(r)}</option>)}</select>
    {valor === 'cada_n_semanas' && <label className="row" style={{ gap: 6, fontSize: 13 }}>a cada <input type="number" min={1} max={12} className="input" style={{ width: 64 }} value={vezes ?? 3} onChange={x => mudar(valor, Math.max(1, +x.target.value || 1))} /> semanas</label>}</div>
}

function ProjectSelect({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  const { data } = useStore()
  return <select className="select input" aria-label="Projeto" value={value ?? ''} onChange={e => onChange(e.target.value || undefined)}>
    <option value="">Sem projeto</option>{data.projects.filter(p => !p.arquivado || p.id === value).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
  </select>
}

function TaskModal({ t, close }: { t: Partial<Task> | null; close: () => void }) {
  const { upsertTask, removeTask, toast, startTimer, data, setSettings, replaceAll } = useStore()
  const painelLado = !useIsMobile() && data.settings.tarefaJanela !== true
  const hoje = today()
  const bias = estimateBias(data)
  const [f, setF] = useState<Partial<Task>>({})
  const [last, setLast] = useState<Partial<Task> | null>(null)
  const [mais, setMais] = useState(false)
  const [comSubs, setComSubs] = useState(false)
  if (t !== last) { setLast(t); setF(t ?? {}); setMais(false); setComSubs(!!t?.id && data.tasks.some(x => x.paiId === t.id)) }
  const s = (p: Partial<Task>) => setF(x => ({ ...x, ...p }))
  // anexos: ao salvar, apaga os removidos; ao cancelar, apaga os que foram anexados agora
  const cancel = () => { arrumarAnexos(f.anexos, t?.anexos); close() }
  const save = () => { if (!f.title?.trim()) return; arrumarAnexos(t?.anexos, f.anexos); const r = upsertTask({ ...f, title: f.title.trim() })
    // "esperando por" com data de cobrar: a Kai lembra nesse dia às 9h
    const c = f.esperando?.cobrar
    if (c && c !== t?.esperando?.cobrar) { const d = live.current; replaceAll({ ...d, lembretes: [...(d.lembretes ?? []), { id: uid(), texto: `Cobrar ${f.esperando!.quem} sobre “${f.title.trim()}”`, at: new Date(c + 'T09:00').toISOString() }] }); void r }
    // a Kai avisa quando o dia já está cheio e oferece jogar para o dia seguinte
    const carga = f.due && f.status !== 'done' && f.due !== t?.due ? cargaDoDia(data.tasks, f.due, r.id) : undefined
    if (carga && (carga.n >= 8 || carga.horas + (f.estimate ?? 0) / 60 > 8)) {
      const amanha = iso(addDays(parse(f.due!), 1))
      toast(`😮 Esse dia já tem ${carga.n} tarefas${carga.horas ? ` (~${Math.round(carga.horas)}h)` : ''}. Quer passar esta para ${fmt(amanha)}?`, { label: 'Sim, passar', run: () => upsertTask({ id: r.id, due: amanha }) })
    } else toast(f.id ? 'Tarefa atualizada' : 'Tarefa criada')
    close() }
  const live = useRef(data); live.current = data
  const meus = data.settings.modelosTarefa ?? []
  // checklists reutilizáveis que já vêm prontos (somem se você salvar um com o mesmo nome)
  const modelos = [...meus, ...CHECKLISTS_PRONTOS.filter(p => !meus.some(m => m.nome === p.nome))]
  const usarModelo = (id: string) => { const m = modelos.find(x => x.id === id); if (!m) return
    s({ title: f.title?.trim() ? f.title : m.titulo, checklist: [...(f.checklist ?? []), ...m.checklist.map(text => ({ id: uid(), text, done: false }))], priority: m.priority ?? f.priority, tags: [...new Set([...(f.tags ?? []), ...(m.tags ?? [])])], estimate: f.estimate ?? m.estimate })
    toast(`📋 Modelo “${m.nome}” aplicado`) }
  const salvarModelo = async () => {
    const nome = await perguntar('Nome do modelo (ex.: Fechamento do mês)', { valor: f.title ?? '', ok: 'Salvar modelo' }); if (!nome?.trim()) return
    setSettings({ modelosTarefa: [...meus.filter(m => m.nome !== nome.trim()), { id: uid(), nome: nome.trim(), titulo: f.title ?? '', checklist: (f.checklist ?? []).map(c => c.text), priority: f.priority, tags: f.tags, estimate: f.estimate }] })
    toast('📋 Modelo salvo · aparece em “Usar modelo” nas próximas tarefas') }
  const sugestao = !f.estimate && f.title ? estimativaParecidas(f.title, data.tasks) : undefined
  // à vista fica o essencial e o que já estava preenchido ao abrir; o resto mora em "Mais opções"
  // (a conta usa `t`, e não `f`, para um campo não mudar de lugar enquanto você digita)
  const campos: { id: string; cheio: boolean; larg?: boolean; fora?: boolean; el: ReactNode }[] = [
    { id: 'repetir', cheio: !!t?.repeat, el: <div className="field"><label>Repetir</label>
      <Repetir rotulo={r => r !== 'diaria' && r !== 'semanal' && r !== 'quinzenal' && r !== 'mensal' && f.due ? repeatText(r, parse(f.due), f.repeatN) : REPEAT_LABEL[r]} valor={f.repeat} vezes={f.repeatN} mudar={(repeat, repeatN) => s({ repeat, repeatN })} />
      {f.repeat && <label className="row" style={{ gap: 6, marginTop: 6, fontSize: 13 }}><input type="checkbox" checked={!!f.repeteAposFeita} onChange={e => s({ repeteAposFeita: e.target.checked || undefined })} /> Contar a partir do dia em que eu fizer</label>}</div> },
    { id: 'etiquetas', cheio: !!t?.tags?.length, el: <div className="field"><label>Etiquetas</label><Etiquetas valor={f.tags ?? []} mudar={tags => s({ tags })} /></div> },
    { id: 'status', cheio: !!t?.id || (!!t?.status && t.status !== 'todo'), el: <div className="field"><label>Status</label><select className="input" value={f.status ?? 'todo'} onChange={e => s({ status: e.target.value as Task['status'] })}>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div> },
    { id: 'inicio', cheio: false, el: <div className="field"><label>Início</label><input type="date" className="input" value={f.start ?? ''} onChange={e => s({ start: e.target.value || undefined })} /></div> },
    { id: 'hora', cheio: !!t?.prazoHora, el: <div className="field"><label>Hora do prazo</label><input type="time" className="input" aria-label="Hora do prazo" disabled={!f.due} value={f.prazoHora ?? ''} onChange={e => s({ prazoHora: e.target.value || undefined })} /></div> },
    { id: 'horas', cheio: !!t?.estimate, el: <div className="field"><label>Horas estimadas{f.timeLog?.length ? ` · ${Math.round(hoursOf(f as Task) * 10) / 10}h feitas` : ''}</label><input type="number" min={0} step={.5} className="input" value={f.estimate ?? ''} onChange={e => s({ estimate: e.target.value ? Number(e.target.value) : undefined })} />
        {sugestao ? <button type="button" className="btn ghost sm" style={{ fontSize: 11.5, marginTop: 3, padding: '2px 6px' }} title={`Mediana de ${sugestao.n} tarefas parecidas que você já fez`} onClick={() => s({ estimate: sugestao.horas })}><Ic n="wand-sparkles" /> Parecidas levaram ~{sugestao.horas}h · usar</button> : null}
        {f.estimate && bias && bias >= 1.2 ? <div className="muted" style={{ fontSize: 11.5, marginTop: 3 }}><Ic n="wand-sparkles" /> Você costuma levar {bias}× o estimado → reserve ~{Math.round(f.estimate * bias * 2) / 2}h</div> : null}</div> },
    { id: 'resp', cheio: !!t?.resp, el: <div className="field"><label>Responsável</label><input className="input" placeholder="eu" value={f.resp ?? ''} onChange={e => s({ resp: e.target.value || undefined })} list="kt-resps" />
        <datalist id="kt-resps">{[...new Set(data.tasks.map(x => x.resp).filter(Boolean))].map(r => <option key={r} value={r} />)}</datalist></div> },
    { id: 'area', cheio: !!t?.area, fora: !(f.id || t?.area), el: <div className="field"><label>Área</label><input className="input" placeholder="ex.: Expedição" value={f.area ?? ''} onChange={e => s({ area: e.target.value || undefined })} list="kt-areas" />
        <datalist id="kt-areas">{[...new Set(data.tasks.map(x => x.area).filter(Boolean))].map(r => <option key={r} value={r} />)}</datalist></div> },
    { id: 'esperando', cheio: !!t?.esperando, larg: true, el: <div className="field"><label><Ic n="hourglass" /> Esperando por</label>
      <div className="row wrap" style={{ gap: 8 }}>
        <input className="input" style={{ flex: '1 1 160px' }} placeholder="ninguém (ex.: Carlos, fornecedor)" value={f.esperando?.quem ?? ''} list="kt-resps"
          onChange={e => s({ esperando: e.target.value ? { quem: e.target.value, desde: f.esperando?.desde ?? hoje, cobrar: f.esperando?.cobrar } : undefined })} />
        {f.esperando && <label className="row" style={{ gap: 6, fontSize: 13 }}>cobrar em <input type="date" className="input" style={{ width: 150, height: 34 }} value={f.esperando.cobrar ?? ''} onChange={e => s({ esperando: { ...f.esperando!, cobrar: e.target.value || undefined } })} /></label>}
        {f.esperando && <span className="muted" style={{ fontSize: 12 }}>desde {fmt(f.esperando.desde)}</span>}
      </div></div> },
    { id: 'depende', cheio: !!t?.dependeDe?.length, larg: true, el: <div className="field"><label>Só começa depois de</label>
      <select className="input" value="" onChange={e => { if (e.target.value) s({ dependeDe: [...(f.dependeDe ?? []), e.target.value] }) }}>
        <option value="">+ adicionar tarefa que precisa terminar antes…</option>
        {data.tasks.filter(x => x.id !== f.id && x.status !== 'done' && !(f.dependeDe ?? []).includes(x.id)).slice(0, 80).map(x => <option key={x.id} value={x.id}>{x.title}</option>)}
      </select>
      {!!f.dependeDe?.length && <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>{f.dependeDe.map(id => { const x = data.tasks.find(t => t.id === id); return x && <span key={id} className="chip">{comIcones(x.status === 'done' ? '✓' : '⏳')} {x.title} <button type="button" className="btn ghost icon sm" onClick={() => s({ dependeDe: f.dependeDe!.filter(y => y !== id) })}>✕</button></span> })}</div>}
    </div> },
    { id: 'destaque', cheio: t?.estrelaDia === hoje || !!t?.estrela, larg: true, el: <div className="row wrap" style={{ gap: 6 }}>
      <button type="button" className={`chip ${f.estrelaDia === hoje ? 'on' : ''}`} title="Uma das 3 coisas mais importantes de hoje (aparece no Início)" onClick={() => {
        if (f.estrelaDia === hoje) { s({ estrelaDia: undefined }); return }
        if (!cabeMaisUma(data.tasks, hoje, f.id)) { toast(`⭐ Já tem ${LIMITE_DIA} prioridades hoje: tire uma antes (a ideia é escolher só ${LIMITE_DIA})`); return }
        s({ estrelaDia: hoje }) }}><Ic n="star" /> {f.estrelaDia === hoje ? 'Uma das minhas 3 de hoje' : 'Minhas 3 de hoje'}</button>
      <button type="button" className={`chip ${f.estrela ? 'on' : ''}`} title="Fica sempre no topo das listas" onClick={() => s({ estrela: !f.estrela })}><Ic n="pin" /> {f.estrela ? 'Fixada no topo' : 'Fixar no topo'}</button>
    </div> },
    { id: 'anexos', cheio: !!t?.anexos?.length, larg: true, el: <div className="field"><label>Anexos {f.anexos?.length ? `· ${f.anexos.length}` : ''}</label><Anexos value={f.anexos ?? []} onChange={v => s({ anexos: v.length ? v : undefined })} /></div> },
    { id: 'subtarefas', cheio: comSubs, larg: true, fora: !(f.id), el: <>{f.id && <Subtarefas pai={f as Task} />}</> },
    { id: 'comentarios', cheio: !!t?.comentarios?.length, larg: true, fora: !(f.id || t?.comentarios?.length), el: <div className="field"><label>Comentários {f.comentarios?.length ? `· ${f.comentarios.length}` : ''}</label>
      <div className="tk-cmts">{(f.comentarios ?? []).map(c => <div key={c.id} className="tk-cmt"><b>{c.quem ?? 'Você'}</b><small className="muted"> · {new Date(c.at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
        <button type="button" className="btn ghost sm icon" aria-label="Apagar comentário" onClick={() => s({ comentarios: f.comentarios!.filter(x => x.id !== c.id) })}><Icon n="x" s={12} /></button><div>{c.texto}</div></div>)}
        <input className="input" placeholder="Escreva um comentário (Enter)" aria-label="Novo comentário" onKeyDown={e => { const v = e.currentTarget.value.trim(); if (e.key === 'Enter' && v) { e.preventDefault(); s({ comentarios: [...(f.comentarios ?? []), { id: uid(), at: new Date().toISOString(), quem: data.settings.userName?.split(' ')[0], texto: v }] }); e.currentTarget.value = '' } }} /></div></div> },
    { id: 'campos', cheio: Object.values(t?.campos ?? {}).some(Boolean), larg: true, fora: !(f.id || data.settings.camposTarefa?.length), el: <CamposExtras valores={f.campos ?? {}} campos={data.settings.camposTarefa ?? []} onValor={(id, v) => s({ campos: { ...(f.campos ?? {}), [id]: v } })}
      onNovo={c => setSettings({ camposTarefa: [...(data.settings.camposTarefa ?? []), c] })} /> },
    { id: 'tempo', cheio: !!t?.timeLog?.length, larg: true, fora: !(f.id || t?.timeLog?.length), el: <details className="field tk-mais"><summary><Ic n="timer" /> Registrar tempo feito{f.timeLog?.length ? ` · ${Math.round(hoursOf(f as Task) * 10) / 10}h no total` : ''}</summary>
      <div className="row" style={{ gap: 6, marginTop: 6 }}>
        <input className="input" type="number" min={.25} max={24} step={.25} placeholder="horas" aria-label="Horas trabalhadas" id="kt-tempo-h" style={{ width: 90 }} />
        <input className="input" type="date" aria-label="Dia" id="kt-tempo-d" defaultValue={today()} style={{ width: 150 }} />
        <button type="button" className="btn ghost sm" onClick={() => { const h = Number((document.getElementById('kt-tempo-h') as HTMLInputElement).value), dia = (document.getElementById('kt-tempo-d') as HTMLInputElement).value || today()
          if (!(h > 0)) { toast('Quantas horas?'); return } const ini = new Date(dia + 'T09:00'), fim = new Date(ini.getTime() + h * 36e5)
          s({ timeLog: [...(f.timeLog ?? []), { start: ini.toISOString(), end: fim.toISOString() }] }); (document.getElementById('kt-tempo-h') as HTMLInputElement).value = ''; toast(`⏱️ ${h}h registradas em ${fmt(dia)}`) }}>Adicionar</button>
      </div>
    </details> },
    { id: 'w5h2', cheio: Object.values(t?.w5h2 ?? {}).some(Boolean), larg: true, fora: !(f.id || t?.w5h2), el: <details className="field tk-mais"><summary><Ic n="puzzle" /> Plano de ação 5W2H{f.w5h2 && Object.values(f.w5h2).some(Boolean) ? ' · preenchido' : ''}</summary>
      <div className="w5h2">{([['oque', 'O quê'], ['porque', 'Por quê'], ['onde', 'Onde'], ['quando', 'Quando'], ['quem', 'Quem'], ['como', 'Como'], ['quanto', 'Quanto custa']] as const).map(([k, l]) =>
        <label key={k}><small>{l}</small><input className="input" value={f.w5h2?.[k] ?? ''} onChange={e => s({ w5h2: { ...f.w5h2, [k]: e.target.value || undefined } })} /></label>)}</div>
    </details> },
    { id: 'modelo', cheio: false, larg: true, el: <div className="row wrap tk-modelo" style={{ gap: 6 }}>
      {modelos.length > 0 && <select className="input" style={{ width: 'auto', height: 32 }} value="" aria-label="Usar modelo de tarefa" onChange={e => usarModelo(e.target.value)}>
        <option value="">Usar modelo…</option>{modelos.map(m => <option key={m.id} value={m.id}>{m.nome}{m.checklist.length ? ` (${m.checklist.length} itens)` : ''}</option>)}</select>}
      {(f.checklist?.length ?? 0) > 0 && <button type="button" className="btn ghost sm" onClick={() => void salvarModelo()}><Ic n="save" /> Salvar como modelo</button>}
    </div> },
    { id: 'historico', cheio: false, larg: true, fora: !(f.historico?.length), el: <>{!!f.historico?.length && <details className="tk-hist"><summary><Ic n="history" /> Histórico ({f.historico.length})</summary>
      {[...f.historico].reverse().map((h, i) => <div key={i}><small className="muted">{new Date(h.at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</small> {h.quem ?? 'Você'} {h.o}</div>)}</details>}</> },
  ]
  const mostra = (cheio: boolean) => campos.filter(c => c.cheio === cheio && !c.fora).map(c => <div key={c.id} className={c.larg ? 'larg' : undefined}>{c.el}</div>)
  // print colado (Ctrl+V) com a parte fechada: abre para você ver que entrou
  const nAnexos = f.anexos?.length ?? 0, nAntes = t?.anexos?.length ?? 0
  useEffect(() => { if (nAnexos > nAntes) setMais(true) }, [nAnexos, nAntes])
  return <Modal open={!!t} onClose={cancel} lado={painelLado && !!f.id} title={f.id ? 'Editar tarefa' : 'Nova tarefa'} footer={<>
    {f.id && <Btn variant="ghost" onClick={() => { removeTask(f.id!); close() }} style={{ color: 'var(--bad)' }}><Icon n="trash" /> Excluir</Btn>}
    {f.id && f.status !== 'done' && <Btn variant="ghost" onClick={() => { arrumarAnexos(t?.anexos, f.anexos); upsertTask({ ...f, title: f.title?.trim() || 'Tarefa' }); startTimer(f.id!); close() }} style={{ marginRight: 'auto' }}><Ic n="play" /> Foco 25 min</Btn>}
    {f.id && f.status === 'done' && <span style={{ marginRight: 'auto' }} />}
    <Btn onClick={cancel}>Cancelar</Btn><Btn variant="primary" onClick={save}>Salvar</Btn></>}>
    <input autoFocus className="input" placeholder="O que precisa ser feito?" value={f.title ?? ''} onChange={e => s({ title: e.target.value })} onKeyDown={e => e.key === 'Enter' && save()} style={{ height: 44, fontSize: 16, fontWeight: 600 }} />
    <div className="tk-3">
      <div className="field"><label>Projeto</label><ProjectSelect value={f.projectId} onChange={v => s({ projectId: v, fase: undefined })} />
        {(() => { const fs = data.projects.find(p => p.id === f.projectId)?.fases ?? []; return fs.length ? <select className="input" style={{ marginTop: 6 }} aria-label="Fase do projeto" value={f.fase ?? ''} onChange={e => s({ fase: e.target.value || undefined })}>
          <option value="">Sem fase</option>{fs.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select> : null })()}</div>
      <div className="field"><label>Prazo</label><input type="date" className="input" aria-label="Prazo" value={f.due ?? ''} onChange={e => s({ due: e.target.value || undefined, prazoHora: e.target.value ? f.prazoHora : undefined })} /></div>
      <div className="field"><label>Prioridade</label><select className="input" aria-label="Prioridade" value={f.priority ?? 'media'} onChange={e => s({ priority: e.target.value as Task['priority'] })}>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
    </div>
    <div className="tk-campos">{mostra(true)}</div>
    {!!f.paiId && (() => { const pai = data.tasks.find(x => x.id === f.paiId); return pai ? <div className="muted" style={{ fontSize: 13 }}>↳ Subtarefa de <b>{pai.title}</b> <button type="button" className="btn ghost sm" onClick={() => s({ paiId: undefined })}>Soltar</button></div> : null })()}
    <div className="field"><label className="row" style={{ justifyContent: 'space-between' }}><span>Checklist {f.checklist?.length ? `· ${f.checklist.filter(c => c.done).length}/${f.checklist.length}` : ''}</span>
      {!f.checklist?.length && !!f.title?.trim() && ((f.estimate ?? 0) >= 120 || f.title.trim().split(/\s+/).length >= 5) && <button type="button" className="btn ghost sm" title="A Kai sugere passos menores" onClick={() => s({ checklist: passosSugeridos(f.title!).map(text => ({ id: uid(), text, done: false })) })}><Ic n="scissors" /> Quebrar em passos</button>}
      {!!f.checklist?.length && <span className="row" style={{ gap: 4 }}>
        <button type="button" className="btn ghost sm" onClick={async () => { const r = await shareList(f.title || 'Lista', f.checklist!); if (r === 'copied') toast('Lista copiada — cole no WhatsApp/Teams 📋') }}><Ic n="upload" /> Texto</button>
        <button type="button" className="btn ghost sm" title="Link que se atualiza sozinho" onClick={async () => {
          if (!canShareLive()) { toast('Para link ao vivo, ligue a sincronização em Ajustes → Conexões e calendário'); return }
          try {
            let id = f.shareId
            if (!id) { id = await createShared({ ...(f as Task), title: f.title || 'Lista' }, data.settings.userName?.split(' ')[0]); s({ shareId: id }); if (f.id) upsertTask({ id: f.id, shareId: id }) }
            const url = shareUrl(WEB, id); try { if (navigator.share) await navigator.share({ title: f.title, url }); else { await navigator.clipboard.writeText(url); toast('Link ao vivo copiado · a lista atualiza sozinha') } } catch { /* cancelou */ }
          } catch (e) { toast((e as Error).message) }
        }}>{comIcones(f.shareId ? '🟢 Ao vivo' : '🔗 Ao vivo')}</button>
        {f.shareId && <button type="button" className="btn ghost sm icon" title="Parar de compartilhar" onClick={() => { stopShared(f.shareId!); s({ shareId: undefined }); if (f.id) upsertTask({ id: f.id, shareId: undefined }); toast('Link desativado') }}><Icon n="x" s={12} /></button>}
      </span>}</label>
      <div className="checklist">
        {(f.checklist ?? []).map(c => <div key={c.id} className="ck">
          <input type="checkbox" checked={c.done} onChange={e => s({ checklist: f.checklist!.map(x => x.id === c.id ? { ...x, done: e.target.checked } : x) })} />
          <input className="ck-t" value={c.text} onChange={e => s({ checklist: f.checklist!.map(x => x.id === c.id ? { ...x, text: e.target.value } : x) })} />
          {f.id && <button type="button" className="btn ghost sm icon" title="Virar subtarefa (com prazo próprio)" aria-label="Virar subtarefa" onClick={() => { upsertTask({ title: c.text, paiId: f.id, projectId: f.projectId, status: c.done ? 'done' : 'todo' }); s({ checklist: f.checklist!.filter(x => x.id !== c.id) }); toast('Virou subtarefa ↳') }}>↳</button>}
          <button type="button" className="btn ghost sm icon" onClick={() => s({ checklist: f.checklist!.filter(x => x.id !== c.id) })} aria-label="Remover item"><Icon n="x" s={14} /></button>
        </div>)}
        <input className="input" placeholder="+ Adicionar item (Enter)" onKeyDown={e => { const v = e.currentTarget.value.trim(); if (e.key === 'Enter' && v) { e.preventDefault(); s({ checklist: [...(f.checklist ?? []), { id: uid(), text: v, done: false }] }); e.currentTarget.value = '' } }} />
      </div></div>
    <NotaRica valor={f.notes ?? ''} mudar={v => s({ notes: v })} />
    <details className="ed-mais" open={mais} onToggle={e => setMais(e.currentTarget.open)}><summary>Mais opções</summary>
      <div className="tk-campos">{mostra(false)}</div></details>
  </Modal>
}

/** Subtarefas: tarefas de verdade (com prazo e status) penduradas nesta. */
function Subtarefas({ pai }: { pai: Task }) {
  const { data, upsertTask, toast } = useStore()
  const filhas = data.tasks.filter(x => x.paiId === pai.id)
  const feitas = filhas.filter(x => x.status === 'done').length
  return <div className="field"><label>Subtarefas {filhas.length ? `· ${feitas}/${filhas.length}` : ''}</label>
    <div className="tk-subs">{filhas.map(x => <div key={x.id} className="tk-sub">
      <input type="checkbox" checked={x.status === 'done'} aria-label={`Concluir ${x.title}`} onChange={e => upsertTask({ id: x.id, status: e.target.checked ? 'done' : 'todo' })} />
      <input className="ck-t" value={x.title} aria-label="Título da subtarefa" onChange={e => upsertTask({ id: x.id, title: e.target.value })} />
      <input type="date" className="input sm" value={x.due ?? ''} aria-label={`Prazo de ${x.title}`} onChange={e => upsertTask({ id: x.id, due: e.target.value || undefined })} />
    </div>)}
      <input className="input" placeholder="+ Nova subtarefa (Enter)" aria-label="Nova subtarefa" onKeyDown={e => { const v = e.currentTarget.value.trim(); if (e.key === 'Enter' && v) { e.preventDefault(); upsertTask({ title: v, paiId: pai.id, projectId: pai.projectId, priority: pai.priority }); e.currentTarget.value = ''; toast('Subtarefa criada ↳') } }} />
    </div></div>
}

function EventModal({ e, close }: { e: Partial<CalEvent> | null; close: () => void }) {
  const { upsertEvent, removeEvent, toast } = useAcoes()
  const { data: dadosEv } = useStore()
  // aberto numa repetição (outro dia que não o primeiro): a série continua começando no dia original
  const orig = e?.id ? dadosEv.events.find(x => x.id === e.id) : undefined
  const ocorrencia = orig?.repeat && e?.date && orig.date !== e.date ? e!.date! : undefined
  const [f, setF] = useState<Partial<CalEvent>>({})
  const [last, setLast] = useState<Partial<CalEvent> | null>(null)
  if (e !== last) { setLast(e); setF(e ?? {}) }
  const s = (p: Partial<CalEvent>) => setF(x => ({ ...x, ...p }))
  const [noOutlook, setNoOutlook] = useState(false)
  const save = () => { if (!f.title?.trim()) return; if ((f.end ?? '') <= (f.start ?? '')) { toast('O fim precisa ser depois do início'); return }
    const ev = { ...f, title: f.title.trim() }
    if (ocorrencia && ev.date === ocorrencia && ev.repeat) ev.date = orig!.date
    if (noOutlook && !f.id && ev.date && ev.start && ev.end) {
      msCreateEvent({ title: ev.title, date: ev.date, start: ev.start, end: ev.end, location: ev.location }).then(() => toast('Também criado no Outlook 📤')).catch(er => toast(`Não deu para criar no Outlook: ${(er as Error).message}`))
    }
    upsertEvent(ev); toast(f.id ? 'Evento atualizado' : 'Evento criado'); setNoOutlook(false); close() }
  const varios = !f.repeat && <label className="row" style={{ gap: 6, fontSize: 13, color: 'var(--muted)' }}><input type="checkbox" checked={!!f.ateDia} onChange={x => s({ ateDia: x.target.checked ? (f.date ?? undefined) : undefined })} /> Vários dias
      {f.ateDia !== undefined && <>até <input type="date" className="input" aria-label="Último dia" style={{ height: 34, width: 150 }} min={f.date} value={f.ateDia ?? ''} onChange={x => s({ ateDia: x.target.value || undefined })} /></>}</label>
  return <Modal open={!!e} onClose={close} title={f.id ? 'Editar evento' : 'Novo evento'} footer={<>
    {f.id && <Btn variant="ghost" onClick={() => { removeEvent(f.id!); toast('Evento removido'); close() }} style={{ marginRight: ocorrencia ? undefined : 'auto', color: 'var(--bad)' }}><Icon n="trash" /> {ocorrencia ? 'Excluir todos' : 'Excluir'}</Btn>}
    {ocorrencia && <Btn variant="ghost" style={{ marginRight: 'auto' }} title="A repetição continua nos outros dias" onClick={() => { upsertEvent({ id: orig!.id, excecoes: [...(orig!.excecoes ?? []), ocorrencia] }); toast(`Pulado só em ${ocorrencia.slice(8, 10)}/${ocorrencia.slice(5, 7)}`); close() }}>⤼ Só este dia não</Btn>}
    <Btn onClick={close}>Cancelar</Btn><Btn variant="primary" onClick={save}>Salvar</Btn></>}>
    <input autoFocus className="input" placeholder="Título do compromisso" value={f.title ?? ''} onChange={x => s({ title: x.target.value })} onKeyDown={x => x.key === 'Enter' && save()} style={{ height: 44, fontSize: 16, fontWeight: 600 }} />
    <div className="grid ev-datas" style={{ gridTemplateColumns: '1.4fr 1fr 1fr', gap: 10 }}>
      <div className="field"><label>Data</label><input type="date" className="input" value={f.date ?? ''} onChange={x => s({ date: x.target.value })} /></div>
      <div className="field"><label>Início</label><input type="time" className="input" value={f.start ?? ''} onChange={x => s({ start: x.target.value })} /></div>
      <div className="field"><label>Fim</label><input type="time" className="input" value={f.end ?? ''} onChange={x => s({ end: x.target.value })} /></div>
    </div>
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
      <div className="field"><label>Projeto</label><ProjectSelect value={f.projectId} onChange={v => s({ projectId: v })} /></div>
      <div className="field"><label>Local / link</label><input className="input" value={f.location ?? ''} onChange={x => s({ location: x.target.value })} />{linkReuniao(f) && <a className="ev-entrar" href={linkReuniao(f)} target="_blank" rel="noreferrer"><Ic n="video" /> Entrar no {nomeReuniao(linkReuniao(f)!)}</a>}</div>
    </div>
    <div className="field"><label>Repetir</label>
      <Repetir rotulo={r => r === 'diaria' ? 'Dias úteis' : r !== 'semanal' && r !== 'quinzenal' && r !== 'mensal' && f.date ? repeatText(r, parse(orig?.date ?? f.date), f.repeatN) : REPEAT_LABEL[r]} valor={f.repeat} vezes={f.repeatN} mudar={(repeat, repeatN) => s({ repeat, repeatN })} />
      {(f.repeat || !!f.excecoes?.length) && <div className="row wrap" style={{ gap: 6 }}>
        {!!f.excecoes?.length && <span className="muted" style={{ fontSize: 12.5 }}>Pulado em {f.excecoes.map(x => `${x.slice(8, 10)}/${x.slice(5, 7)}`).join(', ')} <button type="button" className="btn ghost sm" onClick={() => s({ excecoes: undefined })}>voltar todos</button></span>}
        {f.repeat && <label className="row" style={{ gap: 6, fontSize: 13, color: 'var(--muted)' }}>até <input type="date" className="input" style={{ height: 34, width: 150 }} value={f.until ?? ''} onChange={x => s({ until: x.target.value || undefined })} /></label>}
      </div>}</div>
    {!f.id && msConnected() && <label className="row" style={{ gap: 8, fontSize: 13 }}><input type="checkbox" checked={noOutlook} onChange={x => setNoOutlook(x.target.checked)} /> <Ic n="upload" /> Criar também no Outlook</label>}
    {f.ateDia !== undefined && varios}
    <details className="ed-mais" key={e?.id ?? 'novo'}><summary>Mais opções</summary><div className="tk-campos">
      {f.ateDia === undefined && varios && <div className="larg">{varios}</div>}
      <div className="larg"><label className="row" style={{ gap: 8, fontSize: 13 }}><input type="checkbox" checked={!!f.contagem} onChange={x => s({ contagem: x.target.checked || undefined })} /> <Ic n="hourglass" /> Contagem regressiva no Início</label></div>
      <div className="larg"><div className="field"><label>Tipo {f.projectId ? '(a cor vem do projeto)' : '(dá a cor no calendário)'}</label><div className="row wrap" style={{ gap: 6 }}>
      {TIPOS_EVENTO.map(x => <button key={x.id} type="button" className={`chip ${(f.tipo ?? (f.title ? tipoDoEvento({ title: f.title, link: f.link }) : undefined)) === x.id ? 'on' : ''}`} style={{ '--etq': x.cor } as React.CSSProperties} onClick={() => s({ tipo: f.tipo === x.id ? undefined : x.id })}>
        <span className="dot" style={{ background: x.cor }} />{comIcones(x.ic)} {x.nome}</button>)}</div></div></div>
      <div className="larg"><div className="field"><label><Ic n="car" /> Deslocamento até lá</label><select className="input" aria-label="Deslocamento até lá" value={f.deslocamento ?? 0} onChange={x => s({ deslocamento: Number(x.target.value) || undefined })}>{[...new Set([0, 10, 20, 30, 45, 60, f.deslocamento ?? 0])].map(n => <option key={n} value={n}>{n ? `${n} min` : 'Nenhum'}</option>)}</select>
      {!!f.deslocamento && <small className="muted">A Kai avisa a hora de sair (às {(() => { const [h, mm] = (f.start ?? '09:00').split(':').map(Number), t = h * 60 + mm - f.deslocamento!; return `${String(Math.floor((t + 1440) % 1440 / 60)).padStart(2, '0')}:${String((t + 1440) % 60).padStart(2, '0')}` })()}).</small>}</div></div>
    </div></details>
  </Modal>
}

/** Notas da tarefa com negrito, itálico e lista (markdown simples) e uma prévia formatada. */
function NotaRica({ valor, mudar }: { valor: string; mudar: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [ver, setVer] = useState(false)
  const envolver = (a: string, b = a) => { const el = ref.current; if (!el) return; const i = el.selectionStart, j = el.selectionEnd, sel = valor.slice(i, j) || 'texto'
    mudar(valor.slice(0, i) + a + sel + b + valor.slice(j)); requestAnimationFrame(() => { el.focus(); el.setSelectionRange(i + a.length, i + a.length + sel.length) }) }
  const lista = (m: string) => { const el = ref.current; if (!el) return; const i = valor.lastIndexOf('\n', el.selectionStart - 1) + 1; mudar(valor.slice(0, i) + m + valor.slice(i)); requestAnimationFrame(() => el.focus()) }
  return <div className={`field nota-rica ${valor || ver ? 'tem' : ''}`}><label className="row" style={{ gap: 4 }}>Notas
    <span className="row nr-barra" style={{ gap: 2, marginLeft: 'auto' }}>
      <button type="button" className="btn ghost sm icon" title="Negrito (Ctrl+B)" aria-label="Negrito" onClick={() => envolver('**')}><b>B</b></button>
      <button type="button" className="btn ghost sm icon" title="Itálico (Ctrl+I)" aria-label="Itálico" onClick={() => envolver('*')}><i>I</i></button>
      <button type="button" className="btn ghost sm icon" title="Lista" aria-label="Lista" onClick={() => lista('- ')}>•</button>
      <button type="button" className="btn ghost sm icon" title="Caixa de marcar" aria-label="Caixa de marcar" onClick={() => lista('- [ ] ')}><Ic n="square" /></button>
      <button type="button" className={`btn ghost sm ${ver ? 'on' : ''}`} aria-pressed={ver} onClick={() => setVer(v => !v)}>{comIcones(ver ? '✎ Editar' : '👁 Ver')}</button>
    </span></label>
    {ver ? <div className="nota-ver" onClick={() => setVer(false)} dangerouslySetInnerHTML={{ __html: valor.trim() ? mdToHtml(valor) : '<p class="muted">Sem notas</p>' }} />
      : <textarea ref={ref} className="input" rows={valor.split('\n').length > 2 ? 4 : 2} value={valor} onChange={e => mudar(e.target.value)}
        onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'i')) { e.preventDefault(); envolver(e.key === 'b' ? '**' : '*') }
          else if (e.key === 'Enter' && !e.shiftKey) { const el = e.currentTarget, i = valor.lastIndexOf('\n', el.selectionStart - 1) + 1, m = /^(\s*- (\[[ x]\] )?)/.exec(valor.slice(i)); if (m && el.selectionStart === el.selectionEnd) { e.preventDefault(); const k = el.selectionStart, add = '\n' + m[1].replace('[x]', '[ ]'); mudar(valor.slice(0, k) + add + valor.slice(k)); requestAnimationFrame(() => el.setSelectionRange(k + add.length, k + add.length)) } } }} />}
  </div>
}
