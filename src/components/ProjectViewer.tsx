import { iso } from '../lib/date'
import { useEffect, useState } from 'react'
import { lerProjeto, type ProjetoPublico } from '../lib/shareprojeto'
import { KaiFace } from './Kai'
import { comIcones } from '../lib/comIcones'

const dt = (x?: string) => x ? x.slice(5).split('-').reverse().join('/') : '—'

/** Página de quem recebeu o link de um projeto compartilhado: só leitura, atualiza sozinha. */
export function ProjectViewer({ id }: { id: string }) {
  const [p, setP] = useState<ProjetoPublico | null | undefined>()
  useEffect(() => {
    let on = true
    const go = () => lerProjeto(id).then(x => on && setP(x)).catch(() => on && setP(x => x ?? null))
    go(); const i = setInterval(go, 90000); return () => { on = false; clearInterval(i) }
  }, [id])
  const hoje = iso(new Date())
  return <div className="lv">
    <div className="lv-card">
      <div className="row" style={{ gap: 10 }}><KaiFace size={44} mood={p ? 'happy' : 'think'} /><div>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{p && <span style={{ width: 12, height: 12, borderRadius: 9, background: p.cor, display: 'inline-block' }} />}{p?.nome ?? (p === null ? 'Projeto não encontrado' : 'Carregando…')}</h1>
        <small className="muted">{p ? `${p.por ? `de ${p.por} · ` : ''}atualizado ${new Date(p.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · só leitura` : p === null ? 'O link pode ter sido desativado.' : ''}</small></div></div>
      {p && <>
        {p.desc && <p style={{ margin: '10px 0 0' }}>{p.desc}</p>}
        <div className="bar" style={{ margin: '14px 0 4px' }} aria-label={`${p.pct}% concluído`}><i style={{ width: `${p.pct}%`, background: p.cor }} /></div>
        <small className="muted">{p.pct}% concluído · {p.entregas.filter(e => e.feita).length} de {p.entregas.length} entregas</small>
        {!!p.marcos.length && <><h2 style={{ fontSize: 16, margin: '16px 0 6px' }}>Marcos</h2>
          <ul>{p.marcos.map((m, i) => <li key={i} className={m.feito ? 'done' : ''}><span>{comIcones(m.feito ? '✅' : '◇')} {m.titulo}</span> <small className="muted">{dt(m.data)}</small></li>)}</ul></>}
        <h2 style={{ fontSize: 16, margin: '16px 0 6px' }}>Entregas</h2>
        <ul>{p.entregas.map((e, i) => <li key={i} className={e.feita ? 'done' : ''}><span>{e.titulo}</span> <small className="muted">{e.status} · <span style={{ color: !e.feita && e.prazo && e.prazo < hoje ? 'var(--bad)' : undefined }}>{dt(e.prazo)}</span></small></li>)}</ul>
      </>}
      <small className="muted">Feito com o <a href={location.pathname}>Kairotec</a></small>
    </div>
  </div>
}
