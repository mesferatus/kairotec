import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Icon } from './ui'
import type { Note } from '../lib/types'
import { Ic } from './Ic'
import { comIcones } from '../lib/comIcones'

/* Comentários da página (com trecho citado e respostas em conversa). Saiu de views/Notes.tsx. */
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

export function Comments({ note, save, quem }: { note: Note; save: (p: Partial<Note>) => void; quem?: string }) {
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
    {list.length > 0 && <div className="side-sec" style={{ padding: '0 0 8px' }}>Comentários · {list.filter(c => !c.done).length} abertos</div>}
    <AnimatePresence initial={false}>{list.map(c => <motion.div key={c.id} layout className={`cmt ${c.done ? 'done' : ''}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
      <span className="cmt-a"><Ic n="message-circle" /></span><div style={{ flex: 1, minWidth: 0 }}>
        {c.quote && <button className="cmt-q" onClick={() => goToQuote(c.quote!)} title="Ir até o trecho">“{c.quote}”</button>}
        <div>{c.quem && <b className="cmt-quem">{c.quem} </b>}{c.text}</div><small className="muted">{quando(c.at)} · <button className="cmt-resp-b" onClick={() => setResp(r => r?.id === c.id ? null : { id: c.id, t: '' })}>Responder{c.respostas?.length ? ` (${c.respostas.length})` : ''}</button></small>
        {!!c.respostas?.length && <div className="cmt-resps">{c.respostas.map(r => <div key={r.id} className="cmt-r"><div>{r.quem && <b className="cmt-quem">{r.quem} </b>}{r.text}</div>
          <small className="muted">{quando(r.at)} <button className="cmt-resp-b" aria-label="Apagar resposta" onClick={() => save({ comments: list.map(x => x.id === c.id ? { ...x, respostas: x.respostas?.filter(y => y.id !== r.id) } : x) })}>apagar</button></small></div>)}</div>}
        {resp?.id === c.id && <input autoFocus className="input cmt-resp-i" placeholder="Sua resposta… (Enter)" value={resp.t} onChange={e => setResp({ id: c.id, t: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') responder(); if (e.key === 'Escape') setResp(null) }} />}</div>
      <button title={c.done ? 'Reabrir' : 'Resolver'} onClick={() => save({ comments: list.map(x => x.id === c.id ? { ...x, done: !x.done } : x) })}>{comIcones(c.done ? '↺' : '✓')}</button>
      <button title="Excluir" onClick={() => save({ comments: list.filter(x => x.id !== c.id) })}>✕</button>
    </motion.div>)}</AnimatePresence>
    {quote && <div className="cmt-quote-new"><span>Comentando o trecho: “{quote.slice(0, 90)}{quote.length > 90 ? '…' : ''}”</span><button className="btn ghost icon sm" onClick={() => setQuote('')} aria-label="Sem trecho"><Icon n="x" s={12} /></button></div>}
    <div className="row"><input className="input" aria-label="Comentar na página" title="Selecione um trecho do texto para comentar nele" placeholder={quote ? 'Seu comentário sobre o trecho… (Enter)' : 'Comentar…'} value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} /></div>
  </div>
}
