import { useEffect, useState, type CSSProperties } from 'react'
import type { Data, WidgetCfg } from '../lib/types'
import { diasAte, fonteCss, fraseDoDia, progresso } from '../lib/widgets'
import { eventsOn } from '../lib/recur'
import { iso } from '../lib/date'

/** desenho de um widget da área de trabalho — usado na janelinha do PC e na prévia da tela Widgets */
export function WidgetVista({ cfg, data, foto, previa, onTexto }: { cfg: WidgetCfg; data: Data | null; foto?: string | null; previa?: boolean; onTexto?: (t: string) => void }) {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setAgora(new Date()), cfg.seg ? 1000 : 15000); return () => clearInterval(t) }, [cfg.seg])
  const k = (cfg.tamanho ?? 100) / 100
  const estilo: CSSProperties = {
    fontFamily: fonteCss(cfg.fonte), color: cfg.cor ?? '#fff',
    background: cfg.fundo === 'solido' ? cfg.corFundo : cfg.fundo === 'vidro' ? `color-mix(in srgb, ${cfg.corFundo ?? '#101820'} 55%, transparent)` : 'transparent',
    backdropFilter: cfg.fundo === 'vidro' ? 'blur(14px)' : undefined,
    ['--wk' as string]: k,
  }
  return <div className={`wv wv-${cfg.tipo} ${cfg.fundo === 'nenhum' ? 'sem-fundo' : ''} ${previa ? 'previa' : ''}`} style={estilo}>{cfg.tipo === 'notas' ? <Notinha cfg={cfg} onTexto={onTexto} previa={previa} /> : conteudo(cfg, data, agora, foto)}</div>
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
  if (cfg.tipo === 'mes') return <Mes data={data} agora={agora} />
  if (cfg.tipo === 'progresso') {
    const p = progresso(agora, data?.settings.weekStart ?? 1)
    return <div className="wv-prog">{([['Dia', p.dia], ['Semana', p.semana], ['Mês', p.mes], ['Ano', p.ano]] as const).map(([l, v]) =>
      <div key={l} className="wv-pl"><span>{l}</span><i><b style={{ width: `${v}%` }} /></i><em>{v}%</em></div>)}</div>
  }
  const t = iso(agora)
  if (cfg.tipo === 'tarefas') {
    const abertas = data ? data.tasks.filter(x => x.status !== 'done' && x.due && x.due <= t).sort((a, b) => a.due!.localeCompare(b.due!)) : []
    return <>
      <div className="wv-cab"><span className="wv-tit">Pendências</span><span className="wv-badge">{abertas.length}</span></div>
      {!abertas.length && <div className="wv-livre">Nada pendente ✿</div>}
      <div className="wv-lista">{abertas.slice(0, 12).map(x => <div key={x.id} className="wv-tarefa"><span className="wv-box" /><span className="wv-tt">{x.title}</span>{x.due! < t && <span className="wv-atraso">atrasada</span>}</div>)}</div>
    </>
  }
  // agenda de hoje: dia em destaque + linha do tempo com horário
  const evs = data ? eventsOn(data.events, t).sort((a, b) => a.start.localeCompare(b.start)) : []
  const due = data ? data.tasks.filter(x => x.status !== 'done' && x.due === t) : []
  const hm = agora.toTimeString().slice(0, 5)
  return <>
    <div className="wv-dia"><b>{agora.getDate()}</b><span>{cap(agora.toLocaleDateString('pt-BR', { weekday: 'long' }))}<small>{agora.toLocaleDateString('pt-BR', { month: 'long' })}</small></span></div>
    {!evs.length && !due.length && <div className="wv-livre">Dia livre ✿</div>}
    <div className="wv-lista">
      {evs.map(e => <div key={e.id} className={`wv-ev ${e.end < hm ? 'passou' : ''} ${e.start <= hm && hm < e.end ? 'agora' : ''}`}><span className="wv-h">{e.start}</span><span className="wv-bar" /><span className="wv-tt">{e.title}</span></div>)}
      {due.map(x => <div key={x.id} className="wv-tarefa"><span className="wv-box" /><span className="wv-tt">{x.title}</span></div>)}
    </div>
  </>
}

/** calendário do mês: semanas começando no dia escolhido nos Ajustes; pontinho nos dias com compromisso ou entrega */
function Mes({ data, agora }: { data: Data | null; agora: Date }) {
  const ini = data?.settings.weekStart ?? 1, y = agora.getFullYear(), m = agora.getMonth()
  const primeiro = new Date(y, m, 1), vazio = (primeiro.getDay() - ini + 7) % 7, total = new Date(y, m + 1, 0).getDate()
  const nomes = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], cab = Array.from({ length: 7 }, (_, i) => nomes[(i + ini) % 7])
  const tem = (d: number) => { if (!data) return false; const ds = iso(new Date(y, m, d)); return eventsOn(data.events, ds).length > 0 || data.tasks.some(x => x.due === ds && x.status !== 'done') }
  return <>
    <div className="wv-cab"><span className="wv-mes">{cap(agora.toLocaleDateString('pt-BR', { month: 'long' }))}</span><span className="wv-ano">{y}</span></div>
    <div className="wv-cal">
      {cab.map((n, i) => <span key={'c' + i} className="wv-cn">{n}</span>)}
      {Array.from({ length: vazio }, (_, i) => <span key={'v' + i} />)}
      {Array.from({ length: total }, (_, i) => i + 1).map(d => <span key={d} className={`wv-cd ${d === agora.getDate() ? 'hoje' : ''} ${tem(d) ? 'tem' : ''}`}>{d}</span>)}
    </div>
  </>
}

/** bloquinho de anotações: escreve direto no widget (salva sozinho) */
function Notinha({ cfg, onTexto, previa }: { cfg: WidgetCfg; onTexto?: (t: string) => void; previa?: boolean }) {
  const [txt, setTxt] = useState(cfg.texto ?? '')
  const [foco, setFoco] = useState(false)
  useEffect(() => { if (!foco) setTxt(cfg.texto ?? '') }, [cfg.texto, foco])
  useEffect(() => { if (txt === (cfg.texto ?? '')) return; const t = setTimeout(() => onTexto?.(txt), 500); return () => clearTimeout(t) }, [txt]) // eslint-disable-line react-hooks/exhaustive-deps
  return <textarea className="wv-nota" value={txt} placeholder={previa ? 'Escreva aqui ou direto no widget da área de trabalho…' : 'Escreva aqui…'} spellCheck={false}
    onFocus={() => setFoco(true)} onBlur={() => { setFoco(false); if (txt !== (cfg.texto ?? '')) onTexto?.(txt) }} onChange={e => setTxt(e.target.value)} />
}
