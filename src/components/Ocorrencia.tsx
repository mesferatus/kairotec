import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import { Modal } from './ui'
import { requestNote } from '../lib/nav'
import { Ic } from './Ic'

const TIPOS = ['Atraso de fornecedor', 'Avaria', 'Falta de material', 'Erro de documento', 'Divergência de quantidade', 'Outro']

/** Registro de ocorrência: vira uma página na pasta Ocorrências e uma tarefa de ação ligada a ela. Evento kairotec:ocorrencia. */
export default function Ocorrencia() {
  const { data, upsertNote, upsertTask, setSettings, toast } = useStore()
  const [aberto, setAberto] = useState(false)
  const [f, setF] = useState({ tipo: TIPOS[0], fornecedor: '', desc: '', acao: '', prazo: '' })
  useEffect(() => { const h = () => { setF({ tipo: TIPOS[0], fornecedor: '', desc: '', acao: '', prazo: '' }); setAberto(true) }; window.addEventListener('kairotec:ocorrencia', h); return () => window.removeEventListener('kairotec:ocorrencia', h) }, [])
  const salvar = () => {
    if (!f.desc.trim()) { toast('Descreva o que aconteceu'); return }
    let pasta = (data.settings.pastasNotas ?? []).find(p => p.nome === 'Ocorrências')
    if (!pasta) { pasta = { id: Math.random().toString(36).slice(2, 10), nome: 'Ocorrências' }; setSettings({ pastasNotas: [...(data.settings.pastasNotas ?? []), pasta] }) }
    const hoje = new Date().toLocaleDateString('pt-BR'), titulo = `${f.tipo}${f.fornecedor ? ` · ${f.fornecedor.trim()}` : ''} · ${hoje}`
    const n = upsertNote({ title: titulo, icon: '⚠️', folder: 'Geral', pasta: pasta.id, tags: ['ocorrencia'], body: `> ⚠️ **${f.tipo}** · ${hoje}${f.fornecedor ? ` · Fornecedor: **${f.fornecedor.trim()}**` : ''}\n\n## O que aconteceu\n${f.desc.trim()}\n\n## Impacto\n- \n\n## Causa\n- \n\n## Ação\n- [ ] ${f.acao.trim() || 'Definir a ação'}\n` })
    upsertTask({ title: f.acao.trim() || `Tratar: ${f.tipo.toLowerCase()}${f.fornecedor ? ` (${f.fornecedor.trim()})` : ''}`, status: 'todo', priority: 'alta', due: f.prazo || undefined, tags: ['ocorrencia', ...(f.fornecedor.trim() ? [`fornecedor:${f.fornecedor.trim()}`] : [])], notes: `Ocorrência: [[${titulo}]]\n${f.desc.trim()}`, ...(f.fornecedor.trim() ? { esperando: { quem: f.fornecedor.trim(), desde: new Date().toISOString() } } : {}) })
    setAberto(false); toast('⚠️ Ocorrência registrada com a tarefa de ação', { label: 'Abrir página', run: () => requestNote(n.id) })
  }
  return <Modal open={aberto} onClose={() => setAberto(false)} title="⚠️ Registrar ocorrência" footer={<div className="row" style={{ gap: 8, width: '100%', justifyContent: 'flex-end' }}><button className="btn ghost" onClick={() => setAberto(false)}>Cancelar</button><button className="btn primary" onClick={salvar}>Registrar</button></div>}>
    <div className="field"><label>Tipo</label><div className="row wrap" style={{ gap: 6 }}>{TIPOS.map(t => <button key={t} className={`chip ${f.tipo === t ? 'on' : ''}`} onClick={() => setF({ ...f, tipo: t })}>{t}</button>)}</div></div>
    <div className="field"><label>Fornecedor / transportadora</label><input className="input" value={f.fornecedor} onChange={e => setF({ ...f, fornecedor: e.target.value })} list="kt-forn" placeholder="opcional" />
      <datalist id="kt-forn">{[...new Set(data.tasks.flatMap(t => t.tags ?? []).filter(x => /^fornecedor:/i.test(x)).map(x => x.slice(11)))].map(x => <option key={x} value={x} />)}</datalist></div>
    <div className="field"><label>O que aconteceu</label><textarea className="input" rows={3} value={f.desc} onChange={e => setF({ ...f, desc: e.target.value })} placeholder="Ex.: carga chegou 2 dias atrasada, 3 caixas amassadas" /></div>
    <div className="row" style={{ gap: 8 }}><div className="field" style={{ flex: 1 }}><label>Ação</label><input className="input" value={f.acao} onChange={e => setF({ ...f, acao: e.target.value })} placeholder="Ex.: pedir nota de débito" /></div>
      <div className="field"><label>Prazo da ação</label><input className="input" type="date" value={f.prazo} onChange={e => setF({ ...f, prazo: e.target.value })} /></div></div>
    <small className="muted">Com fornecedor preenchido, a tarefa entra em “Esperando por” e aparece no <Ic n="users" /> follow-up.</small>
  </Modal>
}
