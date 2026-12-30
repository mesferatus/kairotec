import { setVibrar } from './lib/vibrar'
import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MenuTarefa } from './components/MenuTarefa'
import { ACOES_ATALHO, atalhoDe, combo, mostrar, precisaForaDoTexto, type AcaoAtalho } from './lib/atalhos'
import { metaDoMes } from './lib/insights'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { StoreProvider, useStore, useAcoes, CONVIDADO } from './lib/store'
import { Toasts, SyncRodape, SyncDica, SeloOffline } from './components/Barra'
import { EditorsProvider, useEditors } from './components/editors'
import { Icon, Modal, spring, useIsMobile } from './components/ui'
import { Logo } from './components/Logo'
import { KaiBuddy, kaiDo } from './components/Kai'
import { EV_SEGREDO, TOTAL_SEGREDOS, segredoDoTema, temSegredo } from './lib/segredos'
import { KaiChat } from './components/KaiChat'
import { SelecaoKai } from './components/SelecaoKai'
import { avisosKai } from './lib/avisoKai'
import { TITULO_KAI } from './lib/avisoTela'
import { feriadoBrasil, mostrarFeriadosAlemanha } from './lib/feriados'
import { ImportSheet } from './components/ImportSheet'
import { Meeting } from './components/Meeting'
import { updateWidget, lugaresParaAndroid, lugaresJaAvisados } from './lib/widget'
import { monthlyReport, prevMonthKey } from './lib/monthly'
import { achievements, OUTFITS } from './lib/wellbeing'
import { DO_TEMA, temaDaRoupa } from './lib/temasRoupa'
import { itemEmUso } from './lib/loja'
import { season } from './lib/life'
import { logErro } from './lib/diag'
import { useTarefasDeFundo } from './lib/fundo'
import { PullRefresh } from './components/PullRefresh'
import { Tour } from './components/Tour'
import { Palette } from './components/Palette'
import { Novidades } from './components/Novidades'
import { requestNote } from './lib/nav'
import { LequeCriar } from './components/LequeCriar'
import { Abas } from './components/Abas'
import Respirar from './components/Respirar'
import RevisaoGuiada from './components/RevisaoGuiada'
import Pessoas from './components/Pessoas'
import Ocorrencia from './components/Ocorrencia'
import Estudar from './components/Estudar'
import Destaque from './components/Destaque'
import { Confetti, FundoAnimado, fundoDoTema } from './components/Efeitos'
import { listen } from './lib/voice'
import { parseQuick } from './lib/parse'
import { mandarArquivoKai } from './lib/kaiConversa'
import { APK_URL, apkUpdateAvailable, onBackButton, seguirFonteDoCelular, takeFocoWidget, takeSharedFotos, takeShared, takeSharedFile, takeShortcut } from './lib/native'
import { play, setSoundOn, setSomConcluir, setTemaSom } from './lib/sound'
import { amigoDoDia } from './lib/amigos'
import { Receipt } from './components/Receipt'
import { ligarRecibo } from './lib/widgets'
import { Minijogo } from './components/Minijogo'
import { CartaDoDia } from './components/CartaDoDia'
import { Ajuda } from './components/Ajuda'
import { ConflitosSync } from './components/ConflitosSync'
import { MenuContexto } from './components/MenuContexto'
import { morningBrief } from './lib/dia'
import { makeRoutines, markReady, slotDue } from './lib/rotinas'
import { speak, setVozAparelho } from './lib/speech'
import { iso, addDays } from './lib/date'
import { temaDoLink } from './lib/tema'
import { buscarClima, climaGuardado, reacaoClima, type Clima } from './lib/clima'
import { guardarPaginasNoDiario } from './lib/diario'
import { Lock } from './components/Lock'
import { Evening } from './components/Evening'
import { applyPairCode, pullSync } from './lib/cloudsync'
import { syncOutlook, syncIcsUrl } from './lib/integrations'
import { Onboarding } from './components/Onboarding'
import { FocusTimer } from './components/FocusTimer'
import { useReminders, useKaiReminders, useLembretesLugar, notify, listenNotifActions, scheduleRoutinesNative } from './lib/reminders'
import Dashboard from './views/Dashboard'
import { Ic } from './components/Ic'
// telas menos usadas carregam sob demanda (abre mais rápido); depois que o app abre, já busca em segundo plano
const carregar = { Calendar: () => import('./views/Calendar'), Board: () => import('./views/Board'), Notes: () => import('./views/Notes'), Settings: () => import('./views/Settings'), Routines: () => import('./views/Routines'), Insights: () => import('./views/Insights'), Assistant: () => import('./views/Assistant'), Ideas: () => import('./views/Ideas'), Wellbeing: () => import('./views/Wellbeing'), Widgets: () => import('./views/Widgets'), Diario: () => import('./views/Diario') }
const Calendar = lazy(carregar.Calendar), Board = lazy(carregar.Board), Notes = lazy(carregar.Notes), Settings = lazy(carregar.Settings)
const Routines = lazy(carregar.Routines), Insights = lazy(carregar.Insights), Assistant = lazy(carregar.Assistant), Ideas = lazy(carregar.Ideas), Wellbeing = lazy(carregar.Wellbeing), Widgets = lazy(carregar.Widgets), Diario = lazy(carregar.Diario)

/** `dentro`: a tela mora dentro de outra (sem item próprio no menu); a tela-mãe tem o caminho até ela. */
const NAV = [
  { id: 'inicio', l: 'Início', i: 'home', k: '1', C: Dashboard, mob: true },
  { id: 'calendario', l: 'Calendário', i: 'cal', k: '2', C: Calendar, mob: true },
  { id: 'entregas', l: 'Entregas', i: 'board', k: '3', C: Board, mob: true },
  { id: 'notas', l: 'Notas', i: 'note', k: '4', C: Notes, mob: true },
  { id: 'assistente', l: 'Kai', i: 'spark', k: '5', C: Assistant, mob: false },
  { id: 'ideias', l: 'Ideias', i: 'bulb', k: '6', C: Ideas, mob: false },
  { id: 'bemestar', l: 'Bem-estar', i: 'heart', k: '0', C: Wellbeing, mob: false },
  { id: 'insights', l: 'Insights', i: 'chart', k: '7', C: Insights, mob: false },
  { id: 'rotinas', l: 'Rotinas', i: 'bolt', k: '8', C: Routines, mob: false, dentro: 'assistente' },
  { id: 'widgets', l: 'Widgets', i: 'grid', k: '', C: Widgets, mob: false, dentro: 'ajustes' },
  { id: 'diario', l: 'Diário', i: 'note', k: '', C: Diario, mob: false, dentro: 'inicio' },
  { id: 'ajustes', l: 'Ajustes', i: 'gear', k: '9', C: Settings, mob: false },
]
/** ícones alegres (opção em Ajustes → Aparência) */
const EMOJI_TELA: Record<string, string> = { inicio: '🏡', calendario: '📅', entregas: '🚚', notas: '📒', assistente: '💛', ideias: '💡', bemestar: '🌿', insights: '📊', rotinas: '⚡', widgets: '🧩', diario: '📔', ajustes: '⚙️' }
const NOMES_TELA: Record<string, string> = Object.fromEntries(NAV.map(n => [n.id, n.l]))
const LEGACY: Record<string, string> = { painel: 'inicio', planner: 'calendario', agenda: 'calendario' }

function Shell() {
  const { data, undo, redo } = useStore(); const { quick } = useEditors()
  const [view, setView] = useState(() => { let v = 'inicio'; try { v = localStorage.getItem('kairotec:view') ?? 'inicio' } catch { /* ignore */ } return LEGACY[v] ?? (NAV.some(n => n.id === v) ? v : 'inicio') })
  /** conversa flutuante da Kai (canto da tela / Ctrl+Alt+J), por cima de qualquer tela */
  const [kaiAberta, setKaiAberta] = useState(false)
  const [reciboAberto, setReciboAberto] = useState(false) // aberto pelo widget do recibo no Android
  useEffect(() => { if (view === 'assistente') setKaiAberta(false) }, [view])
  // voltou depois de travar/fechar no meio da edição: oferece o texto que não chegou a ser salvo
  useEffect(() => {
    const t = setTimeout(() => void import('./lib/rascunho').then(({ lerRascunho, rascunhoPerdido, esquecerRascunho }) => {
      const r = lerRascunho(), n = r && live.current.notes.find(x => x.id === r.id && !x.trashed)
      if (!r || !n || !rascunhoPerdido(r, n)) return
      toast(`♻️ Achei um texto de “${n.title || 'Sem título'}” que não tinha sido salvo`, { label: 'Recuperar', run: () => { upsertNote({ id: n.id, body: r.body, doc: undefined, versions: [{ at: n.updatedAt, title: n.title, body: n.body }, ...(n.versions ?? [])].slice(0, 30) }); esquecerRascunho(); toast('Texto recuperado · a versão anterior ficou no histórico') } })
    }), 2500)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // "Ei, Kai" com o app aberto (opção nos ajustes da Kai)
  useEffect(() => { if (!data.settings.eiKai) return; let parar = () => {}; let vivo = true; void import('./lib/eiKai').then(m => { if (vivo) parar = m.iniciarEiKai() }); return () => { vivo = false; parar() } }, [data.settings.eiKai])
  // cérebro local quente: com o PC parado há 2 min, recarrega o modelo a cada 4 min
  useEffect(() => {
    if (!data.settings.manterCerebro) return
    let ult = Date.now(); const mexeu = () => { ult = Date.now() }
    addEventListener('pointerdown', mexeu); addEventListener('keydown', mexeu)
    const t = setInterval(() => { if (Date.now() - ult > 120e3 && !document.hidden) void import('./lib/llm').then(m => m.manterAquecido()) }, 240e3)
    return () => { clearInterval(t); removeEventListener('pointerdown', mexeu); removeEventListener('keydown', mexeu) }
  }, [data.settings.manterCerebro])
  const [pal, setPal] = useState(false)
  useReminders(data)
  const { toast, replaceAll, setSettings, upsertNote, upsertTask } = useAcoes()
  const live = useRef(data); live.current = data
  // rotinas agendadas: confere a cada minuto (e ao abrir) se alguma passou do horário
  const storeApi = useStore()
  const apiRef = useRef(storeApi); apiRef.current = storeApi
  useEffect(() => {
    const ir = (e: Event) => { const v = (e as CustomEvent<string>).detail; if (v === 'kai-conversa') setKaiAberta(true); else if (NAV.some(n => n.id === v)) setView(v) }
    window.addEventListener('kairotec:ir', ir)
    // coleção de truques secretos da Kai (tela dela)
    const segredo = (e: Event) => {
      const tema = (e as CustomEvent<string>).detail, ja = live.current.settings.kaiSegredos ?? []
      if (!temSegredo(tema) || ja.includes(tema)) return
      setSettings({ kaiSegredos: [...ja, tema] }); toast(`🤫 Segredo descoberto: ${segredoDoTema(tema).nome} (${ja.length + 1} de ${TOTAL_SEGREDOS})`)
    }
    window.addEventListener(EV_SEGREDO, segredo)
    const tick = () => {
      const d = live.current, ag = d.settings.rotinas ?? {}
      const due = Object.entries(ag).map(([id, a]) => [id, slotDue(a)] as const).filter(([, k]) => k)
      if (!due.length) return
      setSettings({ rotinas: { ...ag, ...Object.fromEntries(due.map(([id, k]) => [id, { ...ag[id], ultimo: k! }])) } })
      const rs = makeRoutines(apiRef.current)
      for (const [id] of due) {
        const r = rs.find(x => x.id === id); if (!r) continue
        const res = r.run(live.current); markReady(id)
        toast(`${r.icon} ${r.name}: pronto`, { label: 'Ver', run: () => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'rotinas' })) })
        notify(`${r.name} (Kairotec)`, res.text.split('\n').find(l => l.trim()) ?? 'Pronto', `rotina-${id}`)
      }
    }
    const t = setTimeout(tick, 8000), i = setInterval(tick, 60000)
    return () => { clearTimeout(t); clearInterval(i); window.removeEventListener('kairotec:ir', ir); window.removeEventListener(EV_SEGREDO, segredo) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // no Android, as rotinas agendadas viram notificações do sistema (chegam com o app fechado)
  const rotinasAg = data.settings.rotinas
  useEffect(() => {
    const nomes = Object.fromEntries(makeRoutines(apiRef.current).map(r => [r.id, r.name]))
    scheduleRoutinesNative(rotinasAg ?? {}, nomes)
  }, [JSON.stringify(Object.fromEntries(Object.entries(rotinasAg ?? {}).map(([k, a]) => [k, [a.on, a.dia, a.hora]])))]) // eslint-disable-line react-hooks/exhaustive-deps
  const [locked, setLocked] = useState(() => !!data.settings.pinHash)
  // trava de novo depois de 5 min em segundo plano
  useEffect(() => { let hid = 0; const v = () => { if (document.hidden) hid = Date.now(); else if (live.current.settings.pinHash && hid && Date.now() - hid > 5 * 60000) setLocked(true) }
    document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v) }, [])
  // trava sozinho depois de X min sem mexer (Ajustes → Você)
  useEffect(() => {
    const min = data.settings.bloqueioMin; if (!min || !data.settings.pinHash) return
    let ult = Date.now(); const mexeu = () => { ult = Date.now() }
    const ev = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    ev.forEach(e => window.addEventListener(e, mexeu, { passive: true }))
    const i = setInterval(() => { if (Date.now() - ult > min * 60000) setLocked(true) }, 15000)
    return () => { ev.forEach(e => window.removeEventListener(e, mexeu)); clearInterval(i) }
  }, [data.settings.bloqueioMin, data.settings.pinHash])
  // texto compartilhado de outro app vai direto para a Kai
  useEffect(() => {
    const go = () => takeShared().then(t => { if (!t) return; try { localStorage.setItem('kairotec:kai-draft', t.slice(0, 600)) } catch { /* ignore */ } setView(v => v === 'assistente' ? 'inicio' : v); setTimeout(() => setView('assistente'), 30); toast('📥 Recebi o texto — confira e envie para a Kai') })
    const atalho = () => takeShortcut().then(a => { if (!a) return; if (a === 'recibo') setReciboAberto(true); else if (a === 'nova') quick(); else if (a === 'ditar') ditarTarefa(); else if (a === 'foco') setView('bemestar'); else setView(a === 'agenda' ? 'calendario' : 'assistente') })
    const arq = () => takeSharedFile().then(f => { if (!f) return; mandarArquivoKai(f); toast(`📥 Recebi ${f.name} — a Kai já está lendo`) })
    // foco feito pelo widget (app fechado): o tempo entra numa tarefa "Foco pelo widget", e aparece nas horas de foco
    const foco = () => takeFocoWidget().then(l => {
      if (!l.length) return
      const d = live.current, t = d.tasks.find(x => x.tags?.includes('foco-widget'))
      const min = Math.round(l.reduce((a, s) => a + (Date.parse(s.end) - Date.parse(s.start)) / 60000, 0))
      upsertTask(t ? { id: t.id, timeLog: [...(t.timeLog ?? []), ...l] } : { title: 'Foco pelo widget', status: 'done', priority: 'baixa', tags: ['foco-widget'], timeLog: l })
      toast(`⏱️ ${min} min de foco pelo widget guardados`)
    })
    // várias fotos de uma vez (Galeria → Compartilhar → Kairotec): uma nota com todas, já reduzidas
    const fotos = () => takeSharedFotos().then(async l => {
      if (!l.length) return
      const { fotoParaDataUrl } = await import('./lib/foto')
      const urls = await Promise.all(l.map(u => fetch(u).then(r => r.blob()).then(b => fotoParaDataUrl(b)).catch(() => u)))
      const quando = new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
      const n = upsertNote({ title: `${urls.length} fotos · ${quando}`, icon: '🖼️', folder: 'Fotos', tags: ['foto'], body: '', doc: [...urls.map(url => ({ type: 'image', props: { url, caption: '', previewWidth: 520 } })), { type: 'paragraph', content: [] }] })
      requestNote(n.id); setView('notas'); toast(`🖼️ ${urls.length} fotos viraram uma nota`)
    })
    go(); atalho(); arq(); foco(); fotos(); const v = () => { if (!document.hidden) { go(); atalho(); arq(); foco(); fotos() } }
    document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // o Diário tem tela própria: páginas de diário das versões antigas (ou de um aparelho ainda não atualizado) vão para lá
  useEffect(() => {
    if (locked || CONVIDADO) return
    const roda = (abrindo: boolean) => { if (!abrindo && viewRef.current === 'notas') return // não mexe na página que você pode estar editando
      const r = guardarPaginasNoDiario(live.current); if (!r) return
      replaceAll(r.data); toast(`📔 Seu diário agora fica num lugar só: juntei ${r.paginas === 1 ? 'uma página' : `${r.paginas} páginas`} do caderno`, { label: 'Abrir', run: () => setView('diario') }) }
    const t = setTimeout(() => roda(true), 1500), i = setInterval(() => roda(false), 10 * 60e3); return () => { clearTimeout(t); clearInterval(i) }
  }, [locked]) // eslint-disable-line react-hooks/exhaustive-deps
  // resumo da manhã: uma vez por dia, mostra (e fala, se a voz estiver ligada)
  useEffect(() => {
    if (locked) return
    const t = setTimeout(() => { const d = live.current, hoje = iso(new Date())
      if (!d.settings.onboarded || d.settings.briefDia === hoje) return
      const rc = d.settings.clima === false ? null : reacaoClima(climaGuardado())
      const txt = morningBrief(d) + (rc ? ' ' + rc.frase : ''); setSettings({ briefDia: hoje }); toast(txt, undefined, { titulo: 'Resumo do dia', icone: 'sun' })
      if (d.settings.kaiVoz && d.settings.kaiVoz !== 'off') speak(txt, d.settings.kaiVoz, d.settings.kaiVozId)
      // pergunta rápida com botão: atrasadas vêm para hoje?
      const hojeL = iso(new Date()), atras = d.tasks.filter(x => x.due && x.due < hojeL && x.status !== 'done')
      if (atras.length) setTimeout(() => toast(`⏰ ${atras.length === 1 ? 'Uma tarefa ficou' : `${atras.length} tarefas ficaram`} para trás. Quer trazer para hoje?`, { label: 'Sim, para hoje', run: () => { const ids = new Set(atras.map(x => x.id)); const dd = live.current; replaceAll({ ...dd, tasks: dd.tasks.map(x => ids.has(x.id) ? { ...x, due: hojeL } : x) }) } }), 6000) }, 2500)
    return () => clearTimeout(t)
  }, [locked]) // eslint-disable-line react-hooks/exhaustive-deps
  // a Kai avisa sozinha durante o dia: compromisso em 10 min, entregas de hoje às 16h, atrasadas às 11h (fala se a voz estiver ligada)
  useEffect(() => {
    if (locked) return
    const CH = 'kairotec:kai-avisos', hoje = () => iso(new Date())
    let vistos = new Set<string>()
    try { vistos = new Set((JSON.parse(localStorage.getItem(CH) || '[]') as string[]).filter(k => k.includes(hoje()))) } catch { /* ignore */ }
    const tick = () => {
      const d = live.current
      if (!d.settings.onboarded || d.settings.kaiAvisaPrazos === false) return
      for (const a of avisosKai(d, new Date(), vistos)) {
        vistos.add(a.id); try { localStorage.setItem(CH, JSON.stringify([...vistos])) } catch { /* ignore */ }
        toast(a.texto, { label: 'Falar com a Kai', run: () => setKaiAberta(true) }, TITULO_KAI[a.tipo])
        kaiDo(a.tipo === 'ritmo' ? 'tada' : a.tipo === 'fim' ? 'yawn' : a.tipo === 'evento' ? 'wave' : a.tipo === 'maratona' ? 'wiggle' : a.tipo === 'pausa' ? 'stretch' : a.tipo === 'saida' ? 'fly' : 'bounce'); play('chime')
        if (d.settings.kaiVoz && d.settings.kaiVoz !== 'off') speak(a.texto, d.settings.kaiVoz, d.settings.kaiVozId)
        if (document.hidden && !(a.tipo === 'evento' && d.settings.reminders)) notify('Kai', a.texto, a.id)
      }
    }
    const t = setTimeout(tick, 20000), i = setInterval(tick, 30000)
    return () => { clearTimeout(t); clearInterval(i) }
  }, [locked]) // eslint-disable-line react-hooks/exhaustive-deps
  // clima do dia: a Kai pega guarda-chuva, óculos ou cachecol
  const [clima, setClima] = useState<Clima | null>(() => climaGuardado())
  useEffect(() => { if (locked) return; const vai = () => { void buscarClima(live.current).then(c => { if (c) setClima(c) }) }; const t = setTimeout(vai, 5000), i = setInterval(vai, 3 * 36e5); return () => { clearTimeout(t); clearInterval(i) } }, [locked, data.settings.clima])  
  const reacao = data.settings.clima === false ? null : reacaoClima(clima)
  // saúde dos dados: uma vez por abertura, conserta sozinho itens quebrados (duplicados, apontando para coisa apagada…)
  useEffect(() => { if (locked) return; const t = setTimeout(async () => { const { verificarSaude } = await import('./lib/saude'); const r = verificarSaude(live.current); if (r.problemas.length) { replaceAll(r.data); console.info('Kairotec: dados consertados', r.problemas) } }, 15000); return () => clearTimeout(t) }, [locked]) // eslint-disable-line react-hooks/exhaustive-deps
  // tema compartilhado por link (?tema=…): pergunta antes de trocar
  useEffect(() => {
    const t = temaDoLink(location.search); if (!t) return
    history.replaceState(null, '', location.pathname + location.search.replace(/[?&]tema=[^&]*/, '').replace(/^&/, '?') + location.hash)
    toast('🎨 Alguém te mandou um tema. Quer usar?', { label: 'Usar tema', run: () => setSettings({ theme: 'meu', temaProprio: t, temaAuto: undefined }) })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // conectar pelo QR/link do outro aparelho (#conectar=KT1…)
  useEffect(() => {
    const m = location.hash.match(/conectar=(KT1\.[\w-]+)/)
    if (!m) return
    history.replaceState(null, '', location.pathname + location.search)
    if (!applyPairCode(m[1])) { toast('Código de conexão inválido'); return }
    pullSync(live.current).then(d => { if (d) replaceAll(d); toast('Celular conectado: seus dados chegaram') }).catch(() => toast('Conectado, mas não consegui buscar os dados agora'))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Outlook (a cada 15 min) e link .ics (a cada 30 min), sozinhos
  useEffect(() => {
    const outlook = () => { if (live.current.settings.outlookAuto) syncOutlook(live.current).then(r => { if (r.data) replaceAll(r.data) }) }
    const ics = () => {
      const u = live.current.settings.icsUrl; if (u) syncIcsUrl(live.current, u).then(r => { if (r.data) replaceAll(r.data) })
      const g = live.current.settings.googleIcs; if (g) setTimeout(() => syncIcsUrl(live.current, g, 'google').then(r => { if (r.data) replaceAll(r.data) }), 3000)
    }
    const t1 = setTimeout(() => { outlook(); ics() }, 4000)
    const i1 = setInterval(outlook, 15 * 60000), i2 = setInterval(ics, 30 * 60000)
    return () => { clearTimeout(t1); clearInterval(i1); clearInterval(i2) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // app de desktop: barra de título na cor do tema e atalho global
  useEffect(() => {
    const desk = window.kairotecDesktop; if (!desk) return
    document.documentElement.classList.add('desk')
    desk.onQuick(() => quick())
    desk.onCriarTexto?.(t => criarDeTexto(t, '⚡'))
    desk.onMidia?.(k => { const d = live.current; if (k === 'stop' || d.timer) { if (d.timer) { const m = storeApi.stopTimer(); toast(`⏹ Foco parado · ${m} min`) } return } const ult = d.tasks.filter(x => x.timeLog?.length && x.status !== 'done').sort((a, b) => b.timeLog![b.timeLog!.length - 1].end.localeCompare(a.timeLog![a.timeLog!.length - 1].end))[0]; if (ult) { storeApi.startTimer(ult.id); toast(`▶ Foco em ${ult.title}`) } else toast('Comece um foco numa tarefa primeiro') })
    desk.onGo?.(v => { if (v === 'kai-conversa') setKaiAberta(true); else setView(v) })
    desk.onMini?.(m => document.documentElement.classList.toggle('mini', m))
    desk.onPrint?.(url => {
      const quando = new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
      const n = upsertNote({ title: `Print ${quando}`, icon: '📸', folder: 'Prints', tags: ['print'], body: '', doc: [{ type: 'image', props: { url, caption: `Print de ${quando}`, previewWidth: 720 } }, { type: 'paragraph', content: [] }] })
      play('pop'); requestNote(n.id); setView('notas'); toast('📸 Print salvo como nota · escreva embaixo o que precisa')
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    const desk = window.kairotecDesktop; if (!desk) return
    requestAnimationFrame(() => { const cs = getComputedStyle(document.documentElement); desk.prefs({ bg: cs.getPropertyValue('--panel').trim(), fg: cs.getPropertyValue('--text').trim() }) })
  }, [data.settings.theme])
  // widgets da área de trabalho: o processo do PC abre/fecha as janelinhas conforme a tela Widgets
  const widgetsRef = useRef(data.settings.widgets); widgetsRef.current = data.settings.widgets
  useEffect(() => { void window.kairotecDesktop?.widgetsSync?.(data.settings.widgets ?? []) }, [data.settings.widgets])
  useEffect(() => {
    window.kairotecDesktop?.onWidgetOff?.(id => setSettings({ widgets: (widgetsRef.current ?? []).map(w => w.id === id ? { ...w, ativo: false } : w) }))
    window.kairotecDesktop?.onReciboLigar?.(() => setSettings({ widgets: ligarRecibo(widgetsRef.current ?? []) }))
    window.kairotecDesktop?.onWidgetPatch?.((id, p) => setSettings({ widgets: (widgetsRef.current ?? []).map(w => w.id === id ? { ...w, ...p } : w) }))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    const h = () => toast('Nova versão do Kairotec ✨', { label: 'Atualizar', run: () => location.reload() })
    window.kairotecDesktop?.onUpdateError?.(m => logErro('atualização do app', m))
    window.kairotecDesktop?.onUpdateReady(v => toast(`Kairotec ${v} pronto ✨`, { label: 'Reiniciar e atualizar', run: () => window.kairotecDesktop!.restart() }))
    window.addEventListener('kairotec:update', h); return () => window.removeEventListener('kairotec:update', h)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [compactFixo, setCompactFixo] = useState(() => { try { return localStorage.getItem('kairotec:compact') === '1' } catch { return false } })
  useEffect(() => { try { localStorage.setItem('kairotec:compact', compactFixo ? '1' : '0') } catch { /* ignore */ } }, [compactFixo])
  // janela estreita: o menu começa só com os ícones, para sobrar espaço para a tela; a escolha da janela grande não muda
  const [estreita, setEstreita] = useState(() => matchMedia('(max-width: 1099px)').matches), [abertoEstreito, setAbertoEstreito] = useState(false)
  useEffect(() => { const mq = matchMedia('(max-width: 1099px)'), h = () => { setEstreita(mq.matches); setAbertoEstreito(false) }; mq.addEventListener('change', h); return () => mq.removeEventListener('change', h) }, [])
  const compact = estreita ? !abertoEstreito : compactFixo
  const trocaMenu = () => estreita ? setAbertoEstreito(a => !a) : setCompactFixo(c => !c)
  const trocaMenuRef = useRef(trocaMenu); trocaMenuRef.current = trocaMenu
  const [projAberto, setProjAberto] = useState(() => { try { return localStorage.getItem('kairotec:projetos-menu') !== '0' } catch { return true } })
  useEffect(() => { try { localStorage.setItem('kairotec:projetos-menu', projAberto ? '1' : '0') } catch { /* ignore */ } }, [projAberto])
  // luz que segue o cursor nos cartões
  useEffect(() => {
    if (!matchMedia('(hover: hover)').matches) return // no toque não há cursor: só pesava a rolagem
    const h = (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest?.('.card, .action, .tcard, .hero') as HTMLElement | null
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`)
    }
    window.addEventListener('pointermove', h, { passive: true }); return () => window.removeEventListener('pointermove', h)
  }, [])
  useEffect(() => { try { localStorage.setItem('kairotec:view', view) } catch { /* ignore */ } }, [view])
  // Android: botão voltar fecha janelas → volta ao Início → só então minimiza
  const viewRef = useRef(view); viewRef.current = view
  // celular: quando o teclado abre, rola o campo para o meio da tela (não fica escondido atrás do teclado)
  useEffect(() => {
    if (!matchMedia('(max-width: 899px)').matches) return
    let t: ReturnType<typeof setTimeout>
    // só rola se o campo estiver mesmo escondido: rolar sempre fazia a tela pular a cada toque
    const mostra = (el: HTMLElement) => { const r = el.getBoundingClientRect(), alt = window.visualViewport?.height ?? innerHeight; if (r.top < 60 || r.bottom > alt - 12) el.scrollIntoView({ block: r.height > alt * .6 ? 'nearest' : 'center', behavior: 'smooth' }) }
    const foco = (e: FocusEvent) => { const el = e.target as HTMLElement; if (!el.matches?.('input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable="true"]')) return
      clearTimeout(t); t = setTimeout(() => mostra(el), 320) }
    const vv = window.visualViewport, rs = () => { const el = document.activeElement as HTMLElement | null; if (el && el !== document.body && el.matches?.('input, textarea, [contenteditable="true"]')) mostra(el) }
    document.addEventListener('focusin', foco); vv?.addEventListener('resize', rs)
    return () => { document.removeEventListener('focusin', foco); vv?.removeEventListener('resize', rs); clearTimeout(t) }
  }, [])
  useEffect(() => { document.documentElement.classList.toggle('menos-anim', !!data.settings.menosAnimacao) }, [data.settings.menosAnimacao])
  useEffect(() => { setVozAparelho(data.settings.vozAparelho) }, [data.settings.vozAparelho])
  useEffect(() => { document.documentElement.classList.toggle('cantos-retos', data.settings.cantos === 'retos') }, [data.settings.cantos])
  // fonte para dislexia: só baixa a fonte quando a opção é ligada
  useEffect(() => { const on = !!data.settings.fonteDislexia; if (on) void Promise.all([import('@fontsource/opendyslexic/400.css'), import('@fontsource/opendyslexic/700.css')]); document.documentElement.classList.toggle('dislexia', on) }, [data.settings.fonteDislexia])
  const larguraMenu = data.settings.larguraMenu ?? 240
  // histórico das telas: o voltar do Android volta para a tela anterior (não direto para o Início)
  const hist = useRef<string[]>([]), voltando = useRef(false)
  useEffect(() => { if (voltando.current) { voltando.current = false; return } const h = hist.current; if (h[h.length - 1] !== view) { h.push(view); if (h.length > 20) h.shift() } }, [view])
  useEffect(() => onBackButton(() => {
    if (document.querySelector('.kai-janela')) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return true } // fecha a conversa flutuante
    const ov = [...document.querySelectorAll<HTMLElement>('.mais-bg, .overlay, .sheet-bg, .pal-bg, .rc-bg')].pop()
    if (ov) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); ov.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); ov.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true }
    if (hist.current.length > 1) { hist.current.pop(); voltando.current = true; setView(hist.current[hist.current.length - 1] as typeof view); return true }
    if (viewRef.current !== 'inicio') { setView('inicio'); return true }
    return false
  }), [])
  // Android: avisa quando sai um APK novo
  useEffect(() => { const t = setTimeout(() => apkUpdateAvailable().then(ok => ok && toast('📱 Saiu um APK novo do Kairotec', { label: 'Baixar', run: () => window.open(APK_URL, '_blank') })), 8000); return () => clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!live.current.settings.onboarded) return // boas-vindas aberta: sem atalhos
      const c = combo(e), meus = live.current.settings.atalhos
      const typingA = ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName) || (e.target as HTMLElement).isContentEditable
      const bate = (a: AcaoAtalho) => { const k = atalhoDe(meus, a); return !!c && c === k && !(typingA && precisaForaDoTexto(k)) }
      if (bate('busca')) { e.preventDefault(); setPal(p => !p) }
      if (bate('menu')) { e.preventDefault(); trocaMenuRef.current() }
      if (bate('novoEvento')) { e.preventDefault(); quick({ kind: 'event' }) }
      if (bate('novaPagina')) { e.preventDefault(); setView('notas'); setTimeout(() => window.dispatchEvent(new Event('kairotec:new-page')), 300) }
      if (bate('kai')) { e.preventDefault(); setKaiAberta(true) }
      // modo apresentação: borra títulos, textos e nomes para compartilhar a tela em reunião
      if (bate('apresentacao')) { e.preventDefault(); const on = document.documentElement.classList.toggle('apresentacao'); toast(on ? '🙈 Modo apresentação: dados borrados (passe o mouse para ver). Ctrl+Shift+H desliga' : '👀 Modo apresentação desligado') }
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName) || (e.target as HTMLElement).isContentEditable
      if ((e.ctrlKey || e.metaKey) && !typing && (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')) {
        e.preventDefault()
        const redoKey = e.key.toLowerCase() === 'y' || e.shiftKey
        if (redoKey ? redo() : undo()) toast(redoKey ? 'Refeito ↷' : 'Desfeito ↶')
        else toast(redoKey ? 'Nada para refazer' : 'Nada para desfazer')
      }
      if (e.altKey && /^[0-9]$/.test(e.key)) { e.preventDefault(); setView((NAV.find(n => n.k === e.key) ?? NAV[0]).id) }
      const tag = (e.target as HTMLElement).tagName
      // trocar de aba pelo teclado: [ e ] (ou Ctrl+PageUp/PageDown)
      const step = (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === '[' || e.key === ']')) ? (e.key === ']' ? 1 : -1)
        : (e.ctrlKey && (e.key === 'PageDown' || e.key === 'PageUp')) ? (e.key === 'PageDown' ? 1 : -1) : 0
      if (step) { e.preventDefault(); setView(v => NAV[(NAV.findIndex(n => n.id === v) + step + NAV.length) % NAV.length].id) }
      if (bate('ajuda')) { e.preventDefault(); setKeys(k => !k) }
      if (bate('novaTarefa') && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) { e.preventDefault(); quick() }
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quick])
  const cur = NAV.find(n => n.id === view) ?? NAV[0]
  const Cur = cur.C
  const noMenu = cur.dentro ?? cur.id
  useEffect(() => { document.title = `${cur.l} · Kairotec` }, [cur.l])
  const overdue = data.tasks.filter(t => t.status !== 'done' && t.due && t.due < iso(new Date())).length
  const [more, setMore] = useState(false)
  const [keys, setKeys] = useState(false)
  useEffect(() => { setSoundOn(data.settings.sounds !== false) }, [data.settings.sounds])
  useEffect(() => { setTemaSom(data.settings.theme) }, [data.settings.theme])
  useEffect(() => { document.documentElement.classList.toggle('daltonico', !!data.settings.daltonico) }, [data.settings.daltonico])
  useEffect(() => { document.documentElement.classList.toggle('uma-mao', !!data.settings.umaMao) }, [data.settings.umaMao])
  useEffect(() => { setVibrar(data.settings.vibrar !== false) }, [data.settings.vibrar])
  const amigo = useMemo(() => amigoDoDia(new Date(), data.settings.aniversario), [data.settings.aniversario])
  // dias de uso (para as conquistas) + aviso quando destrava roupinha nova
  useEffect(() => {
    const t = iso(new Date()), dias = live.current.settings.diasDeUso ?? []
    if (!dias.includes(t)) replaceAll({ ...live.current, settings: { ...live.current.settings, diasDeUso: [...dias, t].slice(-400) } })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const gotIds = achievements(data).filter(a => a.got).map(a => a.id).join(',')
  const prevGot = useRef<string | null>(null)
  useEffect(() => {
    if (prevGot.current !== null && gotIds.length > prevGot.current.length) {
      const novo = achievements(live.current).filter(a => a.got && !prevGot.current!.split(',').includes(a.id))[0]
      if (novo) { play('fanfare'); setPartyIcon(novo.icon); setParty(p => p + 1); kaiDo('loop'); { const tm = temaDaRoupa(novo.outfit); toast(`🏆 Conquista: ${novo.title}! ${OUTFITS[novo.outfit]}${tm ? ` + tema ${tm.name}` : ''}`, tm ? { label: 'Usar o tema', run: () => setSettings({ theme: tm.id, kaiOutfit: DO_TEMA, temaAuto: undefined }) } : undefined) } }
    }
    prevGot.current = gotIds
  }, [gotIds]) // eslint-disable-line react-hooks/exhaustive-deps
  // lembretes da Kai: avisa na hora (tela + som + notificação) e marca como feito
  const fireReminder = useCallback((l: NonNullable<typeof data.lembretes>[number]) => {
    const d = live.current
    replaceAll({ ...d, lembretes: (d.lembretes ?? []).map(x => x.id === l.id ? { ...x, done: true } : x) })
    play('ding'); navigator.vibrate?.([40, 80, 40]); toast(l.texto, undefined, { titulo: 'Lembrete', icone: 'bell' })
    notify('🔔 Kai lembrando', l.texto, l.id, { lembrete: l.id })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useKaiReminders(data, fireReminder)
  useLembretesLugar(data, fireReminder)
  // botões das notificações: ✅ Feito / ⏰ Adiar 1h
  useEffect(() => {
    listenNotifActions()
    const h = (e: Event) => { const { action, data: x } = (e as CustomEvent<{ action: string; data: Record<string, string> }>).detail, d = live.current
      if (x.lembrete) {
        const l = (d.lembretes ?? []).find(y => y.id === x.lembrete); if (!l) return
        if (action === 'adiar') { replaceAll({ ...d, lembretes: (d.lembretes ?? []).map(y => y.id === l.id ? { ...y, done: false, at: new Date(Date.now() + 36e5).toISOString() } : y) }); toast('⏰ Adiado 1 hora') }
        else if (action === 'feito') { replaceAll({ ...d, lembretes: (d.lembretes ?? []).map(y => y.id === l.id ? { ...y, done: true } : y) }); toast('✅ Feito') }
      } else if (x.task) {
        if (action === 'feito') { replaceAll({ ...d, tasks: d.tasks.map(t => t.id === x.task ? { ...t, status: 'done', doneAt: iso(new Date()) } : t) }); toast('✅ Tarefa concluída') }
        else if (action === 'adiar') { const am = iso(addDays(new Date(), 1)); replaceAll({ ...d, tasks: d.tasks.map(t => t.id === x.task ? { ...t, due: am, adiamentos: (t.adiamentos ?? 0) + 1 } : t) }); toast('⏰ Passou para amanhã') }
      }
    }
    window.addEventListener('kairotec:notif', h); return () => window.removeEventListener('kairotec:notif', h)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { updateWidget(data); void lugaresParaAndroid(data) }, [data])
  // o Android já avisou (app fechado) de um lembrete por lugar: marca como feito sem avisar de novo
  useEffect(() => {
    const ver = () => lugaresJaAvisados().then(ids => { if (!ids.length) return; const d = live.current; replaceAll({ ...d, lembretes: (d.lembretes ?? []).map(x => ids.includes(x.id) ? { ...x, done: true } : x) }) })
    ver(); const v = () => { if (!document.hidden) ver() }
    document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // a Kai comemora cada tarefa concluída 🎉
  const doneCount = data.tasks.filter(t => t.status === 'done').length
  const prevDone = useRef(doneCount)
  useEffect(() => { if (doneCount > prevDone.current) kaiDo('cheer'); prevDone.current = doneCount }, [doneCount])
  useEffect(() => { const t = setTimeout(() => Object.values(carregar).forEach(f => f().catch(() => {})), 1200); return () => clearTimeout(t) }, [])
  mostrarFeriadosAlemanha(!!data.settings.feriadosDE)
  // densidade e tamanho do texto (Ajustes → Tema)
  useEffect(() => { document.documentElement.classList.toggle('densa', data.settings.densidade === 'compacta') }, [data.settings.densidade])
  useEffect(() => { window.kairotecDesktop?.zoom?.((data.settings.zoomPc ?? 100) / 100) }, [data.settings.zoomPc])
  // acessórios que você desligou ou pôs antes do nível (tela da Kai)
  const itensOff = (data.settings.kaiItensOff ?? []).join(' '), itensOn = (data.settings.kaiItensOn ?? []).join(' ')
  useEffect(() => { document.documentElement.dataset.kaiItensOff = itensOff; document.documentElement.dataset.kaiItensOn = itensOn }, [itensOff, itensOn])
  // roupinha da estação (Natal, Ano-Novo, Halloween…) quando você não escolheu outra
  useEffect(() => { const o = data.settings.kaiOutfit; document.documentElement.dataset.kaiOutfit = !o ? season() ?? '' : o; document.documentElement.dataset.kaiOutfitAuto = !o ? '1' : ''; document.documentElement.dataset.season = season() ?? '' }, [data.settings.kaiOutfit])
  // relatório mensal automático: primeiro acesso do mês → página do mês anterior
  useEffect(() => {
    const t = setTimeout(() => {
      const d = live.current, key = prevMonthKey()
      if (!d.settings.onboarded || d.settings.ultimoRelatorioMes === key) return
      const r = monthlyReport(d, key), now = new Date().toISOString()
      const notes = r.empty ? d.notes : [...d.notes, { id: 'mr' + key, title: r.title, icon: '📈', folder: 'Relatórios', body: r.body, tags: ['relatorio'], updatedAt: now }]
      replaceAll({ ...d, notes, settings: { ...d.settings, ultimoRelatorioMes: key } })
      if (!r.empty) { play('chime'); toast(`📈 ${r.title} pronto em Notas → Relatórios`, { label: 'Baixar PDF', run: () => import('./lib/printreport').then(m => m.printMonthReport(live.current, key)) }) }
    }, 6000)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useTarefasDeFundo(data, live)
  // festa: concluiu tudo o que vencia hoje → confete
  const [party, setParty] = useState(0)
  const isMob = useIsMobile()
  // texto solto vira tarefa (ditado do widget, janelinha rápida do PC)
  const criarDeTexto = (t: string, ic = '✅') => {
    const d = live.current, p = parseQuick(t.slice(0, 200), d.projects)
    upsertTask({ title: (p.title || t).slice(0, 140), due: p.date, start: p.date, priority: p.priority ?? 'media', projectId: p.projectId, status: 'todo', tags: p.tags })
    play('pop'); toast(`${ic} Virou tarefa: ${(p.title || t).slice(0, 60)}`)
  }
  // botão 🎤 do widget: fala e vira tarefa, sem precisar escrever
  const ditarTarefa = () => {
    let feito = false
    listen(t => { if (feito || !t.trim()) return; feito = true; criarDeTexto(t) },
      err => { if (err && err !== 'permissao') toast('🎤 Não consegui ouvir. Tente de novo pelo widget.') })
  }
  const [leque, setLeque] = useState(false)
  useEffect(() => seguirFonteDoCelular(), [])
  useEffect(() => { window.kairotecDesktop?.teclasMidia?.(!!data.settings.teclasMidia) }, [data.settings.teclasMidia])
  const [partyIcon, setPartyIcon] = useState<string>()
  useEffect(() => { setSomConcluir(itemEmUso(data, 'som')?.id.slice(4)) }, [data.settings.lojaUso?.som]) // eslint-disable-line react-hooks/exhaustive-deps
  // meta do mês batida (com pelo menos 5 entregas): festa uma vez por mês
  const metaMes = data.settings.metaPrazo ? metaDoMes(data, data.settings.metaPrazo) : null
  useEffect(() => { const mes = iso(new Date()).slice(0, 7)
    if (metaMes?.bateu && metaMes.total >= 5 && data.settings.metaFesta !== mes) { setSettings({ metaFesta: mes }); setPartyIcon('🎯'); setParty(p => p + 1); play('fanfare'); toast(`🎯 Meta do mês batida: ${metaMes.pct}% no prazo! A Kai está dançando 💃`); kaiDo('dance') }
  }, [metaMes?.bateu, metaMes?.total]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = iso(new Date()), a = data.settings.aniversario
    if (a && t.slice(5) === a && data.settings.aniversarioFesta !== t) { setSettings({ aniversarioFesta: t }); setTimeout(() => { setPartyIcon('🎂'); setParty(p => p + 1); play('fanfare'); toast(`🎂 Feliz aniversário${data.settings.userName ? ', ' + data.settings.userName : ''}! A Kai preparou uma festa 🎉`) }, 1500) }
  }, [data.settings.aniversario]) // eslint-disable-line react-hooks/exhaustive-deps
  const todayKey = iso(new Date())
  const dueToday = data.tasks.filter(x => x.due === todayKey), allDone = dueToday.length > 0 && dueToday.every(x => x.status === 'done')
  const wasDone = useRef(allDone)
  useEffect(() => { if (allDone && !wasDone.current) { setParty(p => p + 1); play('fanfare'); toast('Tudo de hoje feito! A Kai está orgulhosa 🎉'); navigator.vibrate?.([30, 60, 30]) } wasDone.current = allDone }, [allDone]) // eslint-disable-line react-hooks/exhaustive-deps
  // humor da Kai conforme o seu dia (PC e celular)
  const kaiMood = (() => {
    const h = new Date().getHours(), t = iso(new Date())
    const hoje = data.tasks.filter(x => x.due === t), feitas = hoje.filter(x => x.status === 'done')
    if (h >= 22 || h < 6) return { mood: 'sleep' as const, tip: 'zzz… hora de descansar 🌙' }
    if (data.settings.aniversario && t.slice(5) === data.settings.aniversario) return { mood: 'love' as const, tip: `Feliz aniversário${data.settings.userName ? ', ' + data.settings.userName : ''}! 🎂🎉` }
    if (hoje.length && feitas.length === hoje.length) return { mood: 'happy' as const, tip: 'Tudo de hoje feito! 🎉' }
    if (overdue >= 6) return { mood: 'brava' as const, tip: `${overdue} entregas atrasadas! 😤 bora resolver juntas?` }
    if (overdue >= 3) return { mood: 'sad' as const, tip: `${overdue} entregas atrasadas… bora resolver juntas? 🥺` }
    if (h >= 19) return { mood: 'sonolenta' as const, tip: 'Fim do dia… 🥱 que tal fechar por hoje?' }
    const fer = feriadoBrasil(t)
    if (fer) return { mood: 'happy' as const, tip: `Hoje é ${fer} 🎉` }
    if (overdue) return { mood: 'wow' as const, tip: `${overdue} ${overdue === 1 ? 'entrega atrasada' : 'entregas atrasadas'} 👀` }
    if (new Date().getDay() === 5) return { mood: 'happy' as const, tip: 'Sextou! 🎉 toque para conversar' }
    const amanha = new Date(); amanha.setDate(amanha.getDate() + 1)
    if (amanha.getDate() === 1) return { mood: 'idle' as const, tip: 'Último dia do mês: hora do fechamento 📅' }
    return { mood: 'idle' as const, tip: 'toque ou arraste 💬' }
  })()
  // um só botão de criar, que entende a tela: página em Notas, evento no Calendário, tarefa no resto
  const create = () => view === 'notas' ? window.dispatchEvent(new Event('kairotec:new-page')) : quick({ kind: view === 'calendario' ? 'event' : 'task' })
  // abertura animada (PC e celular), uma vez por abertura do app
  const [splash, setSplash] = useState(() => { try { return !sessionStorage.getItem('kairotec:splash') && !matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } })
  useEffect(() => { if (!splash) return; try { sessionStorage.setItem('kairotec:splash', '1') } catch { /* ignore */ } const t = setTimeout(() => setSplash(false), 1250); return () => clearTimeout(t) }, [splash])
  // celular: deslizar para os lados troca entre as 4 abas principais (menos em Entregas, onde o gesto passa as colunas)
  const rolaDeLado = (el: HTMLElement | null) => { for (; el && !el.classList.contains('main'); el = el.parentElement) if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true; return false }
  const touch = useRef<{ x: number; y: number; t: number; ok: boolean } | null>(null)
  const onTouchStart = (e: React.TouchEvent) => {
    const el = e.target as HTMLElement, p = e.touches[0]
    const ok = view !== 'entregas' && e.touches.length === 1 && !rolaDeLado(el) && !el.closest('input, textarea, select, [contenteditable="true"], .tcard, .bn-wrap, .noswipe, .mcal, .xl, .wk, .modal, .sheet') && p.clientX > 24 && p.clientX < innerWidth - 24
    touch.current = { x: p.clientX, y: p.clientY, t: Date.now(), ok }
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    const s0 = touch.current; touch.current = null
    if (!s0?.ok) return
    const p = e.changedTouches[0], dx = p.clientX - s0.x, dy = p.clientY - s0.y
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * .6 || Date.now() - s0.t > 600) return
    const main = NAV.slice(0, 4), i = main.findIndex(n => n.id === view)
    if (i < 0) return
    const j = i + (dx < 0 ? 1 : -1)
    if (j >= 0 && j < main.length) { setView(main[j].id); navigator.vibrate?.(8) }
  }
  const order = NAV.findIndex(n => n.id === view)
  const prev = useRef(order)
  const dir = order >= prev.current ? 1 : -1
  useEffect(() => { prev.current = order }, [order])
  const hello = (() => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite' })()

  return <MotionConfig reducedMotion={data.settings.menosAnimacao ? 'always' : 'user'}><div className={`app ${compact ? 'compact' : ''}`} style={{ '--side-w': `${larguraMenu}px` } as React.CSSProperties}>
    {!locked && <Evening />}
    <AnimatePresence>{locked && data.settings.pinHash && <Lock hash={data.settings.pinHash} onOpen={() => setLocked(false)} onForget={() => { setSettings({ pinHash: undefined }); setLocked(false) }} />}</AnimatePresence>
    <AnimatePresence>{splash && <motion.div className="splash" exit={{ opacity: 0, transition: { duration: .35 } }} onClick={() => setSplash(false)}>
      <motion.div initial={{ scale: .6, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}><Logo size={96} /></motion.div>
      <motion.b initial={{ opacity: 0, y: 12, letterSpacing: '.2em' }} animate={{ opacity: 1, y: 0, letterSpacing: '-.03em' }} transition={{ delay: .25, duration: .6, ease: [.2, .8, .2, 1] }}>kairotec<span>.</span></motion.b>
      <motion.small initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .55 }}>{hello}{data.settings.userName ? `, ${data.settings.userName.split(' ')[0]}` : ''}</motion.small>
    </motion.div>}</AnimatePresence>
    {window.kairotecDesktop && <div className="titlebar"><span>kairotec<i>.</i></span>
      <button className="tb-busca" onClick={() => setPal(true)} title="Buscar e comandos"><Icon n="search" s={13} /> Buscar tarefas, notas, comandos…<kbd>Ctrl K</kbd></button></div>}
    <header className="topbar">
      <Logo size={40} />
      <div className="t"><b>kairotec<span style={{ color: 'var(--accent)' }}>.</span></b><span>{hello}{data.settings.userName ? `, ${data.settings.userName.split(' ')[0]}` : ''}</span></div>
      {view !== 'assistente' && !kaiAberta ? <KaiBuddy size={46} chegaVoando mood={kaiMood.mood} level={data.settings.kaiXp ?? 0} label="Falar com a Kai" onTap={() => setKaiAberta(true)} /> : <span style={{ width: 46 }} />}
      <motion.button whileTap={{ scale: .88 }} className={`tb-me ${more ? 'on' : ''}`} aria-label="Mais" onClick={() => setMore(m => !m)}>
        {(data.settings.userName || 'K').trim()[0].toUpperCase()}</motion.button>
    </header>
    {!isMob && view !== 'assistente' && !kaiAberta && <div className={`kai-float ${itemEmUso(data, 'aura') ? 'aura-' + itemEmUso(data, 'aura')!.id.slice(5) : ''}`}><span className="kai-canto">{(() => { const h = new Date().getHours(), dia = new Date().getDay(); const cena = h >= 22 || h < 6 ? ['🌙', 'noite', 'Kai dormindo'] : h >= 6 && h < 10 && dia % 6 ? ['☕', 'cafe', 'Kai tomando café'] : dia === 5 && h >= 15 ? ['🎉', 'sexta', 'Sextou!'] : null
        return cena && !data.settings.menosAnimacao ? <span className={`kai-cena kai-cena-${cena[1]}`} title={cena[2]} aria-hidden>{cena[0]}</span> : null })()}{reacao && <span className="kai-clima" title={reacao.frase} aria-label={reacao.frase}>{reacao.icone}</span>}{itemEmUso(data, 'pet') && <span className="kai-pet" aria-hidden>{itemEmUso(data, 'pet')!.icone}</span>}{amigo && <span className="kai-amigo" title={`${amigo.nome} veio visitar a Kai`} aria-hidden>{amigo.icone}</span>}<KaiBuddy size={50} chegaVoando mood={kaiMood.mood} level={data.settings.kaiXp ?? 0} label="Falar com a Kai (Ctrl+Alt+J no PC)" onTap={() => setKaiAberta(true)} /></span><span className="kai-tip"><span><b>Kai</b> · {kaiMood.tip}</span><SyncDica /></span></div>}
    <AnimatePresence>{view !== 'assistente' && kaiAberta && <motion.div key="kai-janela" className="kai-janela" role="dialog" aria-label="Conversa com a Kai"
      initial={{ opacity: 0, scale: .6, y: 40 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .6, y: 40 }} transition={{ type: 'spring', stiffness: 320, damping: 26 }}>
      <KaiChat compacto onFechar={() => setKaiAberta(false)} onExpandir={() => { setKaiAberta(false); setView('assistente') }} />
    </motion.div>}</AnimatePresence>
    <ImportSheet />
    <SelecaoKai />
    <Meeting />
    {itemEmUso(data, 'fundo') ? <FundoAnimado tipo={itemEmUso(data, 'fundo')!.id.slice(6)} /> : data.settings.fundoTema && fundoDoTema(data.settings.theme) ? <FundoAnimado tipo={fundoDoTema(data.settings.theme)!} /> : null}
    <Respirar />
    <RevisaoGuiada />
    <Ocorrencia />
    <Estudar />
    <Destaque />
    <Pessoas irNotas={() => setView('notas')} />
    {data.settings.focoProjeto && data.settings.focoProjeto.ate > new Date().toISOString() && <div className="convidado-faixa foco-faixa" role="status"><Ic n="target" /> Foco em {data.projects.find(p => p.id === data.settings.focoProjeto!.id)?.name ?? 'um projeto'} até {new Date(data.settings.focoProjeto.ate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · <button className="link" onClick={() => setSettings({ focoProjeto: undefined })}>sair do foco</button></div>}
    {CONVIDADO && <div className="convidado-faixa" role="status"><Ic n="eye" /> Modo convidado: estes são dados de exemplo, os seus estão escondidos e nada aqui é salvo · <a href={location.pathname}>Sair</a></div>}
    <AnimatePresence>{party > 0 && <Confetti key={party} icon={partyIcon ?? itemEmUso(data, 'festa')?.icone} done={() => { setParty(0); setPartyIcon(undefined) }} />}</AnimatePresence>
    <AnimatePresence>{more && <motion.div className="sheet-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMore(false)}>
      <motion.div className="sheet" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}
        drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: .5 }} onDragEnd={(_, i) => i.offset.y > 80 && setMore(false)} onClick={e => e.stopPropagation()}>
        <div className="sheet-grab" />
        <div className="sheet-grid">{MORE.map((m, i) => <motion.button key={m.id} className="sheet-it" aria-label={m.l}
          initial={{ opacity: 0, y: 18, scale: .94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ ...spring, delay: .05 + i * .05 }} whileTap={{ scale: .95 }}
          onClick={() => { setView(m.id); setMore(false) }}>
          <span className="sheet-ic" style={{ background: m.bg }}><Icon n={m.icon} /></span><b>{m.l}</b><small>{m.d}</small></motion.button>)}</div>
      </motion.div></motion.div>}</AnimatePresence>
    <PullRefresh />
    <Novidades pode={!!data.settings.onboarded && !!data.settings.tourKai && !locked} />
    <Tour open={!!data.settings.onboarded && !data.settings.tourKai} onDone={() => replaceAll({ ...live.current, settings: { ...live.current.settings, tourKai: true } })} />
    <Modal open={keys} onClose={() => setKeys(false)} title="⌨️ Atalhos de teclado">
      <div className="keys">{[
        ...ACOES_ATALHO.map(a => [mostrar(atalhoDe(data.settings.atalhos, a.id)), a.nome]),
        ['Alt 1…0', 'Ir direto para uma aba'], ['[  ]', 'Aba anterior / próxima'], ['Ctrl Z / Ctrl Y', 'Desfazer / refazer'],
        ['Esc', 'Fechar janela'], ['← → (no cartão)', 'Mudar a coluna da tarefa'], ['Espaço (no cartão)', 'Concluir'], ['Enter (no cartão)', 'Abrir'],
        ['/ (nas notas)', 'Inserir bloco'], ['Ctrl Alt K', 'Criação rápida (app de PC, de qualquer lugar)'],
      ].map(([k, l]) => <div key={k + l} className="key-row"><kbd>{k}</kbd><span>{l}</span></div>)}</div>
      <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>Troque os atalhos em Ajustes → Ajuda e app → Atalhos.</p>
    </Modal>
    {!compact && <div className="side-puxa" role="separator" aria-orientation="vertical" aria-label="Largura do menu" style={{ left: larguraMenu }} onDoubleClick={() => setSettings({ larguraMenu: undefined })}
      onPointerDown={e => { e.preventDefault(); const el = e.currentTarget; el.classList.add('ativo'); const mv = (ev: PointerEvent) => { const w = Math.round(Math.min(380, Math.max(190, ev.clientX))); document.querySelector<HTMLElement>('.app')?.style.setProperty('--side-w', `${w}px`); el.style.left = `${w}px` }
        const up = (ev: PointerEvent) => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); el.classList.remove('ativo'); setSettings({ larguraMenu: Math.round(Math.min(380, Math.max(190, ev.clientX))) }) }
        addEventListener('pointermove', mv); addEventListener('pointerup', up) }} title="Arraste para mudar a largura (duplo clique volta ao normal)" />}
    <nav className="side">
      <div className="side-top">
        <button className="nav search" onClick={() => setPal(true)}><span className="ico"><Icon n="search" /></span><span className="lbl">Buscar</span><kbd>Ctrl K</kbd></button>
        <motion.button whileTap={{ scale: .88, rotate: 90 }} className="brand-new" onClick={create} title={`${view === 'notas' ? 'Nova página' : view === 'calendario' ? 'Novo evento' : 'Nova tarefa'} (N)`} aria-label="Criar"><Icon n="plus" s={18} /></motion.button>
      </div>
      {NAV.filter(n => !n.dentro).map((n, i) => <Fragment key={n.id}>{i === 2 && <motion.button className="nav-plus" whileTap={{ scale: .88, rotate: 90 }} aria-label="Criar" aria-haspopup="menu" onClick={() => isMob ? setLeque(true) : create()}><Icon n="plus" s={24} /></motion.button>}{i === 4 && <div className="side-sec">Ferramentas</div>}<motion.button whileTap={{ scale: .94 }} key={n.id} className={`nav ${noMenu === n.id ? 'on' : ''} ${n.mob ? '' : 'more'}`} onClick={() => setView(n.id)} aria-label={n.l}>
        {noMenu === n.id && <motion.div layoutId="navpill" className="nav-pill" transition={spring} />}
        <span className="ico">{data.settings.iconesAlegres ? <span className="ico-emoji" aria-hidden>{EMOJI_TELA[n.id]}</span> : <Icon n={n.i} s={18} />}</span><span className="lbl">{n.l}</span>
        {n.id === 'entregas' && overdue > 0 ? <span className="chip" style={{ color: 'var(--bad)' }}>{overdue}</span> : n.k ? <kbd>Alt {n.k}</kbd> : null}
      </motion.button></Fragment>)}
      {data.projects.length > 0 && <button className="side-sec side-sec-btn" onClick={() => setProjAberto(a => !a)} aria-expanded={projAberto} title={projAberto ? 'Recolher projetos' : 'Mostrar projetos'}>
        <span className={`seta ${projAberto ? 'aberta' : ''}`}>▸</span>Projetos<span className="qtd">{data.projects.filter(p => !p.arquivado).length}</span></button>}
      {projAberto && <div className="side-projs">{data.projects.filter(p => !p.arquivado).map(p => <div key={p.id} className="nav proj">{p.icone ? <span className="proj-ico">{p.icone}</span> : <span className="dot" style={{ background: p.color }} />}<span>{p.name}</span><kbd>{data.tasks.filter(t => t.projectId === p.id && t.status !== 'done').length}</kbd></div>)}</div>}
      <button className="nav side-recolher" onClick={trocaMenu} title={compact ? 'Abrir o menu (Ctrl B)' : 'Recolher o menu (Ctrl B)'} aria-label={compact ? 'Abrir o menu' : 'Recolher menu'}>
        <span className="ico">{compact ? '»' : '«'}</span><span className="lbl">Recolher menu</span></button>
      <SyncRodape />
    </nav>
    <main className="main" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={data.settings.fontePorTela?.[view] ? { zoom: data.settings.fontePorTela[view] / 100 } as React.CSSProperties : undefined}>{!isMob && <Abas view={view} setView={setView} nomes={NOMES_TELA} />}<AnimatePresence mode="wait" custom={dir}><motion.div key={view} custom={dir} variants={isMob ? SURGE : SLIDE} initial="in" animate="on" exit="out" transition={isMob ? { type: 'tween', ease: [0.22, 1, 0.36, 1], duration: .16 } : { type: 'spring', stiffness: 420, damping: 36 }} style={{ height: view === 'notas' ? '100%' : undefined }}><Suspense fallback={<div className="tela-carregando" aria-busy="true" />}><Cur /></Suspense></motion.div></AnimatePresence></main>
    <FocusTimer />
    <Palette open={pal} close={() => setPal(false)} go={setView} nav={NAV} />
    <AnimatePresence>{!data.settings.onboarded && <Onboarding key="ob" />}</AnimatePresence>
    <Toasts isMob={isMob} />
    <SeloOffline />
    <MenuTarefa />
    <Receipt open={reciboAberto} close={() => setReciboAberto(false)} />
    <Minijogo />
    <CartaDoDia />
    <MenuContexto />
    <Ajuda />
      <LequeCriar aberto={leque} fechar={() => setLeque(false)} irNotas={() => setView('notas')} />
    <ConflitosSync />
  </div></MotionConfig>
}

/** Celular: a tela nova só aparece, sem escorregar. */
const SURGE = { in: { opacity: 0 }, on: { opacity: 1 }, out: { opacity: 0, transition: { duration: .08 } } }
const SLIDE = {
  in: (d: number) => ({ opacity: 0, x: d * 28 }),
  on: { opacity: 1, x: 0 },
  out: (d: number) => ({ opacity: 0, x: d * -20, transition: { duration: .14, ease: 'easeIn' as const } }),
}
const MORE = [
  { id: 'bemestar', l: 'Bem-estar', d: 'Humor e hábitos 🔥', icon: 'heart', bg: 'linear-gradient(135deg, #ffb3c7, #f06a8a)' },
  { id: 'ideias', l: 'Ideias', d: 'Fale e a Kai organiza', icon: 'bulb', bg: 'linear-gradient(135deg, #ffe08a, #f5a623)' },
  { id: 'assistente', l: 'Kai', d: 'Conversa e rotinas', icon: 'spark', bg: 'linear-gradient(135deg, #c9a7ff, #8a5cf6)' },
  { id: 'insights', l: 'Insights', d: 'Seu BI pessoal', icon: 'chart', bg: 'linear-gradient(135deg, #8fb8ff, #4f7fe8)' },
  { id: 'ajustes', l: 'Ajustes', d: 'Aparência, conexões, dados', icon: 'gear', bg: 'linear-gradient(135deg, #b9b2ad, #7d726c)' },
] as const

export default function App() {
  return <MotionConfig reducedMotion="user"><StoreProvider><EditorsProvider><Shell /></EditorsProvider></StoreProvider></MotionConfig>
}
