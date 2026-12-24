import { useState } from 'react'
import { useStore, uid } from '../lib/store'
import { Card } from './ui'
import { perguntar, confirmar } from './Dialogo'
import type { ListaSimples } from '../lib/types'
import { Ic } from './Ic'
import { comIcones } from '../lib/comIcones'

const PRONTAS: [string, string][] = [['🎬', 'Filmes e séries'], ['📚', 'Livros'], ['💡', 'Ideias'], ['🎓', 'Cursos e certificações']]

/** Listas simples (filmes, livros, ideias, cursos com progresso), separadas das tarefas. */
export function Listas() {
  const { data, replaceAll, toast } = useStore()
  const listas = data.listas ?? []
  const [sel, setSel] = useState<string | null>(listas[0]?.id ?? null)
  const [txt, setTxt] = useState('')
  const salvar = (ls: ListaSimples[]) => replaceAll({ ...data, listas: ls })
  const mexer = (id: string, f: (l: ListaSimples) => ListaSimples) => salvar(listas.map(l => l.id === id ? { ...f(l), editadoEm: new Date().toISOString() } : l))
  const nova = async (icone = '📝', nome?: string) => { const n = nome ?? (await perguntar('Nome da lista', { ok: 'Criar', placeholder: 'Ex.: Restaurantes para ir' }))?.trim(); if (!n) return; const l = { id: uid(), nome: n.slice(0, 60), icone, itens: [] }; salvar([...listas, l]); setSel(l.id) }
  const l = listas.find(x => x.id === sel), cursos = !!l && /curso|certifica/i.test(l.nome)
  return <Card title="📋 Listas" sub="filmes, livros, ideias, cursos… separadas das tarefas">
    <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>{listas.map(x => <button key={x.id} className={`chip ${x.id === sel ? 'on' : ''}`} onClick={() => setSel(x.id)}>{comIcones(x.icone)} {x.nome} <small className="muted">{x.itens.filter(i => !i.feito).length}</small></button>)}
      <button className="chip" onClick={() => void nova()}>+ Nova lista</button>
      {!listas.length && PRONTAS.map(([i, n]) => <button key={n} className="chip" onClick={() => void nova(i, n)}>{comIcones(i)} {n}</button>)}</div>
    {l && <>
      <form className="row" style={{ gap: 6 }} onSubmit={e => { e.preventDefault(); if (!txt.trim()) return; mexer(l.id, x => ({ ...x, itens: [{ id: uid(), texto: txt.trim().slice(0, 200), ...(cursos ? { progresso: 0 } : {}) }, ...x.itens] })); setTxt('') }}>
        <input className="input" value={txt} onChange={e => setTxt(e.target.value)} placeholder={`Adicionar em ${l.nome}…`} aria-label={`Adicionar em ${l.nome}`} />
        <button className="btn ghost sm" type="button" title="Apagar a lista" onClick={async () => { if (await confirmar(`Apagar a lista ${l.nome}?`, { ok: 'Apagar', perigo: true })) { salvar(listas.filter(x => x.id !== l.id)); setSel(null); toast('Lista apagada') } }}><Ic n="trash-2" /></button></form>
      <div className="lista-itens">{[...l.itens].sort((a, b) => Number(!!a.feito) - Number(!!b.feito)).map(i => <div key={i.id} className={`lista-i ${i.feito ? 'feito' : ''}`}>
        <input type="checkbox" checked={!!i.feito} onChange={e => mexer(l.id, x => ({ ...x, itens: x.itens.map(y => y.id === i.id ? { ...y, feito: e.target.checked, ...(e.target.checked && y.progresso !== undefined ? { progresso: 100 } : {}) } : y) }))} aria-label={`Marcar ${i.texto}`} />
        <span style={{ flex: 1 }}>{i.texto}</span>
        {i.progresso !== undefined && <label className="row" style={{ gap: 4 }}><input type="range" min={0} max={100} step={5} value={i.progresso} onChange={e => mexer(l.id, x => ({ ...x, itens: x.itens.map(y => y.id === i.id ? { ...y, progresso: +e.target.value, feito: +e.target.value === 100 } : y) }))} aria-label={`Progresso de ${i.texto}`} style={{ width: 90 }} /><small className="muted" style={{ width: 34 }}>{i.progresso}%</small></label>}
        <button className="btn ghost sm icon" aria-label={`Apagar ${i.texto}`} onClick={() => mexer(l.id, x => ({ ...x, itens: x.itens.filter(y => y.id !== i.id) }))}>✕</button></div>)}
        {!l.itens.length && <div className="muted" style={{ fontSize: 13, padding: 6 }}>Lista vazia.</div>}</div>
    </>}
  </Card>
}
