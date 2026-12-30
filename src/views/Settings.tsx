import { iso } from '../lib/date'
import { hashPin } from '../lib/pin'
import { corEtiqueta } from '../lib/tarefasExtra'
import { ACOES_ATALHO, atalhoDe, combo, mostrar, quemUsa, type AcaoAtalho } from '../lib/atalhos'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { listBackups, makeBackup, type Backup } from '../lib/backup'
import { clearData } from '../lib/persist'
import { TEMA_PADRAO, mix, contraste, temaParaLink } from '../lib/tema'
import { WEB_URL } from '../lib/sharelist'
import { tempoDeAbertura } from '../lib/abertura'
import { temposDasTelas } from '../lib/desempenho'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore, useAcoes, useSyncState } from '../lib/store'
import { Page, Btn, Icon, Seg, Modal, useIsMobile } from '../components/ui'
import { fsSupported, pickCloud, pickExcel, readCloud, forget, download, syncAll, regrant } from '../lib/sync'
import { buildWorkbook } from '../lib/excel'
import { Connections } from '../components/Connections'
import { KaiFace } from '../components/Kai'
import { play, setSoundOn } from '../lib/sound'
import { parseIcs, icsKey } from '../lib/ics'
import { connectSync, disconnectSync, mergeData, syncConnected, hasSyncPass, setSyncPass, senhaSync, decryptText } from '../lib/cloudsync'
import type { Data } from '../lib/types'
import { confirmar, perguntar, avisar } from '../components/Dialogo'
import { lerErros, limparErros, relatorio } from '../lib/diag'
import { TEMAS_ROUPA } from '../lib/temasRoupa'
import { sorteiaTema, trocaFavorito } from '../lib/surpresa'

import { solDoDia, LUGAR_PADRAO } from '../lib/sol'
import { noAndroid } from '../lib/widgetsCelular'
import { pastaBackupDisponivel, escolherPastaBackup, pastaBackupAtual, esquecerPastaBackup } from '../lib/pastaBackup'
import { THEMES, LIGHT } from '../lib/temas'
import { Ic } from '../components/Ic'
import { comIcones, semEmoji } from '../lib/comIcones'
/** Pastas do seletor de temas. */
const PASTAS_TEMA: { id: string; nome: string; temas: string[] }[] = [
  { id: 'roupas', nome: '👗 Roupas da Kai', temas: TEMAS_ROUPA.filter(t => !t.fantasia && !t.mistico).map(t => t.id) },
  { id: 'fantasias', nome: '🎭 Fantasias da Kai', temas: TEMAS_ROUPA.filter(t => t.fantasia).map(t => t.id) },
  { id: 'misticos', nome: '🔮 Místicos', temas: [...TEMAS_ROUPA.filter(t => t.mistico).map(t => t.id), 'bruxinha', 'gotico', 'abobora'] },
  { id: 'classicos', nome: '🌙 Clássicos', temas: ['kai', 'cafe', 'vinho', 'oliva', 'noite', 'grafite', 'creme', 'papel'] },
  { id: 'escuros', nome: '🌌 Escuros', temas: ['meianoite', 'aurora', 'galaxia', 'neon', 'oceano', 'floresta', 'petroleo', 'cereja', 'ambar', 'vulcao', 'uva', 'chocolate'] },
  { id: 'claros', nome: '🌸 Claros', temas: ['morango', 'nuvem', 'jardim', 'lavanda', 'menta', 'sakura', 'pessego', 'limao', 'ceu', 'areia', 'algodao', 'coral', 'matcha'] },
  { id: 'acess', nome: '♿ Acessibilidade', temas: ['contraste'] },
]

/** "Algodão-doce 🍭" → "Algodão-doce" (o emoji vai na prévia, para o nome caber numa linha). */
const nomeTema = (n: string) => n.replace(/\s+[^\p{L}\p{N}\s]+$/u, '')
/** Uma pasta do seletor: os temas (cada um com a Kai desenhada) só entram na tela quando a pasta abre. */
function PastaTema({ aberta, titulo, children }: { aberta: boolean; titulo: ReactNode; children: ReactNode }) {
  const [abriu, setAbriu] = useState(aberta)
  return <details className="pasta-tema" open={aberta} onToggle={e => { if (e.currentTarget.open) setAbriu(true) }}><summary>{titulo}</summary>{(abriu || aberta) && children}</details>
}

/** Um tema do seletor, com o coração para marcar como favorito. */
function TemaItem({ id }: { id: string }) {
  const { data: { settings: s }, setSettings } = useStore(), t = THEMES.find(x => x.id === id)!, fav = !!s.temasFav?.includes(id)
  return <div className="tsw-w"><button className={`tsw ${s.theme === t.id ? 'on' : ''}`} onClick={() => setSettings({ theme: t.id, temaAuto: undefined })}>
          <div className="pv" style={{ background: t.c[0] }}><div style={{ background: t.c[1] }} /><div style={{ padding: 8, display: 'grid', gap: 5, alignContent: 'start' }}><i style={{ height: 6, width: '60%', borderRadius: 4, background: t.c[2] }} /><i style={{ height: 6, width: '80%', borderRadius: 4, background: t.c[1] }} /><i style={{ height: 6, width: '40%', borderRadius: 4, background: t.c[1] }} /></div><span className="pv-e" aria-hidden>{t.name.slice(nomeTema(t.name).length).trim()}</span></div>
          <span className="tsw-n" data-theme={t.id}><KaiFace size={26} form={t.id} pura /><b>{nomeTema(t.name)}</b></span></button>
    <button className={`tsw-fav ${fav ? 'on' : ''}`} aria-pressed={fav} aria-label={`${nomeTema(t.name)}: favorito`} title={fav ? 'Tirar dos favoritos' : 'Marcar como favorito'} onClick={() => { setSettings({ temasFav: trocaFavorito(s.temasFav, id) }); play('pop') }}><Ic n="heart" /></button></div>
}

/** Busca nos Ajustes: onde fica cada opção e o que muda se ligar. */
const BUSCA_AJ: [string, string, string][] = [
  ['voce', 'Seu nome', 'nome usuário saudação'], ['voce', 'Seu aniversário', 'aniversário festa kai'], ['voce', 'Semana começa', 'segunda domingo calendário'],
  ['voce', 'Sons fofinhos', 'som barulho silêncio áudio'], ['voce', 'PIN para abrir', 'senha pin bloqueio digital segurança'], ['voce', 'Travar sozinho sem uso', 'bloqueio automático tempo'],
  ['tema', 'Aparência', 'cor cores visual aparência escuro claro'], ['tema', 'Tema surpresa', 'sortear tema aleatório todo dia mudar sozinho'], ['tema', 'Favoritos', 'temas favoritos coração'], ['tema', 'Monte seu tema', 'meu tema personalizar cores'], ['tema', 'Trocar sozinho pelo horário', 'tema automático noite dia sistema'],
  ['avisos', 'Não perturbe durante reuniões', 'silêncio reunião lembrete'], ['tema', 'Cores para daltonismo', 'daltônico acessibilidade cores'], ['tema', 'Modo uma mão no celular', 'celular polegar'],
  ['tema', 'Vibrar de leve', 'vibração celular'], ['tema', 'Fundo animado do tema', 'estrelas folhas neve animação'], ['tema', 'Ícones coloridos no menu', 'emoji ícones'],
  ['voce', 'Kai reage ao clima do dia', 'clima tempo chuva previsão'], ['voce', 'Diário da Kai', 'diário página mês'], ['tema', 'Menos animação', 'leve pc fraco movimento animação'],
  ['tema', 'Fonte para dislexia', 'dislexia fonte leitura acessibilidade'], ['tema', 'Cantos', 'cantos retos bordas arredondado'], ['avisos', 'Pomodoro', 'foco tempo pausa ciclos'], ['avisos', 'Fim de expediente', 'descanso trabalho horário'],
  ['ajuda', 'Atalhos', 'teclas teclado ctrl'], ['ajuda', 'Diagnóstico', 'erros problemas relatório'], ['ajuda', 'Instalar como app', 'instalar edge chrome atalho'],
  ['conexoes', 'Conexões e calendário', 'outlook google agenda ics assinar'], ['sync', 'Sincronizar e nuvem', 'sincronizar gist celular senha nuvem'],
  ['sync', 'OneDrive e Excel', 'onedrive excel planilha json arquivo salvar automaticamente power bi'], ['dados', 'Backup automático', 'backup gist diário'],
  ['projetos', 'Projetos', 'projeto cor arquivar'], ['avisos', 'Lembretes', 'lembrete notificação aviso'], ['avisos', 'Lugares', 'lugar chegar empresa localização'], ['conexoes', 'Feriados e horário da Alemanha', 'feriados alemanha'], ['conexoes', 'Importar um arquivo de calendário', 'ics importar outlook'], ['avisos', 'Aviso para outro serviço (webhook)', 'webhook zapier n8n teams'],
  ['dados', 'Dados', 'exportar backup importar restaurar apagar começar do zero obsidian todoist'], ['dados', 'Restaurar só uma parte', 'restaurar parte notas tarefas agenda backup'],
  ['dados', 'Modo convidado', 'convidado mostrar alguém exemplo'], ['dados', 'Liberar espaço', 'espaço memória limpar'],
]
const semAcento = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Seção recolhível no estilo dos ajustes do celular: só abre o que você quer ver. */
function Sec({ id, icon, title, sub, open, setOpen, pane, children }: { id: string; icon: ReactNode; title: string; sub?: ReactNode; open: string | null; setOpen: (v: string | null) => void; pane?: HTMLElement | null; children: ReactNode }) {
  const on = open === id
  // no PC: abas — a lista à esquerda e a seção aberta à direita
  if (pane) return <div className={`sec aba ${on ? 'on' : ''}`}>
    <button className="sec-h" onClick={() => setOpen(id)} aria-selected={on} role="tab">
      <span className="sec-i">{comIcones(icon)}</span><span className="sec-t"><b>{title}</b>{sub && <small>{comIcones(sub)}</small>}</span></button>
    {on && createPortal(<div className="sec-in" role="tabpanel"><h2 className="aj-tit">{comIcones(icon)} {title}</h2>{children}</div>, pane)}
  </div>
  return <div className={`sec ${on ? 'on' : ''}`}>
    <button className="sec-h" onClick={() => setOpen(on ? null : id)} aria-expanded={on}>
      <span className="sec-i">{comIcones(icon)}</span><span className="sec-t"><b>{title}</b>{sub && <small>{comIcones(sub)}</small>}</span>
      <motion.span className="sec-c" animate={{ rotate: on ? 90 : 0 }}>›</motion.span>
    </button>
    <AnimatePresence initial={false}>{on && <motion.div className="sec-b" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: .22 }}>
      <div className="sec-in">{children}</div></motion.div>}</AnimatePresence>
  </div>
}

/** Botão "Atualizar o app": no PC procura a versão nova agora (e reinicia se já baixou); no navegador/celular busca a versão nova do site. */
function Atualizar() {
  const { toast } = useStore()
  const [ocupado, setOcupado] = useState(false)
  const desk = window.kairotecDesktop
  const ir = async () => {
    setOcupado(true)
    try {
      if (desk?.procurarUpdate) {
        const r = await desk.procurarUpdate()
        if (r.estado === 'pronta') { toast(`Instalando a versão ${r.versao}…`); desk.restart(); return }
        if (r.estado === 'nova') toast(`Baixando a versão ${r.versao}. Aviso quando estiver pronta para reiniciar.`)
        else if (r.estado === 'atual') toast(`Você já está na versão mais nova (${r.atual}) ✨`)
        else if (r.estado === 'erro') toast('Não consegui procurar agora. Veja se a internet está ok e tente de novo.')
        else toast(`Versão ${r.atual} (modo de teste, sem atualização automática)`)
        return
      }
      // site/celular: o app busca sempre os arquivos novos com internet; atualiza o service worker e recarrega
      toast('Buscando a versão mais nova…')
      await (await navigator.serviceWorker?.getRegistration())?.update().catch(() => {})
      setTimeout(() => location.reload(), 600)
    } catch { toast('Não consegui procurar agora. Tente de novo em instantes.') }
    finally { setOcupado(false) }
  }
  return <Btn variant="sm" onClick={ir} disabled={ocupado}>{comIcones(ocupado ? 'Procurando…' : '⟳ Atualizar o app')}</Btn>
}

/** Versões diárias guardadas no GitHub (Gist secreto, cifradas com a senha da sincronização). */
function BackupsNuvem({ abrir }: { abrir: (d: Data, quando: string) => void }) {
  const { toast } = useStore()
  const [l, setL] = useState<string[] | null>(null)
  if (!syncConnected()) return null
  return <div className="row" style={{ gap: 8, margin: '6px 0', fontSize: 13, flexWrap: 'wrap' }}>
    <span><Ic n="cloud" /> Cópia diária no GitHub{senhaSync() ? ' (cifrada)' : ''}, 14 dias</span>
    {l === null ? <Btn variant="sm ghost" onClick={async () => { try { const { listarBackupsNuvem } = await import('../lib/backupNuvem'); setL(await listarBackupsNuvem()) } catch (e) { toast((e as Error).message) } }}>Ver versões</Btn>
      : l.length ? <select className="input" style={{ width: 'auto' }} aria-label="Versão na nuvem" defaultValue="" onChange={async e => { const f = e.target.value; if (!f) return; try { const { lerBackupNuvem } = await import('../lib/backupNuvem'); abrir(await lerBackupNuvem(f), f.slice(7, 17).split('-').reverse().join('/')) } catch { toast('Não consegui abrir essa versão (senha diferente?)') } }}>
        <option value="">Escolha um dia…</option>{l.map(f => <option key={f} value={f}>{f.slice(7, 17).split('-').reverse().join('/')}</option>)}</select>
      : <span className="muted">a primeira cópia sobe no próximo backup</span>}
  </div>
}

function Backups() {
  const { data, replaceAll, toast } = useStore()
  const [list, setList] = useState<Backup[] | null>(null)
  const [prev, setPrev] = useState<{ data: Data; quando: string } | null>(null)
  const count = (d: Data) => [['Tarefas', d.tasks.length], ['Notas', d.notes.filter(n => !n.trashed).length], ['Eventos', d.events.length], ['Projetos', d.projects.length], ['Hábitos', d.habitos?.length ?? 0], ['Gastos', d.gastos?.length ?? 0]] as const
  const fromFile = (f?: File) => { if (!f) return; f.text().then(async t => {
    try {
      if (t.startsWith('KTENC1.')) { const pass = senhaSync() ?? await perguntar('Este backup está cifrado. Qual a senha da sincronização?', { senha: true, ok: 'Abrir' }); if (!pass) return; t = await decryptText(t, pass) }
      const d = JSON.parse(t) as Data; if (!Array.isArray(d.tasks) || !Array.isArray(d.notes)) throw 0; setPrev({ data: d, quando: f.name })
    } catch { toast('Esse arquivo não é um backup do Kairotec (ou a senha está errada)') } }) }
  const [pasta, setPasta] = useState<string>()
  useEffect(() => { window.kairotecDesktop?.backupPasta?.().then(setPasta) }, [])
  const [pastaCel, setPastaCel] = useState<string | null>(null)
  useEffect(() => { void pastaBackupAtual().then(setPastaCel) }, [])
  const refresh = () => listBackups().then(setList)
  useEffect(() => { refresh() }, [])
  const kb = (n: number) => n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`
  return <div className="bk">
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
      <b style={{ flex: 1 }}><Ic n="save" /> Backup automático <small className="muted" style={{ fontWeight: 400 }}>· 1 por dia, guarda os 7 últimos{window.kairotecDesktop ? ` + arquivo${senhaSync() ? ' cifrado' : ''} em ${pasta ?? 'Documentos\\Kairotec\\Backups'}` : ''}</small></b>
      {window.kairotecDesktop && <Btn variant="sm ghost" onClick={() => window.kairotecDesktop?.backupDir()}><Ic n="folder-open" /> Abrir pasta</Btn>}
      {pastaBackupDisponivel() && <Btn variant="sm ghost" title="Além do backup dentro do app, grava um arquivo por dia numa pasta do celular (Downloads, Drive, cartão…)"
        onClick={async () => { const n = await escolherPastaBackup(); if (!n) return; setPastaCel(n); await makeBackup(data, true); refresh(); toast(`📁 Backup também na pasta ${n}`) }}><Ic n="folder" /> {pastaCel ? `Pasta: ${pastaCel}` : 'Guardar numa pasta do celular'}</Btn>}
      {pastaCel && <Btn variant="sm ghost icon" aria-label="Parar de guardar na pasta do celular" onClick={() => { void esquecerPastaBackup(); setPastaCel(null); toast('Backup só dentro do app') }}>✕</Btn>}
      {window.kairotecDesktop?.backupEscolher && <Btn variant="sm ghost" title="Ex.: uma pasta do OneDrive, para o backup ir para a nuvem da empresa" onClick={async () => { const p = await window.kairotecDesktop!.backupEscolher!(); if (p) { setPasta(p); toast('💾 Os backups vão para ' + p) } }}>Trocar pasta…</Btn>}
      <Btn variant="sm" onClick={async () => { await makeBackup(data, true); refresh(); play('chime'); toast('Backup feito agora 💾') }}>Fazer agora</Btn>
    </div>
    <BackupsNuvem abrir={(d, q) => setPrev({ data: d, quando: q })} />
    {list && !list.length && <div className="muted" style={{ fontSize: 13 }}>O primeiro backup é feito sozinho em alguns segundos.</div>}
    {list?.map(b => <div key={b.at} className="list-row">
      <span style={{ flex: 1 }}>{new Date(b.at).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}<small className="muted"> · {b.data.tasks.length} tarefas · {b.data.notes.length} notas · {kb(b.size)}</small></span>
      <Btn variant="sm ghost" onClick={() => download(new Blob([JSON.stringify(b.data, null, 2)]), `kairotec-backup-${b.at.slice(0, 10)}.json`)}>Baixar</Btn>
      <Btn variant="sm ghost" onClick={() => setPrev({ data: b.data, quando: new Date(b.at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) })}>Restaurar…</Btn>
    </div>)}
    <label className="btn sm ghost" style={{ justifySelf: 'start', cursor: 'pointer' }}><Ic n="folder-open" /> Restaurar de um arquivo .json<input type="file" accept=".json,application/json,.ktenc" hidden onChange={e => fromFile(e.target.files?.[0])} /></label>
    <AnimatePresence>{prev && <motion.div className="bk-prev" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
      <b>Prévia · {prev.quando}</b>
      <table><thead><tr><th /><th>Agora</th><th>No backup</th></tr></thead><tbody>
        {count(data).map(([k, v], i) => { const b = count(prev.data)[i][1]; return <tr key={k}><td>{k}</td><td>{v}</td><td className={b < v ? 'menos' : b > v ? 'mais' : ''}>{b}{b !== v ? ` (${b > v ? '+' : ''}${b - v})` : ''}</td></tr> })}
      </tbody></table>
      <small className="muted">Os dados de agora são substituídos pelos do backup. Logo depois, Ctrl+Z desfaz.</small>
      <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}><Btn variant="sm ghost" onClick={() => setPrev(null)}>Cancelar</Btn><Btn variant="sm primary" onClick={() => { replaceAll({ ...prev.data, settings: { ...prev.data.settings, onboarded: true } }); setPrev(null); play('chime'); toast('Backup restaurado · Ctrl+Z desfaz') }}>Restaurar este backup</Btn></div>
    </motion.div>}</AnimatePresence>
  </div>
}

export default function Settings() {
  const mobile = useIsMobile()
  const [open, setOpen] = useState<string | null>(() => mobile ? null : 'voce')
  const [pane, setPane] = useState<HTMLDivElement | null>(null)
  useEffect(() => { if (!mobile && !open) setOpen('voce') }, [mobile, open])
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const { data, setSettings, setSync, replaceAll, toast, upsertProject, removeProject, upsertEvent, startFresh } = useStore(); const sync = useSyncState()
  const s = data.settings
  const fs = fsSupported()

  const connectCloud = async (mode: 'new' | 'open') => {
    try {
      const h = await pickCloud(mode)
      if (mode === 'open') { const d = await readCloud(); if (d && await confirmar('Carregar os dados deste arquivo? (substitui os dados atuais do app)', { ok: 'Carregar' })) replaceAll(d as Data) }
      else await syncAll(data)
      setSync({ cloudName: h.name }); toast('Arquivo de nuvem conectado')
    } catch { /* cancelado */ }
  }
  const connectExcel = async () => { try { const h = await pickExcel(); await syncAll(data); setSync({ excelName: h.name }); toast('Planilha conectada e atualizada') } catch { /* cancelado */ } }

  const meu = s.temaProprio ?? TEMA_PADRAO
  const cur = s.theme === 'meu' ? { id: 'meu', name: 'Meu tema', c: [meu.fundo, mix(meu.fundo, meu.destaque, .3), meu.destaque] } : THEMES.find(t => t.id === s.theme) ?? THEMES[0]
  const p = { open, setOpen, pane: mobile ? null : pane }
  const [parcial, setParcial] = useState<Data>()
  const [bq, setBq] = useState('')
  const achadosAj = bq.trim().length < 2 ? [] : BUSCA_AJ.filter(([, r, w]) => semAcento(r + ' ' + w).includes(semAcento(bq.trim()))).slice(0, 8)
  const NOME_SEC: Record<string, string> = { voce: 'Você', tema: 'Aparência', conexoes: 'Conexões e calendário', sync: 'Sincronizar e nuvem', projetos: 'Projetos', avisos: 'Lembretes e foco', dados: 'Dados', ajuda: 'Ajuda e app' }
  const irPara = ([sec, rotulo]: [string, string, string]) => {
    setBq(''); setOpen(sec)
    // acha a opção na seção aberta e pisca ela
    const chave = semAcento(rotulo.split(' (')[0])
    ;[250, 600].forEach(ms => setTimeout(() => {
      const els = [...document.querySelectorAll<HTMLElement>('.sec-in label, .sec-in b, .sec-in summary, .sec-in .btn, .sec-in .field, .sec-in h2, .sec-in h3')]
      const el = els.find(x => semAcento(x.textContent ?? '').includes(chave)); if (!el || el.classList.contains('aj-achado')) return
      for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true // opção guardada numa parte recolhida
      el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('aj-achado'); setTimeout(() => el.classList.remove('aj-achado'), 2200)
    }, ms))
  }
  return <Page>
    <div className="head"><div><h1>Ajustes</h1></div><div className="sp" />
      <div className="aj-busca"><input className="input" placeholder="Buscar nos ajustes" aria-label="Buscar nos ajustes" value={bq} onChange={e => setBq(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setBq(''); if (e.key === 'Enter' && achadosAj[0]) irPara(achadosAj[0]) }} />
        {bq.trim().length >= 2 && <div className="pmenu aj-busca-l" role="listbox">{achadosAj.length ? achadosAj.map(a => <button key={a[1]} role="option" onClick={() => irPara(a)}>{a[1]}<small className="muted">em {NOME_SEC[a[0]] ?? a[0]}</small></button>) : <span className="muted" style={{ padding: 8, fontSize: 13 }}>Nada com esse nome</span>}</div>}</div>
      <Atualizar /></div>
    <div className={mobile ? '' : 'aj'}>
    <div className="settings-list" role={mobile ? undefined : 'tablist'} aria-orientation={mobile ? undefined : 'vertical'}>
      <motion.div className="sec-group" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 30, delay: 0.00 }}>
        <Sec id="voce" {...p} icon="👤" title="Você" sub={s.userName ? `${s.userName} · sons e PIN` : 'nome, sons e PIN'}>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          <div className="field"><label>Seu nome</label><input className="input" value={s.userName} onChange={e => setSettings({ userName: e.target.value })} placeholder="Como quer ser chamada?" /></div>
          <div className="field"><label><Ic n="cake" /> Seu aniversário</label><input type="date" aria-label="Seu aniversário" className="input" value={s.aniversario ? `2000-${s.aniversario}` : ''} onChange={e => setSettings({ aniversario: e.target.value ? e.target.value.slice(5) : undefined })} /></div>
          <div className="field"><label>Semana começa</label><Seg value={String(s.weekStart) as '0' | '1'} onChange={v => setSettings({ weekStart: Number(v) as 0 | 1 })} options={[{ v: '1', l: 'Segunda' }, { v: '0', l: 'Domingo' }]} /><small className="aj-dica">Muda a primeira coluna do calendário, o resumo da semana e os relatórios.</small></div>
          <div className="field"><label><Ic n="bell" /> Sons fofinhos</label><Seg value={s.sounds === false ? 'off' : 'on'} onChange={v => { setSettings({ sounds: v === 'on' }); if (v === 'on') { setSoundOn(true); play('chime') } }} options={[{ v: 'on', l: 'Ligados' }, { v: 'off', l: 'Desligados' }]} /><small className="aj-dica">Barulhinhos ao concluir, criar e nos lembretes. Desligado, o app fica em silêncio.</small></div>
          <div className="field"><label><Ic n="lock" /> PIN para abrir</label><small className="aj-dica">Pede um código de 4+ números (ou a digital) toda vez que o app abre.</small>{s.pinHash
            ? <Btn onClick={async () => { if (await confirmar('Tirar o PIN do app?', { ok: 'Tirar' })) setSettings({ pinHash: undefined }) }}>Ligado · remover</Btn>
            : <Btn onClick={async () => { const p = await perguntar('Escolha um PIN de 4 a 8 números', { senha: true, inputMode: 'numeric' }); if (!p) return; if (!/^\d{4,8}$/.test(p)) { await avisar('Use só números, de 4 a 8 dígitos'); return } if (await perguntar('Repita o PIN', { senha: true, inputMode: 'numeric' }) !== p) { await avisar('Os PINs não batem'); return } setSettings({ pinHash: await hashPin(p) }) }}>Definir PIN</Btn>}</div>
          {s.pinHash && <div className="field"><label><Ic n="timer" /> Travar sozinho sem uso</label><small className="aj-dica">Depois desse tempo parado, o app pede o PIN de novo.</small><select className="input" value={s.bloqueioMin ?? 0} onChange={e => setSettings({ bloqueioMin: Number(e.target.value) || undefined })}>
            <option value={0}>Só ao voltar de 5 min em segundo plano</option>{[2, 5, 10, 15, 30].map(m => <option key={m} value={m}>Depois de {m} min parado</option>)}</select></div>}
        </div>
          <details className="aj-mais"><summary><Ic n="heart" /> A Kai no seu dia</summary>
          <label className="row" style={{ gap: 8, marginTop: 10, fontSize: 13 }}><input type="checkbox" checked={s.clima !== false} onChange={e => setSettings({ clima: e.target.checked ? undefined : false })} /> <Ic n="umbrella" /> Kai reage ao clima do dia (busca a previsão no Open-Meteo pela posição aproximada)</label>
          <label className="row" style={{ gap: 8, marginTop: 10, fontSize: 13 }}><input type="checkbox" checked={s.diarioKai !== false} onChange={e => setSettings({ diarioKai: e.target.checked ? undefined : false })} /> <Ic n="heart" /> Diário da Kai (ela escreve um pouquinho sobre cada dia seu na tela do Diário)</label>
          </details>
        </Sec>
        <Sec id="tema" {...p} icon={<span className="sec-sw" style={{ background: `linear-gradient(135deg, ${cur.c[1]}, ${cur.c[2]})` }} />} title="Aparência" sub={`tema ${semEmoji(cur.name).trim()}`}>
          <div className="pastas-tema">
            <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
              <Btn variant="sm soft" onClick={() => { const n = sorteiaTema(s.theme, s.temasFav); setSettings({ theme: n, temaAuto: undefined }); play('chime'); toast(`🎁 Tema surpresa: ${THEMES.find(x => x.id === n)!.name}`) }}><Ic n="wand-sparkles" /> Tema surpresa</Btn>
              <label className="row" style={{ gap: 8, fontSize: 13 }}><input type="checkbox" checked={!!s.temaSurpresa} onChange={e => setSettings({ temaSurpresa: e.target.checked ? iso(new Date()) : undefined, ...(e.target.checked ? { temaAuto: undefined } : {}) })} /> Trocar sozinho todo dia</label>
              <small className="aj-dica" style={{ flexBasis: '100%', margin: 0 }}>{(s.temasFav?.length ?? 0) >= 2 ? 'O sorteio é só entre os seus favoritos.' : 'Toque no coração de 2 ou mais temas para sortear só entre os favoritos.'}</small></div>
            {!!s.temasFav?.length && <PastaTema aberta titulo={<><b><Ic n="heart" /> Favoritos</b><small className="muted">{s.temasFav.length} {s.temasFav.length === 1 ? 'tema' : 'temas'}</small></>}>
              <div className="themes">{s.temasFav.filter(id => THEMES.some(x => x.id === id)).map(id => <TemaItem key={id} id={id} />)}</div></PastaTema>}
            {PASTAS_TEMA.map(pa => <PastaTema key={pa.id} aberta={pa.temas.includes(s.theme) || (pa.id === 'roupas' && !PASTAS_TEMA.some(x => x.temas.includes(s.theme)))} titulo={<><b>{comIcones(pa.nome)}</b><small className="muted">{pa.temas.length} {pa.temas.length === 1 ? "tema" : "temas"}</small><span className="pasta-sw">{pa.temas.slice(0, 5).map(id => { const t = THEMES.find(x => x.id === id)!; return <i key={id} style={{ background: `linear-gradient(135deg, ${t.c[1]}, ${t.c[2]})` }} /> })}</span></>}>
            <div className="themes">{pa.temas.map(id => <TemaItem key={id} id={id} />)}</div></PastaTema>)}
            <details className="pasta-tema" open={s.theme === 'meu'}><summary><b><Ic n="palette" /> Feito por você</b><small className="muted">1 tema</small></summary>
            <div className="themes">
            <button className={`tsw ${s.theme === 'meu' ? 'on' : ''}`} onClick={() => setSettings({ theme: 'meu', temaAuto: undefined, temaProprio: s.temaProprio ?? TEMA_PADRAO })}>
              <div className="pv" style={{ background: meu.fundo }}><div style={{ background: mix(meu.fundo, meu.destaque, .3) }} /><div style={{ padding: 8, display: 'grid', gap: 5, alignContent: 'start' }}><i style={{ height: 6, width: '60%', borderRadius: 4, background: meu.destaque }} /><i style={{ height: 6, width: '80%', borderRadius: 4, background: meu.texto, opacity: .5 }} /></div></div>
              <span className="tsw-n"><span style={{ fontSize: 20 }}><Ic n="palette" /></span><b>Meu tema</b></span></button></div></details></div>
          {s.theme === 'meu' && <div className="auto-theme">
            <b><Ic n="palette" /> Monte seu tema</b>
            <div className="row" style={{ gap: 14, flexWrap: 'wrap', marginTop: 8 }}>
              {([['fundo', 'Fundo'], ['texto', 'Texto'], ['destaque', 'Destaque']] as const).map(([k, l]) => <label key={k} className="row" style={{ gap: 6 }}>
                <input type="color" value={meu[k]} onChange={e => setSettings({ temaProprio: { ...meu, [k]: e.target.value } })} aria-label={`Cor de ${l.toLowerCase()}`} style={{ width: 36, height: 30, border: 0, background: 'none', padding: 0 }} /> {l}</label>)}
              <Btn variant="sm ghost" onClick={() => setSettings({ temaProprio: { fundo: meu.texto, texto: meu.fundo, destaque: meu.destaque } })}>⇄ Claro/escuro</Btn>
              <Btn variant="sm ghost" onClick={() => setSettings({ temaProprio: TEMA_PADRAO })}>Restaurar</Btn>
              <Btn variant="sm ghost" onClick={async () => { const url = temaParaLink(meu, WEB_URL); try { if (navigator.share) await navigator.share({ title: 'Meu tema do Kairotec', url }); else { await navigator.clipboard.writeText(url); toast('🔗 Link do tema copiado: quem abrir pode usar o mesmo tema') } } catch { /* cancelou */ } }}><Ic n="link" /> Compartilhar</Btn>
            </div>
            {contraste(meu.fundo, meu.texto) < 4.5 && <small style={{ color: 'var(--warn)', display: 'block', marginTop: 6 }}><Ic n="triangle-alert" /> Pouco contraste entre fundo e texto ({contraste(meu.fundo, meu.texto).toFixed(1)}:1). O ideal é 4,5:1 ou mais.</small>}
          </div>}
          <div className="auto-theme">
            <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={!!s.temaAuto} onChange={e => setSettings({ ...(e.target.checked ? { temaSurpresa: undefined } : {}), temaAuto: e.target.checked ? { dia: LIGHT.includes(s.theme) ? s.theme : 'creme', noite: LIGHT.includes(s.theme) ? 'kai' : s.theme, de: 7, ate: 19 } : undefined })} /> <b><Ic n="sun-moon" /> Trocar sozinho pelo horário</b></label>
            {s.temaAuto && <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
              <span className="muted"><Ic n="sun" /> Dia</span><select className="input" style={{ width: 'auto' }} value={s.temaAuto.dia} onChange={e => setSettings({ temaAuto: { ...s.temaAuto!, dia: e.target.value } })}>{PASTAS_TEMA.map(pa => <optgroup key={pa.id} label={semEmoji(pa.nome)}>{pa.temas.map(id => <option key={id} value={id}>{THEMES.find(x => x.id === id)!.name}</option>)}</optgroup>)}</select>
              <Seg value={s.temaAuto.sistema ? 'aparelho' : s.temaAuto.sol ? 'sol' : 'hora'} onChange={v => setSettings({ temaAuto: { ...s.temaAuto!, sistema: v === 'aparelho' || undefined, sol: v === 'sol' || undefined } })} options={[{ v: 'hora', l: 'Pelo horário' }, { v: 'sol', l: 'Pelo sol' }, { v: 'aparelho', l: 'Igual ao aparelho' }]} />
              {s.temaAuto.sol && !s.temaAuto.sistema && <span className="muted" style={{ fontSize: 12.5 }}>{(() => { const lg = s.lugares?.[0] ?? LUGAR_PADRAO, x = solDoDia(new Date(), lg.lat, lg.lon); const hm = (h: number) => `${Math.floor(h)}h${String(Math.round((h % 1) * 60)).padStart(2, '0')}`; return x ? `hoje: nasce ${hm(x.nasce)} · se põe ${hm(x.poe)}${s.lugares?.[0] ? ` (${s.lugares[0].nome})` : ' (São Paulo)'}` : '' })()}</span>}
              {!s.temaAuto.sistema && !s.temaAuto.sol && <><span className="muted">das</span><input className="input" type="number" min={0} max={23} style={{ width: 64 }} value={s.temaAuto.de ?? 7} onChange={e => setSettings({ temaAuto: { ...s.temaAuto!, de: Number(e.target.value) } })} />
              <span className="muted">às</span><input className="input" type="number" min={0} max={23} style={{ width: 64 }} value={s.temaAuto.ate ?? 19} onChange={e => setSettings({ temaAuto: { ...s.temaAuto!, ate: Number(e.target.value) } })} /></>}
              <span className="muted">· <Ic n="moon" /> Noite</span><select className="input" style={{ width: 'auto' }} value={s.temaAuto.noite} onChange={e => setSettings({ temaAuto: { ...s.temaAuto!, noite: e.target.value } })}>{PASTAS_TEMA.map(pa => <optgroup key={pa.id} label={semEmoji(pa.nome)}>{pa.temas.map(id => <option key={id} value={id}>{THEMES.find(x => x.id === id)!.name}</option>)}</optgroup>)}</select>
            </div>}
          </div>
          <div className="row wrap" style={{ gap: 8, marginTop: 12, alignItems: 'center' }}>
            <span className="muted" style={{ fontSize: 13 }}>Densidade</span>
            <Seg value={s.densidade ?? 'normal'} onChange={v => setSettings({ densidade: v === 'normal' ? undefined : v })} options={[{ v: 'normal', l: 'Normal' }, { v: 'compacta', l: 'Compacta' }]} />
            {window.kairotecDesktop?.zoom && <><span className="muted" style={{ fontSize: 13, marginLeft: 8 }}>Tamanho do texto</span>
              <Seg value={String(s.zoomPc ?? 100)} onChange={v => setSettings({ zoomPc: v === '100' ? undefined : Number(v) })} options={['90', '100', '110', '125'].map(v => ({ v, l: `${v}%` }))} /></>}
            {!window.kairotecDesktop && <small className="muted">Tamanho do texto: Ctrl + / Ctrl − no navegador (no celular segue o tamanho de fonte do aparelho).</small>}
          </div>
          <label className="row" style={{ gap: 8, marginTop: 10, fontSize: 13 }}><input type="checkbox" checked={!!s.fundoTema} onChange={e => setSettings({ fundoTema: e.target.checked || undefined })} /> <Ic n="sparkles" /> Fundo animado do tema (estrelas, folhas, bolhas ou neve, conforme o tema)</label>
          <label className="row" style={{ gap: 8, marginTop: 10, fontSize: 13 }}><input type="checkbox" checked={!!s.iconesAlegres} onChange={e => setSettings({ iconesAlegres: e.target.checked || undefined })} /> <Ic n="house" /> Ícones coloridos no menu (no estilo da Kai)</label>
          <div className="row" style={{ gap: 6, marginTop: 10, fontSize: 13 }}>Cantos: {([[undefined, '◖ Arredondados'], ['retos', '▮ Retos']] as const).map(([k, l]) => <button key={l} className={`chip ${s.cantos === k ? 'on' : ''}`} onClick={() => setSettings({ cantos: k })}>{l}</button>)}</div>
          {!mobile && <div className="row wrap" style={{ gap: 8, marginTop: 10, alignItems: 'center' }}><span className="muted" style={{ fontSize: 13 }}>Abrir tarefa</span>
            <Seg value={s.tarefaJanela ? 'janela' : 'lado'} onChange={v => setSettings({ tarefaJanela: v === 'janela' || undefined })} options={[{ v: 'lado', l: 'Painel do lado' }, { v: 'janela', l: 'Janela no meio' }]} /></div>}
          <details className="aj-mais"><summary><Ic n="accessibility" /> Leitura e conforto</summary>
          <FontePorTela />
          <label className="row" style={{ gap: 8, marginTop: 10, fontSize: 13 }}><input type="checkbox" checked={!!s.fonteDislexia} onChange={e => setSettings({ fonteDislexia: e.target.checked || undefined })} /> <Ic n="type" /> Fonte para dislexia (OpenDyslexic)</label>
          <small className="aj-dica" style={{ marginLeft: 24 }}>Letras com a base mais pesada, que não “giram” nem se confundem (b/d, p/q). Vale para o app todo.</small>
          <label className="row" style={{ gap: 8, marginTop: 10, fontSize: 13 }}><input type="checkbox" checked={!!s.daltonico} onChange={e => setSettings({ daltonico: e.target.checked || undefined })} /> <Ic n="palette" /> Cores para daltonismo (azul e laranja no lugar de verde e vermelho)</label>
          <label className="row" style={{ gap: 8, marginTop: 10, fontSize: 13 }}><input type="checkbox" checked={!!s.menosAnimacao} onChange={e => setSettings({ menosAnimacao: e.target.checked || undefined })} /> <Ic n="snail" /> Menos animação (deixa mais leve em PC fraco)</label>
          <label className="row" style={{ gap: 8, marginTop: 6, fontSize: 13 }}><input type="checkbox" checked={!!s.umaMao} onChange={e => setSettings({ umaMao: e.target.checked || undefined })} /> <Ic n="thumbs-up" /> Modo uma mão no celular (tudo começa mais embaixo, perto do polegar)</label>
          <label className="row" style={{ gap: 8, marginTop: 6, fontSize: 13 }}><input type="checkbox" checked={s.vibrar !== false} onChange={e => setSettings({ vibrar: e.target.checked ? undefined : false })} /> <Ic n="vibrate" /> Vibrar de leve ao concluir e arrastar (celular)</label>
          </details>
        </Sec>
      </motion.div>
      <motion.div className="sec-group" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 30, delay: 0.06 }}>
        <Sec id="conexoes" {...p} icon="🔗" title="Conexões e calendário" sub="Outlook, Google Agenda, feriados"><Connections parte="resto" />
          <div className="list-row"><Icon n="cal" /><div style={{ flex: 1 }}><b>Importar um arquivo de calendário (.ics)</b><div className="muted" style={{ fontSize: 12 }}>No Outlook: Arquivo → Salvar calendário (.ics). Eventos repetidos não são duplicados.</div></div>
          <label className="btn sm">Importar<input type="file" accept=".ics,text/calendar" hidden onChange={async e => {
            const f = e.target.files?.[0]; if (!f) return
            const evs = parseIcs(await f.text()), have = new Set(data.events.map(icsKey))
            const fresh = evs.filter(x => !have.has(icsKey(x)))
            fresh.forEach(x => upsertEvent(x)); toast(`${fresh.length} evento(s) importado(s)${evs.length - fresh.length ? ` · ${evs.length - fresh.length} já existiam` : ''}`); e.target.value = ''
          }} /></label></div>
          <label className="list-row" style={{ cursor: 'pointer' }}><input type="checkbox" checked={!!s.feriadosDE} onChange={e => setSettings({ feriadosDE: e.target.checked || undefined })} />
            <div style={{ flex: 1 }}><b>🇩🇪 Feriados e horário da Alemanha</b><div className="muted" style={{ fontSize: 12 }}>Mostra os feriados nacionais alemães no calendário e a hora de lá no topo do Calendário (bom para falar com a matriz).</div></div></label>
        </Sec>
        <Sec id="sync" {...p} icon="🔄" title="Sincronizar e nuvem" sub={syncConnected() ? (sync.cloudSync === 'erro' ? '⚠ erro' : '● ligado') : 'celular, OneDrive e Excel'}>
          <SyncPass />
          {syncConnected() ? <div className="list-row"><span style={{ fontSize: 18 }}><Ic n="refresh-cw" /></span><div style={{ flex: 1 }}><b>Sincronização ligada</b><div className="muted" style={{ fontSize: 12 }}>PC, celular e o app instalado ficam iguais sozinhos (envia ao salvar, busca ao abrir).</div></div>
          <Btn variant="sm ghost" onClick={() => { disconnectSync(); setSync({ cloudSync: undefined }); toast('Sincronização desligada neste aparelho') }}>Desligar</Btn></div> : <>
          <div className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>Guarda seus dados num <b>Gist secreto</b> da sua conta do GitHub. Faça uma vez em cada aparelho:<br />
            1. <a href="https://github.com/settings/tokens/new?scopes=gist&description=Kairotec" target="_blank" rel="noreferrer">Crie um token</a> (marque só <b>gist</b> e escolha "No expiration").<br />2. Cole abaixo e conecte. No segundo aparelho, use o mesmo token — ele encontra seus dados sozinho.</div>
          <div className="row" style={{ marginTop: 10 }}><input className="input" type="password" placeholder="ghp_… ou github_pat_…" value={token} onChange={e => setToken(e.target.value)} />
            <Btn variant="primary" disabled={!token.trim() || busy} onClick={async () => {
              setBusy(true)
              try { const { remote } = await connectSync(token, data); if (remote) { replaceAll(mergeData(data, remote)); toast('Conectado · dados dos outros aparelhos trazidos ✨') } else toast('Conectado · seus dados estão na nuvem ✨'); setSync({ cloudSync: 'ok' }); setToken('') }
              catch (e) { toast(`Não conectou: ${(e as Error).message}`) } finally { setBusy(false) }
            }}>{busy ? 'Conectando…' : 'Conectar'}</Btn></div>
          <div className="muted" style={{ fontSize: 11, marginTop: 8 }}>O Gist secreto não aparece no seu perfil nem em buscas, mas quem tiver o link consegue abrir — não guarde senhas nas notas.</div>
        </>}
        <div style={{ marginTop: 14 }}><Connections parte="celular" /></div>
          <details className="aj-mais" open={!!sync.error || undefined}><summary><Ic n="cloud" /> OneDrive e Excel <small className="muted">{sync.excelName ? `● ${sync.excelName}` : sync.lastSaved ? `salvo às ${sync.lastSaved}` : fs ? 'OneDrive e planilha' : 'disponível no PC'}</small></summary>
          {!fs && <div className="out" style={{ marginTop: 0, marginBottom: 12, color: 'var(--warn)' }}>Seu navegador não permite gravar direto em arquivos. Use Microsoft Edge ou Google Chrome — ou use os botões de exportar abaixo.</div>}
        {sync.error && <div className="out" style={{ marginTop: 0, marginBottom: 12, color: 'var(--bad)' }}>{sync.error} <Btn variant="sm" onClick={async () => { await regrant(); const r = await syncAll(data); setSync({ error: r.error, status: r.error ? 'error' : 'saved' }) }}>Tentar de novo</Btn></div>}
        <div className="list-row"><Icon n="cloud" /><div style={{ flex: 1 }}><b>Arquivo de dados (.json)</b><div className="muted" style={{ fontSize: 12 }}>Salve numa pasta do OneDrive/SharePoint: vira seu backup na nuvem e permite abrir em outro PC.</div>
          {sync.cloudName && <div className="mono" style={{ color: 'var(--ok)' }}>● {sync.cloudName}</div>}</div>
          {sync.cloudName ? <Btn variant="sm ghost" onClick={async () => { await forget('cloud'); setSync({ cloudName: undefined }) }}>Desconectar</Btn> : <>
            <Btn variant="sm" disabled={!fs} onClick={() => connectCloud('open')}>Abrir existente</Btn><Btn variant="sm primary" disabled={!fs} onClick={() => connectCloud('new')}>Criar</Btn></>}
        </div>
        <div className="list-row"><Icon n="sheet" /><div style={{ flex: 1 }}><b>Planilha Excel única (.xlsx)</b><div className="muted" style={{ fontSize: 12 }}>Tudo que você fizer aqui é reescrito automaticamente nessa planilha: Resumo, Planner de 3 meses, Tarefas, Agenda e Notas — formatada.</div>
          {sync.excelName && <div className="mono" style={{ color: 'var(--ok)' }}>● {sync.excelName}</div>}</div>
          {sync.excelName ? <Btn variant="sm ghost" onClick={async () => { await forget('excel'); setSync({ excelName: undefined }) }}>Desconectar</Btn> : <Btn variant="sm primary" disabled={!fs} onClick={connectExcel}>Escolher arquivo</Btn>}
        </div>
        <div className="row wrap" style={{ marginTop: 14, gap: 18 }}>
          <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={s.autoCloud} onChange={e => setSettings({ autoCloud: e.target.checked })} /> Salvar dados automaticamente</label><small className="aj-dica">Cada mudança vai para o arquivo .json escolhido (ex.: no OneDrive), sem você clicar em salvar.</small>
          <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={s.autoExcel} onChange={e => setSettings({ autoExcel: e.target.checked })} /> Atualizar planilha automaticamente</label><small className="aj-dica">A planilha Excel é refeita sozinha quando você muda algo (para Power BI ou para mandar ao gestor).</small>
        </div>
        <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Dica: se a planilha estiver aberta no Excel o Windows bloqueia a gravação; o app avisa e tenta de novo na próxima alteração.</div>
          </details>
        </Sec>
      </motion.div>
      <motion.div className="sec-group" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 30, delay: 0.12 }}>
        <div className={`sec ${mobile ? '' : 'aba'}`}><button className="sec-h" role={mobile ? undefined : 'tab'} aria-selected={mobile ? undefined : false} onClick={() => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'widgets' }))}>
          <span className="sec-i"><Icon n="grid" /></span><span className="sec-t"><b>{noAndroid() ? 'Widgets' : 'Widgets do PC'}</b><small>{noAndroid() ? 'recibo, agenda e foco na tela inicial' : 'recibo, relógio, fotos, agenda na área de trabalho'}</small></span>{mobile && <span className="sec-c">›</span>}</button></div>
        <Sec id="projetos" {...p} icon="📁" title="Projetos" sub={`${data.projects.length} ${data.projects.length === 1 ? 'projeto' : 'projetos'}`}>
          {data.projects.map(p => <div key={p.id} className="list-row">
          <input type="color" value={p.color} onChange={e => upsertProject({ id: p.id, color: e.target.value })} style={{ width: 28, height: 28, border: 0, background: 'none', padding: 0 }} />
          <input className="input proj-ico-in" value={p.icone ?? ''} maxLength={4} placeholder="+" aria-label={`Ícone do projeto ${p.name}`} title="Ícone (cole um emoji)" onChange={e => upsertProject({ id: p.id, icone: e.target.value.trim() || undefined })} />
          <input className="input" value={p.name} onChange={e => upsertProject({ id: p.id, name: e.target.value })} style={{ flex: 1 }} />
          <span className="muted" style={{ fontSize: 12, width: 80 }}>{data.tasks.filter(t => t.projectId === p.id).length} tarefas</span>
          <Btn variant="ghost icon" onClick={async () => { if (await confirmar(`Remover projeto "${p.name}"?`, { ok: 'Remover', perigo: true })) removeProject(p.id) }}><Icon n="trash" /></Btn></div>)}
        <Btn variant="sm" style={{ marginTop: 10 }} onClick={() => upsertProject({ name: 'Novo projeto', color: ['#5b8def', '#e0a458', '#6fbf8e', '#c97b9b', '#9b7fd1', '#4fb3b3', '#d0705a'][data.projects.length % 7] })}><Icon n="plus" /> Projeto</Btn>
        
          {(() => { const tags = [...new Set(data.tasks.flatMap(t => t.tags ?? []))].filter(Boolean).sort(); return tags.length > 0 && <div style={{ marginTop: 14 }}><b style={{ fontSize: 13 }}><Ic n="tag" /> Cores das etiquetas</b>
            <div className="row wrap" style={{ gap: 8, marginTop: 6 }}>{tags.map(g => <label key={g} className="chip etq" style={{ '--etq': corEtiqueta(g, s.coresEtiquetas), cursor: 'pointer' } as React.CSSProperties}>
              <input type="color" value={corEtiqueta(g, s.coresEtiquetas)} onChange={e => setSettings({ coresEtiquetas: { ...s.coresEtiquetas, [g]: e.target.value } })} aria-label={`Cor da etiqueta ${g}`} style={{ width: 18, height: 18, border: 0, padding: 0, background: 'none' }} />#{g}</label>)}</div></div> })()}
</Sec>
        <Sec id="avisos" {...p} icon="🔔" title="Lembretes e foco" sub={s.reminders ? 'avisos ligados' : 'avisos, lugares, pomodoro'}>
        <div className="list-row"><span style={{ fontSize: 18 }}><Ic n="bell" /></span><div style={{ flex: 1 }}><b>Lembretes</b><div className="muted" style={{ fontSize: 12 }}>Aviso 10 min antes de cada evento e um resumo das entregas do dia (com o app aberto ou instalado).</div></div>
          <Btn variant={s.reminders ? 'sm primary' : 'sm'} onClick={async () => {
            if (s.reminders) return setSettings({ reminders: false })
            if (!('Notification' in window)) return toast('Este navegador não suporta notificações')
            const p = await Notification.requestPermission(); if (p === 'granted') { setSettings({ reminders: true }); toast('Lembretes ligados 🔔') } else toast('Permissão negada no navegador')
          }}>{s.reminders ? 'Ligados' : 'Ligar'}</Btn></div>
          <label className="row" style={{ gap: 8, marginTop: 10, fontSize: 13 }}><input type="checkbox" checked={!!s.naoPerturbeReuniao} onChange={e => setSettings({ naoPerturbeReuniao: e.target.checked || undefined })} /> <Ic n="bell-off" /> Não perturbe durante reuniões (os lembretes esperam o compromisso acabar)</label>
          <Lugares />
          <FimExpediente />
          <Pomodoro />
          <details className="list-row" style={{ display: 'block' }}><summary style={{ cursor: 'pointer' }}><b><Ic n="bell" /> Aviso para outro serviço (webhook)</b> <span className="muted" style={{ fontSize: 12 }}>{data.settings.webhookConcluir ? 'ligado' : 'desligado'}</span></summary>
            <div className="muted" style={{ fontSize: 12, margin: '6px 0' }}>Quando você concluir uma tarefa, o app manda o título, o projeto e o prazo para este endereço (ex.: Zapier, Make, n8n, Power Automate, canal do Teams).</div>
            <input className="input" type="url" placeholder="https://…" defaultValue={data.settings.webhookConcluir ?? ''} onBlur={e => { const v = e.target.value.trim(); setSettings({ webhookConcluir: /^https:\/\//.test(v) ? v : undefined }); if (v && !/^https:\/\//.test(v)) toast('O endereço precisa começar com https://') }} aria-label="Endereço do webhook" />
          </details>
        </Sec>
        <Sec id="dados" {...p} icon="💾" title="Dados" sub="backup, exportar, importar">
          <Backups />
          <details className="aj-mais"><summary><Ic n="upload" /> Exportar</summary><div className="row wrap">
            <Btn variant="sm ghost" onClick={async () => download(await buildWorkbook(data), 'Kairotec-Planner.xlsx')}><Icon n="sheet" /> Baixar .xlsx</Btn>
            <Btn variant="sm ghost" onClick={() => download(new Blob([JSON.stringify(data, null, 2)]), `kairotec-backup-${iso(new Date())}.json`)}><Icon n="download" /> Backup .json</Btn>
            <Btn variant="sm ghost" onClick={async () => { const { tudoEmMarkdown } = await import('../lib/exportmd'); download(new Blob([tudoEmMarkdown(data)], { type: 'text/markdown' }), `kairotec-tudo-${iso(new Date())}.md`) }}><Ic n="download" /> Tudo em Markdown</Btn>
            <Btn variant="sm ghost" title="Um arquivo .md por página, com pastas e [[links]], pronto para abrir no Obsidian" onClick={async () => { const [{ paginasObsidian }, { zipar }] = await Promise.all([import('../lib/obsidian'), import('../lib/zip')]); download(zipar(paginasObsidian(data)), `kairotec-obsidian-${iso(new Date())}.zip`); toast('🗃️ Caderno exportado para o Obsidian: descompacte dentro do seu cofre') }}><Ic n="archive" /> Obsidian (.zip)</Btn>
            <Btn variant="sm ghost" title="Tarefas abertas no formato de importação do Todoist (também abre no TickTick)" onClick={async () => { const { paraTodoistCsv } = await import('../lib/todoist'); download(new Blob(['\ufeff' + paraTodoistCsv(data)], { type: 'text/csv' }), 'kairotec-para-todoist.csv') }}><Ic n="check" /> Todoist (.csv)</Btn>
          </div></details>
          <details className="aj-mais"><summary><Ic n="inbox" /> Importar ou restaurar uma parte</summary><div className="row wrap">
            <Btn variant="sm ghost" onClick={() => window.dispatchEvent(new Event('kairotec:import'))}><Ic n="inbox" /> Importar planilha</Btn>
            <label className="btn sm ghost" title="Abre um arquivo de projeto exportado por alguém ( no projeto)"><Ic n="package" /> Importar projeto<input type="file" accept=".json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const { importarPacote } = await import('../lib/pacoteProjeto'); const r = importarPacote(data, await f.text()); replaceAll(r.data); toast(`📦 Projeto ${r.nome} importado com ${r.n} tarefas`) } catch (er) { toast((er as Error).message.includes('Kairotec') ? (er as Error).message : 'Não consegui ler esse arquivo') } }} /></label>
            <label className="btn sm ghost" title="Escolha um backup e traga só as notas, só as tarefas ou só a agenda, sem mexer no resto"><Icon n="cloud" /> Restaurar só uma parte<input type="file" accept=".json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { setParcial(JSON.parse(await f.text()) as Data) } catch { toast('Arquivo inválido') } }} /></label>
          </div></details>
          <Lixeira />
          <OndeEsta />
          <details className="aj-mais"><summary><Ic n="stethoscope" /> Cuidar e limpar</summary><div className="row wrap">
            <Btn variant="sm ghost" title="Procura itens quebrados (duplicados, apontando para coisa apagada…) e conserta" onClick={async () => { const { verificarSaude } = await import('../lib/saude'); const r = verificarSaude(data); if (!r.problemas.length) { toast('🩺 Tudo certo com seus dados'); return } replaceAll(r.data); toast(`🩺 Consertei: ${r.problemas.join('; ')}`) }}><Ic n="stethoscope" /> Verificar dados</Btn>
            <Btn variant="sm ghost" title="Apaga de vez a lixeira com mais de 30 dias e versões antigas das páginas (fica só as 10 últimas)" onClick={async () => { const { liberarEspaco } = await import('../lib/saude'); const r = liberarEspaco(data); if (!r.kb && !r.removidos) { toast('Nada antigo para apagar 🧹'); return } if (!await confirmar(`Apagar de vez ${r.removidos} item(ns) da lixeira com mais de 30 dias e versões antigas das páginas? Libera ~${r.kb} KB.`, { ok: 'Liberar espaço', perigo: true })) return; replaceAll(r.data); toast(`🧹 ${r.kb} KB liberados`) }}><Ic n="brush-cleaning" /> Liberar espaço</Btn>
            <Btn variant="sm ghost" title="Abre o app com dados de exemplo, para mostrar a alguém sem expor os seus" onClick={() => { const u = `${location.pathname}?convidado=1`; if (window.kairotecDesktop) location.href = u; else window.open(u, '_blank') }}><Ic n="eye" /> Modo convidado</Btn>
            <Btn variant="sm ghost" onClick={async () => { if (await confirmar('Apagar todas as tarefas, eventos, notas e projetos de exemplo (e os seus)? Tema, nome e conexões ficam. Dá para desfazer logo em seguida.', { ok: 'Começar do zero', perigo: true })) startFresh() }}><Ic n="sparkles" /> Começar do zero</Btn>
            <Btn variant="sm ghost" style={{ color: 'var(--bad)', marginLeft: 'auto' }} onClick={async () => { if (await confirmar('Apagar TODOS os dados locais? (o arquivo de nuvem não é apagado)', { ok: 'Apagar tudo', perigo: true })) { clearData().then(() => location.reload()) } }}>Resetar app</Btn>
          </div></details>
        </Sec>
        <Sec id="ajuda" {...p} icon="❓" title="Ajuda e app" sub={mobile ? 'dicas, instalar, problemas' : 'atalhos, dicas, problemas'}>
          <div className="list-row"><span style={{ fontSize: 18 }}><Ic n="search" /></span><div style={{ flex: 1 }}><b>Como faço…</b><div className="muted" style={{ fontSize: 12 }}>Busque uma dúvida e veja onde fica cada coisa.</div></div>
            <Btn variant="sm" onClick={() => window.dispatchEvent(new Event('kairotec:ajuda'))}>Abrir</Btn></div>
        <div className="list-row"><span style={{ fontSize: 18 }}><Ic n="compass" /></span><div style={{ flex: 1 }}><b>Tour com a Kai</b><div className="muted" style={{ fontSize: 12 }}>Ela mostra onde fica cada coisa.</div></div>
          <Btn variant="sm" onClick={() => setSettings({ tourKai: false })}>Começar</Btn></div>
        <div className="list-row"><span style={{ fontSize: 18 }}><Ic n="hand" /></span><div style={{ flex: 1 }}><b>Boas-vindas</b><div className="muted" style={{ fontSize: 12 }}>Ver de novo a configuração inicial.</div></div>
          <Btn variant="sm" onClick={() => setSettings({ onboarded: false })}>Rever</Btn></div>
          {!mobile && <details className="aj-mais"><summary><Ic n="keyboard" /> Atalhos</summary><Atalhos /></details>}
          {!window.kairotecDesktop && <details className="aj-mais"><summary><Ic n="monitor" /> Instalar como app</summary><Instalar /></details>}
          <details className="aj-mais"><summary><Ic n="stethoscope" /> Diagnóstico</summary><Diagnostico /></details>
          <a className="btn sm ghost" style={{ marginTop: 8 }} href="https://mesferatus.github.io/kairotec/privacidade.html" target="_blank" rel="noreferrer"><Ic n="shield" /> Política de privacidade</a>
        </Sec>
      </motion.div>
      <RestaurarParte backup={parcial} fechar={() => setParcial(undefined)} />
    </div>
    {!mobile && <div className="aj-pane" ref={setPane} />}
    </div>
  </Page>
}

function Diagnostico() {
  const { toast } = useAcoes()
  const [xs, setXs] = useState(lerErros)
  return <div style={{ display: 'grid', gap: 8 }}>
    <div className="muted" style={{ fontSize: 12.5 }}>Quando algo falha (sincronização, Excel, Outlook, uma tela), o erro fica anotado aqui, só neste aparelho. Copie e me mande se algo estiver estranho.</div>
    {xs.length ? <div style={{ maxHeight: 220, overflow: 'auto', fontSize: 12, fontFamily: 'ui-monospace, monospace', display: 'grid', gap: 4 }}>
      {[...xs].reverse().map((x, i) => <div key={i} className="list-row" style={{ display: 'block', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}><b>{new Date(x.t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · {x.onde ?? '?'}</b>{'\n'}{x.m.split('\n')[0]}</div>)}
    </div> : <div className="muted" style={{ fontSize: 13 }}>Nenhum erro anotado</div>}
    <div className="row wrap" style={{ gap: 8 }}>
      <Btn variant="sm" onClick={() => navigator.clipboard.writeText(relatorio()).then(() => toast('Relatório copiado'), () => toast('Não deu para copiar'))}>Copiar relatório</Btn>
      <Btn variant="sm ghost" title="No celular abre o Compartilhar (WhatsApp, e-mail…); no PC baixa um arquivo .txt" onClick={async () => {
        const txt = relatorio(), nome = `kairotec-diagnostico-${iso(new Date())}.txt`
        try { if (navigator.share) { await navigator.share({ title: 'Diagnóstico do Kairotec', text: txt }); return } } catch { return }
        download(new Blob([txt], { type: 'text/plain' }), nome); toast('📄 Relatório salvo · é só anexar e me mandar')
      }}><Ic n="upload" /> Enviar relatório</Btn>
      <Btn variant="sm ghost" title="Abre a página de problemas do projeto no GitHub já com o relatório (você revisa antes de enviar)" onClick={async () => {
        const oque = await perguntar('Em uma frase: o que você estava fazendo quando deu o problema?', { ok: 'Continuar', placeholder: 'ex.: arrastei uma tarefa para sexta e ela sumiu' }); if (oque === null) return
        const corpo = `**O que aconteceu:**\n\n${oque.trim() || '(descreva aqui)'}\n\n**Tela:** ${localStorage.getItem('kairotec:view') ?? '?'} · **Aparelho:** ${navigator.userAgent.slice(0, 120)}\n\n**Diagnóstico:**\n\`\`\`\n${relatorio().slice(0, 5000)}\n\`\`\``
        window.open(`https://github.com/mesferatus/kairotec/issues/new?title=${encodeURIComponent(oque.trim() ? 'Problema: ' + oque.trim().slice(0, 60) : 'Problema no app')}&body=${encodeURIComponent(corpo)}`, '_blank')
      }}><Ic n="bug" /> Relatar no GitHub</Btn>
      {!!xs.length && <Btn variant="sm ghost" onClick={() => { limparErros(); setXs([]) }}>Limpar</Btn>}
    </div>
  </div>
}

function Lixeira() {
  const { data, restoreBin } = useStore()
  const [q, setQ] = useState('')
  const l = data.lixeira ?? []
  if (!l.length) return null
  const filtro = l.filter(x => !q.trim() || ((x.item as { title?: string }).title ?? '').toLowerCase().includes(q.trim().toLowerCase()))
  return <details className="adv"><summary><Ic n="trash-2" /> Lixeira ({l.length}) · 30 dias</summary>
    <div className="row" style={{ gap: 6, margin: '6px 0' }}>
      <input className="input" style={{ flex: 1 }} placeholder="Buscar na lixeira…" value={q} onChange={e => setQ(e.target.value)} />
      {filtro.length > 1 && <Btn variant="sm ghost" onClick={async () => { if (!await confirmar(`Restaurar ${filtro.length} itens?`, { ok: 'Restaurar' })) return; filtro.forEach(x => restoreBin((x.item as { id: string }).id)) }}>Restaurar {q.trim() ? 'estes' : 'todos'} ({filtro.length})</Btn>}
    </div>
    {filtro.slice(0, 80).map(x => { const it = x.item as { id: string; title: string }
      return <div key={it.id + x.at} className="row" style={{ justifyContent: 'space-between', padding: '4px 0' }}>
        <span>{comIcones(x.kind === 'task' ? '✅' : '📅')} {it.title} <small className="muted">· {new Date(x.at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}</small></span>
        <Btn onClick={() => restoreBin(it.id)}>Restaurar</Btn></div> })}
    {!filtro.length && <div className="muted" style={{ fontSize: 13 }}>Nada com esse nome.</div>}
  </details>
}

function SyncPass() {
  const { toast } = useAcoes()
  const [on, setOn] = useState(hasSyncPass())
  const [v, setV] = useState('')
  return <details className="adv"><summary><Ic n="lock-keyhole" /> Criptografar com minha senha {on ? '· ligado' : ''}</summary>
    <div className="muted" style={{ fontSize: 12, margin: '6px 0' }}>Use a mesma senha em todos os aparelhos. Ela fica só no aparelho — se esquecer, os dados da nuvem não abrem (os do aparelho continuam).</div>
    <div className="row" style={{ gap: 6 }}><input className="input" type="password" placeholder={on ? 'Nova senha' : 'Senha'} value={v} onChange={e => setV(e.target.value)} />
      <Btn variant="sm primary" onClick={() => { if (v.length < 6) { toast('Use pelo menos 6 caracteres'); return } setSyncPass(v); setV(''); setOn(true); toast('🔐 Sincronização criptografada') }}>Salvar</Btn>
      {on && <Btn variant="sm ghost" onClick={() => { setSyncPass(); setOn(false); toast('Criptografia desligada') }}>Tirar</Btn>}</div>
  </details>
}

/** Instala o site como app (Edge/Chrome) — não precisa de .exe nem de permissão de administrador. */
function Instalar() {
  const w = window as unknown as { kInstall?: Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> } }
  const [pode, setPode] = useState(!!w.kInstall)
  const inst = matchMedia('(display-mode: standalone)').matches
  useEffect(() => { const on = () => setPode(true); window.addEventListener('kairotec:installable', on); return () => window.removeEventListener('kairotec:installable', on) }, [])
  if (inst) return <div className="muted" style={{ fontSize: 13 }}><Ic n="circle-check" /> Você já está usando o app instalado.</div>
  return <div>
    <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>Se o TI bloquear o .exe, instale pelo navegador: vira um app com ícone, janela própria e funciona offline. Os dados ficam neste computador.</p>
    {pode ? <button className="btn sm" onClick={async () => { const e = w.kInstall; if (!e) return; await e.prompt(); await e.userChoice.catch(() => null); w.kInstall = undefined; setPode(false) }}><Ic n="monitor" /> Instalar agora</button>
      : <div className="muted" style={{ fontSize: 12.5 }}>No Edge: menu <b>⋯</b> → <b>Aplicativos</b> → <b>Instalar este site como aplicativo</b>. No Chrome: ícone de instalar na barra de endereço.</div>}
  </div>
}

/** Ajustes → Atalhos: clique em "trocar" e aperte a tecla nova. */
function Atalhos() {
  const { data, setSettings, toast } = useStore()
  const meus = data.settings.atalhos
  const [gravando, setGravando] = useState<AcaoAtalho | null>(null)
  useEffect(() => {
    if (!gravando) return
    const h = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation()
      if (e.key === 'Escape') { setGravando(null); return }
      const c = combo(e); if (!c) return
      const outro = quemUsa(meus, c, gravando)
      if (outro) { toast(`${mostrar(c)} já é de “${outro.nome}”`); return }
      setSettings({ atalhos: { ...meus, [gravando]: c } }); toast(`Pronto: ${mostrar(c)}`); setGravando(null)
    }
    window.addEventListener('keydown', h, true); return () => window.removeEventListener('keydown', h, true)
  }, [gravando, meus, setSettings, toast])
  return <div className="atalhos">
    {ACOES_ATALHO.map(a => <div key={a.id} className="list-row"><span style={{ flex: 1 }}>{a.nome}</span>
      <kbd className={gravando === a.id ? 'grav' : ''}>{gravando === a.id ? 'aperte a tecla…' : mostrar(atalhoDe(meus, a.id))}</kbd>
      <Btn variant="sm" onClick={() => setGravando(g => g === a.id ? null : a.id)}>{gravando === a.id ? 'Cancelar' : 'Trocar'}</Btn>
      {meus?.[a.id] && <Btn variant="sm ghost" onClick={() => { const { [a.id]: _, ...resto } = meus; void _; setSettings({ atalhos: resto }) }}>Padrão</Btn>}</div>)}
    <small className="muted">Teclas sozinhas (como N) só valem fora dos campos de texto. Com Ctrl ou Alt valem em qualquer lugar.</small>
  </div>
}

/** Tamanho da letra em cada tela (90% a 130%). */
function FontePorTela() {
  const { data, setSettings } = useStore()
  const f = data.settings.fontePorTela ?? {}
  const TELAS: [string, string][] = [['inicio', 'Início'], ['calendario', 'Calendário'], ['entregas', 'Entregas'], ['notas', 'Notas'], ['assistente', 'Kai'], ['insights', 'Insights']]
  const mudar = (id: string, v: number) => { const n = { ...f, [id]: v }; if (v === 100) delete n[id]; setSettings({ fontePorTela: Object.keys(n).length ? n : undefined }) }
  return <details className="fonte-tela"><summary><Ic n="a-large-small" /> Tamanho da letra por tela</summary>
    {TELAS.map(([id, nome]) => <label key={id} className="row" style={{ gap: 8, fontSize: 13 }}><span style={{ width: 90 }}>{nome}</span>
      <input type="range" min={90} max={130} step={5} value={f[id] ?? 100} onChange={e => mudar(id, Number(e.target.value))} aria-label={`Tamanho da letra em ${nome}`} style={{ flex: 1 }} /><span className="mono" style={{ width: 44 }}>{f[id] ?? 100}%</span></label>)}
  </details>
}

/** Ciclos do pomodoro (foco, pausa, pausa longa a cada N). */
function Pomodoro() {
  const { data, setSettings } = useStore()
  const c = data.settings.pomodoro ?? { foco: 25, pausa: 5, longa: 15, cada: 4 }
  const campo = (k: keyof typeof c, l: string, max: number) => <label className="row" style={{ gap: 6 }}>{l} <input className="input" type="number" min={1} max={max} value={c[k]} onChange={e => setSettings({ pomodoro: { ...c, [k]: Math.max(1, Math.min(max, Number(e.target.value) || 1)) } })} style={{ width: 64 }} aria-label={l} /></label>
  return <details className="list-row" style={{ display: 'block' }}><summary style={{ cursor: 'pointer' }}><b><Ic n="timer" /> Pomodoro</b> <span className="muted" style={{ fontSize: 12 }}>{c.foco}/{c.pausa} min · longa de {c.longa} a cada {c.cada}</span></summary>
    <div className="row wrap" style={{ gap: 12, marginTop: 8, fontSize: 13 }}>{campo('foco', 'Foco (min)', 120)}{campo('pausa', 'Pausa', 60)}{campo('longa', 'Pausa longa', 90)}{campo('cada', 'Longa a cada', 12)}
      {([[25, 5, 15, 4], [50, 10, 20, 3], [90, 15, 30, 2]] as const).map(([f, p, l, k]) => <button key={f} className="chip" onClick={() => setSettings({ pomodoro: { foco: f, pausa: p, longa: l, cada: k } })}>{f}/{p}</button>)}</div>
  </details>
}

/** Fim de expediente: depois do horário, as tarefas dos projetos escolhidos somem do Início e das Entregas. */
function FimExpediente() {
  const { data, setSettings } = useStore()
  const c = data.settings.fimExpediente ?? { hora: '18:00', projetos: [] }
  const mudar = (p: Partial<typeof c>) => { const n = { ...c, ...p }; setSettings({ fimExpediente: n.projetos.length ? n : undefined }) }
  return <details className="list-row" style={{ display: 'block' }}><summary style={{ cursor: 'pointer' }}><b><Ic n="moon" /> Fim de expediente</b> <span className="muted" style={{ fontSize: 12 }}>{c.projetos.length ? `a partir das ${c.hora} · ${c.projetos.length} projeto(s)` : 'desligado'}</span></summary>
    <div className="muted" style={{ fontSize: 12, margin: '6px 0' }}>Depois do horário (e no fim de semana) as tarefas destes projetos de trabalho somem do Início e das Entregas. Dá para mostrar de novo com um toque.</div>
    <div className="row wrap" style={{ gap: 6 }}>{data.projects.filter(p => !p.arquivado).map(p => <button key={p.id} className={`chip ${c.projetos.includes(p.id) ? 'on' : ''}`} onClick={() => mudar({ projetos: c.projetos.includes(p.id) ? c.projetos.filter(x => x !== p.id) : [...c.projetos, p.id] })}>{p.name}</button>)}</div>
    <div className="row" style={{ gap: 8, marginTop: 8, fontSize: 13 }}>Esconder a partir das <input className="input" type="time" value={c.hora} onChange={e => mudar({ hora: e.target.value || '18:00' })} style={{ width: 110 }} aria-label="Horário do fim do expediente" />
      <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={c.fds !== false} onChange={e => mudar({ fds: e.target.checked ? undefined : false })} /> e no fim de semana</label></div>
  </details>
}

/** Lugares salvos para lembretes "quando eu chegar na empresa". */
function Lugares() {
  const { data, setSettings, toast } = useStore()
  const ls = data.settings.lugares ?? []
  const salvarAqui = async () => {
    if (!('geolocation' in navigator)) return toast('Este aparelho não informa a localização')
    const nome = await perguntar('Nome deste lugar (ex.: Empresa, Casa)', { ok: 'Salvar' }); if (!nome?.trim()) return
    navigator.geolocation.getCurrentPosition(p => {
      setSettings({ lugares: [...ls.filter(l => l.nome.toLowerCase() !== nome.trim().toLowerCase()), { id: Math.random().toString(36).slice(2, 9), nome: nome.trim(), lat: p.coords.latitude, lon: p.coords.longitude, raio: 250 }] })
      toast(`📍 “${nome.trim()}” salvo. Diga à Kai: “me lembra de X quando chegar ${/^(empresa|casa|academia|escola|faculdade)/i.test(nome.trim()) ? 'na ' : 'em '}${nome.trim().toLowerCase()}”`)
    }, () => toast('Não consegui a localização: permita o acesso à localização para o Kairotec'), { enableHighAccuracy: true, timeout: 20000 })
  }
  return <details className="onde-esta"><summary><Ic n="map-pin" /> Lugares (lembretes ao chegar)</summary>
    <p className="muted" style={{ fontSize: 12, margin: '4px 0 8px' }}>A Kai avisa quando você chega num lugar salvo. Funciona com o app aberto ou usado há pouco; com ele fechado, ela confere assim que você abrir.</p>
    {ls.map(l => <div key={l.id} className="row" style={{ gap: 8, fontSize: 13, margin: '4px 0' }}><span style={{ flex: 1 }}><Ic n="map-pin" /> {l.nome}</span>
      <select className="input" style={{ width: 110 }} aria-label={`Distância de ${l.nome}`} value={l.raio} onChange={e => setSettings({ lugares: ls.map(x => x.id === l.id ? { ...x, raio: +e.target.value } : x) })}>
        {[100, 250, 500, 1000].map(r => <option key={r} value={r}>até {r < 1000 ? `${r} m` : '1 km'}</option>)}</select>
      <button className="btn ghost sm icon" aria-label={`Apagar ${l.nome}`} onClick={() => setSettings({ lugares: ls.filter(x => x.id !== l.id) })}>✕</button></div>)}
    <button className="btn sm" onClick={() => void salvarAqui()}>＋ Salvar onde estou agora</button>
    <p className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>No celular Android, o aviso chega até com o app fechado se a localização do Kairotec estiver em <b>Permitir o tempo todo</b> (Configurações do Android → Apps → Kairotec → Permissões → Localização).</p>
  </details>
}

/** O que está guardado onde: aparelho, backups, nuvem, Excel e anexos. */
function OndeEsta() {
  const { data } = useStore()
  const [uso, setUso] = useState<{ usado: number; total: number } | null>(null)
  const [nBk, setNBk] = useState<number | null>(null)
  useEffect(() => { navigator.storage?.estimate?.().then(e => setUso({ usado: e.usage ?? 0, total: e.quota ?? 0 })).catch(() => {}); listBackups().then(b => setNBk(b.length)) }, [])
  const mb = (n: number) => n > 1e9 ? `${(n / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.max(.1, n / 1e6).toFixed(1).replace('.', ',')} MB`
  const anexos = data.tasks.reduce((s, t) => s + (t.anexos?.length ?? 0), 0)
  const linhas: [string, string, string][] = [
    ['📱', 'Neste aparelho', `${data.tasks.length} tarefas, ${data.notes.filter(n => !n.trashed).length} páginas, ${data.events.length} eventos${uso ? ` · ${mb(uso.usado)} usados${uso.total ? ` de ${mb(uso.total)}` : ''}` : ''}`],
    ['💾', 'Backups', nBk === null ? '…' : nBk ? `${nBk} cópias diárias neste aparelho${window.kairotecDesktop ? ' + arquivo na pasta de backup' : ''}` : 'ainda nenhum'],
    ['☁️', 'Sincronização', data.settings.autoCloud ? `ligada${data.settings.sincSenha ? ' (cifrada com sua senha)' : ''}` : 'desligada (os dados não saem do aparelho)'],
    ['📗', 'Excel / OneDrive', data.settings.autoExcel || data.settings.msExcel ? 'planilha atualizada sozinha' : 'desligado'],
    ['📎', 'Anexos', anexos ? `${anexos} arquivos, guardados só neste aparelho` : 'nenhum'],
    ['🔒', 'Senhas e tokens', 'cifrados neste aparelho'],
    ...(() => { const t = temposDasTelas(), ks = Object.keys(t); return ks.length ? [['⏱️', 'Telas pesadas', ks.map(k => `${k} abre em ~${t[k]} ms`).join(' · ') + (Object.values(t).some(v => v > 800) ? ' (lento: experimente “Menos animação”)' : '')] as [string, string, string]] : [] })(),
    ...(() => { const a = tempoDeAbertura(); return a ? [['⚡', 'Abertura', `abre em ~${(a.mediana / 1000).toFixed(1).replace('.', ',')} s${a.anterior ? ` (versão anterior: ~${(a.anterior / 1000).toFixed(1).replace('.', ',')} s)` : ''}`] as [string, string, string]] : [] })(),
  ]
  return <details className="onde-esta"><summary><Ic n="map" /> O que está guardado onde</summary>
    {linhas.map(([i, t, d]) => <div key={t} className="row" style={{ gap: 10, fontSize: 13, padding: '4px 0' }}><span>{comIcones(i)}</span><b style={{ width: 130 }}>{t}</b><span className="muted" style={{ flex: 1 }}>{d}</span></div>)}
  </details>
}

/** Restaurar só uma parte de um backup: escolhe o que volta (notas, tarefas, agenda…) e o resto fica como está. */
function RestaurarParte({ backup, fechar }: { backup?: Data; fechar: () => void }) {
  const { data, replaceAll, toast } = useStore()
  const PARTES = [['notes', '📝 Notas e páginas'], ['diarioDias', '📔 Diário'], ['tasks', '✅ Tarefas'], ['events', '📅 Agenda'], ['projects', '📁 Projetos'], ['habitos', '🌱 Hábitos'], ['listas', '📋 Listas'], ['metas', '🎯 Metas']] as const
  const [sel, setSel] = useState<string[]>(['notes'])
  const [modo, setModo] = useState<'juntar' | 'trocar'>('juntar')
  if (!backup) return null
  const qtd = (k: string) => ((backup as unknown as Record<string, unknown[]>)[k] ?? []).length
  const aplicar = () => {
    const novo = { ...data } as unknown as Record<string, unknown[]>, b = backup as unknown as Record<string, { id: string }[]>
    for (const k of sel) {
      const atual = (novo[k] ?? []) as { id: string }[], vem = b[k] ?? []
      // juntar: traz de volta o que sumiu ou mudou, sem apagar o que você criou depois do backup
      novo[k] = modo === 'trocar' ? vem : [...atual.filter(x => !vem.some(y => y.id === x.id)), ...vem]
    }
    replaceAll(novo as unknown as Data); toast(`♻️ Restaurado: ${sel.map(k => semEmoji(PARTES.find(p => p[0] === k)?.[1] ?? '')).join(', ')} · Ctrl+Z desfaz`); fechar()
  }
  return <Modal open onClose={fechar} title="♻️ Restaurar só uma parte" footer={<><button className="btn ghost" onClick={fechar}>Cancelar</button><button className="btn primary" disabled={!sel.length} onClick={aplicar}>Restaurar</button></>}>
    <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>Backup de {backup.updatedAt ? new Date(backup.updatedAt).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'data desconhecida'}. O que voltar?</p>
    {PARTES.filter(([k]) => qtd(k)).map(([k, l]) => <label key={k} className="list-row" style={{ cursor: 'pointer' }}><input type="checkbox" checked={sel.includes(k)} onChange={e => setSel(x => e.target.checked ? [...x, k] : x.filter(y => y !== k))} /><span style={{ flex: 1 }}>{comIcones(l)}</span><span className="muted">{qtd(k)}</span></label>)}
    <div className="row" style={{ gap: 6, marginTop: 10 }}><button className={`chip ${modo === 'juntar' ? 'on' : ''}`} onClick={() => setModo('juntar')}>Juntar com o que tenho</button><button className={`chip ${modo === 'trocar' ? 'on' : ''}`} onClick={() => setModo('trocar')}>Trocar pelo do backup</button></div>
    <small className="aj-dica">{modo === 'juntar' ? 'Os itens do backup voltam (e ganham da versão atual se forem os mesmos); o que você criou depois continua.' : 'A parte escolhida fica exatamente como estava no backup; o que foi criado depois some.'}</small>
  </Modal>
}
