import { explicaRitmo, explicaProjetos, explicaDias } from '../lib/explicaGrafico'
import { Fragment, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { FAIXAS, insights, mapaCalor, mapaFoco, mesAMes, metaDoMes } from '../lib/insights'
import { perguntar } from '../components/Dialogo'
import { pctDelta } from '../lib/kpi'
import { printMd, printMonthReport } from '../lib/printreport'
import { anoEmNumeros } from '../lib/anoEmNumeros'
import { exportarPptx } from '../lib/pptx'
import { hoursOf } from '../lib/recur'
import { startOfWeek } from '../lib/date'
import { KpiPanel } from '../components/Extras'
import { Card, Page, Seg, CountUp, Empty, plural } from '../components/ui'
import { Ic } from '../components/Ic'
import { comIcones } from '../lib/comIcones'

/** Painel de BI pessoal: horas, prazos, lead time e ritmo, por período. */
export default function Insights() {
  const { data, setSettings, toast } = useStore()
  const [days, setDays] = useState<'7' | '30' | '90' | '365'>('30')
  const [calorModo, setCalorModo] = useState<'dia' | 'entregas' | 'foco'>('dia')
  const calor = calorModo !== 'dia'
  const [mesVer, setMesVer] = useState(false)
  const [escolher, setEscolher] = useState(false)
  const ocultos = data.settings.insightsOcultos ?? [], ve = (k: string) => !ocultos.includes(k)
  const CARTOES: [string, string][] = [['kpis', 'Números'], ['ritmo', 'Ritmo semanal'], ['projeto', 'Por projeto'], ['dias', 'Dias produtivos'], ['indicadores', 'Indicadores']]
  const mam = useMemo(() => mesVer ? mesAMes(data) : null, [data, mesVer])
  const heat = useMemo(() => (calorModo === 'foco' ? mapaFoco : mapaCalor)(data, Number(days) < 30 ? 30 : Number(days)), [data, days, calorModo])
  const maxHeat = Math.max(1, ...heat.flat())
  const meta = data.settings.metaPrazo, mm = useMemo(() => meta ? metaDoMes(data, meta) : null, [data, meta])
  const definirMeta = async () => { const v = await perguntar('Meta do mês: quantos % das entregas no prazo? (deixe vazio para tirar)', { valor: String(meta ?? 90), inputMode: 'numeric', ok: 'Salvar' }); if (v === null) return; const n = Math.round(Number(v)); setSettings({ metaPrazo: v.trim() && n > 0 && n <= 100 ? n : undefined }) }
  const r = useMemo(() => insights(data, Number(days)), [data, days])
  const metaFoco = data.settings.metaFocoSemana
  const focoSemana = useMemo(() => { const a = startOfWeek(new Date(), data.settings.weekStart).toISOString(); return Math.round(data.tasks.reduce((s, t) => s + hoursOf(t, a), 0) * 10) / 10 }, [data.tasks, data.settings.weekStart])
  const definirMetaFoco = async () => { const v = await perguntar('Meta de horas de foco por semana (deixe vazio para tirar)', { valor: String(metaFoco ?? 10), inputMode: 'numeric', ok: 'Salvar' }); if (v === null) return; const n = Math.round(Number(v.replace(',', '.')) * 2) / 2; setSettings({ metaFocoSemana: v.trim() && n > 0 && n <= 80 ? n : undefined }) }
  const prev = useMemo(() => { const n = new Date(); n.setDate(n.getDate() - Number(days)); return insights(data, Number(days), n) }, [data, days])
  const dl = (a: number | null, b: number | null, menorMelhor = false) => { const p = pctDelta(a, b); if (p === null || p === 0) return null
    const bom = menorMelhor ? p < 0 : p > 0; return <span style={{ color: bom ? 'var(--ok)' : 'var(--warn)', fontSize: 12, fontWeight: 600 }}>{p > 0 ? '▲' : '▼'} {Math.abs(p)}%</span> }
  const maxH = Math.max(1, ...r.byProject.map(p => p.hours))
  const maxW = Math.max(1, ...r.weeks.map(w => Math.max(w.done, w.hours)))
  const maxD = Math.max(1, ...r.weekday.map(w => w.n))
  const best = r.weekday.reduce((a, b) => b.n > a.n ? b : a, r.weekday[0])

  return <Page>
    <div className="head"><div><h1>Insights</h1><p>Seu BI pessoal — como você entrega, onde vai seu tempo.</p></div><div className="sp" />
      <Seg value={days} onChange={setDays} options={[{ v: '7', l: '7 dias' }, { v: '30', l: '30 dias' }, { v: '90', l: '90 dias' }, { v: '365', l: '12 meses' }]} />
      <button className={`btn sm ghost ${escolher ? 'on' : ''}`} title="Escolher quais gráficos aparecem" onClick={() => setEscolher(v => !v)}><Ic n="settings" />︎ Gráficos</button>
      <details className="ins-baixar"><summary className="btn sm ghost"><Ic n="download" /> Relatórios</summary><div className="ins-baixar-m">
      <button className="btn sm ghost" title="Relatório do mês em PDF" onClick={() => printMonthReport(data)}><Ic n="download" /> PDF do mês</button>

      <button className="btn sm ghost" title="Relatório do mês em Excel (com barras coloridas)" onClick={async () => { try { const { relatorioMesExcel } = await import('../lib/excel'); const b = await relatorioMesExcel(data); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `kairotec-mes-${new Date().toISOString().slice(0, 7)}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('📗 Excel do mês baixado') } catch (e) { toast(`Não consegui gerar: ${(e as Error).message}`) } }}><Ic n="download" /> Excel</button>
      <button className="btn sm ghost" title="Horas por tarefa, projeto e cliente (etiqueta cliente:Nome), em Excel, para apontamento" onClick={async () => { try { const { relatorioHorasExcel } = await import('../lib/excel'); const b = await relatorioHorasExcel(data, Number(days)); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `kairotec-horas-${new Date().toISOString().slice(0, 10)}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('⏱️ Horas baixadas em Excel') } catch (e) { toast(`Não consegui gerar: ${(e as Error).message}`) } }}><Ic n="download" /> Horas</button>
      <button className="btn sm ghost" title="Retrospectiva do ano: seu ano em números" onClick={() => printMd(`Meu ${new Date().getFullYear()} em números`, anoEmNumeros(data))}><Ic n="party-popper" /> Meu ano</button>
      <button className="btn sm ghost" title="Baixar o painel como apresentação PowerPoint" onClick={async () => { toast('Montando a apresentação…'); try { await exportarPptx(data, Number(days)); toast('📊 PowerPoint baixado') } catch (e) { toast(`Não consegui gerar: ${(e as Error).message}`) } }}><Ic n="download" /> PowerPoint</button>
      </div></details></div>
    {escolher && <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>{CARTOES.map(([k, l]) => <button key={k} className={`chip ${ve(k) ? 'on' : ''}`} onClick={() => setSettings({ insightsOcultos: ve(k) ? [...ocultos, k] : ocultos.filter(x => x !== k) })}>{comIcones(ve(k) ? '✓ ' : '')}{l}</button>)}</div>}
    <div className="ins">
      {ve('kpis') && <div className="kpis ins-k" tabIndex={0} aria-label="Indicadores">
        {[
          { l: 'Entregas', v: r.done, s: 'concluídas no período', d: dl(r.done, prev.done) },
          { l: 'No prazo', v: r.onTimeRate, suf: '%', s: r.onTimeRate === null ? 'sem prazos no período' : 'das que tinham prazo', c: r.onTimeRate !== null && r.onTimeRate < 70 ? 'var(--warn)' : 'var(--ok)', d: dl(r.onTimeRate, prev.onTimeRate) },
          { l: 'Lead time', v: r.avgLead, suf: 'd', s: 'da criação à entrega', d: dl(r.avgLead, prev.avgLead, true) },
          { l: 'Foco', v: r.hours, suf: 'h', s: 'registradas no cronômetro', d: dl(r.hours, prev.hours) },
          { l: 'Reuniões', v: r.meetingH, suf: 'h', s: 'na agenda', d: dl(r.meetingH, prev.meetingH, true) },
        ].map((k, i) => <Card key={k.l} className="kpi" delay={i * .04}><div className="l">{k.l}</div>
          <div className="v" style={{ color: k.c }}>{k.v === null ? '—' : <CountUp value={k.v} suffix={k.suf ?? ''} />}</div><div className="s">{k.s}{k.d && <> · {k.d} <span className="muted">{days === '7' ? 'vs semana anterior' : 'vs período anterior'}</span></>}</div>
          {k.l === 'No prazo' && <button className="meta-mes" onClick={definirMeta} title="Definir a meta do mês">
            {mm ? <><span className="bar"><i style={{ width: `${Math.min(100, (mm.pct ?? 0) / meta! * 100)}%`, background: mm.bateu ? 'var(--ok)' : 'var(--accent)' }} /></span><small>{comIcones(mm.pct === null ? `meta ${meta}% · sem entregas com prazo no mês` : `mês: ${mm.pct}% de ${meta}%${mm.bateu ? ' 🎯' : ''}`)}</small></> : <small><Ic n="target" /> definir meta do mês</small>}
          </button>}
          {k.l === 'Foco' && <button className="meta-mes" onClick={definirMetaFoco} title="Definir a meta de foco da semana">
            {metaFoco ? <><span className="bar"><i style={{ width: `${Math.min(100, focoSemana / metaFoco * 100)}%`, background: focoSemana >= metaFoco ? 'var(--ok)' : 'var(--accent)' }} /></span><small>semana: {focoSemana}h de {metaFoco}h{comIcones(focoSemana >= metaFoco ? ' 🎯' : '')}</small></> : <small><Ic n="target" /> meta de foco semanal</small>}
          </button>}</Card>)}
      </div>}

      {ve('ritmo') && <Card title="Ritmo semanal" sub={<>entregas · horas de foco · atrasos · <Explica f={() => explicaRitmo(r)} /></>} delay={.1}>
        {!r.weeks.some(w => w.done || w.hours || w.late) && <div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>Nada no período ainda: conclua entregas ou use <Ic n="play" /> Foco e as barras aparecem aqui.</div>}
        <div className="ins-weeks">{r.weeks.map((w, i) => <div key={i} className="ins-w" title={`${w.done} entregas · ${w.hours}h · ${w.late} com atraso`}>
          <div className="ins-bars">
            <motion.i style={{ background: 'var(--accent)' }} initial={{ height: 0 }} animate={{ height: `${(w.done / maxW) * 100}%` }} transition={{ delay: i * .03, type: 'spring', stiffness: 180, damping: 22 }} />
            <motion.i style={{ background: 'var(--c4)' }} initial={{ height: 0 }} animate={{ height: `${(w.hours / maxW) * 100}%` }} transition={{ delay: i * .03 + .05, type: 'spring', stiffness: 180, damping: 22 }} />
          </div>
          {w.late > 0 && <span className="ins-late">{w.late}</span>}
          <span className="mono muted">{w.label}</span></div>)}</div>
        <div className="row" style={{ gap: 14, fontSize: 12, marginTop: 8 }}><span className="row" style={{ gap: 6 }}><span className="dot" style={{ background: 'var(--accent)' }} />entregas</span><span className="row" style={{ gap: 6 }}><span className="dot" style={{ background: 'var(--c4)' }} />horas de foco</span><span className="row" style={{ gap: 6 }}><span className="ins-late" style={{ position: 'static' }}>n</span>com atraso</span></div>
      </Card>}

      {ve('projeto') && <Card title="Por projeto" sub={<><Explica f={() => explicaProjetos(r)} /> · {mam ? `${mam.mes} × ${mam.mesAnt} · ` : 'horas · entregas · prazo · '}<button className="link-btn" onClick={() => setMesVer(v => !v)}>{mam ? '◂ período' : 'mês a mês ▸'}</button></>} delay={.14}>
        {mam ? <div className="scroll" tabIndex={0} style={{ height: '100%' }}>
          <div className="mam-tot"><span><b>{mam.total.agora.h}h</b> de foco {dl(mam.total.agora.h, mam.total.antes.h)}</span><span><b>{mam.total.agora.n}</b> {mam.total.agora.n === 1 ? 'entrega' : 'entregas'} {dl(mam.total.agora.n, mam.total.antes.n)}</span><small className="muted">em {mam.mesAnt}: {mam.total.antes.h}h · {mam.total.antes.n}</small></div>
          {!mam.linhas.length && <Empty icon="board" text="Sem horas nem entregas nestes dois meses" />}
          {mam.linhas.map(p => { const mx = Math.max(1, ...mam.linhas.map(x => Math.max(x.agora.h, x.antes.h))); return <div key={p.name} className="ins-p mam">
            <div className="row" style={{ fontSize: 14 }}><span className="dot" style={{ background: p.color }} /><b style={{ fontWeight: 600, flex: 1 }}>{p.name}</b>{dl(p.agora.h, p.antes.h)}</div>
            <div className="mam-b" title={`${mam.mes}: ${p.agora.h}h`}><i style={{ width: `${p.agora.h / mx * 100}%`, background: p.color }} /><small>{p.agora.h}h · {plural(p.agora.n, 'entrega', 'entregas')}</small></div>
            <div className="mam-b ant" title={`${mam.mesAnt}: ${p.antes.h}h`}><i style={{ width: `${p.antes.h / mx * 100}%`, background: p.color }} /><small>{mam.mesAnt}: {p.antes.h}h · {p.antes.n}</small></div>
          </div> })}
        </div> : <div className="scroll" tabIndex={0} style={{ height: '100%' }}>
          {!r.byProject.length && <Empty icon="board" text="Sem dados no período" />}
          {r.byProject.map((p, i) => <div key={p.name} className="ins-p">
            <div className="row" style={{ fontSize: 14 }}><span className="dot" style={{ background: p.color }} /><b style={{ fontWeight: 600, flex: 1 }}>{p.name}</b>
              <span className="chip">{plural(p.done, 'entrega', 'entregas')}</span>{p.onTime !== null && <span className="chip" style={{ color: p.onTime < 70 ? 'var(--warn)' : 'var(--ok)' }}>{p.onTime}% no prazo</span>}{p.lead !== null && <span className="chip">{p.lead}d</span>}</div>
            <div className="bar" style={{ marginTop: 6 }}><motion.i style={{ background: p.color }} initial={{ width: 0 }} animate={{ width: `${(p.hours / maxH) * 100}%` }} transition={{ delay: .2 + i * .05, duration: .7 }} /></div>
            <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{p.hours}h de foco{p.est ? ` · ${p.est}h estimadas em aberto` : ''}</div>
          </div>)}
        </div>}
      </Card>}

      {ve('dias') && <Card title="Seus dias mais produtivos" sub={<><Explica f={() => explicaDias(r, heat, [...FAIXAS])} /> · {!calor && best.n ? `pico: ${best.day} · ` : ''}<button className="link-btn" onClick={() => setCalorModo(c => c === 'dia' ? 'entregas' : c === 'entregas' ? 'foco' : 'dia')}>{calorModo === 'dia' ? 'entregas por hora ▸' : calorModo === 'entregas' ? 'foco por hora ▸' : '◂ por dia'}</button></>} delay={.18}>
        {calor ? <div className="heat" role="table" aria-label={calorModo === 'foco' ? 'Horas de foco por dia e hora' : 'Entregas por dia e hora'}>
          <span />{FAIXAS.map(f => <small key={f}>{f}</small>)}
          {[1, 2, 3, 4, 5, 6, 0].map(di => <Fragment key={di}><small>{r.weekday[di].day}</small>{heat[di].map((n, hi) => <i key={di + '-' + hi} title={`${r.weekday[di].day} ${FAIXAS[hi]}: ${n}`} style={{ background: n ? `color-mix(in srgb, var(--accent) ${20 + n / maxHeat * 80}%, var(--hover))` : 'var(--hover)' }} />)}</Fragment>)}
        </div> : <div className="ins-wd">{r.weekday.map((w, i) => <div key={w.day}>
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: .2 + i * .04 }} style={{ background: `color-mix(in srgb, var(--accent) ${15 + (w.n / maxD) * 85}%, var(--hover))`, color: w.n / maxD > .5 ? 'var(--accent-ink)' : 'var(--text)' }}>{w.n}</motion.span>
          <small>{w.day}</small></div>)}</div>}
      </Card>}

      {ve('indicadores') && <KpiPanel />}
    </div>
  </Page>
}

/** 💬 A Kai explica o gráfico numa frase (aparece no aviso e é lida em voz alta se a voz estiver ligada). */
function Explica({ f }: { f: () => string }) {
  const { toast } = useStore()
  return <button className="link-btn" title="A Kai explica este gráfico" onClick={() => toast('💬 ' + f())}><Ic n="message-circle" /> Kai explica</button>
}
