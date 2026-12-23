import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore, uid } from '../lib/store'
import { Btn, Icon, Empty, spring, Modal, useIsMobile } from '../components/ui'
import { abrirEmJanela } from '../lib/janela'
import { COVERS, ICONS, coverBg } from '../lib/art'
import { TEMPLATES } from '../lib/blocks'
import type { Note } from '../lib/types'
import { cellValue } from '../lib/dbschema'
import { PageMap } from '../components/PageMap'
import { Database, PropValue, newDb } from '../components/Database'
import { download } from '../lib/sync'
import { takeNote, avisarNotaAberta } from '../lib/nav'
import { BuscaPagina } from '../components/BuscaPagina'
import { summarize, extractActions, toChecklist, suggestTags } from '../lib/kaidoc'
import { applyActions, describe, type Action } from '../lib/ai'
import { bnToMd, inlineMd, mdInline, mdToBn, type BnBlock } from '../lib/bn'
import type { KaiTool } from '../components/NotionEditor'
import { KaiFace } from '../components/Kai'
import { confirmar, perguntar } from '../components/Dialogo'
import { cifrar, cifrarCom, decifrar } from '../lib/cofre'
import { abrirMenu } from '../lib/menuContexto'
import { clicavel } from '../lib/clicavel'
import { diffLinhas, ladoALado } from '../lib/diff'
import { compartilharNota, linkNota, pararNota } from '../lib/sharenota'
import { canShareLive, WEB_URL } from '../lib/sharelist'

const NotionEditor = lazy(() => import('../components/NotionEditor').then(m => ({ default: m.NotionEditor })))
const tagsOf = (body: string) => [...new Set([...body.matchAll(/(?:^|\s)#([\p{L}\w-]+)/gu)].map(m => m[1]))]

/** Leva até o trecho citado no texto da página e faz ele piscar. */
function goToQuote(q: string) {
  const root = document.querySelector('.bn-editor'); if (!root) return
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n: Node | null
  const needle = q.slice(0, 60)
  while ((n = w.nextNode())) {
    const i = (n.textContent ?? '').indexOf(needle)
    if (i >= 0) {
      const r = document.createRange(); r.setStart(n, i); r.setEnd(n, Math.min((n.textContent ?? '').length, i + needle.length))
      const el = (n.parentElement?.closest('[data-content-type]') ?? n.parentElement) as HTMLElement
      el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.remove('cmt-flash'); void el.offsetWidth; el.classList.add('cmt-flash')
      const sel = getSelection(); sel?.removeAllRanges(); sel?.addRange(r); return
    }
  }
}

function Comments({ note, save, quem }: { note: Note; save: (p: Partial<Note>) => void; quem?: string }) {
  const [txt, setTxt] = useState('')
  const [resp, setResp] = useState<{ id: string; t: string } | null>(null)
  const quando = (at: string) => new Date(at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
  const responder = () => { if (!resp?.t.trim()) return; save({ comments: list.map(c => c.id === resp.id ? { ...c, done: false, respostas: [...(c.respostas ?? []), { id: Date.now().toString(36), text: resp.t.trim(), at: new Date().toISOString(), quem }] } : c) }); setResp(null) }
  const [quote, setQuote] = useState('')
  const list = note.comments ?? []
  // guarda o último texto selecionado dentro da página (o clique no campo apaga a seleção)
  useEffect(() => {
    const h = () => { const s = getSelection(); const t = s?.toString().trim() ?? ''; if (t && s?.anchorNode && (s.anchorNode.parentElement?.closest('.bn-editor'))) setQuote(t.slice(0, 300)) }
    document.addEventListener('selectionchange', h); return () => document.removeEventListener('selectionchange', h)
  }, [])
  const add = () => { if (!txt.trim()) return; save({ comments: [...list, { id: Date.now().toString(36), text: txt.trim(), at: new Date().toISOString(), quem, ...(quote ? { quote } : {}) }] }); setTxt(''); setQuote('') }
  return <div className="comments">
    <div className="side-sec" style={{ padding: '0 0 8px' }}>Comentários {list.length ? `· ${list.filter(c => !c.done).length} abertos` : ''}</div>
    <AnimatePresence initial={false}>{list.map(c => <motion.div key={c.id} layout className={`cmt ${c.done ? 'done' : ''}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
      <span className="cmt-a">💬</span><div style={{ flex: 1, minWidth: 0 }}>
        {c.quote && <button className="cmt-q" onClick={() => goToQuote(c.quote!)} title="Ir até o trecho">“{c.quote}”</button>}
        <div>{c.quem && <b className="cmt-quem">{c.quem} </b>}{c.text}</div><small className="muted">{quando(c.at)} · <button className="cmt-resp-b" onClick={() => setResp(r => r?.id === c.id ? null : { id: c.id, t: '' })}>Responder{c.respostas?.length ? ` (${c.respostas.length})` : ''}</button></small>
        {!!c.respostas?.length && <div className="cmt-resps">{c.respostas.map(r => <div key={r.id} className="cmt-r"><div>{r.quem && <b className="cmt-quem">{r.quem} </b>}{r.text}</div>
          <small className="muted">{quando(r.at)} <button className="cmt-resp-b" aria-label="Apagar resposta" onClick={() => save({ comments: list.map(x => x.id === c.id ? { ...x, respostas: x.respostas?.filter(y => y.id !== r.id) } : x) })}>apagar</button></small></div>)}</div>}
        {resp?.id === c.id && <input autoFocus className="input cmt-resp-i" placeholder="Sua resposta… (Enter)" value={resp.t} onChange={e => setResp({ id: c.id, t: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') responder(); if (e.key === 'Escape') setResp(null) }} />}</div>
      <button title={c.done ? 'Reabrir' : 'Resolver'} onClick={() => save({ comments: list.map(x => x.id === c.id ? { ...x, done: !x.done } : x) })}>{c.done ? '↺' : '✓'}</button>
      <button title="Excluir" onClick={() => save({ comments: list.filter(x => x.id !== c.id) })}>✕</button>
    </motion.div>)}</AnimatePresence>
    {quote && <div className="cmt-quote-new"><span>Comentando o trecho: “{quote.slice(0, 90)}{quote.length > 90 ? '…' : ''}”</span><button className="btn ghost icon sm" onClick={() => setQuote('')} aria-label="Sem trecho"><Icon n="x" s={12} /></button></div>}
    <div className="row"><input className="input" placeholder={quote ? 'Seu comentário sobre o trecho… (Enter)' : 'Selecione um trecho do texto para comentar nele, ou escreva aqui… (Enter)'} value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} /></div>
  </div>
}

export default function Notes() {
  const { data, upsertNote, removeNote, restoreNote, purgeNote, toast, replaceAll, setSettings } = useStore()
  const [sel, setSel] = useState<string | undefined>(() => takeNote() ?? data.notes.find(n => n.pinned)?.id ?? data.notes.find(n => !n.parentId)?.id)
  const [q, setQ] = useState('')
  const [listOpen, setListOpen] = useState(true)
  const [cofreAberto, setCofreAberto] = useState<{ id: string; doc?: unknown[]; body: string; chave: CryptoKey } | null>(null)
  const [lado, setLado] = useState<string | null>(null)
  const isMob = useIsMobile()
  const [picker, setPicker] = useState<'icon' | 'cover' | 'tpl' | 'menu' | 'move' | 'hist' | 'ladoEscolher' | null>(null)
  const [trashOpen, setTrashOpen] = useState(false)
  // como no AppFlowy: o painel de páginas recolhe (« / Ctrl+\\) e cada seção abre e fecha; fica lembrado neste aparelho
  const [painel, setPainel] = useState(() => localStorage.getItem('kairotec:notas-painel') !== '0')
  const [fechadas, setFechadas] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('kairotec:notas-secoes') ?? '[]') } catch { return [] } })
  const togglePainel = () => setPainel(v => { localStorage.setItem('kairotec:notas-painel', v ? '0' : '1'); return !v })
  const toggleSec = (k: string) => setFechadas(f => { const n = f.includes(k) ? f.filter(x => x !== k) : [...f, k]; localStorage.setItem('kairotec:notas-secoes', JSON.stringify(n)); return n })
  const aberta = (k: string) => !fechadas.includes(k)
  const [ordemPag, setOrdemPag] = useState<'manual' | 'az' | 'recentes'>(() => (localStorage.getItem('kairotec:notas-ordem') as 'az') || 'manual')
  const trocarOrdem = () => setOrdemPag(o => { const n = o === 'manual' ? 'az' : o === 'az' ? 'recentes' : 'manual'; localStorage.setItem('kairotec:notas-ordem', n); toast(`Páginas em ordem ${n === 'manual' ? 'manual (arraste)' : n === 'az' ? 'alfabética' : 'de edição recente'}`); return n })
  const mdIn = useRef<HTMLInputElement>(null)
  const importarMd = async (files: FileList | null) => {
    if (!files?.length) return
    let n = 0
    for (const f of [...files].slice(0, 50)) {
      const ext = f.name.split('.').pop()?.toLowerCase()
      // Word e PDF viram páginas editáveis (título = nome do arquivo)
      if (ext === 'docx' || ext === 'pdf') {
        if (f.size > 40e6) continue
        try {
          const nome = f.name.replace(/\.(docx|pdf)$/i, '')
          const corpo = ext === 'docx' ? await (await import('../lib/docx')).docxParaMd(f)
            : await (async () => { const { pdfText, pdfToMd } = await import('../lib/pdf'); const r = await pdfText(await f.arrayBuffer()); return r.text ? pdfToMd(f.name, r.text, []) : '' })()
          if (corpo) { create({ title: nome.slice(0, 120), body: corpo, icon: ext === 'docx' ? '📝' : '📕', folder: 'Importadas' }); n++ }
        } catch { toast(`Não consegui ler ${f.name}`) }
        continue
      }
      if (f.size > 2 * 1024 * 1024) continue
      const txt = await f.text(), m = txt.match(/^#\s+(.+)$/m)
      create({ title: (m?.[1] ?? f.name.replace(/\.(md|markdown|txt)$/i, '')).trim().slice(0, 120), body: m ? txt.replace(m[0], '').trim() : txt, icon: '📄', folder: 'Importadas' }); n++
    }
    toast(`${n} ${n === 1 ? 'página importada' : 'páginas importadas'} 📥`)
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') { e.preventDefault(); togglePainel() }
      // Ctrl+F / Ctrl+H: buscar (e trocar) dentro da página aberta
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key.toLowerCase() === 'f' || e.key.toLowerCase() === 'h') && document.querySelector('.notes .bn-editor')) { e.preventDefault(); setBusca(true) }
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [])
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  const ed = useRef<any>(null)
  const [kaiMenu, setKaiMenu] = useState(false)
  const [leitura, setLeitura] = useState(false) // modo leitura: sem botões, letra maior, sem editar
  const [busca, setBusca] = useState(false)
  const [rev, setRev] = useState(0)
  const [kaiOut, setKaiOut] = useState<{ acts: Action[]; on: Record<number, boolean> } | null>(null)
  useEffect(() => { setKaiOut(null); setKaiMenu(false); setLeitura(false); setBusca(false); avisarNotaAberta(sel) }, [sel])
  const note = data.notes.find(n => n.id === sel)
  const notaLado = lado ? data.notes.find(n => n.id === lado && !n.trashed) : undefined
  // a mesma página editada em outra janela: recarrega o editor daqui com o texto novo
  const meuTexto = useRef<{ id?: string; body?: string }>({})
  useEffect(() => {
    if (!note || note.cofre) return
    const m = meuTexto.current
    if (m.id !== note.id) { meuTexto.current = { id: note.id, body: note.body }; return }
    if (note.body !== m.body) { m.body = note.body; setRev(r => r + 1) }
  }, [note?.id, note?.body]) // eslint-disable-line react-hooks/exhaustive-deps
  const ladoTexto = useRef<{ id?: string; body?: string; v: number }>({ v: 0 })
  if (notaLado && (ladoTexto.current.id !== notaLado.id || ladoTexto.current.body !== notaLado.body)) {
    if (ladoTexto.current.id === notaLado.id) ladoTexto.current.v++
    ladoTexto.current = { id: notaLado.id, body: notaLado.body, v: ladoTexto.current.v }
  }

  const open = (id?: string) => { setSel(id); setListOpen(false); setPicker(null) }
  useEffect(() => { const h = () => { create() }; window.addEventListener('kairotec:new-page', h); return () => window.removeEventListener('kairotec:new-page', h) })
  useEffect(() => { const h = (e: Event) => { takeNote(); open((e as CustomEvent<string>).detail) }; window.addEventListener('kairotec:open-note', h); return () => window.removeEventListener('kairotec:open-note', h) }, [])
  const kids = (id?: string) => data.notes.filter(n => !n.trashed && (n.parentId ?? undefined) === id && (id ? true : !n.parentId)).sort((a, b) =>
    ordemPag === 'az' ? a.title.localeCompare(b.title, 'pt-BR') : ordemPag === 'recentes' ? b.updatedAt.localeCompare(a.updatedAt) : (a.ordem ?? 1e9) - (b.ordem ?? 1e9) || a.title.localeCompare(b.title))
  const isDb = (id?: string) => !!data.notes.find(n => n.id === id)?.db
  const parentDb = note?.parentId ? data.notes.find(n => n.id === note.parentId && n.db) : undefined
  const crumbs = useMemo(() => { const c: Note[] = []; let p = note; while (p?.parentId) { p = data.notes.find(n => n.id === p!.parentId); if (p) c.unshift(p) } return c }, [note, data.notes])
  const backlinks = note ? data.notes.filter(n => !n.trashed && n.id !== note.id && n.body.includes(`[[${note.title}]]`)) : []
  const trash = data.notes.filter(n => n.trashed && !data.notes.find(p => p.id === n.parentId)?.trashed)
  const hits = q ? data.notes.filter(n => !n.trashed && (n.title + ' ' + n.body).toLowerCase().includes(q.toLowerCase())) : []

  const create = (opts: Partial<Note> = {}) => {
    const n = upsertNote({ title: '', icon: '📄', folder: 'Geral', body: '', ...opts })
    if (opts.parentId) upsertNote({ id: opts.parentId, expanded: true })
    open(n.id); if (!opts.title) { let k = 0; const f = () => { const el = document.querySelector('.ntitle') as HTMLInputElement | null; if (el && !el.value) el.focus(); else if (k++ < 20) setTimeout(f, 80) }; setTimeout(f, 120) } return n
  }
  const pdfIn = useRef<HTMLInputElement>(null)
  const [mapa, setMapa] = useState(false)
  const readPdf = async (f: File) => {
    if (f.size > 40e6) { toast('PDF grande demais (máx. 40 MB)'); return }
    toast('📄 A Kai está lendo o PDF…')
    try {
      const { pdfText, pdfToMd, ocrImages, pdfCanvases } = await import('../lib/pdf')
      const isImg = f.type.startsWith('image/')
      let text = '', pages = 1
      if (!isImg) { const bytes = await f.arrayBuffer(); const r = await pdfText(bytes.slice(0)); text = r.text; pages = r.pages
        if (!text) { if (!navigator.onLine) { toast('PDF escaneado: preciso de internet na 1ª vez para baixar o leitor de imagem'); return }
          toast('🔎 PDF escaneado — lendo a imagem (pode levar um minutinho)…'); text = await ocrImages(await pdfCanvases(bytes)) } }
      else { toast('🔎 Lendo a foto…'); text = await ocrImages([f]) }
      if (!text) { toast('Não achei texto nesse arquivo'); return }
      const name = f.name.replace(/\.(pdf|png|jpe?g|webp)$/i, '')
      const n = create({ title: name, icon: '📕', folder: 'PDFs', tags: ['pdf'], body: pdfToMd(f.name, text, summarize(text, 3)) })
      const acts = extractActions(data, text)
      if (acts.length) setTimeout(() => setKaiOut({ acts, on: Object.fromEntries(acts.map((_, i) => [i, true])) }), 60)
      toast(`📕 ${pages} ${pages === 1 ? 'página lida' : 'páginas lidas'}${acts.length ? ` · ${acts.length} ${acts.length === 1 ? 'tarefa encontrada' : 'tarefas encontradas'}` : ''}`)
      return n
    } catch (err) { toast('Não consegui ler esse PDF: ' + (err instanceof Error ? err.message : 'erro')) }
  }
  const newDatabase = (parentId?: string, title = 'Banco de dados') => create({ title, icon: '🗂️', parentId, db: newDb() })
  const duplicate = (n: Note) => { const c = upsertNote({ ...n, id: undefined, title: `${n.title} (cópia)`, pinned: false }); open(c.id); toast('Página duplicada') }
  const [outline, setOutline] = useState(false)
  const exportHtml = (n: Note, word = false) => { const ed0 = ed.current; const html = ed0?.blocksToFullHTML ? ed0.blocksToFullHTML(ed0.document) : `<pre>${n.body.replace(/</g, '&lt;')}</pre>`
    const css = word ? 'body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5}h1{font-size:20pt;color:#1f3864}h2{font-size:15pt;color:#2f5496}h3{font-size:12pt}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:4px 8px}img{max-width:16cm}'
      : 'body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 16px;line-height:1.6}img{max-width:100%}'
    const head = word ? '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->' : '<!doctype html><html><head><meta charset="utf-8">'
    Promise.resolve(html).then((h: string) => download(new Blob([`${word ? '\ufeff' : ''}${head}<title>${n.title.replace(/</g, '')}</title><style>${css}</style></head><body><h1>${n.icon ?? ''} ${n.title.replace(/</g, '&lt;')}</h1>${h}</body></html>`], { type: word ? 'application/msword' : 'text/html' }), `${n.title || 'pagina'}.${word ? 'doc' : 'html'}`)) }
  const [comparar, setComparar] = useState<{ at: string; title: string; body: string }>()
  const exportMd = (n: Note) => { download(new Blob([`# ${n.icon ?? ''} ${n.title}\n\n${n.body}`], { type: 'text/markdown' }), `${n.title || 'pagina'}.md`) }
  const descendants = (id: string): string[] => data.notes.filter(n => n.parentId === id).flatMap(n => [n.id, ...descendants(n.id)])
  const save = (p: Partial<Note>) => note && upsertNote({ id: note.id, ...p, ...(p.body !== undefined ? { tags: tagsOf(p.body) } : {}) })
  const tempoCofre = useRef<ReturnType<typeof setTimeout>>()
  const guardarCofre = (id: string, chave: CryptoKey, sal: string, doc: unknown[] | undefined, body: string) => {
    clearTimeout(tempoCofre.current)
    tempoCofre.current = setTimeout(() => { void cifrarCom(chave, sal, JSON.stringify({ doc, body })).then(cofre => upsertNote({ id, cofre })) }, 500)
  }
  const abrirCofre = async () => {
    if (!note?.cofre) return
    const senha = await perguntar(`Senha de "${note.title || 'Sem título'}"`, { senha: true, ok: 'Abrir' }); if (!senha) return
    try { const { texto, chave } = await decifrar(note.cofre, senha); const o = JSON.parse(texto) as { doc?: unknown[]; body: string }; setCofreAberto({ id: note.id, doc: o.doc, body: o.body ?? '', chave }) }
    catch { toast('Senha errada') }
  }
  const protegerSenha = async () => {
    if (!note) return
    if (note.cofre) {
      if (cofreAberto?.id !== note.id) { toast('Abra a página com a senha primeiro'); return }
      save({ cofre: undefined, doc: cofreAberto.doc, body: cofreAberto.body }); setCofreAberto(null); toast('Senha removida'); return
    }
    const s1 = await perguntar('Escolha uma senha para esta página. Se esquecer, não dá para recuperar.', { senha: true, ok: 'Continuar' }); if (!s1) return
    const s2 = await perguntar('Repita a senha', { senha: true, ok: 'Proteger' }); if (s2 !== s1) { if (s2 !== null) toast('As senhas não batem'); return }
    const { cofre } = await cifrar(JSON.stringify({ doc: note.doc, body: note.body }), s1)
    upsertNote({ id: note.id, cofre, doc: undefined, body: '', versions: [], tags: [] }); setCofreAberto(null)
    toast('🔐 Página protegida: o conteúdo agora fica cifrado')
  }
  const link = (title: string) => {
    const ex = data.notes.find(n => n.title.toLowerCase() === title.toLowerCase())
    if (ex) open(ex.id); else { create({ title, parentId: note?.id }); toast('Página criada') }
  }

  // Ferramentas da Kai na página (resumo, tarefas, checklist, tags) — tudo offline
  const kaiTool = (tool: KaiTool) => {
    const e = ed.current; setKaiMenu(false); if (!e || !note) return
    const md = bnToMd(e.document as BnBlock[])
    if (tool === 'resumir') {
      const s = summarize(md)
      if (!s.length) return toast('Escreva um pouco mais para eu resumir ✍️')
      e.insertBlocks([{ type: 'callout', props: { icon: '📝' }, content: mdInline(`**Resumo da Kai:** ${s.join(' ')}`) }], e.document[0], 'before')
      toast('Resumo no topo da página 📝')
    } else if (tool === 'checklist') {
      const sel = e.getSelection()?.blocks ?? [e.getTextCursorPosition().block]
      const items = toChecklist(sel.map((b: BnBlock) => inlineMd(b.content)).join('\n'))
      if (!items.length) return toast('Selecione ou clique num texto para virar checklist')
      e.replaceBlocks(sel, items.map(t => ({ type: 'checkListItem', content: mdInline(t) })))
      toast(`${items.length} ${items.length === 1 ? 'item' : 'itens'} de checklist ☑️`)
    } else if (tool === 'tags') {
      const tags = suggestTags(md, data.notes.filter(n => n.id !== note.id && !n.trashed).map(n => n.body))
      if (!tags.length) return toast('Ainda não achei palavras-chave aqui')
      e.insertBlocks([{ type: 'paragraph', content: mdInline(tags.map(t => '#' + t).join(' ')) }], e.document[e.document.length - 1], 'after')
      toast('Tags sugeridas no fim da página 🏷️')
    } else {
      const acts = extractActions(data, md)
      if (!acts.length) return toast('Não achei tarefas nem compromissos nesta página')
      setKaiOut({ acts, on: Object.fromEntries(acts.map((_, i) => [i, true])) })
    }
    replaceAll({ ...data, settings: { ...data.settings, kaiXp: (data.settings.kaiXp ?? 0) + 1 } })
  }

  // arrastar páginas na lista: segure (toque longo ou clique) e arraste; solte em cima/embaixo de outra página, ou no meio para virar subpágina
  const [drag, setDrag] = useState<{ id: string; over?: string; pos?: 'antes' | 'depois' | 'dentro'; pasta?: string; y: number } | null>(null)
  const dragged = useRef(false)
  const pressStart = (e: React.PointerEvent, id: string) => {
    if ((e.target as HTMLElement).closest('button') || e.button > 0) return
    const x0 = e.clientX, y0 = e.clientY, touch = e.pointerType !== 'mouse'
    let on = false, cur: { over?: string; pos?: 'antes' | 'depois' | 'dentro'; pasta?: string } = {}
    const timer = touch ? setTimeout(() => { on = true; navigator.vibrate?.(15); setDrag({ id, y: y0 }) }, 380) : undefined
    const move = (ev: PointerEvent) => {
      if (!on) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) { if (touch) return stop(); on = true; setDrag({ id, y: ev.clientY }) } else return }
      ev.preventDefault()
      const alvo = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null
      const el = alvo?.closest<HTMLElement>('[data-nid]'), pastaEl = alvo?.closest<HTMLElement>('[data-pasta]')
      const tid = el?.dataset.nid
      if (!el && pastaEl) cur = { pasta: pastaEl.dataset.pasta }
      else if (!el || !tid || tid === id || descendants(id).includes(tid)) cur = {}
      else { const r = el.getBoundingClientRect(), f = (ev.clientY - r.top) / r.height; const t = data.notes.find(x => x.id === tid); cur = { over: tid, pos: f < .3 ? 'antes' : f > .7 ? 'depois' : t?.db ? 'depois' : 'dentro' } }
      setDrag({ id, y: ev.clientY, ...cur })
    }
    const block = (ev: TouchEvent) => { if (on) ev.preventDefault() }
    const stop = () => { clearTimeout(timer); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); document.removeEventListener('touchmove', block) }
    const cancel = () => { stop(); setDrag(null) }
    const up = () => { stop(); if (!on) return; dragged.current = true; setTimeout(() => { dragged.current = false }, 50); setDrag(null); if (cur.pasta) moverParaPasta(id, cur.pasta === '_raiz' ? undefined : cur.pasta); else if (cur.over && cur.pos) movePage(id, cur.over, cur.pos) }
    window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel)
    document.addEventListener('touchmove', block, { passive: false })
  }
  const movePage = (id: string, target: string, pos: 'antes' | 'depois' | 'dentro') => {
    const t = data.notes.find(x => x.id === target); if (!t) return
    if (pos === 'dentro') { upsertNote({ id, parentId: t.id, ordem: 1e6 }); upsertNote({ id: t.id, expanded: true }); toast(`Movida para dentro de ${t.title || 'Sem título'}`); return }
    const sibs = kids(t.parentId).filter(x => x.id !== id)
    const i = sibs.findIndex(x => x.id === target) + (pos === 'depois' ? 1 : 0)
    const order = [...sibs.slice(0, i).map(x => x.id), id, ...sibs.slice(i).map(x => x.id)]
    const notes = data.notes.map(n => { const k = order.indexOf(n.id); return k < 0 ? n : { ...n, ordem: k, ...(n.id === id ? { parentId: t.parentId, pasta: t.parentId ? undefined : t.pasta, updatedAt: new Date().toISOString() } : {}) } })
    replaceAll({ ...data, notes })
  }

  // pastas do caderno: agrupam as páginas da raiz
  const pastas = data.settings.pastasNotas ?? []
  const pastaDe = (n: Note) => n.pasta && pastas.some(p => p.id === n.pasta) ? n.pasta : undefined
  const moverParaPasta = (id: string, pasta?: string) => {
    upsertNote({ id, pasta, parentId: undefined })
    toast(pasta ? `Movida para a pasta ${pastas.find(p => p.id === pasta)?.nome ?? ''}` : 'Movida para fora das pastas')
  }
  const paginaDeHoje = () => {
    const d = new Date(); const dd = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
    const titulo = `Diário · ${dd}`
    const ja = data.notes.find(n => !n.trashed && n.title === titulo)
    if (ja) { open(ja.id); return }
    let pasta = pastas.find(p => p.nome === 'Diário')
    if (!pasta) { pasta = { id: uid(), nome: 'Diário' }; setSettings({ pastasNotas: [...pastas, pasta] }) }
    const dia = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    // uma pergunta diferente a cada dia
    const PERG = ['O que te fez sorrir hoje?', 'Qual foi a coisa mais difícil do dia, e como você lidou?', 'Por quem você é grato(a) hoje?', 'O que você faria diferente hoje?', 'Qual pequena vitória merece ser lembrada?', 'O que te deu energia? E o que te cansou?', 'Que conversa ficou na sua cabeça?', 'O que você aprendeu com um erro recente?', 'Do que você precisa mais nesta semana?', 'O que você adiou e poderia resolver em 5 minutos?', 'Que elogio você recebeu (ou deu)?', 'Se o dia tivesse um título, qual seria?', 'O que você quer lembrar daqui a um ano?', 'Onde você gastou mais tempo do que queria?', 'O que te deixou orgulhoso(a)?', 'Qual foi o melhor momento do dia?', 'O que você pode tirar da lista sem culpa?', 'Quem te ajudou hoje?', 'O que te preocupa e está fora do seu controle?', 'Que hábito você quer cuidar amanhã?', 'O que te surpreendeu hoje?']
    const doAno = Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 864e5), perg = PERG[doAno % PERG.length]
    create({ title: titulo, icon: '📔', pasta: pasta.id, body: `_${dia}_\n\n**Como estou:** \n\n**${perg}**\n- \n\n**O que rolou hoje:**\n- \n\n**Aprendi:**\n- \n\n**Amanhã eu quero:**\n- [ ] ` })
    toast('📔 Página de hoje criada na pasta Diário')
  }
  const novaPasta = async () => {
    const nome = (await perguntar('Nome da nova pasta', { ok: 'Criar', placeholder: 'Ex.: Trabalho, Pessoal, Estudos' }))?.trim(); if (!nome) return
    const p = { id: uid(), nome: nome.slice(0, 60) }
    setSettings({ pastasNotas: [...pastas, p] }); toast(`📁 Pasta ${p.nome} criada · arraste páginas para dentro dela`)
  }
  const renomearPasta = async (id: string) => {
    const atual = pastas.find(p => p.id === id); if (!atual) return
    const nome = (await perguntar('Novo nome da pasta', { ok: 'Salvar', valor: atual.nome }))?.trim(); if (!nome) return
    setSettings({ pastasNotas: pastas.map(p => p.id === id ? { ...p, nome: nome.slice(0, 60) } : p) })
  }
  const apagarPasta = async (id: string) => {
    const p = pastas.find(x => x.id === id); if (!p) return
    const dentro = data.notes.filter(n => n.pasta === id && !n.parentId && !n.trashed).length
    if (!await confirmar(`Apagar a pasta ${p.nome}?${dentro ? ` As ${dentro} páginas dela continuam no caderno, fora das pastas.` : ''}`, { ok: 'Apagar pasta' })) return
    replaceAll({ ...data, notes: data.notes.map(n => n.pasta === id ? { ...n, pasta: undefined } : n), settings: { ...data.settings, pastasNotas: pastas.filter(x => x.id !== id) } })
  }
  // índice automático: uma página trancada com links para tudo que está na pasta; refeita sozinha quando as páginas mudam
  const indiceMd = (pid: string) => {
    const linhas: string[] = [], vai = (pai: string | undefined, nivel: number) => kids(pai).filter(n => (pai || pastaDe(n) === pid) && !n.indicePasta).forEach(n => { linhas.push(`${'  '.repeat(nivel)}- [[${n.title || 'Sem título'}]]`); vai(n.id, nivel + 1) })
    vai(undefined, 0)
    return `_Índice automático: se atualiza sozinho quando você cria, renomeia ou move páginas desta pasta._\n\n${linhas.join('\n') || '_A pasta ainda está vazia._'}`
  }
  useEffect(() => {
    for (const n of data.notes) if (n.indicePasta && !n.trashed && pastas.some(p => p.id === n.indicePasta)) { const md = indiceMd(n.indicePasta); if (md !== n.body) upsertNote({ id: n.id, body: md, doc: undefined }) }
  })
  const criarIndice = (pid: string) => {
    const ja = data.notes.find(n => n.indicePasta === pid && !n.trashed); if (ja) { open(ja.id); return }
    const p = pastas.find(x => x.id === pid)
    create({ title: `Índice · ${p?.nome ?? 'Pasta'}`, icon: '🗂️', pasta: pid, indicePasta: pid, locked: true, body: indiceMd(pid) })
    toast('🗂️ Índice criado: ele se atualiza sozinho')
  }
  const Tree = ({ parent, depth, pasta }: { parent?: string; depth: number; pasta?: string }) => <>
    {kids(parent).filter(n => parent || pastaDe(n) === pasta).map(n => {
      const ch = n.db ? [] : kids(n.id)
      return <div key={n.id}>
        <div data-nid={n.id} className={`titem ${n.id === sel ? 'on' : ''} ${drag?.id === n.id ? 'dragging' : ''} ${drag?.over === n.id ? 'drop-' + drag.pos : ''}`} style={{ paddingLeft: 6 + depth * 14 }}
          onClick={() => { if (dragged.current) { dragged.current = false; return } open(n.id) }} onPointerDown={e => pressStart(e, n.id)}
          onContextMenu={e => abrirMenu(e, n.title || 'Sem título', [
            { label: '📄 Abrir', run: () => open(n.id) },
            ...(!n.db ? [{ label: '➕ Nova subpágina', run: () => { create({ parentId: n.id }) } }] : []),
            { label: n.pinned ? '☆ Tirar dos favoritos' : '★ Favoritar', run: () => upsertNote({ id: n.id, pinned: !n.pinned }) },
            { label: '⧉ Duplicar', run: () => duplicate(n) },
            { label: '🗑 Mover para a lixeira', perigo: true, run: () => { removeNote(n.id); if (sel === n.id) setSel(undefined) } },
          ])}>
          <button className="tcaret" style={{ visibility: ch.length ? 'visible' : 'hidden' }} onClick={e => { e.stopPropagation(); upsertNote({ id: n.id, expanded: !n.expanded }) }}>
            <motion.span animate={{ rotate: n.expanded ? 90 : 0 }} style={{ display: 'inline-block' }}>▸</motion.span></button>
          <span className="ticon">{n.icon ?? (n.db ? '🗂️' : '📄')}</span><span className="tt">{n.title || 'Sem título'}</span>
          {!n.db && <button className="tadd" title="Nova subpágina" onClick={e => { e.stopPropagation(); create({ parentId: n.id }) }}>+</button>}
        </div>
        <AnimatePresence initial={false}>{n.expanded && ch.length > 0 && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
          <Tree parent={n.id} depth={depth + 1} /></motion.div>}</AnimatePresence>
      </div>
    })}
  </>

  const favs = data.notes.filter(n => n.pinned && !n.trashed)
  const recent = [...data.notes].filter(n => !n.trashed && !n.pinned).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3)
  const ago = (t: string) => { const m = Math.round((Date.now() - new Date(t).getTime()) / 60000); return m < 1 ? 'agora' : m < 60 ? `${m}min` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d` }

  const mapModal = <Modal open={mapa} onClose={() => setMapa(false)} title="🗺️ Mapa das páginas"><PageMap notes={data.notes} current={sel} open={id => { setMapa(false); open(id) }} /></Modal>
  const Sec = ({ k, t, extra }: { k: string; t: string; extra?: ReactNode }) => <div className="side-sec nsec">
    <button className="nsec-b" onClick={() => toggleSec(k)} aria-expanded={aberta(k)}><motion.span animate={{ rotate: aberta(k) ? 90 : 0 }} style={{ display: 'inline-block' }}>▸</motion.span> {t}</button>{extra}</div>
  const recolherTudo = () => data.notes.filter(n => n.expanded).forEach(n => upsertNote({ id: n.id, expanded: false }))

  return <motion.div className={`notes ${listOpen ? 'show-list' : ''} ${painel ? '' : 'painel-fechado'}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    {mapModal}
    <Modal open={!!comparar && !!note} onClose={() => setComparar(undefined)} title={`⇆ ${comparar ? new Date(comparar.at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''} × agora`}
      footer={comparar && note ? <button className="btn" onClick={() => { upsertNote({ id: note.id, versions: [{ at: note.updatedAt, title: note.title, body: note.body }, ...(note.versions ?? [])].slice(0, 30) }); save({ title: comparar.title, body: comparar.body, doc: undefined }); setRev(r => r + 1); setComparar(undefined); toast('Versão restaurada · Ctrl+Z desfaz') }}>Voltar para a antiga</button> : undefined}>
      {comparar && note && <div className="diff2"><div className="diff2-h"><b>Antes</b><b>Agora</b></div>
        {ladoALado(diffLinhas(comparar.body, note.body)).map((r, i) => <div key={i} className="diff2-r">
          <span className={r.antes?.tipo ?? 'vazio'}>{r.antes?.texto || '\u00a0'}</span><span className={r.agora?.tipo ?? 'vazio'}>{r.agora?.texto || '\u00a0'}</span></div>)}</div>}
    </Modal>
    <aside className="nlist">
      <div className="row" style={{ marginBottom: 12 }}>
        <input className="input" placeholder="Buscar em tudo…" value={q} onChange={e => setQ(e.target.value)} />
        <Btn variant="icon ghost" onClick={() => setMapa(true)} aria-label="Mapa das páginas" title="Mapa de como as páginas se ligam">🗺️</Btn>
        <Btn variant="icon ghost" onClick={() => pdfIn.current?.click()} aria-label="Ler PDF" title="📄 Ler PDF ou foto com a Kai">📄</Btn>
        <Btn variant="icon primary desk-only" onClick={() => create()} aria-label="Nova página"><Icon n="plus" /></Btn>
        <Btn variant="icon ghost desk-only" onClick={togglePainel} aria-label="Recolher o painel de páginas" title="Recolher o painel (Ctrl+\\)">«</Btn>
        <input ref={pdfIn} type="file" accept="application/pdf,.pdf,image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) readPdf(f) }} />
      </div>
      {q ? <div>{hits.length ? hits.map(n => <div key={n.id} className="titem" {...clicavel(() => { open(n.id); setQ('') })}><span className="ticon">{n.icon ?? '📄'}</span><span className="tt">{n.title}</span></div>) : <div className="muted" style={{ padding: 10 }}>Nada encontrado</div>}</div> : <>
        {favs.length > 0 && <><Sec k="fav" t="Favoritos" />{aberta('fav') && favs.map(n => <div key={n.id} className={`titem ${n.id === sel ? 'on' : ''}`} {...clicavel(() => open(n.id))}><span className="tcaret" /><span className="ticon">{n.icon ?? '📄'}</span><span className="tt">{n.title}</span></div>)}</>}
        {recent.length > 0 && <><Sec k="rec" t="Recentes" />{aberta('rec') && recent.map(n => <div key={n.id} className={`titem ${n.id === sel ? 'on' : ''}`} {...clicavel(() => open(n.id))}><span className="tcaret" /><span className="ticon">{n.icon ?? (n.db ? '🗂️' : '📄')}</span><span className="tt">{n.title || 'Sem título'}</span><small className="muted" style={{ marginLeft: 'auto', fontSize: 11 }}>{ago(n.updatedAt)}</small></div>)}</>}
        <Sec k="pag" t="Páginas" extra={<span className="nsec-x"><button className="tadd" title={`Ordem: ${ordemPag === 'manual' ? 'manual' : ordemPag === 'az' ? 'A–Z' : 'recentes'} (trocar)`} aria-label="Trocar a ordem das páginas" onClick={trocarOrdem}>⇅</button><button className="tadd" title="Importar arquivos .md, .txt, Word (.docx) ou PDF" aria-label="Importar arquivos Markdown" onClick={() => mdIn.current?.click()}>📥</button><input ref={mdIn} type="file" accept=".md,.markdown,.txt,.docx,.pdf,text/markdown,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" multiple hidden onChange={e => { void importarMd(e.target.files); e.target.value = '' }} /><button className="tadd" title="Nova pasta" aria-label="Nova pasta" onClick={() => void novaPasta()}>📁</button><button className="tadd" title="Recolher todas as subpáginas" aria-label="Recolher todas as subpáginas" onClick={recolherTudo}>⇤</button><button className="tadd" title="Nova página" aria-label="Nova página" onClick={() => create()}>+</button></span>} />
        {aberta('pag') && <>
          {pastas.map(p => { const n = data.notes.filter(x => !x.trashed && !x.parentId && x.pasta === p.id).length, ab = aberta('pasta:' + p.id)
            return <div key={p.id}>
              <div data-pasta={p.id} className={`titem tpasta ${drag?.pasta === p.id ? 'drop-dentro' : ''}`} {...clicavel(() => toggleSec('pasta:' + p.id))}>
                <span className="tcaret"><motion.span animate={{ rotate: ab ? 90 : 0 }} style={{ display: 'inline-block' }}>▸</motion.span></span>
                <span className="ticon">{ab ? '📂' : '📁'}</span><span className="tt">{p.nome}</span><small className="tpasta-n">{n}</small>
                <button className="tadd" title="Renomear pasta" aria-label={`Renomear a pasta ${p.nome}`} onClick={e => { e.stopPropagation(); void renomearPasta(p.id) }}>✎</button>
                <button className="tadd" title="Apagar pasta (as páginas ficam)" aria-label={`Apagar a pasta ${p.nome}`} onClick={e => { e.stopPropagation(); void apagarPasta(p.id) }}>✕</button>
                <button className="tadd" title="Índice automático da pasta" aria-label={`Índice da pasta ${p.nome}`} onClick={e => { e.stopPropagation(); criarIndice(p.id) }}>≡</button>
                <button className="tadd" title="Nova página nesta pasta" aria-label={`Nova página na pasta ${p.nome}`} onClick={e => { e.stopPropagation(); if (!ab) toggleSec('pasta:' + p.id); create({ pasta: p.id }) }}>+</button>
              </div>
              {ab && (n ? <Tree depth={1} pasta={p.id} /> : <div className="muted tpasta-vazia">Arraste páginas para cá</div>)}
            </div> })}
          {pastas.length > 0 && drag && <div data-pasta="_raiz" className={`titem tpasta-raiz ${drag.pasta === '_raiz' ? 'drop-dentro' : ''}`}><span className="tcaret" /><span className="ticon">⌂</span><span className="tt">Solte aqui para tirar da pasta</span></div>}
          <Tree depth={0} />
        </>}
        <button className="titem ghost" onClick={paginaDeHoje}><span className="tcaret" /><span className="ticon">📔</span><span className="tt">Página de hoje (diário)</span></button>
        <button className="titem ghost" onClick={() => { setPicker('tpl'); setListOpen(false) }}><span className="tcaret" /><span className="ticon">✨</span><span className="tt">Começar de um modelo</span></button>
        <button className="titem ghost" onClick={() => newDatabase()}><span className="tcaret" /><span className="ticon">▦</span><span className="tt">Novo banco de dados</span></button>
        <button className="titem ghost" onClick={() => setTrashOpen(o => !o)}><span className="tcaret" /><span className="ticon">🗑</span><span className="tt">Lixeira {trash.length ? `(${trash.length})` : ''}</span></button>
        <AnimatePresence>{trashOpen && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
          {!trash.length && <div className="muted" style={{ padding: '4px 34px', fontSize: 13 }}>Vazia</div>}
          {trash.map(n => <div key={n.id} className="titem" style={{ paddingLeft: 30 }}><span className="ticon">{n.icon ?? '📄'}</span><span className="tt muted">{n.title || 'Sem título'}</span>
            <button className="tadd" style={{ opacity: 1 }} title="Restaurar" onClick={() => { restoreNote(n.id); toast('Restaurada') }}>↺</button>
            <button className="tadd" style={{ opacity: 1 }} title="Excluir para sempre" onClick={() => purgeNote(n.id)}>✕</button></div>)}
        </motion.div>}</AnimatePresence>
      </>}
    </aside>

    <div className="neditor">
      {note && <div className="print-capa" aria-hidden="true"><span className="pc-i">{note.icon}</span><h1>{note.title || 'Sem título'}</h1>
        <p>{data.settings.userName ? `${data.settings.userName} · ` : ''}{new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</p><small>Kairotec</small></div>}
      {!painel && <button className="npainel-abrir desk-only" onClick={togglePainel} aria-label="Mostrar o painel de páginas" title="Mostrar o painel de páginas (Ctrl+\\)">»</button>}
      <AnimatePresence>{picker === 'tpl' && <motion.div className="tpl-grid" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>Modelos</h2><Btn variant="ghost icon" onClick={() => { setPicker(null); if (!note) setListOpen(true) }} aria-label="Fechar"><Icon n="x" /></Btn></div>
        <div className="tpls">{(data.settings.modelosNota ?? []).map(t => <div key={t.id} className="tpl tpl-meu">
          <button className="tpl-b" onClick={() => { create({ title: t.name, icon: t.icon, cover: t.cover, body: t.body, doc: t.doc }); toast('Página criada a partir do seu modelo') }}>
            <span className="tpl-c" style={{ background: coverBg(t.cover) }} /><span className="tpl-n">{t.icon} {t.name} <small className="muted">· seu</small></span></button>
          <button className="btn ghost sm icon tpl-x" aria-label={`Apagar o modelo ${t.name}`} onClick={() => setSettings({ modelosNota: (data.settings.modelosNota ?? []).filter(x => x.id !== t.id) })}>✕</button>
        </div>)}{TEMPLATES.map((t, i) => <motion.button key={t.id} className="tpl" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .04 }} whileHover={{ y: -3 }}
          onClick={() => { create({ title: t.name, icon: t.icon, cover: t.cover, body: t.body }); toast('Página criada a partir do modelo') }}>
          <span className="tpl-c" style={{ background: coverBg(t.cover) }} /><span className="tpl-n">{t.icon} {t.name}</span></motion.button>)}</div>
      </motion.div>}</AnimatePresence>

      {!note && picker !== 'tpl' && <Empty icon="note" text="Nenhuma página aberta" action="Nova página" onAction={() => create()} />}
      <AnimatePresence mode="wait">{note && !note.trashed && picker !== 'tpl' && <motion.div key={note.id} className={`${note.wide || note.db ? 'wide' : ''} nfonte-${note.fonte ?? 'padrao'} ${note.pequeno ? 'npequeno' : ''} ${leitura ? 'nleitura' : ''}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .2 }}>
        {busca && <BuscaPagina editor={() => ed.current} raiz={() => document.querySelector<HTMLElement>('.notes .nmain .bn-editor') ?? document.querySelector<HTMLElement>('.notes .bn-editor')} fechar={() => setBusca(false)} podeEditar={!note.locked && !leitura} />}
        <div className="crumbs">
            <Btn variant="icon mob-only" onClick={() => setListOpen(true)} aria-label="Voltar para a lista"><Icon n="left" /></Btn>
            {crumbs.map(c => <span key={c.id}><button onClick={() => open(c.id)}>{c.icon} {c.title}</button> / </span>)}
            <span className="muted">{note.icon} {note.title}</span>
            <span style={{ flex: 1 }} />
            {leitura && <Btn variant="ghost sm sair-leitura" onClick={() => setLeitura(false)}>✏️ Editar</Btn>}
            <Btn variant="ghost icon" title={note.pinned ? 'Remover dos favoritos' : 'Favoritar'} onClick={() => save({ pinned: !note.pinned })} style={{ color: note.pinned ? 'var(--accent)' : undefined }}>{note.pinned ? '★' : '☆'}</Btn>
            <span className="muted mono desk-only" style={{ fontSize: 11 }}>{note.body.split(/\s+/).filter(Boolean).length} palavras · editada {new Date(note.updatedAt).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
            {!note.db && <div style={{ position: 'relative' }}><motion.button className="kai-pg-btn" whileTap={{ scale: .92 }} onClick={() => setKaiMenu(m => !m)} title="Ferramentas da Kai"><KaiFace size={22} mood="happy" level={data.settings.kaiXp ?? 0} /> Kai</motion.button>
              <AnimatePresence>{kaiMenu && <motion.div className="pmenu kai-pmenu" initial={{ opacity: 0, y: -6, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={spring}>
                <div className="slash-t">Kai nesta página</div>
                <button onClick={() => kaiTool('resumir')}>📝 Resumir a página</button>
                <button onClick={() => kaiTool('extrair')}>✅ Extrair tarefas e compromissos</button>
                <button onClick={() => kaiTool('checklist')}>☑️ Virar checklist (seleção)</button>
                <button onClick={() => kaiTool('tags')}>🏷️ Sugerir tags</button>
              </motion.div>}</AnimatePresence></div>}
            <div style={{ position: 'relative' }}><Btn variant="ghost icon" title="Mais" onClick={() => setPicker(picker === 'menu' ? null : 'menu')}>⋯</Btn>
              <AnimatePresence>{(picker === 'menu' || picker === 'move' || picker === 'hist' || picker === 'ladoEscolher') && <motion.div className="pmenu" initial={{ opacity: 0, y: -6, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={spring}>
                {picker === 'ladoEscolher' ? <>
                  <div className="slash-t">Qual página abrir ao lado?</div>
                  <div style={{ maxHeight: 320, overflow: 'auto' }}>{data.notes.filter(n => !n.trashed && n.id !== note.id && !n.db).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 40).map(n =>
                    <button key={n.id} onClick={() => { setLado(n.id); setPicker(null) }}>{n.icon ?? '📄'} {n.title || 'Sem título'}</button>)}</div>
                </> : picker === 'hist' ? <>
                  <div className="slash-t">Histórico de versões</div>
                  {!note.versions?.length && <div className="muted" style={{ padding: '6px 10px', fontSize: 13 }}>Ainda não há versões antigas. Elas são guardadas a cada 10 min de edição.</div>}
                  {note.versions?.map((v, i) => <button key={i} title={v.body.slice(0, 200)} onClick={async () => { if (!await confirmar(`Voltar para a versão de ${new Date(v.at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}? (a atual vira uma versão no histórico)`, { ok: 'Voltar' })) return; upsertNote({ id: note.id, versions: [{ at: note.updatedAt, title: note.title, body: note.body }, ...(note.versions ?? [])].slice(0, 30) }); save({ title: v.title, body: v.body, doc: undefined }); setRev(r => r + 1); setPicker(null); toast('Versão restaurada · Ctrl+Z desfaz') }}>
                    🕘 {new Date(v.at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} <span className="muted" style={{ fontSize: 12 }}>· {v.body.split(/\s+/).filter(Boolean).length} palavras</span></button>)}
                  {!!note.versions?.length && <><div className="slash-t">Comparar com a atual</div>
                    {note.versions.slice(0, 8).map((v, i) => <button key={'c' + i} onClick={() => { setComparar(v); setPicker(null) }}>⇆ {new Date(v.at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</button>)}</>}
                </> : picker === 'menu' ? <>
                  <div className="pm-estilo">{([['padrao', 'Aa', 'Padrão'], ['serifa', 'Aa', 'Serifa'], ['mono', 'Aa', 'Mono']] as const).map(([k, a, l]) =>
                    <button key={k} className={`pm-f pm-f-${k} ${(note.fonte ?? 'padrao') === k ? 'on' : ''}`} onClick={() => save({ fonte: k })}><b>{a}</b><small>{l}</small></button>)}</div>
                  <button onClick={() => save({ pequeno: !note.pequeno })}>{note.pequeno ? '✓ ' : ''}🔡 Texto pequeno</button>
                  <button onClick={() => { setLeitura(true); setPicker(null) }}>📖 Modo leitura</button>
                  <button onClick={() => { navigator.clipboard?.writeText(`[[${note.title || 'Sem título'}]]`); setPicker(null); toast('Link copiado: cole em outra página para ligar as duas') }}>🔗 Copiar link da página</button>
                  {note.shareId ? <>
                    <button onClick={() => { const l = linkNota(WEB_URL, note.shareId!); navigator.clipboard?.writeText(l).then(() => toast('🔗 Link copiado · quem abrir só lê'), () => toast(l)); setPicker(null) }}>🔗 Copiar link público</button>
                    <button onClick={async () => { setPicker(null); if (!await confirmar('Parar de compartilhar esta página? O link deixa de funcionar.', { ok: 'Parar' })) return; pararNota(note.shareId!); save({ shareId: undefined }); toast('Link desativado') }}>⛔ Parar de compartilhar</button></>
                    : <button onClick={async () => { setPicker(null)
                      if (!canShareLive()) { toast('Ligue a sincronização em Ajustes → Sincronizar aparelhos para compartilhar'); return }
                      if (!await confirmar(`Quem tiver o link vai ler o título e o texto de “${note.title || 'Sem título'}” (só leitura, sem login). Subpáginas e anexos não vão. Quando você editar, o link se atualiza.`, { ok: 'Compartilhar' })) return
                      try { const id = await compartilharNota(note, data.settings.userName?.split(' ')[0]); save({ shareId: id }); const l = linkNota(WEB_URL, id); navigator.clipboard?.writeText(l).then(() => toast('🔗 Link copiado · quem abrir só lê'), () => toast(l)) }
                      catch (e) { toast(`Não deu: ${e instanceof Error ? e.message : e}`) } }}>🌐 Compartilhar por link (só leitura)</button>}
                  <button onClick={() => { duplicate(note); setPicker(null) }}>⧉ Duplicar</button>
                  <button onClick={() => { const m = { id: uid(), name: note.title || 'Meu modelo', icon: note.icon ?? '⭐', cover: note.cover, body: note.body, doc: note.doc }; setSettings({ modelosNota: [...(data.settings.modelosNota ?? []).filter(x => x.name !== m.name), m] }); setPicker(null); toast('⭐ Salva como modelo · aparece em Modelos') }}>⭐ Salvar como modelo</button>
                  <button onClick={() => setPicker('move')}>↪ Mover para…</button>
                  <button onClick={() => { save({ wide: !note.wide }); setPicker(null) }}>↔ {note.wide ? 'Largura normal' : 'Largura total'}</button>
                  <button onClick={() => setPicker('hist')}>🕘 Histórico de versões {note.versions?.length ? `(${note.versions.length})` : ''}</button>
                  <button onClick={() => { save({ privada: !note.privada }); setPicker(null); toast(note.privada ? 'Página visível de novo na busca e para a Kai' : '🙈 Página privada: fora da busca, das recentes e da Kai') }}>{note.privada ? '👁 Deixar de ser privada' : '🙈 Página privada'}</button>
                  {!isMob && <button onClick={() => { setPicker(null); abrirEmJanela(note.id) }}>🪟 Abrir em outra janela</button>}
                  {!isMob && <button onClick={() => { setPicker('ladoEscolher') }}>◫ Abrir outra página ao lado</button>}
                  {!note.db && <button onClick={() => { setPicker(null); void protegerSenha() }}>{note.cofre ? '🔓 Tirar a senha' : '🔐 Proteger com senha'}</button>}
                  <button onClick={() => { save({ locked: !note.locked }); setPicker(null); toast(note.locked ? 'Página destravada' : 'Página travada 🔒 — só leitura') }}>{note.locked ? '🔓 Destravar página' : '🔒 Travar página'}</button>
                  <button onClick={() => { setOutline(o => !o); setPicker(null) }}>☰ {outline ? 'Esconder sumário' : 'Mostrar sumário'}</button>
                  <button onClick={() => { exportMd(note); setPicker(null) }}>⬇ Exportar .md</button>
                  <button onClick={() => { exportHtml(note); setPicker(null) }}>⬇ Exportar .html</button>
                  <button onClick={() => { exportHtml(note, true); setPicker(null); toast('📄 Abre no Word (Arquivo → Salvar como .docx se quiser)') }}>⬇ Exportar para Word</button>
                  <button onClick={() => { setPicker(null); document.documentElement.classList.add('print-note'); setTimeout(() => { window.print(); document.documentElement.classList.remove('print-note') }, 80) }}>🖨 Exportar PDF / imprimir</button>
                  {!note.cover && <button onClick={() => setPicker('cover')}>🖼 Adicionar capa</button>}
                  <button className="danger" onClick={() => { const parent = note.parentId; removeNote(note.id); setPicker(null); setSel(parent ?? data.notes.find(n => n.id !== note.id && !n.parentId && !n.trashed)?.id) }}>🗑 Mover para a lixeira</button>
                </> : <>
                  <div className="slash-t">Mover para</div>
                  <button onClick={() => { save({ parentId: undefined, pasta: undefined }); setPicker(null); toast('Movida para a raiz') }}>⌂ Raiz do caderno</button>
                  {pastas.filter(p => p.id !== note.pasta || note.parentId).map(p => <button key={p.id} onClick={() => { moverParaPasta(note.id, p.id); setPicker(null) }}>📁 Pasta {p.nome}</button>)}
                  {data.notes.filter(n => !n.trashed && !n.db && n.id !== note.id && n.id !== note.parentId && !descendants(note.id).includes(n.id) && !isDb(n.parentId)).map(n => <button key={n.id} onClick={() => { save({ parentId: n.id }); upsertNote({ id: n.id, expanded: true }); setPicker(null); toast(`Movida para ${n.title}`) }}>{n.icon ?? '📄'} {n.title || 'Sem título'}</button>)}
                </>}
              </motion.div>}</AnimatePresence></div>
          </div>
        {note.cover && <div className="cover" style={{ background: coverBg(note.cover) }}>
          <div className="cover-act"><button onClick={() => setPicker(picker === 'cover' ? null : 'cover')}>Trocar capa</button><button onClick={() => save({ cover: undefined })}>Remover</button></div></div>}
        <div className={`nhead ${note.cover ? 'has-cover' : ''}`}>
          <motion.button className="nicon" whileHover={{ scale: 1.06, rotate: -4 }} whileTap={{ scale: .9 }} onClick={() => setPicker(picker === 'icon' ? null : 'icon')}>{note.icon ?? '📄'}</motion.button>
          <AnimatePresence>{picker === 'icon' && <motion.div className="pick icons" initial={{ opacity: 0, y: -6, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={spring}>
            {ICONS.map(ic => <button key={ic} onClick={() => { save({ icon: ic }); setPicker(null) }}>{ic}</button>)}</motion.div>}</AnimatePresence>
          {!note.cover && <div className="nhover"><button onClick={() => setPicker('cover')}>🖼 Adicionar capa</button></div>}
          <AnimatePresence>{picker === 'cover' && <motion.div className="pick covers" initial={{ opacity: 0, y: -6, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={spring}>
            {COVERS.map(c => <button key={c.id} title={c.name} onClick={() => { save({ cover: c.id }); setPicker(null) }}><span style={{ background: c.bg }} /><small>{c.name}</small></button>)}</motion.div>}</AnimatePresence>
          <input className="ntitle" value={note.title} placeholder="Sem título" onChange={e => save({ title: e.target.value })}
            onKeyDown={e => { if ((e.key === 'Enter' || e.key === 'ArrowDown') && ed.current) { e.preventDefault(); try { ed.current.setTextCursorPosition(ed.current.document[0], 'start') } catch { /* vazio */ } ed.current.focus() } }} />
          {note.tags.length > 0 && <div className="row wrap" style={{ gap: 6, margin: '4px 0 6px' }}>{note.tags.map(t => <span key={t} className="chip">#{t}</span>)}</div>}
        </div>
        <AnimatePresence>{kaiOut && <motion.div className="kai-out" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
          <div className="row" style={{ gap: 8, marginBottom: 8 }}><KaiFace size={28} mood="happy" /><b style={{ flex: 1 }}>Achei isto na página</b><button className="btn ghost icon sm" onClick={() => setKaiOut(null)} aria-label="Fechar"><Icon n="x" s={14} /></button></div>
          {kaiOut.acts.map((a, i) => <label key={i} className="ai-act"><input type="checkbox" checked={!!kaiOut.on[i]} onChange={e => setKaiOut(o => o && ({ ...o, on: { ...o.on, [i]: e.target.checked } }))} /><span>{describe(data, a)}</span></label>)}
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 8 }}><Btn variant="sm primary" onClick={() => { const ch = kaiOut.acts.filter((_, i) => kaiOut.on[i]); replaceAll(applyActions(data, ch)); toast(`${ch.length} ${ch.length === 1 ? 'item criado' : 'itens criados'} ✨ · Ctrl+Z desfaz`); setKaiOut(null) }}><Icon n="check" s={14} /> Criar selecionados</Btn></div>
        </motion.div>}</AnimatePresence>
        {parentDb && <div className="props">{parentDb.db!.props.map(p => <div key={p.id} className="prop-r"><span className="prop-n">{p.name}</span>
          <PropValue prop={p} value={cellValue(note, p)} onChange={v => save({ props: { ...note.props, [p.id]: v } })} onAddOption={name => upsertNote({ id: parentDb.id, db: { ...parentDb.db!, props: parentDb.db!.props.map(x => x.id === p.id ? { ...x, options: [...(x.options ?? []), { name, color: '#c9a7ff' }] } : x) } })} /></div>)}</div>}
        {note.locked && <div className="lock-bar">🔒 Página travada — só leitura <button onClick={() => save({ locked: false })}>Destravar</button></div>}
        {outline && !note.db && (() => { const hs = note.body.split('\n').map(l => /^(#{1,3})\s+(.+)/.exec(l)).filter(Boolean) as RegExpExecArray[]
          return <nav className="outline"><div className="side-sec" style={{ padding: '0 0 6px' }}>Sumário</div>
            {hs.length ? hs.map((h, i) => <button key={i} style={{ paddingLeft: (h[1].length - 1) * 14 + 8 }} onClick={() => { const t = h[2].replace(/[*_`]/g, '').trim(); const el = [...document.querySelectorAll('.bn-editor [data-content-type="heading"]')].find(x => x.textContent?.trim() === t); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }}>{h[2].replace(/[*_`]/g, '')}</button>)
              : <span className="muted" style={{ fontSize: 13 }}>Sem títulos ainda — use / Título.</span>}</nav> })()}
        {note.cofre && cofreAberto?.id === note.id && <div className="lock-bar">🔐 Página com senha, aberta só agora <button onClick={() => setCofreAberto(null)}>Trancar</button></div>}
        {note.cofre && cofreAberto?.id !== note.id ? <div className="cofre-f"><div style={{ fontSize: 46 }}>🔐</div><b>Página protegida por senha</b><span className="muted">O conteúdo fica cifrado no aparelho e nos backups.</span><button className="btn primary" onClick={() => void abrirCofre()}>Abrir com a senha</button></div> :
        note.db ? <Database db={note} open={open} /> :
          <Suspense fallback={<div className="skel">{[90, 70, 82, 55, 76].map((w, i) => <i key={i} style={{ width: `${w}%` }} />)}</div>}><NotionEditor key={note.id + ':' + rev + (note.locked || leitura ? ':l' : '') + (note.cofre ? ':c' : '')} readOnly={note.locked || leitura} pageDoc={id => { const n = data.notes.find(x => x.id === id); return n ? ((n.doc as BnBlock[] | undefined)?.length ? n.doc as BnBlock[] : mdToBn(n.body) as BnBlock[]) : undefined }} pageList={() => data.notes.filter(n => !n.trashed && n.id !== note.id && !isDb(n.parentId)).map(n => ({ id: n.id, title: n.title, icon: n.icon }))} onReady={e => { ed.current = e }} onKai={kaiTool} doc={note.cofre && cofreAberto ? cofreAberto.doc : note.doc} body={note.cofre && cofreAberto ? cofreAberto.body : note.body} onChange={(doc, body) => { if (note.cofre && cofreAberto) { setCofreAberto({ ...cofreAberto, doc, body }); guardarCofre(note.id, cofreAberto.chave, note.cofre.sal, doc, body) } else { meuTexto.current = { id: note.id, body }; save({ doc, body }) } }} onLink={link}
            page={id => { const p = data.notes.find(n => n.id === id && !n.trashed); return p && { title: p.title, icon: p.icon, open: () => open(p.id) } }}
            renderDb={id => { const db = data.notes.find(n => n.id === id && n.db && !n.trashed); return db ? <div>
              <button className="bdb-t" onClick={() => open(db.id)}>{db.icon} {db.title || 'Banco de dados'} <span className="muted">↗</span></button><Database db={db} open={open} /></div> : null }}
            onCreate={kind => {
            if (kind === 'dbview') { const n = upsertNote({ title: 'Banco de dados', icon: '🗂️', parentId: note.id, folder: 'Geral', body: '', db: newDb() }); return n.id }
            const n = upsertNote({ title: 'Nova página', icon: '📄', parentId: note.id, folder: 'Geral', body: '' })
            upsertNote({ id: note.id, expanded: true }); return n.id
          }} /></Suspense>}

        {!note.db && <div className="subpages">
          {kids(note.id).map(k => <motion.button key={k.id} className="subpage" whileHover={{ x: 3 }} onClick={() => open(k.id)}><span>{k.icon ?? '📄'}</span>{k.title}</motion.button>)}
          <button className="subpage ghost" onClick={() => create({ parentId: note.id })}><span>＋</span>Subpágina</button>
        </div>}
        <Comments note={note} save={save} quem={data.settings.userName?.split(" ")[0]} />
        {backlinks.length > 0 && <div className="backlinks"><div className="side-sec" style={{ padding: '0 0 8px' }}>Mencionada em</div>
          {backlinks.map(b => <button key={b.id} className="subpage" onClick={() => open(b.id)}><span>{b.icon ?? '📄'}</span>{b.title}</button>)}</div>}
      </motion.div>}</AnimatePresence>
    </div>
    {notaLado && notaLado.id !== note?.id && <aside className="nota-lado" aria-label="Página ao lado">
      <div className="crumbs"><b style={{ flex: 1 }}>{notaLado.icon ?? '📄'} {notaLado.title || 'Sem título'}</b>
        <button className="btn ghost sm" onClick={() => { open(notaLado.id); setLado(null) }} title="Abrir esta como principal">⇄</button>
        <button className="btn ghost sm icon" aria-label="Fechar página ao lado" onClick={() => setLado(null)}><Icon n="x" s={14} /></button></div>
      {notaLado.cofre || notaLado.db ? <p className="muted" style={{ padding: 16 }}>Abra esta página como principal para ver.</p> :
        <Suspense fallback={<div className="skel"><i style={{ width: '80%' }} /></div>}><NotionEditor key={'lado:' + notaLado.id + ':' + ladoTexto.current.v} readOnly={notaLado.locked} doc={notaLado.doc} body={notaLado.body}
          onChange={(doc, body) => { ladoTexto.current.body = body; upsertNote({ id: notaLado.id, doc, body, tags: tagsOf(body) }) }} onLink={link} onReady={() => { /* sem Kai na página ao lado */ }}
          page={id => { const p = data.notes.find(n => n.id === id && !n.trashed); return p && { title: p.title, icon: p.icon, open: () => setLado(p.id) } }}
          renderDb={() => <span className="muted">Banco de dados (abra como principal)</span>}
          onCreate={() => upsertNote({ title: 'Nova página', icon: '📄', parentId: notaLado.id, folder: 'Geral', body: '' }).id} /></Suspense>}
    </aside>}
  </motion.div>
}
