import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { motion } from 'framer-motion'
import { KaiFace } from './Kai'
import { dayLines, type Line } from './Receipt'
import { FORMAS, linhaSep, PAPEIS, varsImpressora, visualImpressora, type VisualImpressora } from '../lib/impressora'
import { simboloUri } from '../lib/ornatos'
import { THEMES } from '../lib/temas'
import { semEmoji } from '../lib/comIcones'
import type { Data, EstiloImpressora } from '../lib/types'

/** desenho da impressorinha com o papel: o mesmo no recibo do app, no widget do PC e na prévia */
export function Impressora({ linhas, visiveis, imprimindo, visual: v, rotulo, kai = 58, botao, papelRef, id }: { linhas: Line[]; visiveis: number; imprimindo: boolean; visual: VisualImpressora; rotulo: string; kai?: number; botao?: ReactNode; papelRef?: Ref<HTMLDivElement>; id?: string }) {
  return <div className="rc-imp" data-forma={v.forma} data-papel={v.papelForma} style={varsImpressora(v) as CSSProperties}>
    <div className="rc-printer">
      <div className="rc-kai"><motion.div animate={imprimindo ? { y: [0, -4, 0], rotate: [0, -4, 4, 0] } : { y: [0, -2, 0] }} transition={{ repeat: Infinity, duration: imprimindo ? .5 : 2.4 }}><KaiFace size={kai} mood={imprimindo || visiveis ? 'happy' : 'idle'} /></motion.div></div>
      <div className="rc-body">
        <span className={`rc-led ${imprimindo ? 'on' : ''}`} />
        <span className="rc-label">{rotulo}</span>
        <img className="rc-simb" src={simboloUri(v.tema)} alt="" draggable={false} />
        {botao}
      </div>
      <div className="rc-slot" />
    </div>
    <div className="rc-paper-wrap" ref={papelRef}>
      <div className="rc-paper" id={id}>
        {linhas.slice(0, visiveis).map((l, i) => <div key={i} className={`rc-${l.k}`}>{l.k === 'sep' ? linhaSep(v.glifo) : l.t}</div>)}
        {visiveis > 0 && visiveis >= linhas.length && <div className="rc-tear" />}
      </div>
    </div>
  </div>
}

/**
 * O recibo como widget: imprime ao abrir e fica com o papel inteiro. A impressão conta pelo relógio, e não por passos:
 * atrás de outras janelas o Windows segura os timers, e antes o papel parava no meio (ou nem saía).
 */
export function ReciboWidget({ data, previa, vez = 0 }: { data: Data | null; previa?: boolean; vez?: number }) {
  const [agora, setAgora] = useState(() => Date.now())
  const [inicio, setInicio] = useState<number | null>(null)
  const linhas = data ? dayLines(data) : [], n = linhas.length
  const visiveis = inicio === null ? n : Math.min(n, Math.max(0, Math.floor((agora - inicio) / 110))), imprimindo = inicio !== null && visiveis < n
  const imprimir = useCallback(() => { const t = Date.now(); setAgora(t); setInicio(t) }, [])
  const tem = n > 0
  useEffect(() => { if (tem && !previa) imprimir() }, [tem, previa, vez, imprimir])
  useEffect(() => { if (!imprimindo) return; const t = setInterval(() => setAgora(Date.now()), 110); return () => clearInterval(t) }, [imprimindo])
  const papel = useRef<HTMLDivElement>(null)
  // acompanha a impressão e, no fim, volta para o começo do recibo
  useEffect(() => { const p = papel.current; if (p && inicio !== null) p.scrollTop = imprimindo ? p.scrollHeight : 0 }, [visiveis, imprimindo, inicio])
  if (!data) return <div className="wv-vazio"><span>Abra o Kairotec para imprimir o seu dia</span></div>
  const v = visualImpressora(data.settings)
  return <Impressora linhas={linhas} visiveis={visiveis} imprimindo={imprimindo} visual={v} kai={48} papelRef={papel} rotulo={imprimindo ? 'imprimindo…' : 'recibo do dia'} />
}

/** escolhas do visual: tema, papel e impressora (valem para o app, o PC e o celular) */
export function PersonalizarImpressora({ data, onMuda }: { data: Data; onMuda: (e: EstiloImpressora) => void }) {
  const e = data.settings.impressora ?? {}, v = visualImpressora(data.settings)
  const chips = <T extends string>(nome: string, itens: { id: T; nome: string }[], atual: T | undefined, auto: T, muda: (x?: T) => void) => <div className="wd-campo" role="group" aria-label={nome}>{nome}
    <div className="im-chips"><button type="button" className={`im-chip ${atual ? '' : 'on'}`} aria-pressed={!atual} title={`Agora: ${itens.find(x => x.id === auto)?.nome}`} onClick={() => muda(undefined)}>Do tema</button>
      {itens.map(x => <button type="button" key={x.id} className={`im-chip ${atual === x.id ? 'on' : ''}`} aria-pressed={atual === x.id} onClick={() => muda(x.id)}>{x.nome}</button>)}</div></div>
  return <div className="im-op">
    <label>Tema da impressorinha<select className="input" value={e.tema ?? ''} onChange={x => onMuda({ ...e, tema: x.target.value || undefined })}>
      <option value="">Acompanhar o tema do app</option>{THEMES.map(t => <option key={t.id} value={t.id}>{semEmoji(t.name)}</option>)}</select></label>
    {chips('Formato do papel', PAPEIS, e.papel, v.papelForma, papel => onMuda({ ...e, papel }))}
    {chips('Formato da impressora', FORMAS, e.forma, v.forma, forma => onMuda({ ...e, forma }))}
  </div>
}
