import { useEffect, useState, type CSSProperties } from 'react'
import type { Data, WidgetCfg } from '../lib/types'
import { diasAte, fonteCss, fraseDoDia } from '../lib/widgets'
import { eventsOn } from '../lib/recur'
import { iso } from '../lib/date'

/** desenho de um widget da área de trabalho — usado na janelinha do PC e na prévia da tela Widgets */
export function WidgetVista({ cfg, data, foto, previa }: { cfg: WidgetCfg; data: Data | null; foto?: string | null; previa?: boolean }) {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setAgora(new Date()), cfg.seg ? 1000 : 15000); return () => clearInterval(t) }, [cfg.seg])
  const k = (cfg.tamanho ?? 100) / 100
  const estilo: CSSProperties = {
    fontFamily: fonteCss(cfg.fonte), color: cfg.cor ?? '#fff',
    background: cfg.fundo === 'solido' ? cfg.corFundo : cfg.fundo === 'vidro' ? `color-mix(in srgb, ${cfg.corFundo ?? '#101820'} 55%, transparent)` : 'transparent',
    backdropFilter: cfg.fundo === 'vidro' ? 'blur(14px)' : undefined,
    ['--wk' as string]: k,
  }
  return <div className={`wv wv-${cfg.tipo} ${cfg.fundo === 'nenhum' ? 'sem-fundo' : ''} ${previa ? 'previa' : ''}`} style={estilo}>{conteudo(cfg, data, agora, foto)}</div>
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

function conteudo(cfg: WidgetCfg, data: Data | null, agora: Date, foto?: string | null) {
  if (cfg.tipo === 'relogio') {
    const h = agora.getHours(), hh = cfg.h12 ? (h % 12 || 12) : h
    const hora = `${String(hh).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`
    return <>
      <div className="wv-hora">{hora}{cfg.seg && <small>:{String(agora.getSeconds()).padStart(2, '0')}</small>}{cfg.h12 && <small> {h < 12 ? 'AM' : 'PM'}</small>}</div>
      {cfg.data !== false && <div className="wv-data">{cap(agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))}</div>}
    </>
  }
  if (cfg.tipo === 'fotos') return foto ? <img className="wv-foto" src={foto} alt="" /> : <div className="wv-vazio">🖼️<span>Escolha uma pasta de fotos na tela Widgets do app</span></div>
  if (cfg.tipo === 'frase') return <div className="wv-frase">{cfg.texto?.trim() || fraseDoDia(agora)}</div>
  if (cfg.tipo === 'contagem') {
    const n = diasAte(cfg.alvo, agora)
    return <><div className="wv-num">{n === null ? '—' : Math.abs(n)}</div><div className="wv-sub">{n === null ? 'escolha a data' : n === 0 ? `é hoje: ${cfg.titulo || 'o dia'}! 🎉` : n > 0 ? `${n === 1 ? 'dia' : 'dias'} para ${cfg.titulo || 'a data'}` : `${n === -1 ? 'dia' : 'dias'} desde ${cfg.titulo || 'a data'}`}</div></>
  }
  // agenda de hoje
  const t = iso(agora)
  const evs = data ? eventsOn(data.events, t).sort((a, b) => a.start.localeCompare(b.start)) : []
  const due = data ? data.tasks.filter(x => x.status !== 'done' && x.due === t) : []
  return <>
    <div className="wv-tit">Hoje · {agora.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</div>
    {!evs.length && !due.length && <div className="wv-linha muted">Dia livre ✿</div>}
    {evs.map(e => <div key={e.id} className={`wv-linha ${e.end < agora.toTimeString().slice(0, 5) ? 'passou' : ''}`}><b>{e.start}</b> {e.title}</div>)}
    {due.length > 0 && <div className="wv-tit" style={{ marginTop: 8 }}>Entregas</div>}
    {due.map(x => <div key={x.id} className="wv-linha">☐ {x.title}</div>)}
  </>
}
