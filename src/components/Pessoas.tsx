import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../lib/store'
import { Modal } from './ui'
import { pessoas, diasDesde, textoCobranca } from '../lib/pessoas'
import { requestNote } from '../lib/nav'
import { useEditors } from './editors'
import { Ic } from './Ic'

/** Pessoas: com quem você trabalha, o que está com cada uma, o que você espera delas (follow-up) e a página de 1:1. Evento kairotec:pessoas. */
export default function Pessoas({ irNotas }: { irNotas: () => void }) {
  const { data, upsertNote, setSettings, toast } = useStore()
  const { editTask: openTask } = useEditors()
  const [aberto, setAberto] = useState(false)
  const [q, setQ] = useState('')
  useEffect(() => { const h = () => setAberto(true); window.addEventListener('kairotec:pessoas', h); return () => window.removeEventListener('kairotec:pessoas', h) }, [])
  const lista = useMemo(() => aberto ? pessoas(data).filter(p => !q || p.nome.toLowerCase().includes(q.toLowerCase())) : [], [aberto, data, q])
  const pagina11 = (nome: string, id?: string) => {
    const hoje = new Date().toLocaleDateString('pt-BR')
    if (id) { const n = data.notes.find(x => x.id === id)!; upsertNote({ id, body: `## ${hoje}\n- \n\n**Combinados:**\n- [ ] \n\n${n.body}` }); requestNote(id) }
    else {
      let pasta = (data.settings.pastasNotas ?? []).find(p => p.nome === 'Pessoas')
      if (!pasta) { pasta = { id: Math.random().toString(36).slice(2, 10), nome: 'Pessoas' }; setSettings({ pastasNotas: [...(data.settings.pastasNotas ?? []), pasta] }) }
      const n = upsertNote({ title: `1:1 · ${nome}`, icon: '👤', folder: 'Geral', pasta: pasta.id, tags: ['1:1'], body: `> Histórico das conversas com ${nome}. A mais recente fica em cima.\n\n## ${hoje}\n- \n\n**Combinados:**\n- [ ] ` })
      requestNote(n.id)
    }
    setAberto(false); irNotas()
  }
  return <Modal open={aberto} onClose={() => setAberto(false)} title="👥 Pessoas e follow-up">
    <input className="input" placeholder="Buscar pessoa…" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar pessoa" style={{ marginBottom: 10 }} />
    {!lista.length && <div className="muted" style={{ padding: 10, fontSize: 13 }}>As pessoas aparecem aqui quando você marca um responsável numa tarefa, usa “<Ic n="hourglass" /> Esperando por” ou escreve “@Nome” numa ata de reunião.</div>}
    <div className="pessoas">{lista.map(p => <div key={p.nome} className="pessoa">
      <div className="row" style={{ gap: 8 }}><span className="pessoa-av" aria-hidden>{p.nome[0]?.toUpperCase()}</span><b style={{ flex: 1 }}>{p.nome}</b>
        {p.reunioes > 0 && <small className="muted">{p.reunioes} reuniões</small>}
        <button className="btn ghost sm" onClick={() => pagina11(p.nome, p.pagina)}><Ic n="notebook" /> {p.pagina ? 'Nova conversa 1:1' : 'Criar página 1:1'}</button></div>
      {p.esperando.length > 0 && <div className="pessoa-sec"><small className="muted"><Ic n="hourglass" /> Você espera de {p.nome.split(' ')[0]}</small>
        {p.esperando.map(t => { const dd = t.esperando?.desde ? diasDesde(t.esperando.desde) : 0; return <button key={t.id} className="pessoa-t" onClick={() => openTask(t)}><span style={{ flex: 1 }}>{t.title}</span><small style={{ color: dd >= 7 ? 'var(--warn)' : 'var(--muted)' }}>{dd ? `há ${dd} d` : 'hoje'}</small></button> })}
        <button className="btn ghost sm" onClick={async () => { const txt = textoCobranca(p.nome, p.esperando); try { await navigator.clipboard.writeText(txt); toast('✉️ Texto de cobrança copiado: cole no Teams ou WhatsApp') } catch { toast(txt) } }}><Ic n="mail" /> Copiar cobrança</button></div>}
      {p.responsavel.length > 0 && <div className="pessoa-sec"><small className="muted"><Ic n="user" /> Com {p.nome.split(' ')[0]}</small>
        {p.responsavel.map(t => <button key={t.id} className="pessoa-t" onClick={() => openTask(t)}><span style={{ flex: 1 }}>{t.title}</span>{t.due && <small className="muted">{new Date(t.due + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}</small>}</button>)}</div>}
    </div>)}</div>
  </Modal>
}
