import type { AvisoExtra } from './avisoTela'
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
/** Marca ids como apagados (a sincronização não os traz de volta). */
/** guarda o item apagado por 30 dias (lixeira de tarefas e eventos) */
const bin = (d: Data, kind: 'task' | 'event', item?: Task | CalEvent) => {
  const lim = new Date(Date.now() - 30 * 864e5).toISOString()
  return [...(item ? [{ kind, item, at: new Date().toISOString() }] : []), ...(d.lixeira ?? []).filter(x => x.at > lim)].slice(0, 300)
}
const tomb = (d: Data, ...ids: string[]) => [...ids.map(id => {
  // nunca antes da última edição do item: o relógio do outro aparelho pode estar adiantado
  const x: { editadoEm?: string; updatedAt?: string } | undefined = [...d.tasks, ...d.events, ...d.projects, ...d.notes].find(y => y.id === id)
  const agora = new Date().toISOString(), ed = x?.editadoEm ?? x?.updatedAt ?? ''
  return { id, at: ed > agora ? ed : agora }
}), ...(d.apagados ?? [])].slice(0, 2000)
import type { Data, Task, CalEvent, Note, Project, Settings } from './types'
import { iso, addDays, parse } from './date'
import { mudancas } from './historico'
import { nextDate } from './recur'
import { syncAll, loadHandles, type SyncState } from './sync'
import { juntarJanelas, mergeData, pullSync, pushSync, syncConnected } from './cloudsync'
import { DOODLES } from './art'
import { filete, ornato, simboloUri, temEnfeite } from './ornatos'
import { LIGHT } from './temas'
import { temaExiste } from './temas'
import { aoTrocarTema, soltarRoupaPresa } from './temasRoupa'
import { logoSvg } from '../components/Logo'
import { aplicarTema } from './tema'
import { readLocal, readIdb, saveData, newest, storageInfo, nearlyFull } from './persist'
import { carimbar } from './carimbo'
import { desfazerSo } from './desfazer'
import { comDia } from './diario'
import { logErro } from './diag'

/** identifica esta janela/aba entre as outras abertas do app */
const JANELA = Math.random().toString(36).slice(2)

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

/** dados de exemplo da primeira abertura: tudo marcado com `exemplo` para sumir com um toque */
function seed(): Data {
  const d = seedBase(), m = <T extends object>(xs: T[]) => xs.map(x => ({ ...x, exemplo: true }))
  return { ...d, projects: m(d.projects), tasks: m(d.tasks), events: m(d.events), notes: m(d.notes) }
}
function seedBase(): Data {
  const t = new Date(), d = (n: number) => iso(addDays(t, n)), now = new Date().toISOString()
  const projects: Project[] = [
    { id: 'p1', name: 'BI Logística', color: '#e6a87c' },
    { id: 'p2', name: 'Software interno', color: '#b9c7e8' },
    { id: 'p3', name: 'Pessoal', color: '#9fcf9a' },
  ]
  const mk = (title: string, projectId: string, status: Task['status'], priority: Task['priority'], start: number, due: number, est = 4): Task =>
    ({ id: uid(), title, projectId, status, priority, start: d(start), due: d(due), estimate: est, tags: [], createdAt: now, doneAt: status === 'done' ? d(due - 1) : undefined })
  return {
    version: 1, updatedAt: now,
    projects,
    tasks: [
      mk('Dashboard de inbound – revisão de KPIs', 'p1', 'doing', 'alta', -3, 2, 6),
      mk('Modelo de dados de estoque (Power BI)', 'p1', 'todo', 'media', 1, 6, 8),
      mk('Validar base de fornecedores', 'p1', 'done', 'media', -6, -2, 3),
      mk('Protótipo do app de rastreio', 'p2', 'review', 'alta', -5, -1, 10),
      mk('Levantar requisitos com o time', 'p2', 'todo', 'baixa', 3, 10, 2),
      mk('Organizar estudos da semana', 'p3', 'todo', 'baixa', 0, 4, 1),
    ],
    events: [
      { id: uid(), title: 'Daily logística', date: d(0), start: '09:00', end: '09:30', projectId: 'p1' },
      { id: uid(), title: 'Review do dashboard', date: d(1), start: '14:00', end: '15:00', projectId: 'p1' },
      { id: uid(), title: 'Alinhamento app interno', date: d(2), start: '10:30', end: '11:30', projectId: 'p2' },
    ],
    notes: [
      { id: 'n-welcome', title: 'Bem-vinda ao Kairotec', icon: '🌸', cover: 'coracoes', folder: 'Início', tags: ['guia'], updatedAt: now, pinned: true, expanded: true, body:
`> 🌸 Este é o seu caderno. Funciona como o Notion: cada linha é um bloco.
## Como usar
- Digite **/** numa linha vazia para escolher: título, lista, tarefa, destaque, alternância, código…
- Atalhos: **# ** vira título, **- ** vira lista, **[] ** vira tarefa, **> ** vira citação.
- Ligue páginas com [[Ideias de BI]] — se não existir, ela é criada.
- Passe o mouse à esquerda de um bloco: **+** adiciona e **⋮⋮** arrasta.
- Clique no ícone e na capa para trocar.
<details><summary>Atalhos do app</summary>
Ctrl+K abre a busca · N cria tarefa · Alt+1…6 troca de aba
</details>
## Primeiros passos
- [ ] Conectar pasta do OneDrive
- [ ] Escolher a planilha de exportação
- [x] Abrir o app pela primeira vez` },
      { id: uid(), title: 'Ideias de BI', icon: '📊', cover: 'cafe', parentId: 'n-welcome', folder: 'Trabalho', tags: ['bi'], updatedAt: now, body: '# Ideias de BI\n\n- Lead time por fornecedor\n- Curva ABC de peças\n- OTIF semanal #logistica' },
    ],
    settings: { theme: 'cafe', userName: '', weekStart: 1, autoExcel: true, autoCloud: true, kaiRoupaRevista: true },
  }
}

/** dados gravados → Data (completa campos novos com o padrão e troca o tema se ele não existe mais) */
export function fromJson(raw: string): Data {
  const d = { ...seed(), ...JSON.parse(raw) }
  if (!temaExiste(d.settings.theme)) d.settings = { ...d.settings, theme: 'cafe' }
  d.settings = soltarRoupaPresa(d.settings)
  return d
}

function load(): Data {
  try { const raw = readLocal(); if (raw) return fromJson(raw) } catch { /* ignore */ }
  return seed()
}

type Ctx = {
  data: Data
  sync: SyncState
  setSync: (s: Partial<SyncState>) => void
  replaceAll: (d: Data) => void
  /** muda um dia do Diário (AAAA-MM-DD) */
  guardarNoDiario: (dia: string, p: Parameters<typeof comDia>[2]) => void
  undo: () => boolean
  redo: () => boolean
  startFresh: (keepNewProjects?: boolean) => void
  apagarExemplos: () => void
  upsertTask: (t: Partial<Task> & { id?: string }) => Task
  removeTask: (id: string) => void
  upsertEvent: (e: Partial<CalEvent> & { id?: string }) => CalEvent
  removeEvent: (id: string) => void
  upsertNote: (n: Partial<Note> & { id?: string }) => Note
  removeNote: (id: string) => void
  restoreNote: (id: string) => void
  restoreBin: (id: string) => void
  purgeNote: (id: string) => void
  upsertProject: (p: Partial<Project> & { id?: string }) => Project
  removeProject: (id: string) => void
  setSettings: (s: Partial<Settings>) => void
  startTimer: (taskId: string, mode?: 'livre' | 'pomodoro') => void
  stopTimer: () => number
  toast: (msg: string, action?: ToastAction, extra?: AvisoExtra) => void
  fecharToast: (id: string) => void
  toasts: Toast[]
}
export type ToastAction = { label: string; run: () => void }
export interface Toast { id: string; msg: string; action?: ToastAction; extra?: AvisoExtra }
/*
 * O estado fica em contextos separados por área, para que uma mudança pequena não redesenhe o app inteiro:
 *  • dados (tarefas, notas…) → useStore()
 *  • ações (upsertTask, toast…) → useAcoes(): nunca muda, quem usa só ações não redesenha ao editar dados
 *  • estado da sincronização (salvando/salvo) → useSyncState(): muda a cada gravação
 *  • avisos (toasts) → useToasts()
 */
type Acoes = Omit<Ctx, 'data' | 'sync' | 'toasts'>
const DadosCtx = createContext<Data>(null!)
const AcoesCtx = createContext<Acoes>(null!)
const SyncCtx = createContext<SyncState>(null!)
const ToastsCtx = createContext<Ctx['toasts']>([])
export function useAcoes() { return useContext(AcoesCtx) }
export function useSyncState() { return useContext(SyncCtx) }
export function useToasts() { return useContext(ToastsCtx) }
export const useStore = (): Omit<Ctx, 'sync' | 'toasts'> => {
  const data = useContext(DadosCtx), acoes = useContext(AcoesCtx)
  return useMemo(() => ({ data, ...acoes }), [data, acoes])
}

function upsert<T extends { id: string }>(list: T[], item: T) {
  const i = list.findIndex(x => x.id === item.id)
  if (i < 0) return [...list, item]
  const c = [...list]; c[i] = item; return c
}

/** Modo convidado (?convidado=1): mostra o app com dados de exemplo, sem ler nem gravar os seus dados. */
// eslint-disable-next-line react-refresh/only-export-components
export const CONVIDADO = typeof location !== 'undefined' && new URLSearchParams(location.search).has('convidado')

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(() => CONVIDADO ? (() => { const d = seed(); return { ...d, settings: { ...d.settings, onboarded: true, tourKai: true, pinHash: undefined } } })() : load())
  // sem cópia confiável no localStorage (cheio ou apagado): espera o IndexedDB antes de mostrar o app
  const [ready, setReady] = useState(() => CONVIDADO || readLocal() !== null)
  useEffect(() => {
    if (CONVIDADO) return
    const waited = !ready
    readIdb().then(raw => {
      let d: Data | null = null
      try { if (raw) d = fromJson(raw) } catch { /* cópia corrompida: fica a do localStorage */ }
      // abrindo sem localStorage, a do IndexedDB vale; com as duas, fica a mais recente
      const pick = waited ? d : newest(ref.current, d)
      if (pick && pick !== ref.current) { ref.current = pick; setData(pick) }
    }).finally(() => setReady(true))
    // pede armazenamento persistente e avisa se estiver quase cheio
    storageInfo().then(i => { if (nearlyFull(i)) toast('⚠️ O espaço do app no aparelho está quase cheio. Baixe um backup em Ajustes e apague anexos grandes.') })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [sync, setSyncS] = useState<SyncState>({ cloudName: undefined, excelName: undefined, status: 'idle' })
  const [toasts, setToasts] = useState<Toast[]>([])
  const timer = useRef<number>()
  const skipPush = useRef(false)
  // busca a versão da nuvem ao abrir, ao voltar para o app e de tempos em tempos
  useEffect(() => {
    if (!ready || CONVIDADO) return
    const pull = () => { if (!syncConnected()) return; pullSync(ref.current).then(d => { if (d) { skipPush.current = d.updatedAt === ref.current.updatedAt; ref.current = d; setData(d) } setSync({ cloudSync: 'ok', lastCloud: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), cloudError: undefined }) }).catch(e => cloudFail(e)) }
    pull()
    const v = () => { if (document.visibilityState === 'visible') pull() }
    document.addEventListener('visibilitychange', v); window.addEventListener('focus', pull); window.addEventListener('kairotec:pull', pull); window.addEventListener('online', pull)
    // quase ao vivo: com o app na tela, busca a cada 20 s; em segundo plano, a cada 2 min
    let ult = Date.now(); const i = setInterval(() => { const vis = document.visibilityState === 'visible'; if (vis || Date.now() - ult > 120000) { ult = Date.now(); pull() } }, 20000)
    return () => { document.removeEventListener('visibilitychange', v); window.removeEventListener('focus', pull); window.removeEventListener('kairotec:pull', pull); window.removeEventListener('online', pull); clearInterval(i) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])
  const first = useRef(true)

  const setSync = (s: Partial<SyncState>) => setSyncS(p => ({ ...p, ...s }))
  // falha na nuvem: guarda o motivo e avisa UMA vez (não fica repetindo a cada salvamento)
  const warned = useRef(false)
  const cloudFail = (e: unknown) => {
    const msg = !navigator.onLine ? 'sem internet — guardo aqui e envio quando voltar' : (e as Error)?.message ?? 'erro desconhecido'
    setSync({ cloudSync: 'erro', cloudError: msg }); if (navigator.onLine) logErro('sincronização', e)
    if (!warned.current) { warned.current = true; toast(`☁️ Não consegui sincronizar: ${msg}`) }
  }
  useEffect(() => { const on = () => { warned.current = false }; window.addEventListener('online', on); return () => window.removeEventListener('online', on) }, [])
  // "Concluída ✓" em qualquer tela ganha o botão Desfazer (volta o status e tira a repetição que nasceu)
  const ultimaFeita = useRef<{ id: string; status: Task['status']; nova?: string; at: number }>()
  const fecharToast = (id: string) => setToasts(t => t.filter(x => x.id !== id))
  const toast = (msg: string, action?: ToastAction, extra?: AvisoExtra) => {
    const uf = ultimaFeita.current
    if (!action && uf && Date.now() - uf.at < 2500 && /^(✓ )?Conclu[ií]da(?!s)/.test(msg)) { ultimaFeita.current = undefined; action = { label: 'Desfazer', run: () => mut(d => ({ ...d, tasks: d.tasks.filter(x => x.id !== uf.nova).map(x => x.id === uf.id ? { ...x, status: uf.status, doneAt: undefined } : x) })) } }
    // o tempo na tela é contado em components/Barra.tsx, que para enquanto o mouse está em cima
    setToasts(t => { const desf = t.filter(x => x.action?.label === 'Desfazer').pop(); return [...t.filter((x, i) => i >= t.length - 2 || x === desf), { id: uid(), msg, action, extra }] }) }

  useEffect(() => { loadHandles().then(h => setSync({ cloudName: h.cloud?.name, excelName: h.excel?.name })) }, [])

  // grava no aparelho no máximo a cada 300 ms (digitar numa nota não regrava tudo a cada tecla);
  // ao sair, minimizar ou fechar, grava na hora o que estiver pendente
  // dados que chegaram de outra janela: não reenvia nem para a nuvem nem de volta (a outra janela já cuida)
  const deFora = useRef<Data | null>(null), canal = useRef<BroadcastChannel | null>(null)
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined' || CONVIDADO) return
    const c = new BroadcastChannel('kairotec-dados'); canal.current = c
    c.onmessage = (e: MessageEvent<{ de: string; dados: Data }>) => {
      const r = e.data; if (!r?.dados || r.de === JANELA) return
      const n = juntarJanelas(ref.current, r.dados); deFora.current = n; skipPush.current = true; ref.current = n; setData(n)
    }
    return () => { c.close(); canal.current = null }
  }, [])
  const saveWarned = useRef(false), pendingSave = useRef<Data | null>(null), saveT = useRef<number | undefined>(undefined)
  const flushSave = () => {
    clearTimeout(saveT.current); saveT.current = undefined
    const d = pendingSave.current; if (!d) return
    pendingSave.current = null
    // avisa as outras janelas/abas do app (PC com página em janela separada, widgets, várias abas)
    if (d !== deFora.current) try { canal.current?.postMessage({ de: JANELA, dados: d }) } catch { /* dados não clonáveis: as outras janelas pegam ao recarregar */ }
    saveData(d).then(r => {
      if (saveWarned.current) return
      if (r.error) { saveWarned.current = true; toast(`⚠️ ${r.error}. Baixe um backup em Ajustes para não perder nada.`) }
      else if (!r.local && r.full) { saveWarned.current = true; toast('💾 Seus dados passaram do limite rápido do navegador e agora ficam no armazenamento interno. Nada foi perdido.') }
    })
  }
  useEffect(() => {
    const now = () => flushSave(), hid = () => { if (document.visibilityState === 'hidden') flushSave() }
    window.addEventListener('pagehide', now); window.addEventListener('beforeunload', now); document.addEventListener('visibilitychange', hid)
    return () => { window.removeEventListener('pagehide', now); window.removeEventListener('beforeunload', now); document.removeEventListener('visibilitychange', hid) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // tema: só quando muda (não a cada edição)
  const theme = data.settings.theme, temaProprio = data.settings.temaProprio
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    aplicarTema(document.documentElement, theme, temaProprio)
    document.documentElement.style.setProperty('--doodle', DOODLES[theme] ?? 'none')
    const raiz = document.documentElement // enfeites do tema (index.css, [data-enfeite])
    if (temEnfeite(theme)) { raiz.dataset.enfeite = '1'; raiz.style.setProperty('--ornato', ornato(theme)); raiz.style.setProperty('--filete', filete(theme)); raiz.style.setProperty('--simbolo', simboloUri(theme)); raiz.style.setProperty('--fio', LIGHT.includes(theme) ? '#fff' : 'var(--kai-star)') }
    else { delete raiz.dataset.enfeite; raiz.style.removeProperty('--ornato'); raiz.style.removeProperty('--filete'); raiz.style.removeProperty('--simbolo'); raiz.style.removeProperty('--fio') }
    // favicon e cor da barra com as cores do tema
    requestAnimationFrame(() => {
      const cs = getComputedStyle(document.documentElement), v = (k: string) => cs.getPropertyValue(k).trim()
      const svg = logoSvg({ bg1: v('--logo-bg1'), bg2: v('--logo-bg2'), top: v('--logo-top'), low1: v('--logo-low1'), low2: v('--logo-low2') })
      const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]'); if (link) link.href = 'data:image/svg+xml,' + encodeURIComponent(svg)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', v('--bg'))
    })
  }, [theme, temaProprio])
  useEffect(() => {
    if (!ready || CONVIDADO) return
    pendingSave.current = data
    if (saveT.current === undefined) saveT.current = window.setTimeout(flushSave, 300)
    if (first.current) { first.current = false; return }
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setSync({ status: 'saving' })
      const cloud = skipPush.current ? Promise.resolve() : pushSync(data).then(m => {
        // outro aparelho tinha enviado algo: fica com a versão juntada (e junta de novo se você editou enquanto isso)
        if (m) { const n = ref.current === data ? m : mergeData(ref.current, m); skipPush.current = n === m; ref.current = n; setData(n) }
        if (syncConnected()) try { localStorage.setItem('kairotec:ultimoEnvio', new Date().toISOString()) } catch { /* ignore */ }
        if (syncConnected()) setSync({ cloudSync: 'ok', lastCloud: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), cloudError: undefined })
      }).catch(e => cloudFail(e))
      skipPush.current = false
      if (data === deFora.current) { setSync({ status: 'saved', lastSaved: new Date().toLocaleTimeString('pt-BR') }); return }
      Promise.all([syncAll(data), cloud]).then(([r]) => setSync({ status: r.error ? 'error' : 'saved', lastSaved: new Date().toLocaleTimeString('pt-BR'), error: r.error }))
    }, 1200)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, ready])

  const ref = useRef(data); ref.current = data
  // histórico para Ctrl+Z / Ctrl+Y (edições seguidas em menos de 0,7 s viram um passo só)
  const past = useRef<Data[]>([]), future = useRef<Data[]>([]), lastPush = useRef(0)
  const record = () => { const now = Date.now(); if (now - lastPush.current > 700) { past.current.push(ref.current); if (past.current.length > 80) past.current.shift() } lastPush.current = now; future.current = [] }
  const mut = (fn: (d: Data) => Data) => { record(); setData(d => { const n = { ...carimbar(d, fn(d)), updatedAt: new Date().toISOString() }; ref.current = n; return n }) }
  const jump = (from: React.MutableRefObject<Data[]>, to: React.MutableRefObject<Data[]>) => {
    const prev = from.current.pop(); if (!prev) return false
    to.current.push(ref.current); lastPush.current = 0
    const atual = ref.current, n = { ...carimbar(atual, { ...prev, settings: atual.settings, ajustesEm: atual.ajustesEm }), updatedAt: new Date().toISOString() }; ref.current = n; setData(n); return true
  }
  /** faz a mudança e mostra o aviso com Desfazer, que volta só ela (o que você fez depois fica) */
  const mutComDesfazer = (msg: string, fn: (d: Data) => Data) => {
    const antes = ref.current, depois = fn(antes)
    mut(fn); toast(msg, { label: 'Desfazer', run: () => mut(d => desfazerSo(d, antes, depois)) })
  }

  const stopTimer = () => {
    const t = ref.current.timer; if (!t) return 0
    const end = new Date().toISOString(), mins = (new Date(end).getTime() - new Date(t.start).getTime()) / 60000
    mut(d => ({ ...d, timer: undefined, tasks: mins < 1 ? d.tasks : d.tasks.map(x => x.id === t.taskId ? { ...x, timeLog: [...(x.timeLog ?? []), { start: t.start, end }] } : x) }))
    return Math.round(mins)
  }

  const api = useMemo<Acoes>(() => ({
    setSync, toast, fecharToast,
    replaceAll: (d) => { record(); ref.current = d; setData(d) },
    guardarNoDiario: (dia, p) => mut(d => comDia(d, dia, p)),
    undo: () => jump(past, future),
    redo: () => jump(future, past),
    apagarExemplos: () => {
      mutComDesfazer('Exemplos apagados · o que você criou ficou', d => ({ ...d, projects: d.projects.filter(x => !x.exemplo), tasks: d.tasks.filter(x => !x.exemplo), events: d.events.filter(x => !x.exemplo), notes: d.notes.filter(x => !x.exemplo), settings: { ...d.settings, exemplosVistos: true } }))
    },
    startFresh: (keepNewProjects) => {
      mutComDesfazer('Exemplos apagados · começando do zero', d => ({ ...d, tasks: [], events: d.events.filter(e => e.source), notes: [], projects: keepNewProjects ? d.projects.filter(p => !['p1', 'p2', 'p3'].includes(p.id)) : [], timer: undefined }))
    },
    upsertTask: (t) => {
      const d0 = ref.current, prev = d0.tasks.find(x => x.id === t.id)
      const res = { tags: [], status: 'todo', priority: 'media', title: 'Nova tarefa', createdAt: new Date().toISOString(), ...prev, ...t, id: t.id ?? uid() } as Task
      if (res.status === 'done' && !res.doneAt) res.doneAt = iso(new Date())
      if (res.status !== 'done') res.doneAt = undefined
      // a Kai percebe o que você costuma adiar
      if (prev?.due && t.due && t.due > prev.due && res.status !== 'done') res.adiamentos = (prev.adiamentos ?? 0) + 1
      // histórico: guarda o que mudou (só as últimas 40 mudanças)
      const mud = mudancas(prev, res, id => d0.projects.find(p => p.id === id)?.name ?? 'nenhum')
      if (mud.length) res.historico = [...(prev?.historico ?? []), ...mud.map(o => ({ at: new Date().toISOString(), quem: d0.settings.userName?.split(' ')[0], o }))].slice(-40)
      // webhook: avisa outro serviço (Zapier, n8n, Teams…) quando uma tarefa é concluída
      const wh = d0.settings.webhookConcluir
      if (wh && !CONVIDADO && res.status === 'done' && prev?.status !== 'done') void fetch(wh, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ evento: 'tarefa_concluida', titulo: res.title, projeto: d0.projects.find(p => p.id === res.projectId)?.name, prazo: res.due, concluidaEm: new Date().toISOString(), etiquetas: res.tags }) }).catch(() => {})
      // tarefa recorrente: ao concluir, nasce a próxima
      let next: Task | undefined
      if (res.repeat && res.status === 'done' && prev?.status !== 'done') {
        const base = res.repeteAposFeita ? new Date() : parse(res.due ?? iso(new Date()))
        const nd = nextDate(base, res.repeat, res.repeatN)
        next = { ...res, id: uid(), status: 'todo', doneAt: undefined, due: iso(nd), start: iso(nd), createdAt: new Date().toISOString(), checklist: res.checklist?.map(c => ({ ...c, done: false })), historico: [{ at: new Date().toISOString(), o: 'nasceu da repetição' }], comentarios: undefined }
      }
      if (prev && res.status === 'done' && prev.status !== 'done') ultimaFeita.current = { id: res.id, status: prev.status, nova: next?.id, at: Date.now() }
      mut(d => ({ ...d, tasks: next ? [...upsert(d.tasks, res), next] : upsert(d.tasks, res) }))
      return res
    },
    removeTask: (id) => { const t = ref.current.tasks.find(x => x.id === id); mutComDesfazer(`"${t?.title ?? 'Tarefa'}" foi para a lixeira`, d => ({ ...d, tasks: d.tasks.filter(x => x.id !== id), apagados: tomb(d, id), lixeira: bin(d, 'task', t) })) },
    upsertEvent: (e) => {
      const res = { title: 'Novo evento', date: iso(new Date()), start: '09:00', end: '10:00', ...ref.current.events.find(x => x.id === e.id), ...e, id: e.id ?? uid() } as CalEvent
      mut(d => ({ ...d, events: upsert(d.events, res) })); return res
    },
    removeEvent: (id) => { const e = ref.current.events.find(x => x.id === id); mutComDesfazer('Evento foi para a lixeira', d => ({ ...d, events: d.events.filter(x => x.id !== id), apagados: tomb(d, id), lixeira: bin(d, 'event', e) })) },
    upsertNote: (n) => {
      const prev = ref.current.notes.find(x => x.id === n.id)
      const res = { title: 'Sem título', body: '', folder: 'Geral', tags: [], ...prev, ...n, id: n.id ?? uid(), updatedAt: new Date().toISOString() } as Note
      // histórico de versões: guarda o texto anterior a cada 10 min de edição (até 10 versões)
      if (prev && n.body !== undefined && n.body !== prev.body && prev.body.trim() && prev.body.length < 60000) {
        const last = prev.versions?.[0]
        if (!last || Date.now() - new Date(last.at).getTime() > 10 * 60000) res.versions = [{ at: prev.updatedAt, title: prev.title, body: prev.body }, ...(prev.versions ?? [])].slice(0, 30)
      }
      mut(d => ({ ...d, notes: upsert(d.notes, res) })); return res
    },
    removeNote: (id) => {
      const n = ref.current.notes.find(x => x.id === id)
      const all = new Set([id]); let grew = true
      while (grew) { grew = false; for (const x of ref.current.notes) if (x.parentId && all.has(x.parentId) && !all.has(x.id)) { all.add(x.id); grew = true } }
      mutComDesfazer(`"${n?.title || 'Página'}" foi para a lixeira`, d => ({ ...d, notes: d.notes.map(x => all.has(x.id) ? { ...x, trashed: true, updatedAt: new Date().toISOString() } : x) }))
    },
    restoreBin: (id) => {
      const it = ref.current.lixeira?.find(x => x.item.id === id); if (!it) return
      mut(d => ({ ...d, lixeira: (d.lixeira ?? []).filter(x => x.item.id !== id), apagados: (d.apagados ?? []).filter(x => x.id !== id),
        ...(it.kind === 'task' ? { tasks: upsert(d.tasks, it.item as Task) } : { events: upsert(d.events, it.item as CalEvent) }) }))
    },
    restoreNote: (id) => {
      const n = ref.current.notes.find(x => x.id === id)
      const parentGone = n?.parentId && ref.current.notes.find(x => x.id === n.parentId)?.trashed
      mut(d => ({ ...d, notes: d.notes.map(x => x.id === id || (x.parentId === id && x.trashed) ? { ...x, trashed: false, updatedAt: new Date().toISOString(), ...(x.id === id && parentGone ? { parentId: undefined } : {}) } : x) }))
    },
    purgeNote: (id) => mutComDesfazer('Excluída para sempre', d => ({ ...d, notes: d.notes.filter(x => x.id !== id && x.parentId !== id), apagados: tomb(d, id, ...d.notes.filter(x => x.parentId === id).map(x => x.id)) })),
    upsertProject: (p) => {
      const res = { name: 'Projeto', color: '#8a8f98', ...ref.current.projects.find(x => x.id === p.id), ...p, id: p.id ?? uid() } as Project
      mut(d => ({ ...d, projects: upsert(d.projects, res) })); return res
    },
    removeProject: (id) => mutComDesfazer('Projeto removido', d => ({ ...d, apagados: tomb(d, id), projects: d.projects.filter(x => x.id !== id), tasks: d.tasks.map(t => t.projectId === id ? { ...t, projectId: undefined } : t) })),
    startTimer: (taskId, mode = 'pomodoro') => {
      const cur = ref.current.timer
      if (cur) stopTimer()
      mut(d => ({ ...d, timer: { taskId, start: new Date().toISOString(), mode }, tasks: d.tasks.map(t => t.id === taskId && (t.status === 'todo' || t.status === 'backlog') ? { ...t, status: 'doing' } : t) }))
    },
    stopTimer,
    setSettings: (s) => mut(d => ({ ...d, settings: { ...d.settings, ...aoTrocarTema(d.settings, s) } })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [])

  return (
    <AcoesCtx.Provider value={api}>
      <SyncCtx.Provider value={sync}>
        <ToastsCtx.Provider value={toasts}>
          <DadosCtx.Provider value={data}>{ready ? children : null}</DadosCtx.Provider>
        </ToastsCtx.Provider>
      </SyncCtx.Provider>
    </AcoesCtx.Provider>
  )
}
