import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import { Modal } from './ui'

/** Destaques de leitura: cola um trecho de livro/artigo com a fonte; vai para a página "Destaques de leitura". Evento kairotec:destaque. */
export default function Destaque() {
  const { data, upsertNote, toast } = useStore()
  const [aberto, setAberto] = useState(false)
  const [trecho, setTrecho] = useState(''), [fonte, setFonte] = useState(''), [nota, setNota] = useState('')
  useEffect(() => { const h = (e: Event) => { setTrecho((e as CustomEvent<string>).detail ?? ''); setNota(''); setAberto(true) }; window.addEventListener('kairotec:destaque', h); return () => window.removeEventListener('kairotec:destaque', h) }, [])
  const salvar = () => {
    if (!trecho.trim()) return
    const pg = data.notes.find(n => !n.trashed && n.title === 'Destaques de leitura'), dia = new Date().toLocaleDateString('pt-BR')
    const bloco = `> ${trecho.trim().replace(/\n+/g, ' ')}\n\n— ${fonte.trim() || 'fonte não informada'} · ${dia}${nota.trim() ? `\n\n💭 ${nota.trim()}` : ''}\n\n---\n`
    if (pg) upsertNote({ id: pg.id, body: bloco + '\n' + pg.body, doc: undefined })
    else upsertNote({ title: 'Destaques de leitura', icon: '🖍️', folder: 'Geral', tags: ['leitura'], body: bloco })
    setAberto(false); setTrecho(''); toast('🖍️ Destaque guardado em Notas → Destaques de leitura')
  }
  const fontes = [...new Set((data.notes.find(n => n.title === 'Destaques de leitura')?.body ?? '').match(/^— (.+?) · /gm)?.map(x => x.slice(2, -3)) ?? [])]
  return <Modal open={aberto} onClose={() => setAberto(false)} title="🖍️ Novo destaque de leitura" footer={<div className="row" style={{ gap: 8, width: '100%', justifyContent: 'flex-end' }}><button className="btn ghost" onClick={() => setAberto(false)}>Cancelar</button><button className="btn primary" disabled={!trecho.trim()} onClick={salvar}>Guardar</button></div>}>
    <div className="field"><label>Trecho</label><textarea className="input" rows={4} value={trecho} onChange={e => setTrecho(e.target.value)} placeholder="Cole aqui o trecho do livro ou artigo" autoFocus /></div>
    <div className="field"><label>Fonte (livro, autor, link)</label><input className="input" value={fonte} onChange={e => setFonte(e.target.value)} list="kt-fontes" placeholder="Ex.: A Meta, Eliyahu Goldratt, p. 52" /><datalist id="kt-fontes">{fontes.map(f => <option key={f} value={f} />)}</datalist></div>
    <div className="field"><label>Sua nota (opcional)</label><input className="input" value={nota} onChange={e => setNota(e.target.value)} placeholder="Por que isso chamou atenção?" /></div>
  </Modal>
}
