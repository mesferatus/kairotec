/*
 * Busca e comandos (Ctrl+K). Procura sem acento em ações, telas, temas, tarefas, eventos e no texto das páginas.
 * Aceita filtros junto com o texto: tipo:tarefa, @projeto, #etiqueta, status:aberta, prio:alta, prazo:semana…
 */
import { iso } from '../lib/date'
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { useEditors } from './editors'
import { spring } from './ui'
import { monthlyReport, monthKey } from '../lib/monthly'
import { pedirDia, requestNote } from '../lib/nav'
import { diarioComoNotas } from '../lib/diario'
import { THEMES } from '../lib/temas'
import { fold, lerFiltros, soTarefas, tarefaPassa, temFiltro, type Filtros } from '../lib/busca'
import { Ic } from './Ic'
import { rotuloPagina } from '../lib/comIcones'

type Tipo = NonNullable<Filtros['tipo']> | 'tela' | 'tema'
interface Item { l: string; h: string; tipo: Tipo; k: string; body?: string; tags?: string[]; proj?: string; task?: import('../lib/types').Task; run: () => void }

const DICAS = ['tipo:tarefa', 'prazo:semana', 'prazo:atrasada', 'status:aberta', 'prio:alta', '@projeto', '#etiqueta']

export function Palette({ open, close, go, nav }: { open: boolean; close: () => void; go: (v: string) => void; nav: { id: string; l: string; k: string }[] }) {
  const { data, setSettings, upsertNote } = useStore(); const { editTask, editEvent, quick } = useEditors()
  const [q, setQ] = useState(''), [i, setI] = useState(0)
  // índice montado UMA vez por mudança nos dados (não a cada tecla)
  const index = useMemo<Item[]>(() => {
    const proj = (id?: string) => data.projects.find(p => p.id === id)?.name
    const base: Omit<Item, 'k'>[] = [
      { l: 'Nova tarefa', h: 'ação', tipo: 'acao', run: () => quick({ kind: 'task' }) },
      { l: 'Novo evento', h: 'ação', tipo: 'acao', run: () => quick({ kind: 'event' }) },
      { l: 'Nova nota', h: 'ação', tipo: 'acao', run: () => quick({ kind: 'note' }) },
      { l: 'Começar reunião (pauta, cronômetro, anotações)', h: 'ação', tipo: 'acao', run: () => window.dispatchEvent(new Event('kairotec:meeting')) },
      { l: 'Gerar relatório do mês (até agora)', h: 'ação', tipo: 'acao', run: () => { const r = monthlyReport(data, monthKey(new Date())); upsertNote({ title: r.title + ' (parcial)', icon: '📈', folder: 'Relatórios', body: r.body, tags: ['relatorio'] }); go('notas') } },
      { l: 'Importar planilha (Excel / CSV / Power BI)', h: 'ação', tipo: 'acao', run: () => window.dispatchEvent(new Event('kairotec:import')) },
      { l: 'Falar com a Kai', h: 'Ctrl+Alt+J', tipo: 'acao', run: () => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'kai-conversa' })) },
      { l: 'Exportar tudo em Markdown', h: 'ação', tipo: 'acao', run: () => import('../lib/exportmd').then(m => import('../lib/sync').then(sy => sy.download(new Blob([m.tudoEmMarkdown(data)], { type: 'text/markdown' }), `kairotec-tudo-${iso(new Date())}.md`))) },
      { l: 'Ajuda: como faço…', h: 'ajuda', tipo: 'acao', run: () => window.dispatchEvent(new CustomEvent('kairotec:ajuda', { detail: '' })) },
      { l: 'Estudar cartões (flashcards)', h: 'estudar cartoes flashcard revisar memoria prova', tipo: 'acao', run: () => window.dispatchEvent(new Event('kairotec:estudar')) },
      { l: 'Novo destaque de leitura', h: 'destaque trecho livro artigo citacao leitura', tipo: 'acao', run: () => window.dispatchEvent(new Event('kairotec:destaque')) },
      { l: 'Registrar ocorrência', h: 'ocorrencia avaria atraso fornecedor problema divergencia', tipo: 'acao', run: () => window.dispatchEvent(new Event('kairotec:ocorrencia')) },
      { l: 'Pessoas e follow-up', h: 'contatos pessoas fornecedores cobrar esperando 1:1 um a um', tipo: 'acao', run: () => window.dispatchEvent(new Event('kairotec:pessoas')) },
      { l: 'Revisão da semana guiada', h: 'revisao semanal caixa de entrada 3 da semana gtd', tipo: 'acao', run: () => window.dispatchEvent(new Event('kairotec:revisao-guiada')) },
      { l: 'Respirar 1 minuto', h: 'respiração calma ansiedade pausa', tipo: 'acao', run: () => window.dispatchEvent(new Event('kairotec:respirar')) },
      { l: 'Abrir nova aba (Ctrl+T)', h: 'aba nova janela', tipo: 'acao', run: () => window.dispatchEvent(new Event('kairotec:nova-aba')) },
      { l: 'Lixeira e backups', h: 'Ajustes', tipo: 'acao', run: () => go('ajustes') },
      { l: 'Modo apresentação (esconde dados ao compartilhar a tela)', h: 'Ctrl+Shift+H', tipo: 'acao', run: () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'H', ctrlKey: true, shiftKey: true })) },
      { l: 'Recolher / expandir o menu', h: 'Ctrl+B', tipo: 'acao', run: () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true })) },
      { l: 'Próxima aba', h: ']', tipo: 'acao', run: () => window.dispatchEvent(new KeyboardEvent('keydown', { key: ']' })) },
      { l: 'Aba anterior', h: '[', tipo: 'acao', run: () => window.dispatchEvent(new KeyboardEvent('keydown', { key: '[' })) },
      ...nav.map(n => ({ l: `Ir para ${n.l}`, h: n.k ? `Alt+${n.k}` : '', tipo: 'tela' as const, run: () => go(n.id) })),
      ...THEMES.map(t => ({ l: `Tema: ${t.name}`, h: 'tema', tipo: 'tema' as const, run: () => setSettings({ theme: t.id }) })),
      ...data.tasks.map(t => ({ l: t.title, h: ['tarefa', proj(t.projectId), t.due?.slice(5).split('-').reverse().join('/')].filter(Boolean).join(' · '), tipo: 'tarefa' as const, task: t, tags: t.tags, proj: proj(t.projectId), body: t.anexos?.some(a => a.texto) ? fold(t.anexos.map(a => a.texto ?? '').join(' ')) : undefined, run: () => editTask(t) })),
      ...data.events.map(e => ({ l: e.title, h: `evento ${e.date.slice(5).split('-').reverse().join('/')}`, tipo: 'evento' as const, proj: proj(e.projectId), run: () => editEvent(e) })),
      ...data.notes.filter(n => !n.trashed && !n.privada).map(n => ({ l: `${n.icon ?? '📄'} ${n.title}`, h: 'página', tipo: 'pagina' as const, tags: n.tags, body: fold(n.body.slice(0, 4000)), run: () => { requestNote(n.id); go('notas') } })),
      ...diarioComoNotas(data).map(n => ({ l: `📔 ${n.title}`, h: 'diário', tipo: 'pagina' as const, tags: [], body: fold(n.body.slice(0, 4000)), run: () => { pedirDia(n.id.slice(4)); go('diario') } })),
    ]
    return base.map(o => ({ ...o, k: fold(o.l) }))
  }, [data, editTask, editEvent, quick, go, setSettings, upsertNote, nav])
  const dq = useDeferredValue(q)
  const f = useMemo(() => lerFiltros(dq), [dq])
  const opts = useMemo(() => {
    const s = fold(f.texto.trim()), filtrando = temFiltro(f)
    if (!s && !filtrando) return index.slice(0, 9)
    const passa = (o: Item) => {
      if (f.tipo && o.tipo !== f.tipo) return false
      if (soTarefas(f)) return o.tipo === 'tarefa' && tarefaPassa(o.task!, f, data.projects)
      if (f.projeto && !(o.proj && fold(o.proj).includes(f.projeto))) return false
      if (f.tag && !(o.tags ?? []).some(x => fold(x).includes(f.tag!))) return false
      return true
    }
    const out: (Item & { score: number })[] = []
    for (const o of index) {
      if (filtrando && !passa(o)) continue
      const at = s ? o.k.indexOf(s) : 0
      const score = !s ? 1 : at === 0 ? 3 : at > 0 ? (o.k[at - 1] === ' ' ? 2 : 1) : o.body?.includes(s) ? .5 : 0
      if (score) { out.push({ ...o, score, h: score === .5 ? `${o.h} · ${o.tipo === 'tarefa' ? 'no PDF anexado' : 'no texto'}` : o.h }); if (out.length > 200) break }
    }
    return out.sort((a, b) => b.score - a.score).slice(0, filtrando ? 30 : 9)
  }, [f, index, data.projects])
  useEffect(() => { if (open) { setQ(''); setI(0) } }, [open])
  const recentes = data.settings.buscasRecentes ?? []
  const pick = (k: number) => { const t = q.trim(); if (t) setSettings({ buscasRecentes: [t, ...recentes.filter(x => x !== t)].slice(0, 8) }); opts[k]?.run(); close() }
  const dica = (d: string) => { setQ(x => (x.trim() ? x.trim() + ' ' : '') + (d.startsWith('@') || d.startsWith('#') ? d[0] : d + ' ')); setI(0) }
  return <AnimatePresence>{open && <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={close}>
    <motion.div className="modal pal" role="dialog" aria-label="Buscar ou executar" initial={{ opacity: 0, scale: .96, y: -8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .98 }} transition={spring} onMouseDown={e => e.stopPropagation()}>
      <input autoFocus aria-label="Buscar ou executar" placeholder="Buscar ou executar… (ex.: @projeto prazo:semana)" value={q} onChange={e => { setQ(e.target.value); setI(0) }}
        onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setI(x => Math.min(x + 1, opts.length - 1)) } if (e.key === 'ArrowUp') { e.preventDefault(); setI(x => Math.max(x - 1, 0)) } if (e.key === 'Enter') pick(i); if (e.key === 'Escape') close() }} />
      {!q && recentes.length > 0 && <div className="row wrap pal-rec" style={{ gap: 6, padding: '8px 14px 0' }}><small className="muted">Recentes:</small>{recentes.map(r => <button key={r} type="button" className="chip" onClick={() => { setQ(r); setI(0) }}><Ic n="history" /> {r}</button>)}<button type="button" className="chip" onClick={() => setSettings({ buscasRecentes: [] })} aria-label="Limpar buscas recentes">✕</button></div>}
      {!q && <div className="row wrap pal-dicas" style={{ gap: 6, padding: '6px 14px 0' }}>{DICAS.map(d => <button key={d} type="button" className="chip" onClick={() => dica(d)}>{d}</button>)}</div>}
      <div style={{ padding: '6px 0 8px', maxHeight: '55vh', overflow: 'auto' }}>{opts.map((o, k) => <div key={k} className={`opt ${k === i ? 'on' : ''}`} onMouseEnter={() => setI(k)} onClick={() => pick(k)}><span>{rotuloPagina(o.l)}</span><small>{o.h}</small></div>)}
        {!opts.length && <div className="opt muted">Nada encontrado</div>}</div>
    </motion.div></motion.div>}</AnimatePresence>
}
