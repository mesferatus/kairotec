import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { Page, Card, Btn, Icon, Seg } from '../components/ui'
import { WidgetVista } from '../components/WidgetVista'
import { confirmar } from '../components/Dialogo'
import { CORES, FONTES, TIPOS, novoWidget } from '../lib/widgets'
import type { WidgetCfg, WidgetTipo } from '../lib/types'

/*
 * Tela Widgets: monta a área de trabalho do PC como no Mac — relógio, fotos, agenda, frase, contagem regressiva
 * e o recibo do dia. Cada widget fica fixo na área de trabalho (não cobre os outros apps); arraste pela alça ⠿.
 */
export default function Widgets() {
  const { data, setSettings, toast } = useStore()
  const ws = data.settings.widgets ?? []
  const desk = window.kairotecDesktop
  const [sel, setSel] = useState<string | undefined>(ws[0]?.id)
  const cur = ws.find(w => w.id === sel)
  const [recibo, setRecibo] = useState<{ manha: boolean; visivel: boolean; recolhido: boolean } | null>(null)
  useEffect(() => { void desk?.widget?.({}).then(setRecibo) }, [desk])

  const salvar = (lista: WidgetCfg[]) => setSettings({ widgets: lista })
  const muda = (p: Partial<WidgetCfg>) => cur && salvar(ws.map(w => w.id === cur.id ? { ...w, ...p } : w))
  const adicionar = (t: WidgetTipo) => { const w = novoWidget(t); salvar([...ws, w]); setSel(w.id); if (!desk) toast('Prévia criada. Os widgets aparecem na área de trabalho só no app do PC') }
  const remover = async () => { if (cur && await confirmar(`Apagar o widget ${TIPOS.find(t => t.tipo === cur.tipo)?.nome}?`)) { const r = ws.filter(w => w.id !== cur.id); salvar(r); setSel(r[0]?.id) } }
  const escolherPasta = async () => { if (!cur || !desk?.fotosPasta) return; const r = await desk.fotosPasta(cur.id); if (r) toast(r.total ? `${r.total} fotos encontradas 🖼️` : 'Essa pasta não tem fotos (jpg, png, webp, gif)') }

  return <Page>
    <div className="head"><div><h1>Widgets</h1><p>Monte a sua área de trabalho do PC. Os widgets ficam fixos na tela, atrás das janelas (não cobrem os outros apps). Passe o mouse e arraste pela alça ⠿ para mudar de lugar; puxe a borda para mudar o tamanho.</p></div></div>
    {!desk && <div className="wd-aviso">💻 Os widgets aparecem na área de trabalho só no app do PC (.exe). Aqui você monta e vê a prévia; a configuração vai junto pela sincronização.</div>}

    <div className="wd-grade">
      <Card title="Na sua tela">
        <div className="wd-lista">
          <div className="list-row"><span style={{ fontSize: 20 }}>🧾</span><div style={{ flex: 1 }}><b>Recibo do dia</b><div className="muted" style={{ fontSize: 12 }}>Impressorinha no canto direito, toda manhã. ▴ recolhe.</div></div>
            {desk?.widget && recibo && <><label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={recibo.manha} onChange={async e => setRecibo(await desk.widget!({ manha: e.target.checked }))} /> toda manhã</label>
              <Btn variant="sm" onClick={async () => setRecibo(await desk.widget!(recibo.visivel ? { esconder: true } : { mostrar: true }))}>{recibo.visivel ? 'Esconder' : 'Mostrar'}</Btn></>}
          </div>
          {ws.map(w => { const t = TIPOS.find(x => x.tipo === w.tipo)!; return <div key={w.id} className={`list-row wd-item ${w.id === sel ? 'on' : ''}`} role="button" tabIndex={0} onClick={() => setSel(w.id)} onKeyDown={e => { if (e.key === 'Enter') setSel(w.id) }}>
            <span style={{ fontSize: 20 }}>{t.icon}</span><div style={{ flex: 1 }}><b>{t.nome}</b>{w.tipo === 'contagem' && w.titulo ? <span className="muted"> · {w.titulo}</span> : null}</div>
            <label className="row" style={{ gap: 6, fontSize: 13 }} onClick={e => e.stopPropagation()}><input type="checkbox" checked={w.ativo} onChange={e => salvar(ws.map(x => x.id === w.id ? { ...x, ativo: e.target.checked } : x))} aria-label={`Mostrar ${t.nome} na área de trabalho`} /> na tela</label>
          </div> })}
        </div>
        <div className="side-sec" style={{ paddingLeft: 0 }}>Adicionar</div>
        <div className="wd-add">{TIPOS.map(t => <motion.button key={t.tipo} whileTap={{ scale: .95 }} className="wd-addb" onClick={() => adicionar(t.tipo)} title={t.desc}><span>{t.icon}</span>{t.nome}</motion.button>)}</div>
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
              {desk?.fotosPasta ? <Btn variant="sm" onClick={escolherPasta}>📁 Escolher pasta de fotos</Btn> : <div className="muted" style={{ fontSize: 12 }}>A pasta de fotos é escolhida no app do PC.</div>}
              <label>Trocar a cada · {cur.intervalo ?? 30}s<input type="range" min={5} max={300} step={5} value={cur.intervalo ?? 30} onChange={e => muda({ intervalo: Number(e.target.value) })} /></label></>}
            {cur.tipo === 'contagem' && <>
              <label>Nome<input className="input" value={cur.titulo ?? ''} onChange={e => muda({ titulo: e.target.value })} placeholder="Férias, aniversário…" /></label>
              <label>Data<input className="input" type="date" value={cur.alvo ?? ''} onChange={e => muda({ alvo: e.target.value })} /></label></>}
            {cur.tipo === 'frase' && <label>Seu recado (vazio = uma frase diferente por dia)<textarea className="input" rows={2} value={cur.texto ?? ''} onChange={e => muda({ texto: e.target.value })} /></label>}
            <div className="row" style={{ justifyContent: 'space-between', marginTop: 6 }}>
              <label className="wd-inline"><input type="checkbox" checked={cur.ativo} onChange={e => muda({ ativo: e.target.checked })} /> Mostrar na área de trabalho</label>
              <Btn variant="sm ghost" onClick={remover}><Icon n="trash" s={14} /> Apagar</Btn>
            </div>
          </div>
        </div>}
      </Card>
    </div>
  </Page>
}
