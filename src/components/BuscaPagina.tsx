import { useEffect, useRef, useState } from 'react'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Achado = { range: Range; node: Text; ini: number; fim: number }
const tira = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
// CSS Custom Highlight API (Chrome/Edge 105+): marca sem mexer no texto do editor
const hl = (globalThis as any).CSS?.highlights as Map<string, unknown> | undefined
const Highlight = (globalThis as any).Highlight as (new (...r: Range[]) => unknown) | undefined

/** Acha todas as ocorrências (sem diferenciar maiúsculas e acentos) nos textos do editor. */
function achar(raiz: HTMLElement, q: string): Achado[] {
  const alvo = tira(q); if (!alvo) return []
  const out: Achado[] = [], w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode() as Text | null; n; n = w.nextNode() as Text | null) {
    if ((n.parentElement?.closest('[contenteditable="false"]'))) continue
    const t = tira(n.data); let i = t.indexOf(alvo)
    while (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + alvo.length); out.push({ range: r, node: n, ini: i, fim: i + alvo.length }); i = t.indexOf(alvo, i + alvo.length) }
  }
  return out
}

/**
 * Ctrl+F dentro da página do caderno: acha, passa de uma em uma (Enter / Shift+Enter) e substitui uma ou todas.
 * A troca é feita pelo próprio editor (ProseMirror), então entra no desfazer e é salva normalmente.
 */
export function BuscaPagina({ editor, raiz, fechar, podeEditar }: { editor: () => any; raiz: () => HTMLElement | null; fechar: () => void; podeEditar: boolean }) {
  const [q, setQ] = useState(''), [troca, setTroca] = useState(''), [i, setI] = useState(0), [n, setN] = useState(0), [comTroca, setComTroca] = useState(false)
  const lista = useRef<Achado[]>([]), inp = useRef<HTMLInputElement>(null)
  useEffect(() => { inp.current?.focus(); inp.current?.select() }, [])
  const marcar = (atual: number) => {
    const r = raiz(); lista.current = r ? achar(r, q) : []; setN(lista.current.length)
    const k = lista.current.length ? ((atual % lista.current.length) + lista.current.length) % lista.current.length : 0; setI(k)
    if (hl && Highlight) {
      hl.set('kt-busca', new Highlight(...lista.current.map(a => a.range)))
      hl.set('kt-busca-atual', new Highlight(...(lista.current[k] ? [lista.current[k].range] : [])))
    }
    lista.current[k]?.node.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
  useEffect(() => { marcar(0) }, [q]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { hl?.delete('kt-busca'); hl?.delete('kt-busca-atual') }, [])
  const ir = (d: number) => marcar(i + d)
  /** troca a ocorrência k pelo texto novo, via editor */
  const trocar = (a: Achado) => {
    const e = editor(), v = e?._tiptapEditor?.view ?? e?.prosemirrorView; if (!v) return false
    try { const de = v.posAtDOM(a.node, a.ini), ate = v.posAtDOM(a.node, a.fim); v.dispatch(v.state.tr.insertText(troca, de, ate)); return true } catch { return false }
  }
  const trocarUma = () => { const a = lista.current[i]; if (!a) return; trocar(a); setTimeout(() => marcar(i), 30) }
  const trocarTodas = () => {
    // de trás para frente: as posições das anteriores continuam valendo
    let k = 0; for (const a of [...lista.current].reverse()) if (trocar(a)) k++
    setTimeout(() => marcar(0), 30); return k
  }
  return <div className="busca-pg" role="search" onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); fechar() } }}>
    <input ref={inp} className="input" placeholder="Buscar na página" aria-label="Buscar na página" value={q} onChange={e => setQ(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); ir(e.shiftKey ? -1 : 1) } }} />
    <span className="muted mono busca-n">{q ? (n ? `${i + 1}/${n}` : '0') : ''}</span>
    <button className="btn ghost icon sm" aria-label="Anterior" onClick={() => ir(-1)} disabled={!n}>↑</button>
    <button className="btn ghost icon sm" aria-label="Próxima" onClick={() => ir(1)} disabled={!n}>↓</button>
    {podeEditar && <button className={`btn ghost sm ${comTroca ? 'on' : ''}`} onClick={() => setComTroca(v => !v)} title="Substituir (Ctrl+H)">⇄</button>}
    {comTroca && podeEditar && <>
      <input className="input" placeholder="Trocar por" aria-label="Trocar por" value={troca} onChange={e => setTroca(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); trocarUma() } }} />
      <button className="btn sm" onClick={trocarUma} disabled={!n}>Trocar</button>
      <button className="btn sm" onClick={trocarTodas} disabled={!n}>Todas</button></>}
    <button className="btn ghost icon sm" aria-label="Fechar busca" onClick={fechar}>✕</button>
  </div>
}
