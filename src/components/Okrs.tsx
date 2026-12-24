import { useState } from 'react'
import { useStore, uid } from '../lib/store'
import { perguntar } from './Dialogo'
import { nomeTrimestre, outroTrimestre, progressoKr, progressoOkr, trimestreDe } from '../lib/okr'
import type { Okr } from '../lib/types'
import { Ic } from './Ic'

/** Metas do trimestre (OKR): objetivos com resultados-chave, que podem seguir o andamento de um projeto. */
export function Okrs() {
  const { data, setSettings, toast } = useStore()
  const [tri, setTri] = useState(trimestreDe())
  const [aberto, setAberto] = useState(true)
  const todos = data.settings.okrs ?? [], longas = data.settings.metasLongas ?? []
  const lista = todos.filter(o => o.trimestre === tri)
  const salvar = (o: Okr) => setSettings({ okrs: todos.some(x => x.id === o.id) ? todos.map(x => x.id === o.id ? o : x) : [...todos, o] })
  const novo = async () => { const t = (await perguntar('Qual o objetivo deste trimestre?', { ok: 'Criar', placeholder: 'Ex.: Melhorar o OTIF da expedição' }))?.trim(); if (t) { salvar({ id: uid(), trimestre: tri, objetivo: t.slice(0, 120), krs: [] }); toast('🎯 Objetivo criado: agora adicione os resultados-chave') } }
  const novoKr = async (o: Okr) => { const t = (await perguntar('Resultado-chave (algo que dá para medir)', { ok: 'Adicionar', placeholder: 'Ex.: OTIF acima de 95%' }))?.trim(); if (t) salvar({ ...o, krs: [...o.krs, { id: uid(), texto: t.slice(0, 120), meta: 100, atual: 0 }] }) }
  return <section className="okr">
    <div className="okr-h"><button className="nsec-b" onClick={() => setAberto(a => !a)} aria-expanded={aberto}>{aberto ? '▾' : '▸'} <Ic n="target" /> Metas do trimestre</button>
      <button className="btn ghost sm icon" aria-label="Trimestre anterior" onClick={() => setTri(t => outroTrimestre(t, -1))}>‹</button><small>{nomeTrimestre(tri)}</small><button className="btn ghost sm icon" aria-label="Próximo trimestre" onClick={() => setTri(t => outroTrimestre(t, 1))}>›</button>
      <button className="btn sm" style={{ marginLeft: 'auto' }} onClick={() => void novo()}>+ Objetivo</button></div>
    {aberto && <>
      <div className="okr-longas"><small className="muted"><Ic n="mountain" /> Metas de longo prazo</small>
        {longas.map(m => { const ligados = todos.filter(o => o.metaLonga === m.id), pc = ligados.length ? Math.round(ligados.reduce((s, o) => s + progressoOkr(o, data), 0) / ligados.length) : 0
          return <span key={m.id} className="chip" title={`${ligados.length} objetivo(s) de trimestre ligados`}>{m.titulo} · até {m.ano} · {pc}%<button className="link" aria-label={`Apagar a meta ${m.titulo}`} onClick={() => setSettings({ metasLongas: longas.filter(x => x.id !== m.id), okrs: todos.map(o => o.metaLonga === m.id ? { ...o, metaLonga: undefined } : o) })}> ✕</button></span> })}
        <button className="chip" onClick={async () => { const t = (await perguntar('Meta para 1 a 3 anos', { ok: 'Próximo', placeholder: 'Ex.: Virar coordenador de logística' }))?.trim(); if (!t) return; const a = Number(await perguntar('Até que ano?', { valor: String(new Date().getFullYear() + 2), inputMode: 'numeric', ok: 'Criar' })); if (!(a >= new Date().getFullYear())) return; setSettings({ metasLongas: [...longas, { id: uid(), titulo: t.slice(0, 100), ano: a }] }) }}>+ Meta longa</button></div>
      {!lista.length && <p className="muted" style={{ fontSize: 13, margin: '4px 2px 8px' }}>Nenhum objetivo neste trimestre. Um objetivo diz onde você quer chegar; os resultados-chave dizem como medir. Dá para ligar um resultado a um projeto e o progresso anda sozinho.</p>}
      {lista.map(o => { const p = progressoOkr(o, data); return <div key={o.id} className="okr-o">
        <div className="row" style={{ gap: 8 }}><b style={{ flex: 1 }}>{o.objetivo}</b>
          {longas.length > 0 && <select className="input" style={{ width: 'auto', maxWidth: 170, height: 28, fontSize: 12 }} aria-label="Serve a qual meta de longo prazo" value={o.metaLonga ?? ''} onChange={e => salvar({ ...o, metaLonga: e.target.value || undefined })}><option value="">Serve a…</option>{longas.map(m => <option key={m.id} value={m.id}>{m.titulo}</option>)}</select>}
          <span className="chip">{p}%</span>
          <button className="btn ghost sm" onClick={() => void novoKr(o)}>+ Resultado</button>
          <button className="btn ghost sm icon" aria-label={`Apagar o objetivo ${o.objetivo}`} onClick={() => setSettings({ okrs: todos.filter(x => x.id !== o.id) })}>✕</button></div>
        <div className="bar" style={{ margin: '6px 0 8px' }}><i style={{ width: `${p}%`, background: p >= 70 ? 'var(--ok)' : 'var(--accent)' }} /></div>
        {o.krs.map(k => { const kp = progressoKr(k, data); return <div key={k.id} className="okr-kr">
          <span className="okr-kt">{k.texto}</span>
          <select className="input sm" aria-label={`Ligar ${k.texto} a um projeto`} value={k.projectId ?? ''} onChange={e => salvar({ ...o, krs: o.krs.map(x => x.id === k.id ? { ...x, projectId: e.target.value || undefined } : x) })}>
            <option value="">Medir à mão</option>{data.projects.map(pr => <option key={pr.id} value={pr.id}>Projeto: {pr.name}</option>)}</select>
          {!k.projectId ? <span className="row" style={{ gap: 4 }}><input type="number" className="input sm" aria-label="Valor atual" value={k.atual} onChange={e => salvar({ ...o, krs: o.krs.map(x => x.id === k.id ? { ...x, atual: Number(e.target.value) || 0 } : x) })} />
            <small className="muted">de</small><input type="number" className="input sm" aria-label="Meta" value={k.meta} onChange={e => salvar({ ...o, krs: o.krs.map(x => x.id === k.id ? { ...x, meta: Number(e.target.value) || 0 } : x) })} /></span> : <span />}
          <span className="okr-kp"><span className="bar"><i style={{ width: `${kp}%` }} /></span><small>{kp}%</small></span>
          <button className="btn ghost sm icon" aria-label={`Apagar ${k.texto}`} onClick={() => salvar({ ...o, krs: o.krs.filter(x => x.id !== k.id) })}>✕</button>
        </div> })}
      </div> })}
    </>}
  </section>
}
