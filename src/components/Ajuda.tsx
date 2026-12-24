import { useEffect, useMemo, useState } from 'react'
import { Modal } from './ui'
import { AJUDA, buscarAjuda } from '../lib/ajuda'
import { todosIcones } from '../lib/comIcones'

/** Central de ajuda (evento 'kairotec:ajuda', ou pelo Ctrl+K e Ajustes). */
export function Ajuda() {
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), [ab, setAb] = useState<string | null>(null)
  useEffect(() => { const h = (e: Event) => { setOpen(true); setQ((e as CustomEvent<string>).detail ?? ''); setAb(null) }; addEventListener('kairotec:ajuda', h); return () => removeEventListener('kairotec:ajuda', h) }, [])
  const lista = useMemo(() => buscarAjuda(q), [q])
  const grupos = [...new Set(lista.map(a => a.g))]
  return <Modal open={open} onClose={() => setOpen(false)} title="❓ Como faço…">
    <input className="input" autoFocus placeholder="Buscar na ajuda (ex.: senha, repetir, backup)" aria-label="Buscar na ajuda" value={q} onChange={e => setQ(e.target.value)} />
    <div className="ajuda-l">{grupos.map(g => <section key={g}><div className="side-sec">{g}</div>
      {lista.filter(a => a.g === g).map(a => <div key={a.t} className={`ajuda-i ${ab === a.t ? 'on' : ''}`}>
        <button onClick={() => setAb(ab === a.t ? null : a.t)} aria-expanded={ab === a.t}>{a.t}</button>
        {(ab === a.t || (q && lista.length <= 3)) && <p>{todosIcones(a.r)}</p>}
      </div>)}</section>)}
      {!lista.length && <p className="muted">Não achei. Tente outra palavra ou pergunte à Kai.</p>}</div>
    <small className="muted">{AJUDA.length} respostas · pergunte também à Kai</small>
  </Modal>
}
