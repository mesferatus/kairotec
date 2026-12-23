import { estimateBias } from '../lib/projetos'
import { linkReuniao, nomeReuniao } from '../lib/outlook'
import { msConnected, msCreateEvent } from '../lib/msgraph'
import { shareList } from '../lib/life'
import { canShareLive, createShared, shareUrl, stopShared, WEB_URL } from '../lib/sharelist'
const WEB = WEB_URL
import { hoursOf, repeatText } from '../lib/recur'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { useStore, useAcoes, uid } from '../lib/store'
import type { Task, CalEvent } from '../lib/types'
import { STATUS_LABEL, PRIORITY_LABEL, REPEAT_LABEL, type Repeat } from '../lib/types'
import { Btn, Icon, Modal, useIsMobile } from './ui'
import { today, parse } from '../lib/date'
import { QuickAdd } from './QuickAdd'
import { Anexos, arrumarAnexos } from './Anexos'
import { cabeMaisUma, LIMITE_DIA, type CampoTarefa } from '../lib/tarefasExtra'
import type { Kind } from '../lib/parse'

type Ed = { editTask: (t?: Partial<Task>) => void; editEvent: (e?: Partial<CalEvent>) => void; quick: (p?: { kind?: Kind; date?: string }) => void }
const C = createContext<Ed>(null!)
export const useEditors = () => useContext(C)

export function EditorsProvider({ children }: { children: ReactNode }) {
  const [task, setTask] = useState<Partial<Task> | null>(null)
  const [ev, setEv] = useState<Partial<CalEvent> | null>(null)
  const [q, setQ] = useState<{ open: boolean; n: number; preset?: { kind?: Kind; date?: string } }>({ open: false, n: 0 })
  const { upsertNote } = useAcoes()
  return <C.Provider value={{ editTask: t => setTask(t ?? { due: today(), start: today() }), editEvent: e => setEv(e ?? { date: today(), start: '09:00', end: '10:00' }), quick: preset => setQ(x => ({ open: true, n: x.n + 1, preset })) }}>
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

function ProjectSelect({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  const { data } = useStore()
  return <select className="select input" value={value ?? ''} onChange={e => onChange(e.target.value || undefined)}>
    <option value="">Sem projeto</option>{data.projects.filter(p => !p.arquivado || p.id === value).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
  </select>
}

function TaskModal({ t, close }: { t: Partial<Task> | null; close: () => void }) {
  const { upsertTask, removeTask, toast, startTimer, data, setSettings } = useStore()
  const painelLado = !useIsMobile() && data.settings.tarefaJanela !== true
  const hoje = today()
  const bias = estimateBias(data)
  const [f, setF] = useState<Partial<Task>>({})
  const [last, setLast] = useState<Partial<Task> | null>(null)
  if (t !== last) { setLast(t); setF(t ?? {}) }
  const s = (p: Partial<Task>) => setF(x => ({ ...x, ...p }))
  // anexos: ao salvar, apaga os removidos; ao cancelar, apaga os que foram anexados agora
  const cancel = () => { arrumarAnexos(f.anexos, t?.anexos); close() }
  const save = () => { if (!f.title?.trim()) return; arrumarAnexos(t?.anexos, f.anexos); upsertTask({ ...f, title: f.title.trim() }); toast(f.id ? 'Tarefa atualizada' : 'Tarefa criada'); close() }
  return <Modal open={!!t} onClose={cancel} lado={painelLado && !!f.id} title={f.id ? 'Editar tarefa' : 'Nova tarefa'} footer={<>
    {f.id && <Btn variant="ghost" onClick={() => { removeTask(f.id!); close() }} style={{ color: 'var(--bad)' }}><Icon n="trash" /> Excluir</Btn>}
    {f.id && f.status !== 'done' && <Btn variant="ghost" onClick={() => { arrumarAnexos(t?.anexos, f.anexos); upsertTask({ ...f, title: f.title?.trim() || 'Tarefa' }); startTimer(f.id!); close() }} style={{ marginRight: 'auto' }}>▶ Foco 25 min</Btn>}
    {f.id && f.status === 'done' && <span style={{ marginRight: 'auto' }} />}
    <Btn onClick={cancel}>Cancelar</Btn><Btn variant="primary" onClick={save}>Salvar</Btn></>}>
    <input autoFocus className="input" placeholder="O que precisa ser feito?" value={f.title ?? ''} onChange={e => s({ title: e.target.value })} onKeyDown={e => e.key === 'Enter' && save()} style={{ height: 44, fontSize: 16, fontWeight: 600 }} />
    <div className="grid tk-g3" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
      <div className="field"><label>Projeto</label><ProjectSelect value={f.projectId} onChange={v => s({ projectId: v })} /></div>
      <div className="field"><label>Status</label><select className="input" value={f.status ?? 'todo'} onChange={e => s({ status: e.target.value as Task['status'] })}>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div className="field"><label>Prioridade</label><select className="input" value={f.priority ?? 'media'} onChange={e => s({ priority: e.target.value as Task['priority'] })}>{Object.entries(PRIORITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div className="field"><label>Início</label><input type="date" className="input" value={f.start ?? ''} onChange={e => s({ start: e.target.value || undefined })} /></div>
      <div className="field"><label>Prazo</label><input type="date" className="input" value={f.due ?? ''} onChange={e => s({ due: e.target.value || undefined })} /></div>
      <div className="field"><label>Horas est.{f.timeLog?.length ? ` · ${Math.round(hoursOf(f as Task) * 10) / 10}h feitas` : ''}</label><input type="number" min={0} step={.5} className="input" value={f.estimate ?? ''} onChange={e => s({ estimate: e.target.value ? Number(e.target.value) : undefined })} />
        {f.estimate && bias && bias >= 1.2 ? <div className="muted" style={{ fontSize: 11.5, marginTop: 3 }}>🔮 Você costuma levar {bias}× o estimado → reserve ~{Math.round(f.estimate * bias * 2) / 2}h</div> : null}</div>
    </div>
    <div className="grid tk-tags" style={{ gridTemplateColumns: '2fr 1fr 1fr', gap: 10, alignItems: 'end' }}>
      <div className="field"><label>Tags (separe por vírgula)</label><input className="input" value={(f.tags ?? []).join(', ')} onChange={e => s({ tags: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} /></div>
      <div className="field"><label>Responsável</label><input className="input" placeholder="eu" value={f.resp ?? ''} onChange={e => s({ resp: e.target.value || undefined })} list="kt-resps" />
        <datalist id="kt-resps">{[...new Set(data.tasks.map(x => x.resp).filter(Boolean))].map(r => <option key={r} value={r} />)}</datalist></div>
      <div className="field"><label>Área</label><input className="input" placeholder="ex.: Expedição" value={f.area ?? ''} onChange={e => s({ area: e.target.value || undefined })} list="kt-areas" />
        <datalist id="kt-areas">{[...new Set(data.tasks.map(x => x.area).filter(Boolean))].map(r => <option key={r} value={r} />)}</datalist></div>
    </div>
    <div className="row wrap" style={{ gap: 6 }}>
      <button type="button" className={`chip ${f.estrelaDia === hoje ? 'on' : ''}`} title="Uma das 3 coisas mais importantes de hoje (aparece no Início)" onClick={() => {
        if (f.estrelaDia === hoje) { s({ estrelaDia: undefined }); return }
        if (!cabeMaisUma(data.tasks, hoje, f.id)) { toast(`⭐ Já tem ${LIMITE_DIA} prioridades hoje: tire uma antes (a ideia é escolher só ${LIMITE_DIA})`); return }
        s({ estrelaDia: hoje }) }}>⭐ {f.estrelaDia === hoje ? 'Uma das minhas 3 de hoje' : 'Minhas 3 de hoje'}</button>
      <button type="button" className={`chip ${f.estrela ? 'on' : ''}`} title="Fica sempre no topo das listas" onClick={() => s({ estrela: !f.estrela })}>📌 {f.estrela ? 'Fixada no topo' : 'Fixar no topo'}</button>
    </div>
    <CamposExtras valores={f.campos ?? {}} campos={data.settings.camposTarefa ?? []} onValor={(id, v) => s({ campos: { ...(f.campos ?? {}), [id]: v } })}
      onNovo={c => setSettings({ camposTarefa: [...(data.settings.camposTarefa ?? []), c] })} />
    <div className="field"><label>Repetir</label>
      <div className="row wrap" style={{ gap: 6 }}>{([undefined, 'diaria', 'semanal', 'quinzenal', 'mensal', 'mensal_semana'] as (Repeat | undefined)[]).map(r =>
        <button key={r ?? 'none'} type="button" className={`chip ${f.repeat === r ? 'on' : ''}`} onClick={() => s({ repeat: r })}>{r ? (r === 'mensal_semana' && f.due ? repeatText(r, parse(f.due)) : REPEAT_LABEL[r]) : 'Não repete'}</button>)}</div>
      {f.repeat && <label className="row" style={{ gap: 6, marginTop: 6, fontSize: 13 }}><input type="checkbox" checked={!!f.repeteAposFeita} onChange={e => s({ repeteAposFeita: e.target.checked || undefined })} /> Contar a partir do dia em que eu fizer (a próxima só aparece depois de concluir)</label>}</div>
    <div className="field"><label>Só começa depois de</label>
      <select className="input" value="" onChange={e => { if (e.target.value) s({ dependeDe: [...(f.dependeDe ?? []), e.target.value] }) }}>
        <option value="">+ adicionar tarefa que precisa terminar antes…</option>
        {data.tasks.filter(x => x.id !== f.id && x.status !== 'done' && !(f.dependeDe ?? []).includes(x.id)).slice(0, 80).map(x => <option key={x.id} value={x.id}>{x.title}</option>)}
      </select>
      {!!f.dependeDe?.length && <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>{f.dependeDe.map(id => { const x = data.tasks.find(t => t.id === id); return x && <span key={id} className="chip">{x.status === 'done' ? '✓' : '⏳'} {x.title} <button type="button" className="btn ghost icon sm" onClick={() => s({ dependeDe: f.dependeDe!.filter(y => y !== id) })}>✕</button></span> })}</div>}
    </div>
    <div className="field"><label className="row" style={{ justifyContent: 'space-between' }}><span>Checklist {f.checklist?.length ? `· ${f.checklist.filter(c => c.done).length}/${f.checklist.length}` : ''}</span>
      {!!f.checklist?.length && <span className="row" style={{ gap: 4 }}>
        <button type="button" className="btn ghost sm" onClick={async () => { const r = await shareList(f.title || 'Lista', f.checklist!); if (r === 'copied') toast('Lista copiada — cole no WhatsApp/Teams 📋') }}>📤 Texto</button>
        <button type="button" className="btn ghost sm" title="Link que se atualiza sozinho" onClick={async () => {
          if (!canShareLive()) { toast('Para link ao vivo, ligue a sincronização em Ajustes → Conexões'); return }
          try {
            let id = f.shareId
            if (!id) { id = await createShared({ ...(f as Task), title: f.title || 'Lista' }, data.settings.userName?.split(' ')[0]); s({ shareId: id }); if (f.id) upsertTask({ id: f.id, shareId: id }) }
            const url = shareUrl(WEB, id); try { if (navigator.share) await navigator.share({ title: f.title, url }); else { await navigator.clipboard.writeText(url); toast('Link ao vivo copiado 🔗 — a lista atualiza sozinha') } } catch { /* cancelou */ }
          } catch (e) { toast((e as Error).message) }
        }}>{f.shareId ? '🟢 Ao vivo' : '🔗 Ao vivo'}</button>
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
    {f.id && <Subtarefas pai={f as Task} />}
    {!!f.paiId && (() => { const pai = data.tasks.find(x => x.id === f.paiId); return pai ? <div className="muted" style={{ fontSize: 13 }}>↳ Subtarefa de <b>{pai.title}</b> <button type="button" className="btn ghost sm" onClick={() => s({ paiId: undefined })}>Soltar</button></div> : null })()}
    <div className="field"><label>Notas</label><textarea className="input" rows={2} value={f.notes ?? ''} onChange={e => s({ notes: e.target.value })} /></div>
    <div className="field"><label>Anexos {f.anexos?.length ? `· ${f.anexos.length}` : ''}</label><Anexos value={f.anexos ?? []} onChange={v => s({ anexos: v.length ? v : undefined })} /></div>
    <div className="field"><label>Comentários {f.comentarios?.length ? `· ${f.comentarios.length}` : ''}</label>
      <div className="tk-cmts">{(f.comentarios ?? []).map(c => <div key={c.id} className="tk-cmt"><b>{c.quem ?? 'Você'}</b><small className="muted"> · {new Date(c.at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
        <button type="button" className="btn ghost sm icon" aria-label="Apagar comentário" onClick={() => s({ comentarios: f.comentarios!.filter(x => x.id !== c.id) })}><Icon n="x" s={12} /></button><div>{c.texto}</div></div>)}
        <input className="input" placeholder="Escreva um comentário (Enter)" aria-label="Novo comentário" onKeyDown={e => { const v = e.currentTarget.value.trim(); if (e.key === 'Enter' && v) { e.preventDefault(); s({ comentarios: [...(f.comentarios ?? []), { id: uid(), at: new Date().toISOString(), quem: data.settings.userName?.split(' ')[0], texto: v }] }); e.currentTarget.value = '' } }} /></div></div>
    {!!f.historico?.length && <details className="tk-hist"><summary>🕓 Histórico ({f.historico.length})</summary>
      {[...f.historico].reverse().map((h, i) => <div key={i}><small className="muted">{new Date(h.at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</small> {h.quem ?? 'Você'} {h.o}</div>)}</details>}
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
  const [f, setF] = useState<Partial<CalEvent>>({})
  const [last, setLast] = useState<Partial<CalEvent> | null>(null)
  if (e !== last) { setLast(e); setF(e ?? {}) }
  const s = (p: Partial<CalEvent>) => setF(x => ({ ...x, ...p }))
  const [noOutlook, setNoOutlook] = useState(false)
  const save = () => { if (!f.title?.trim()) return; if ((f.end ?? '') <= (f.start ?? '')) { toast('O fim precisa ser depois do início'); return }
    const ev = { ...f, title: f.title.trim() }
    if (noOutlook && !f.id && ev.date && ev.start && ev.end) {
      msCreateEvent({ title: ev.title, date: ev.date, start: ev.start, end: ev.end, location: ev.location }).then(() => toast('Também criado no Outlook 📤')).catch(er => toast(`Não deu para criar no Outlook: ${(er as Error).message}`))
    }
    upsertEvent(ev); toast(f.id ? 'Evento atualizado' : 'Evento criado'); setNoOutlook(false); close() }
  return <Modal open={!!e} onClose={close} title={f.id ? 'Editar evento' : 'Novo evento'} footer={<>
    {f.id && <Btn variant="ghost" onClick={() => { removeEvent(f.id!); toast('Evento removido'); close() }} style={{ marginRight: 'auto', color: 'var(--bad)' }}><Icon n="trash" /> Excluir</Btn>}
    <Btn onClick={close}>Cancelar</Btn><Btn variant="primary" onClick={save}>Salvar</Btn></>}>
    <input autoFocus className="input" placeholder="Título do compromisso" value={f.title ?? ''} onChange={x => s({ title: x.target.value })} onKeyDown={x => x.key === 'Enter' && save()} style={{ height: 44, fontSize: 16, fontWeight: 600 }} />
    <div className="grid ev-datas" style={{ gridTemplateColumns: '1.4fr 1fr 1fr', gap: 10 }}>
      <div className="field"><label>Data</label><input type="date" className="input" value={f.date ?? ''} onChange={x => s({ date: x.target.value })} /></div>
      <div className="field"><label>Início</label><input type="time" className="input" value={f.start ?? ''} onChange={x => s({ start: x.target.value })} /></div>
      <div className="field"><label>Fim</label><input type="time" className="input" value={f.end ?? ''} onChange={x => s({ end: x.target.value })} /></div>
    </div>
    {!f.repeat && <label className="row" style={{ gap: 6, fontSize: 13, color: 'var(--muted)', marginTop: -4 }}><input type="checkbox" checked={!!f.ateDia} onChange={x => s({ ateDia: x.target.checked ? (f.date ?? undefined) : undefined })} /> Vários dias
      {f.ateDia !== undefined && <>até <input type="date" className="input" aria-label="Último dia" style={{ height: 34, width: 150 }} min={f.date} value={f.ateDia ?? ''} onChange={x => s({ ateDia: x.target.value || undefined })} /></>}</label>}
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
      <div className="field"><label>Projeto</label><ProjectSelect value={f.projectId} onChange={v => s({ projectId: v })} /></div>
      <div className="field"><label>Local / link</label><input className="input" value={f.location ?? ''} onChange={x => s({ location: x.target.value })} />{linkReuniao(f) && <a className="ev-entrar" href={linkReuniao(f)} target="_blank" rel="noreferrer">🎥 Entrar no {nomeReuniao(linkReuniao(f)!)}</a>}</div>
    </div>
    <label className="row" style={{ gap: 8, fontSize: 13 }}><input type="checkbox" checked={!!f.contagem} onChange={x => s({ contagem: x.target.checked || undefined })} /> ⏳ Contagem regressiva no Início</label>
    {!f.id && msConnected() && <label className="row" style={{ gap: 8, fontSize: 13 }}><input type="checkbox" checked={noOutlook} onChange={x => setNoOutlook(x.target.checked)} /> 📤 Criar também no Outlook</label>}
    <div className="field"><label>🚗 Deslocamento até lá</label><div className="row wrap" style={{ gap: 6 }}>{[0, 10, 20, 30, 45, 60].map(n =>
      <button key={n} type="button" className={`chip ${(f.deslocamento ?? 0) === n ? 'on' : ''}`} onClick={() => s({ deslocamento: n || undefined })}>{n ? `${n} min` : 'Nenhum'}</button>)}</div>
      {!!f.deslocamento && <small className="muted">A Kai avisa a hora de sair (às {(() => { const [h, mm] = (f.start ?? '09:00').split(':').map(Number), t = h * 60 + mm - f.deslocamento!; return `${String(Math.floor((t + 1440) % 1440 / 60)).padStart(2, '0')}:${String((t + 1440) % 60).padStart(2, '0')}` })()}).</small>}</div>
    <div className="field"><label>Repetir</label>
      <div className="row wrap" style={{ gap: 6 }}>{([undefined, 'diaria', 'semanal', 'quinzenal', 'mensal', 'mensal_semana'] as (Repeat | undefined)[]).map(r =>
        <button key={r ?? 'none'} type="button" className={`chip ${f.repeat === r ? 'on' : ''}`} onClick={() => s({ repeat: r })}>{r ? (r === 'diaria' ? 'Dias úteis' : r === 'mensal_semana' && f.date ? repeatText(r, parse(f.date)) : REPEAT_LABEL[r]) : 'Não repete'}</button>)}
        {f.repeat && <label className="row" style={{ gap: 6, fontSize: 13, color: 'var(--muted)' }}>até <input type="date" className="input" style={{ height: 34, width: 150 }} value={f.until ?? ''} onChange={x => s({ until: x.target.value || undefined })} /></label>}
      </div></div>
  </Modal>
}
