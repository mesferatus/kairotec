/* Exporta o painel de Insights como apresentação PowerPoint (.pptx), montada no próprio aparelho. */
import { iso } from './date'
import type { Data } from './types'
import { insights, mesAMes } from './insights'

const hex = (c: string) => /^#[0-9a-f]{6}$/i.test(c) ? c.slice(1) : 'C8936A'

export async function exportarPptx(d: Data, dias: number) {
  const { default: PptxGenJS } = await import('pptxgenjs')
  const r = insights(d, dias), m = mesAMes(d)
  const p = new PptxGenJS(); p.layout = 'LAYOUT_WIDE'; p.title = 'Kairotec · Insights'
  const COR = '2B2420', TXT = 'F5EDE6', ACC = 'E6A87C'
  const base = (titulo: string) => { const s = p.addSlide(); s.background = { color: COR }; s.addText(titulo, { x: .5, y: .3, w: 12.3, h: .7, fontSize: 28, bold: true, color: TXT, fontFace: 'Segoe UI' }); return s }
  const quando = new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
  // capa
  const c = p.addSlide(); c.background = { color: COR }
  c.addText('Status das entregas', { x: .8, y: 2.2, w: 11.5, h: 1, fontSize: 44, bold: true, color: TXT, fontFace: 'Segoe UI' })
  c.addText(`${d.settings.userName ? d.settings.userName + ' · ' : ''}${quando} · últimos ${dias} dias`, { x: .8, y: 3.3, w: 11.5, h: .5, fontSize: 18, color: ACC, fontFace: 'Segoe UI' })
  // indicadores
  const k = base('Indicadores')
  const kpis: [string, string][] = [['Entregas', String(r.done)], ['No prazo', r.onTimeRate === null ? '—' : `${r.onTimeRate}%`], ['Lead time', `${r.avgLead} d`], ['Foco', `${r.hours} h`], ['Reuniões', `${r.meetingH} h`]]
  kpis.forEach(([l, v], i) => {
    const x = .5 + i * 2.5
    k.addShape(p.ShapeType.roundRect, { x, y: 1.6, w: 2.3, h: 2, fill: { color: '3A312B' }, line: { color: '4A3F37' }, rectRadius: .15 })
    k.addText(v, { x, y: 1.9, w: 2.3, h: .9, fontSize: 36, bold: true, color: TXT, align: 'center', fontFace: 'Segoe UI' })
    k.addText(l, { x, y: 2.85, w: 2.3, h: .4, fontSize: 14, color: ACC, align: 'center', fontFace: 'Segoe UI' })
  })
  // ritmo semanal
  const w = base('Ritmo semanal')
  w.addChart(p.ChartType.bar, [{ name: 'Entregas', labels: r.weeks.map(x => x.label), values: r.weeks.map(x => x.done) }, { name: 'Horas de foco', labels: r.weeks.map(x => x.label), values: r.weeks.map(x => x.hours) }],
    { x: .5, y: 1.2, w: 12.3, h: 5.6, barGrouping: 'clustered', chartColors: [ACC, '8FB8FF'], showLegend: true, legendPos: 'b', legendColor: TXT, catAxisLabelColor: TXT, valAxisLabelColor: TXT, valGridLine: { color: '4A3F37', size: .5 } })
  // por projeto
  if (r.byProject.length) {
    const s = base('Por projeto')
    s.addTable([[{ text: 'Projeto', options: { bold: true } }, { text: 'Entregas', options: { bold: true } }, { text: 'No prazo', options: { bold: true } }, { text: 'Horas', options: { bold: true } }, { text: 'Lead time', options: { bold: true } }],
      ...r.byProject.map(x => [x.name, String(x.done), x.onTime === null ? '—' : `${x.onTime}%`, `${x.hours} h`, x.lead === null ? '—' : `${x.lead} d`].map(text => ({ text })))],
    { x: .5, y: 1.2, w: 12.3, fontSize: 14, color: TXT, fill: { color: '3A312B' }, border: { type: 'solid', color: '4A3F37', pt: 1 }, fontFace: 'Segoe UI' })
  }
  // mês a mês
  if (m.linhas.length) {
    const s = base(`${m.mes[0].toUpperCase() + m.mes.slice(1)} × ${m.mesAnt}`)
    s.addChart(p.ChartType.bar, [{ name: m.mes, labels: m.linhas.map(x => x.name), values: m.linhas.map(x => x.agora.h) }, { name: m.mesAnt, labels: m.linhas.map(x => x.name), values: m.linhas.map(x => x.antes.h) }],
      { x: .5, y: 1.2, w: 12.3, h: 5.6, barDir: 'bar', barGrouping: 'clustered', chartColors: [hex(m.linhas[0].color), '6B5D52'], showLegend: true, legendPos: 'b', legendColor: TXT, catAxisLabelColor: TXT, valAxisLabelColor: TXT, showTitle: true, title: 'Horas de foco por projeto', titleColor: TXT })
  }
  await p.writeFile({ fileName: `Kairotec-insights-${iso(new Date())}.pptx` })
}
