import { Okrs } from './Okrs'
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore, uid } from '../lib/store'
import { compartilharProjeto, linkProjeto, pararProjeto } from '../lib/shareprojeto'
import { canShareLive, WEB_URL } from '../lib/sharelist'
import { confirmar, perguntar } from './Dialogo'
import { logErro } from '../lib/diag'
import { applyTemplate, modeloDoProjeto, PROJ_TEMPLATES, type ProjTemplate } from '../lib/projetos'
import { useEditors } from './editors'
import { Btn, DoneToggle, Empty, Icon, spring } from './ui'
import { fmt, today } from '../lib/date'
import { AREAS_VIDA } from '../lib/tarefasExtra'
import type { FileLink, Milestone, Project } from '../lib/types'
import { STATUS_LABEL } from '../lib/types'
import { clicavel } from '../lib/clicavel'
import { Ic } from './Ic'
import { comIcones } from '../lib/comIcones'

const nid = () => Math.random().toString(36).slice(2, 9)
const kindOf = (url: string): FileLink['kind'] => /^https?:/i.test(url) ? 'link' : /\.[a-z0-9]{2,5}$/i.test(url) ? 'arquivo' : 'pasta'
const ICON: Record<FileLink['kind'], string> = { pasta: '📁', arquivo: '📄', link: '🔗' }
/** ícone pelo endereço: Power BI, SharePoint/OneDrive, Teams, Excel… */
const iconeLink = (l: FileLink) => /powerbi\.com|app\.powerbi/i.test(l.url) ? '📊' : /sharepoint\.com|onedrive|1drv\.ms/i.test(l.url) ? '☁️' : /teams\.microsoft/i.test(l.url) ? '💬' : /\.xlsx?$|\.csv$/i.test(l.url) ? '📗' : /\.pptx?$/i.test(l.url) ? '📙' : /\.docx?$/i.test(l.url) ? '📘' : /\.pdf$/i.test(l.url) ? '📕' : ICON[l.kind]

/** Abre uma pasta/arquivo: no .exe abre direto; no navegador, links abrem e caminhos são copiados. */
async function openLink(url: string, toast: (m: string) => void) {
  const desk = window.kairotecDesktop
  if (desk?.open) { const r = await desk.open(url); if (!r.ok) toast(r.error ?? 'Não consegui abrir'); return }
  if (/^https?:/i.test(url)) { window.open(url, '_blank', 'noopener'); return }
  try { await navigator.clipboard.writeText(url); toast('Caminho copiado · cole no Explorador de Arquivos (no app de PC ele abre direto)') } catch { toast(url) }
}

/** Gestão de entregas por projeto (ideia do OpenProject, bem mais simples): marcos, pastas/arquivos e entregas. */
export function Projects({ filter }: { filter?: string }) {
  const { data, upsertProject, upsertTask, toast, replaceAll, setSettings } = useStore()
  const meus = data.settings.modelosProjeto ?? []
  const [tpl, setTpl] = useState(false)
  const fromTpl = (t: ProjTemplate) => { replaceAll(applyTemplate(data, t, today(), uid)); setTpl(false); toast(`${t.icon} Projeto “${t.name}” criado com ${t.tasks.length} tarefas encadeadas`) }
  const tplMenu = tpl && <div className="tpl-proj">{[...meus, ...PROJ_TEMPLATES].map(t => <div key={t.id} className="tpl-proj-i"><button onClick={() => fromTpl(t)}><span>{t.icon}</span><b>{t.name}</b><small>{t.tasks.length} tarefas{t.meu ? ' · seu' : ''}</small></button>
    {t.meu && <button className="btn ghost sm icon" aria-label={`Apagar o modelo ${t.name}`} onClick={() => setSettings({ modelosProjeto: meus.filter(x => x.id !== t.id) })}>✕</button>}</div>)}</div>
  const { editTask } = useEditors()
  const [open, setOpen] = useState<string | null>(data.projects[0]?.id ?? null)
  const [verArq, setVerArq] = useState(false)
  const arquivados = data.projects.filter(p => p.arquivado).length
  const list = data.projects.filter(p => (!filter || filter === 'all' || p.id === filter) && (verArq || !p.arquivado || p.id === filter))
  if (!data.projects.length) return <div><Empty icon="board" text="Crie um projeto para organizar entregas, marcos e pastas" action="Projeto" onAction={() => upsertProject({ name: 'Novo projeto', color: '#5b8def' })} />
    <div style={{ textAlign: 'center' }}><Btn variant="sm ghost" onClick={() => setTpl(v => !v)}><Ic n="sparkles" /> Começar de um modelo</Btn></div>{tplMenu}</div>

  return <div className="prj">
    {(!filter || filter === 'all') && <Okrs />}
    {list.map((p, i) => {
      const tasks = data.tasks.filter(t => t.projectId === p.id)
      const foco = tasks.reduce((a, t) => a + (t.timeLog ?? []).reduce((b, l) => b + Math.max(0, Date.parse(l.end ?? new Date().toISOString()) - Date.parse(l.start)) / 36e5, 0), 0)
      const done = tasks.filter(t => t.status === 'done').length, pct = tasks.length ? Math.round(done / tasks.length * 100) : 0
      const ms = [...(p.milestones ?? [])].sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'))
      const next = ms.find(m => !m.done)
      const on = open === p.id
      const set = (patch: Partial<Project>) => upsertProject({ id: p.id, ...patch })
      return <motion.div key={p.id} className={`card prj-c ${on ? 'on' : ''}`} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * .04 }} style={{ '--pc': p.color } as React.CSSProperties}>
        <button className="prj-h" onClick={() => setOpen(on ? null : p.id)}>
          {p.icone ? <span className="prj-ico">{p.icone}</span> : <span className="prj-dot" />}
          <span className="prj-t"><b>{comIcones(p.arquivado && '🗄️ ')}{p.name}</b><small>{tasks.length - done} abertas · {done} concluídas{foco >= .1 ? ` · ${foco < 10 ? foco.toFixed(1).replace('.', ',') : Math.round(foco)} h de foco` : ''}{next ? ` · próximo marco: ${next.title}${next.date ? ` (${fmt(next.date)})` : ''}` : ''}</small></span>
          <span className="prj-pct"><i style={{ width: `${pct}%` }} /></span><b className="mono" style={{ fontSize: 12, width: 38, textAlign: 'right' }}>{pct}%</b>
          <motion.span animate={{ rotate: on ? 90 : 0 }} className="muted">›</motion.span>
        </button>
        <AnimatePresence initial={false}>{on && <motion.div className="prj-b" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
          <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 6 }}><button className="btn ghost sm" onClick={() => { set({ arquivado: !p.arquivado }); toast(p.arquivado ? `📂 “${p.name}” voltou para a lista` : `🗄️ “${p.name}” arquivado (some do menu; as tarefas continuam)`) }}>{comIcones(p.arquivado ? '📂 Desarquivar' : '🗄️ Arquivar projeto')}</button></div>
          <textarea className="input prj-desc" rows={2} placeholder="Do que se trata esse projeto? Objetivo, cliente, contexto…" value={p.desc ?? ''} onChange={e => set({ desc: e.target.value })} />
          <div className="prj-grid">
            <section>
              <div className="side-sec"><Ic n="flag" /> Marcos</div>
              <div className="prj-ms">{ms.map(m => <MilestoneRow key={m.id} m={m} color={p.color}
                onChange={x => set({ milestones: (p.milestones ?? []).map(y => y.id === m.id ? { ...y, ...x } : y) })}
                onDelete={() => set({ milestones: (p.milestones ?? []).filter(y => y.id !== m.id) })} />)}</div>
              <AddRow placeholder="Novo marco (ex.: Entrega do dashboard)" withDate onAdd={(title, date) => set({ milestones: [...(p.milestones ?? []), { id: nid(), title, date }] })} />
            </section>
            <section>
              <div className="side-sec"><Ic n="folder" /> Pastas e arquivos</div>
              <div className="prj-drop" onDragOver={e => e.preventDefault()} onDrop={e => {
                e.preventDefault()
                const files = [...e.dataTransfer.files]; const desk = window.kairotecDesktop
                const add: FileLink[] = files.map(f => { const path = desk?.pathOf?.(f) ?? ''; return path ? { id: nid(), name: f.name, url: path, kind: f.type || /\.[a-z0-9]{2,5}$/i.test(f.name) ? 'arquivo' : 'pasta' } : null }).filter(Boolean) as FileLink[]
                const url = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain')
                if (!add.length && url) add.push({ id: nid(), name: url.split(/[\\/]/).filter(Boolean).pop() ?? url, url, kind: kindOf(url) })
                if (!add.length) return toast(desk ? 'Não consegui ler esse item' : 'No navegador, cole o caminho ou link abaixo (no app de PC dá para arrastar)')
                set({ links: [...(p.links ?? []), ...add] }); toast(`${add.length} ${add.length === 1 ? 'item ligado' : 'itens ligados'} ao projeto 📁`)
              }}>
                {(p.links ?? []).map(l => <div key={l.id} className="prj-link">
                  <button className="prj-open" onClick={() => openLink(l.url, toast)} title={l.url}><span>{comIcones(iconeLink(l))}</span><b>{l.name}</b><small className="muted">{l.url}</small></button>
                  <button className="btn ghost icon sm" onClick={() => set({ links: (p.links ?? []).filter(x => x.id !== l.id) })} aria-label="Remover"><Icon n="x" s={13} /></button>
                </div>)}
                {!(p.links ?? []).length && <div className="muted prj-hint">Arraste pastas e arquivos para cá{window.kairotecDesktop ? '' : ' (no app de PC)'}, ou cole o caminho / link do OneDrive abaixo.</div>}
              </div>
              <AddRow placeholder="Pasta, link do SharePoint ou do painel Power BI" onAdd={url => set({ links: [...(p.links ?? []), { id: nid(), name: url.split(/[\\/]/).filter(Boolean).pop() ?? url, url, kind: kindOf(url) }] })} />
            </section>
          </div>
          <div className="row wrap" style={{ gap: 6, margin: '6px 0' }}><span className="side-sec" style={{ padding: 0 }}><Ic n="sprout" /> Área da vida</span>{AREAS_VIDA.map(a => <button key={a} className={`chip ${p.areaVida === a ? 'on' : ''}`} onClick={() => set({ areaVida: p.areaVida === a ? undefined : a })}>{a}</button>)}
            <span className="sp" style={{ flex: 1 }} /><button className="btn ghost sm" title="O app mostra só este projeto por um tempo" onClick={async () => { const h = await perguntar('Focar neste projeto por quantas horas?', { valor: '2', inputMode: 'numeric', ok: 'Focar' }); const n = Number(h?.replace(',', '.')); if (!(n > 0)) return; setSettings({ focoProjeto: { id: p.id, ate: new Date(Date.now() + n * 36e5).toISOString() } }); toast(`🎯 Foco em ${p.name} por ${n}h: o resto fica escondido`) }}><Ic n="target" /> Focar só neste projeto</button></div>
          <div className="side-sec" style={{ marginTop: 6 }}><Ic n="compass" /> Fases</div>
          {(p.fases ?? []).length > 0 ? <div className="prj-fases">{(p.fases ?? []).map((f, i) => { const tf = tasks.filter(t => t.fase === f.id), fd = tf.filter(t => t.status === 'done').length, pc = tf.length ? Math.round(fd / tf.length * 100) : 0
            return <div key={f.id} className="prj-fase"><span className="prj-fase-n">{i + 1}. {f.nome}</span><span className="prj-pct"><i style={{ width: `${pc}%`, background: p.color }} /></span><small className="mono muted">{fd}/{tf.length}</small>
              <button className="btn ghost icon sm" aria-label={`Apagar fase ${f.nome}`} onClick={() => set({ fases: (p.fases ?? []).filter(x => x.id !== f.id) })}><Icon n="x" s={12} /></button></div> })}
            {tasks.some(t => !t.fase) && <small className="muted">{tasks.filter(t => !t.fase).length} entrega(s) sem fase · escolha a fase ao abrir a tarefa</small>}</div>
            : <div className="row wrap" style={{ gap: 6, marginBottom: 6 }}><button className="btn ghost sm" onClick={() => set({ fases: ['Planejamento', 'Execução', 'Entrega'].map(nome => ({ id: nid(), nome })) })}>Usar Planejamento · Execução · Entrega</button>
              <button className="btn ghost sm" title="Ciclo de melhoria contínua" onClick={() => set({ fases: ['P · Planejar', 'D · Fazer', 'C · Checar', 'A · Agir'].map(nome => ({ id: nid(), nome })) })}>Usar ciclo PDCA</button></div>}
          <AddRow placeholder="Nova fase (ex.: Testes)" onAdd={nome => set({ fases: [...(p.fases ?? []), { id: nid(), nome }] })} />
          <div className="side-sec" style={{ marginTop: 6 }}><Ic n="package" /> Entregas{done > 0 && <button className="btn ghost sm" style={{ marginLeft: 'auto' }} aria-pressed={!!data.settings.ocultarFeitas} onClick={() => setSettings({ ocultarFeitas: !data.settings.ocultarFeitas || undefined })}><Ic n={data.settings.ocultarFeitas ? 'eye' : 'eye-off'} /> {data.settings.ocultarFeitas ? `Mostrar concluídas (${done})` : 'Ocultar concluídas'}</button>}</div>
          <div className="prj-tasks">
            {tasks.filter(t => !data.settings.ocultarFeitas || t.status !== 'done').sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || (a.due ?? '9').localeCompare(b.due ?? '9')).map(t =>
              <div key={t.id} className={`prj-task ${t.status === 'done' ? 'done' : ''}`} {...clicavel(() => editTask(t))}>
                <DoneToggle done={t.status === 'done'} color={p.color} onToggle={() => upsertTask({ id: t.id, status: t.status === 'done' ? 'todo' : 'done' })} />
                <span className="tt">{t.title}</span><span className="chip">{STATUS_LABEL[t.status]}</span>
                <span className="mono muted" style={{ fontSize: 12, color: t.status !== 'done' && t.due && t.due < today() ? 'var(--bad)' : undefined }}>{t.due ? fmt(t.due) : '—'}</span>
              </div>)}
            <button className="db-new" onClick={() => editTask({ projectId: p.id, due: today(), start: today() })}>+ Nova entrega neste projeto</button>
            <button className="db-new" onClick={() => void import('../lib/printreport').then(m => m.printProjeto(data, p))}><Ic n="file-text" /> Relatório do projeto (uma página para o chefe)</button>
            <button className="db-new" title="Arquivo com o projeto, as tarefas e os eventos, para mandar a alguém ou guardar" onClick={async () => { const { exportarPacote } = await import('../lib/pacoteProjeto'); const b = new Blob([JSON.stringify(exportarPacote(data, p), null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `projeto-${p.name.replace(/[^\p{L}\d]+/gu, '-').toLowerCase()}.kairotec.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('📦 Projeto exportado') }}><Ic n="package" /> Exportar este projeto (arquivo)</button>
            <CompartilharProjeto p={p} />
            <button className="db-new" onClick={() => { const m = modeloDoProjeto(data, p, uid()); if (!m.tasks.length) { toast('Crie algumas entregas antes de salvar como modelo'); return } setSettings({ modelosProjeto: [...meus.filter(x => x.name !== m.name), m] }); toast(`⭐ Modelo “${p.name}” salvo com ${m.tasks.length} tarefas`) }}><Ic n="star" /> Salvar como modelo</button>
          </div>
        </motion.div>}</AnimatePresence>
      </motion.div>
    })}
    {arquivados > 0 && <Btn variant="sm ghost" onClick={() => setVerArq(v => !v)}>{comIcones(verArq ? 'Esconder arquivados' : `🗄️ Ver arquivados (${arquivados})`)}</Btn>}
    <Btn variant="sm ghost" onClick={() => { const n = upsertProject({ name: 'Novo projeto', color: ['#5b8def', '#e0a458', '#6fbf8e', '#c97b9b', '#9b7fd1'][data.projects.length % 5] }); setOpen(n.id) }}><Icon n="plus" s={14} /> Novo projeto</Btn>
    <Btn variant="sm ghost" onClick={() => setTpl(v => !v)}><Ic n="sparkles" /> Modelo</Btn>{tplMenu}
  </div>
}

function MilestoneRow({ m, color, onChange, onDelete }: { m: Milestone; color: string; onChange: (p: Partial<Milestone>) => void; onDelete: () => void }) {
  const late = !m.done && m.date && m.date < today()
  return <div className={`prj-m ${m.done ? 'done' : ''}`}>
    <DoneToggle done={!!m.done} color={color} onToggle={() => onChange({ done: !m.done })} />
    <input className="prj-mt" value={m.title} onChange={e => onChange({ title: e.target.value })} />
    <input type="date" className="input prj-md" value={m.date ?? ''} onChange={e => onChange({ date: e.target.value || undefined })} style={{ color: late ? 'var(--bad)' : undefined }} />
    <button className="btn ghost icon sm" onClick={onDelete} aria-label="Excluir marco"><Icon n="x" s={13} /></button>
  </div>
}

function AddRow({ placeholder, withDate, onAdd }: { placeholder: string; withDate?: boolean; onAdd: (text: string, date?: string) => void }) {
  const [t, setT] = useState(''), [d, setD] = useState('')
  const go = () => { if (!t.trim()) return; onAdd(t.trim(), d || undefined); setT(''); setD('') }
  return <div className="row prj-add">
    <input className="input" placeholder={placeholder} value={t} onChange={e => setT(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} />
    {withDate && <input type="date" className="input prj-adate" value={d} onChange={e => setD(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} />}
    <Btn variant="sm" onClick={go} disabled={!t.trim()}><Icon n="plus" s={13} /></Btn>
  </div>
}

/** Compartilhar o andamento do projeto por link (só leitura). Precisa da sincronização ligada. */
function CompartilharProjeto({ p }: { p: Project }) {
  const { data, upsertProject, toast } = useStore()
  const link = (id: string) => linkProjeto(WEB_URL, id)
  const copiar = (id: string) => navigator.clipboard.writeText(link(id)).then(() => toast('🔗 Link copiado · quem abrir vê o andamento, sem poder mudar nada'), () => toast(link(id)))
  if (p.shareId) return <div className="row wrap" style={{ gap: 6, margin: '6px 0' }}>
    <span className="chip">● Compartilhado (só leitura)</span>
    <button type="button" className="btn ghost sm" onClick={() => copiar(p.shareId!)}>Copiar link</button>
    <button type="button" className="btn ghost sm" onClick={async () => { if (!await confirmar('Parar de compartilhar? O link deixa de funcionar.', { ok: 'Parar' })) return; pararProjeto(p.shareId!); upsertProject({ id: p.id, shareId: undefined }); toast('Link desativado') }}>Parar</button>
  </div>
  return <button className="db-new" onClick={async () => {
    if (!canShareLive()) { toast('Ligue a sincronização em Ajustes → Sincronizar e nuvem para compartilhar'); return }
    if (!await confirmar(`Quem tiver o link vai ver o nome, a descrição, as entregas (título, status e prazo) e os marcos de “${p.name}”. Notas e anexos não vão.`, { ok: 'Compartilhar' })) return
    try { const id = await compartilharProjeto(data, p, data.settings.userName?.split(' ')[0]); upsertProject({ id: p.id, shareId: id }); copiar(id) }
    catch (e) { logErro('compartilhar projeto', e); toast(`Não deu: ${e instanceof Error ? e.message : e}`) }
  }}><Ic n="link" /> Compartilhar andamento (só leitura)</button>
}
