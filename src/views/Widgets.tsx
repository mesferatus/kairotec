import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { Page, Card, Btn, Icon, Seg } from '../components/ui'
import { WidgetVista } from '../components/WidgetVista'
import { confirmar } from '../components/Dialogo'
import { CORES, ESCALAS, FONTES, TIPOS, novoWidget } from '../lib/widgets'
import type { WidgetCfg, WidgetTipo } from '../lib/types'
import { Ic } from '../components/Ic'
import { comIcones } from '../lib/comIcones'
import { APK_URL } from '../lib/native'
import { WIDGETS_CELULAR, adicionarNoCelular, apkComWidgets, noAndroid, type WidgetCelular } from '../lib/widgetsCelular'

/*
 * Tela Widgets: monta a área de trabalho do PC como no Mac — relógio, fotos, agenda, frase, contagem regressiva
 * anotações, calendário do mês, pendências, progresso e o recibo do dia. Cada widget fica na área de trabalho
 * (atrás dos outros apps); arraste por qualquer ponto, puxe o canto ◢ para o tamanho ou trave a posição.
 */
export default function Widgets() {
  const { data, setSettings, toast } = useStore()
  const ws = data.settings.widgets ?? []
  const desk = window.kairotecDesktop
  const [sel, setSel] = useState<string | undefined>(ws[0]?.id)
  const cur = ws.find(w => w.id === sel)
  const [recibo, setRecibo] = useState<{ manha: boolean; visivel: boolean; recolhido: boolean } | null>(null)
  // o recibo também fecha pelo ✕ dele: ao voltar para cá, confere de novo
  useEffect(() => {
    const ler = () => { void desk?.widget?.({}).then(setRecibo).catch(() => {}) }
    ler(); window.addEventListener('focus', ler)
    return () => window.removeEventListener('focus', ler)
  }, [desk])
  const mexerRecibo = async (p: { mostrar?: boolean; esconder?: boolean }) => {
    try { setRecibo(await desk!.widget!(p)); toast(p.mostrar ? '🧾 Recibo no canto direito da área de trabalho' : 'Recibo escondido') } catch { toast('Não consegui abrir o recibo. Atualize o app em Ajustes e tente de novo') }
  }
  const celular = noAndroid()
  const noCelular = async (t: WidgetCelular) => {
    if (!await adicionarNoCelular(t)) toast('Seu celular não deixa adicionar por aqui. Segure o dedo na tela inicial, toque em Widgets e procure Kairotec')
  }

  const salvar = (lista: WidgetCfg[]) => setSettings({ widgets: lista })
  const muda = (p: Partial<WidgetCfg>) => cur && salvar(ws.map(w => w.id === cur.id ? { ...w, ...p } : w))
  const adicionar = (t: WidgetTipo) => { const w = novoWidget(t); salvar([...ws, w]); setSel(w.id); if (!desk) toast('Prévia criada. Os widgets aparecem na área de trabalho só no app do PC') }
  const remover = async () => { if (cur && await confirmar(`Apagar o widget ${TIPOS.find(t => t.tipo === cur.tipo)?.nome}?`)) { const r = ws.filter(w => w.id !== cur.id); salvar(r); setSel(r[0]?.id) } }
  const avisoFotos = (r: { total: number } | null) => { if (r) toast(r.total ? `${r.total} ${r.total === 1 ? 'foto escolhida' : 'fotos escolhidas'} 🖼️` : 'Nenhuma foto encontrada (jpg, jpeg, png, webp, gif, bmp)') }
  const escolherPasta = async () => { if (cur && desk?.fotosPasta) avisoFotos(await desk.fotosPasta(cur.id)) }
  const escolherFotos = async () => { if (cur && desk?.fotosArquivos) avisoFotos(await desk.fotosArquivos(cur.id)) }

  return <Page>
    <div className="head"><div><h1>Widgets</h1><p>{celular ? 'Na tela inicial do celular e na área de trabalho do PC.' : 'Eles ficam na área de trabalho do PC, atrás das janelas. Arraste para mudar de lugar e puxe o canto ◢ para o tamanho.'}</p></div><div className="sp" /><button className="btn sm ghost" onClick={() => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'ajustes' }))}><Icon n="left" s={14} /> Ajustes</button></div>
    {celular && <Card title="Na tela inicial do celular" className="wd-cel">
      {!apkComWidgets() && <div className="wd-aviso"><Ic n="smartphone" /> Para adicionar por aqui e ter o Recibo do dia, instale o app novo por cima do atual. Seus dados continuam. <a href={APK_URL} target="_blank" rel="noreferrer">Baixar o app novo</a></div>}
      {WIDGETS_CELULAR.map(w => <div key={w.tipo} className="list-row"><span style={{ fontSize: 20 }}><Ic n={w.icone} /></span><div style={{ flex: 1 }}><b>{w.nome}</b><div className="muted" style={{ fontSize: 12 }}>{w.desc}</div></div>
        {apkComWidgets() && <Btn variant="sm" aria-label={`Adicionar ${w.nome} à tela inicial`} onClick={() => noCelular(w.tipo)}>Adicionar</Btn>}</div>)}
      <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Se nada aparecer ao tocar em Adicionar, segure o dedo num espaço vazio da tela inicial, toque em Widgets e procure Kairotec.</div>
    </Card>}
    {!desk && <div className="wd-aviso"><Ic n="monitor" /> {celular ? 'Abaixo, os widgets do PC: eles' : 'Os widgets'} aparecem na área de trabalho só no app do PC (.exe). Aqui você monta e vê a prévia; a configuração vai junto pela sincronização.</div>}

    <div className="wd-grade">
      <Card title="Na sua tela">
        <div className="wd-lista">
          <div className="list-row"><span style={{ fontSize: 20 }}><Ic n="receipt-text" /></span><div style={{ flex: 1 }}><b>Recibo do dia</b><div className="muted" style={{ fontSize: 12 }}>Impressorinha no canto direito, toda manhã. ▴ recolhe.</div></div>
            {desk?.widget && recibo && <><label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={recibo.manha} onChange={async e => setRecibo(await desk.widget!({ manha: e.target.checked }))} /> toda manhã</label>
              <Btn variant="sm" onClick={() => mexerRecibo(recibo.visivel ? { esconder: true } : { mostrar: true })}>{recibo.visivel ? 'Esconder' : 'Mostrar'}</Btn></>}
          </div>
          {ws.map(w => { const t = TIPOS.find(x => x.tipo === w.tipo)!; return <div key={w.id} className={`list-row wd-item ${w.id === sel ? 'on' : ''}`} role="button" tabIndex={0} onClick={() => setSel(w.id)} onKeyDown={e => { if (e.key === 'Enter') setSel(w.id) }}>
            <span style={{ fontSize: 20 }}>{comIcones(t.icon)}</span><div style={{ flex: 1 }}><b>{t.nome}</b>{w.tipo === 'contagem' && w.titulo ? <span className="muted"> · {w.titulo}</span> : null}{w.travado ? <span className="muted"> · <Ic n="lock" /></span> : null}</div>
            <label className="row" style={{ gap: 6, fontSize: 13 }} onClick={e => e.stopPropagation()}><input type="checkbox" checked={w.ativo} onChange={e => salvar(ws.map(x => x.id === w.id ? { ...x, ativo: e.target.checked } : x))} aria-label={`Mostrar ${t.nome} na área de trabalho`} /> na tela</label>
          </div> })}
        </div>
        <div className="side-sec" style={{ paddingLeft: 0 }}>Adicionar</div>
        <div className="wd-add">{desk?.widget && <motion.button whileTap={{ scale: .95 }} className="wd-addb" onClick={() => mexerRecibo({ mostrar: true })} title="A impressorinha com o resumo do seu dia"><span><Ic n="receipt-text" /></span>Recibo do dia</motion.button>}{TIPOS.map(t => <motion.button key={t.tipo} whileTap={{ scale: .95 }} className="wd-addb" onClick={() => adicionar(t.tipo)} title={t.desc}><span>{comIcones(t.icon)}</span>{t.nome}</motion.button>)}</div>
      </Card>

      <Card title={cur ? `Personalizar · ${TIPOS.find(t => t.tipo === cur.tipo)?.nome}` : 'Personalizar'}>
        {!cur ? <div className="muted" style={{ padding: 12 }}>Adicione um widget ao lado para personalizar.</div> : <div className="wd-ed">
          <div className="wd-prev"><WidgetVista cfg={cur} data={data} previa /></div>
          <div className="wd-campos">
            <label>Fonte<select className="input" value={cur.fonte ?? 'sora'} onChange={e => muda({ fonte: e.target.value })}>{FONTES.map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}</select></label>
            <div className="wd-campo">Cor do texto<div className="wd-cores">{CORES.map(c => <button key={c} className={`wd-cor ${cur.cor === c ? 'on' : ''}`} style={{ background: c }} onClick={() => muda({ cor: c })} aria-label={`Cor ${c}`} />)}<input type="color" value={cur.cor ?? '#ffffff'} onChange={e => muda({ cor: e.target.value })} aria-label="Outra cor" /></div></div>
            <div className="wd-campo">Fundo<Seg value={cur.fundo ?? 'vidro'} onChange={v => muda({ fundo: v })} options={[{ v: 'nenhum', l: 'Nenhum' }, { v: 'vidro', l: 'Vidro' }, { v: 'solido', l: 'Sólido' }]} />
              {cur.fundo !== 'nenhum' && <input type="color" value={cur.corFundo ?? '#101820'} onChange={e => muda({ corFundo: e.target.value })} aria-label="Cor do fundo" />}</div>
            <label>Tamanho do texto · {cur.tamanho ?? 100}%<input type="range" min={60} max={180} step={5} value={cur.tamanho ?? 100} onChange={e => muda({ tamanho: Number(e.target.value) })} /></label>
            {cur.tipo === 'relogio' && <div className="wd-checks">
              <label><input type="checkbox" checked={!!cur.seg} onChange={e => muda({ seg: e.target.checked })} /> segundos</label>
              <label><input type="checkbox" checked={!!cur.h12} onChange={e => muda({ h12: e.target.checked })} /> 12 horas (AM/PM)</label>
              <label><input type="checkbox" checked={cur.data !== false} onChange={e => muda({ data: e.target.checked })} /> mostrar a data</label></div>}
            {cur.tipo === 'fotos' && <>
              {desk?.fotosPasta ? <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{desk.fotosArquivos && <Btn variant="sm" onClick={escolherFotos}><Ic n="image" /> Escolher fotos</Btn>}<Btn variant="sm" onClick={escolherPasta}><Ic n="folder" /> Usar uma pasta inteira</Btn></div> : <div className="muted" style={{ fontSize: 12 }}>As fotos são escolhidas no app do PC (jpg, jpeg, png, webp, gif).</div>}
              <label>Trocar a cada · {cur.intervalo ?? 30}s<input type="range" min={5} max={300} step={5} value={cur.intervalo ?? 30} onChange={e => muda({ intervalo: Number(e.target.value) })} /></label></>}
            {cur.tipo === 'contagem' && <>
              <label>Nome<input className="input" value={cur.titulo ?? ''} onChange={e => muda({ titulo: e.target.value })} placeholder="Férias, aniversário…" /></label>
              <label>Data<input className="input" type="date" value={cur.alvo ?? ''} onChange={e => muda({ alvo: e.target.value })} /></label></>}
            {cur.tipo === 'notas' && <label>Anotação (também dá para escrever direto no widget)<textarea className="input" rows={4} value={cur.texto ?? ''} onChange={e => muda({ texto: e.target.value })} placeholder="Lembretes, lista de compras…" /></label>}
            <div className="wd-campo">Tamanho do widget<div className="wd-tams">{ESCALAS.map(e => <Btn key={e.id} variant="sm" onClick={() => { void desk?.widgetTamanho?.(cur.id, e.k); if (!desk) toast('O tamanho muda no app do PC') }}>{e.id === 'P' ? 'Pequeno' : e.id === 'M' ? 'Médio' : 'Grande'}</Btn>)}<span className="muted" style={{ fontSize: 12 }}>ou puxe o canto ◢ do widget</span></div></div>
            {cur.tipo === 'frase' && <label>Seu recado (vazio = uma frase diferente por dia)<textarea className="input" rows={2} value={cur.texto ?? ''} onChange={e => muda({ texto: e.target.value })} /></label>}
            <div className="row" style={{ justifyContent: 'space-between', marginTop: 6 }}>
              <div className="row" style={{ gap: 14, flexWrap: 'wrap' }}><label className="wd-inline"><input type="checkbox" checked={cur.ativo} onChange={e => muda({ ativo: e.target.checked })} /> Mostrar na área de trabalho</label>
                <label className="wd-inline"><input type="checkbox" checked={!!cur.travado} onChange={e => muda({ travado: e.target.checked })} /> Travar posição</label></div>
              <Btn variant="sm ghost" onClick={remover}><Icon n="trash" s={14} /> Apagar</Btn>
            </div>
          </div>
        </div>}
      </Card>
    </div>
  </Page>
}
