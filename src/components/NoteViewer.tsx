import { useEffect, useState } from 'react'
import { lerNota, type PaginaPublica } from '../lib/sharenota'
import { KaiFace } from './Kai'
import { Markdown } from './Markdown'
import { rotuloPagina } from '../lib/comIcones'

/** Página de quem recebeu o link de uma página do caderno: só leitura, atualiza sozinha. */
export function NoteViewer({ id }: { id: string }) {
  const [p, setP] = useState<PaginaPublica | null | undefined>()
  useEffect(() => {
    let on = true
    const go = () => lerNota(id).then(x => on && setP(x)).catch(() => on && setP(x => x ?? null))
    go(); const i = setInterval(go, 90000); return () => { on = false; clearInterval(i) }
  }, [id])
  useEffect(() => { if (p) document.title = `${p.titulo} · Kairotec` }, [p])
  return <div className="lv">
    <div className="lv-card lv-pagina">
      <div className="row" style={{ gap: 10 }}><KaiFace size={44} mood={p ? 'happy' : 'think'} /><div>
        <h1>{rotuloPagina(p ? `${p.icone ?? '📄'} ${p.titulo}` : p === null ? 'Página não encontrada' : 'Carregando…')}</h1>
        <small className="muted">{p ? `${p.por ? `de ${p.por} · ` : ''}atualizada ${new Date(p.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · só leitura` : p === null ? 'O link pode ter sido desativado.' : ''}</small></div></div>
      {p && <Markdown text={p.texto} className="lv-md" />}
      <small className="muted">Feito com o <a href={location.pathname}>Kairotec</a></small>
    </div>
  </div>
}
