import { describe, it, expect } from 'vitest'
import { ehTodoist, todoistParaLinhas, ehTickTick, tickTickParaLinhas, paraTodoistCsv } from '../lib/todoist'
import { donoDaTarefa } from '../lib/ai'
import { cartoesDasNotas, cartoesParaHoje, responder } from '../lib/cartoes'
import { pessoas, textoCobranca } from '../lib/pessoas'
import { naEntrada, semanaAtual } from '../lib/tarefasExtra'
import { gerarIcs } from '../lib/icsAssinar'
import { lerIshikawa } from '../components/Ishikawa'
import { parseCsv } from '../lib/csv'
import type { Data } from '../lib/types'

const base = (): Data => ({ tasks: [], events: [], notes: [], projects: [], settings: { theme: 'x', userName: '', weekStart: 1, autoExcel: false, autoCloud: false } } as unknown as Data)
const t = (o: Partial<Data['tasks'][number]>) => ({ id: Math.random().toString(36).slice(2), title: 'x', status: 'todo', priority: 'media', createdAt: '', ...o }) as Data['tasks'][number]

describe('Todoist e TickTick', () => {
  it('lê o CSV do Todoist com seções e prioridade', () => {
    const r = parseCsv('TYPE,CONTENT,DESCRIPTION,PRIORITY,INDENT,AUTHOR,RESPONSIBLE,DATE\nsection,Doca,,,,,,\ntask,Conferir carga,urgente,4,1,,,2026-12-30\ntask,Ler manual,,1,1,,,')
    expect(ehTodoist(r)).toBe(true); const l = todoistParaLinhas(r, 'Logística')
    expect(l[1]).toEqual(['Conferir carga', '2026-12-30', 'Logística', 'A fazer', 'alta', 'urgente\nSeção no Todoist: Doca']); expect(l[2][4]).toBe('baixa')
  })
  it('lê o backup do TickTick', () => {
    const r = parseCsv('"Date: 2026-12-23"\n"Version: 7.1"\n"Folder Name","List Name","Title","Kind","Tags","Content","Is Check list","Start Date","Due Date","Reminder","Repeat","Priority","Status"\n"","Trabalho","Relatório","TEXT","bi","","N","","2026-12-28T03:00:00+0000","","","5","0"')
    expect(ehTickTick(r)).toBe(true); expect(tickTickParaLinhas(r)[1].slice(0, 5)).toEqual(['Relatório', '2026-12-28', 'Trabalho', 'A fazer', 'alta'])
  })
  it('exporta no formato do Todoist', () => {
    const d = base(); d.projects = [{ id: 'p', name: 'BI', color: '#000' }]; d.tasks = [t({ title: 'Painel, v2', projectId: 'p', priority: 'alta', due: '2026-12-30' })]
    const csv = paraTodoistCsv(d); expect(csv.split('\n')[1]).toBe('section,BI,,,,,,,,'); expect(csv).toContain('task,"Painel, v2",,4,1,,,2026-12-30,pt,')
  })
})

describe('Lote F', () => {
  it('ata: descobre o responsável', () => {
    expect(donoDaTarefa('Enviar relatório @Ana')).toEqual({ titulo: 'Enviar relatório', resp: 'Ana' })
    expect(donoDaTarefa('Carlos: ligar para a transportadora')).toEqual({ titulo: 'ligar para a transportadora', resp: 'Carlos' })
    expect(donoDaTarefa('Revisar contrato (Bia)')).toEqual({ titulo: 'Revisar contrato', resp: 'Bia' })
    expect(donoDaTarefa('Paula vai montar a planilha')).toEqual({ titulo: 'Montar a planilha', resp: 'Paula' })
    expect(donoDaTarefa('Montar a planilha').resp).toBeUndefined()
  })
  it('cartões de estudo e repetição espaçada', () => {
    const d = base(); d.notes = [{ id: 'n', title: 'Logística', body: 'O que é OTIF? :: No prazo e completo\nP: Lead time\nR: Tempo do pedido à entrega\n## Por que medir?\nPara melhorar.', folder: '', tags: [], updatedAt: '' } as unknown as Data['notes'][number]]
    const c = cartoesDasNotas(d); expect(c.map(x => x.frente)).toEqual(['O que é OTIF?', 'Lead time', 'Por que medir?'])
    d.cartoes = responder(d, c[0].id, true, new Date('2026-12-23T12:00:00'))
    expect(d.cartoes![c[0].id]).toEqual({ caixa: 1, proxima: '2026-12-24' })
    expect(cartoesParaHoje(d, '2026-12-23').length).toBe(2)
  })
  it('pessoas a partir das tarefas', () => {
    const d = base(); d.tasks = [t({ title: 'Cotação', esperando: { quem: 'Transportadora X', desde: '2026-12-10T00:00:00Z' } }), t({ title: 'Inventário', resp: 'ana' }), t({ title: 'Outra', resp: 'Ana' })]
    const p = pessoas(d); expect(p.map(x => x.nome)).toEqual(['ana', 'Transportadora X']); expect(p[0].responsavel).toHaveLength(2)
    expect(textoCobranca('Transportadora X', p[1].esperando)).toContain('• Cotação')
  })
  it('caixa de entrada e semana', () => {
    expect(naEntrada(t({}))).toBe(true); expect(naEntrada(t({ projectId: 'p' }))).toBe(false); expect(naEntrada(t({ due: '2026-12-30' }))).toBe(false)
    expect(semanaAtual(new Date(2026, 11, 23))).toBe('2026-S52'); expect(semanaAtual(new Date(2027, 0, 1))).toBe('2026-S53')
  })
  it('.ics com eventos, repetição, exceção e prazos', () => {
    const d = base(); d.events = [{ id: 'e', title: 'Reunião, diária', date: '2026-12-21', start: '09:00', end: '09:30', repeat: 'semanal', excecoes: ['2026-12-28'] } as Data['events'][number]]; d.tasks = [t({ title: 'Entregar', due: '2026-12-24' })]
    const ics = gerarIcs(d, new Date(2026, 11, 23)); expect(ics).toContain('SUMMARY:Reunião\\, diária'); expect(ics).toContain('RRULE:FREQ=WEEKLY'); expect(ics).toContain('EXDATE;TZID=America/Sao_Paulo:20261228T090000'); expect(ics).toContain('DTSTART;VALUE=DATE:20261224')
  })
  it('Ishikawa a partir da página', () => {
    const r = lerIshikawa('> 🐟 Efeito (o problema): Atraso na expedição\n## Método\n- sem padrão\n## Máquina\n- empilhadeira parada\n## Mão de obra\n- \n## Material\n## Medida\n## Meio ambiente\n')
    expect(r?.efeito).toBe('Atraso na expedição'); expect(r?.causas['Máquina']).toEqual(['empilhadeira parada'])
    expect(lerIshikawa('# Nada\n- item')).toBeNull()
  })
})
