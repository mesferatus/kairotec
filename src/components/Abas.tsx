import { useEffect, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { EV_NOTA_ABERTA, requestNote } from '../lib/nav'
import { rotuloPagina } from '../lib/comIcones'

/** Uma aba = uma tela (e, no caderno, a página aberta). */
type Aba = { id: string; view: string; nota?: string }
const CHAVE = 'kairotec:abas'
const ler = (): { abas: Aba[]; on: string } | null => { try { const v = JSON.parse(localStorage.getItem(CHAVE) ?? 'null'); return v?.abas?.length ? v : null } catch { return null } }
const novaId = () => Math.random().toString(36).slice(2, 8)

/**
 * PC: várias abas dentro do app (ex.: duas notas e o quadro abertos ao mesmo tempo).
 * Ctrl+T abre outra aba igual à atual, Ctrl+W fecha, Ctrl+Tab passa para a próxima.
 * A barra só aparece quando há mais de uma aba.
 */
export function Abas({ view, setView, nomes }: { view: string; setView: (v: string) => void; nomes: Record<string, string> }) {
  const { data } = useStore()
  const [st, setSt] = useState(() => ler() ?? { abas: [{ id: novaId(), view }], on: '' })
  const on = st.abas.find(a => a.id === st.on) ?? st.abas[0]
  const ref = useRef({ st, on, view }); ref.current = { st, on, view }
  useEffect(() => { try { localStorage.setItem(CHAVE, JSON.stringify(st)) } catch { /* cheio */ } }, [st])
  // a aba atual acompanha a tela e a página abertas
  useEffect(() => { if (on.view !== view) setSt(s => ({ ...s, abas: s.abas.map(a => a.id === on.id ? { ...a, view } : a) })) }, [view]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = (e: Event) => { const id = (e as CustomEvent<string | undefined>).detail; const o = ref.current.on; setSt(s => ({ ...s, abas: s.abas.map(a => a.id === o.id ? { ...a, nota: id } : a) })) }
    window.addEventListener(EV_NOTA_ABERTA, h); return () => window.removeEventListener(EV_NOTA_ABERTA, h)
  }, [])
  const ir = (a: Aba) => { setSt(s => ({ ...s, on: a.id })); setView(a.view); if (a.view === 'notas' && a.nota) requestNote(a.nota) }
  const nova = () => { const a: Aba = { ...ref.current.on, id: novaId() }; setSt(s => ({ abas: [...s.abas, a].slice(-8), on: a.id })) }
  const fechar = (id: string) => {
    const { st: s } = ref.current; if (s.abas.length < 2) return
    const i = s.abas.findIndex(a => a.id === id), resto = s.abas.filter(a => a.id !== id)
    if (id === ref.current.on.id) { const prox = resto[Math.max(0, i - 1)]; setSt({ abas: resto, on: prox.id }); setView(prox.view); if (prox.view === 'notas' && prox.nota) requestNote(prox.nota) }
    else setSt({ ...s, abas: resto })
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      const k = e.key.toLowerCase()
      if (k === 't' && !e.shiftKey) { e.preventDefault(); nova() }
      else if (k === 'w' && ref.current.st.abas.length > 1) { e.preventDefault(); fechar(ref.current.on.id) }
      else if (e.key === 'Tab') { const l = ref.current.st.abas, i = l.findIndex(a => a.id === ref.current.on.id); if (l.length > 1) { e.preventDefault(); ir(l[(i + (e.shiftKey ? l.length - 1 : 1)) % l.length]) } }
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const varias = st.abas.length > 1
  useEffect(() => { document.documentElement.classList.toggle('com-abas', varias); return () => document.documentElement.classList.remove('com-abas') }, [varias])
  useEffect(() => { const h = () => nova(); window.addEventListener('kairotec:nova-aba', h); return () => window.removeEventListener('kairotec:nova-aba', h) }, [])
  if (!varias) return null
  const titulo = (a: Aba) => a.view === 'notas' && a.nota ? (() => { const n = data.notes.find(x => x.id === a.nota); return n ? `${n.icon ?? '📄'} ${n.title || 'Sem título'}` : nomes.notas })() : nomes[a.view] ?? a.view
  return <nav className="abas" role="tablist" aria-label="Abas abertas">
    {st.abas.map(a => <div key={a.id} role="tab" aria-selected={a.id === on.id} className={`aba ${a.id === on.id ? 'on' : ''}`} onClick={() => ir(a)} onAuxClick={e => { if (e.button === 1) fechar(a.id) }} title={titulo(a)}>
      <span>{rotuloPagina(titulo(a))}</span><button aria-label={`Fechar aba ${titulo(a)}`} onClick={e => { e.stopPropagation(); fechar(a.id) }}>×</button></div>)}
    <button className="aba-nova" title="Nova aba (Ctrl+T)" aria-label="Nova aba" onClick={nova}>＋</button>
  </nav>
}
