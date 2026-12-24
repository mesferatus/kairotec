import { useEffect, useState } from 'react'
import { Modal } from './ui'
import { useStore } from '../lib/store'
import { usarVersao, type Conflito } from '../lib/cloudsync'
import { comIcones } from '../lib/comIcones'

const TIPO: Record<Conflito['col'], string> = { tasks: 'Tarefa', events: 'Evento', projects: 'Projeto', notes: 'Página', gastos: 'Gasto', metas: 'Meta' }
const resumo = (x: unknown) => {
  const o = (x ?? {}) as Record<string, unknown>
  const partes = [o.status && `status: ${o.status}`, o.due && `prazo: ${String(o.due).split('-').reverse().join('/')}`, o.date && `dia: ${String(o.date).split('-').reverse().join('/')}`, o.start && `às ${o.start}`, o.priority && `prioridade: ${o.priority}`]
  const txt = typeof o.body === 'string' ? o.body : typeof o.notes === 'string' ? o.notes : ''
  return [partes.filter(Boolean).join(' · '), txt.slice(0, 140)].filter(Boolean).join('\n') || '—'
}

/** Quando celular e PC editaram a mesma coisa: mostra as duas versões e deixa você escolher qual fica. */
export function ConflitosSync() {
  const { data, replaceAll, toast } = useStore()
  const [itens, setItens] = useState<Conflito[]>([]), [open, setOpen] = useState(false)
  useEffect(() => {
    const f = (e: Event) => {
      const { n, nomes, itens: novos } = (e as CustomEvent<{ n: number; nomes: string[]; itens: Conflito[] }>).detail
      setItens(novos ?? [])
      toast(`🔀 ${n} ${n === 1 ? 'item foi editado' : 'itens foram editados'} nos dois aparelhos (${nomes.join(', ')}${n > nomes.length ? '…' : ''}). Ficou a edição mais recente.`, { label: 'Escolher', run: () => setOpen(true) })
    }
    window.addEventListener('kairotec:sync-juntou', f); return () => window.removeEventListener('kairotec:sync-juntou', f)
  }, [toast])
  const escolher = (c: Conflito, qual: 'deste' | 'doOutro') => {
    if (qual !== c.ficou) { replaceAll(usarVersao(data, c, qual)); toast(`Ficou a versão ${qual === 'deste' ? 'deste aparelho' : 'do outro aparelho'}`) }
    setItens(xs => { const r = xs.filter(x => x !== c); if (!r.length) setOpen(false); return r })
  }
  return <Modal open={open && itens.length > 0} onClose={() => setOpen(false)} title="🔀 Qual versão fica?">
    <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>Estes itens foram mudados nos dois aparelhos. O app ficou com a edição mais recente; troque se preferir a outra.</p>
    <div className="conf-l">{itens.map(c => <div key={c.col + c.id} className="conf-i">
      <b>{TIPO[c.col]}: {c.nome}</b>
      <div className="conf-v">
        {(['deste', 'doOutro'] as const).map(q => <button key={q} className={`conf-b ${c.ficou === q ? 'on' : ''}`} onClick={() => escolher(c, q)}>
          <small>{comIcones(q === 'deste' ? '📱 Deste aparelho' : '☁️ Do outro aparelho')}{c.ficou === q ? ' · ficou esta' : ''}</small>
          <span>{resumo(c[q])}</span></button>)}
      </div></div>)}</div>
  </Modal>
}
