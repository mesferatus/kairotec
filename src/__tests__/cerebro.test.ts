import { describe, it, expect } from 'vitest'
import { contaPronta, contextoPara, respostaCitacao, respostaDaAjuda } from '../lib/cerebroContexto'
import { duracao, horasCitadas, prepararAcao } from '../lib/cerebroAcoes'
import { precisaDoCerebro, respostaDoApp } from '../lib/cerebroRota'
import { caber, cleanActions, comFixos, instrucoes, montarPedido, parseReply, semCodigos } from '../lib/llm'
import { conceito } from '../lib/glossario'
import { kai } from '../lib/kai'
import type { Data } from '../lib/types'

// quarta-feira, 30/12/2026, 10h20
const agora = new Date(2026, 11, 30, 10, 20)
const tarefa = (id: string, title: string, x: object = {}) => ({ id, title, status: 'todo', priority: 'media', createdAt: '2026-12-01T10:00:00Z', tags: [], ...x })
const evento = (id: string, title: string, date: string, start: string, end: string) => ({ id, title, date, start, end })
const d = {
  tasks: [
    tarefa('aaa111', 'Relatório de OTIF de dezembro', { due: '2026-12-28', priority: 'alta', estimate: 3, notes: 'falta a base da Rodovale' }),
    tarefa('bbb222', 'Cotação do frete Curitiba', { due: '2026-12-29', esperando: { quem: 'Marcos', desde: '2026-12-22' } }),
    tarefa('ccc333', 'Inventário da doca 2', { due: '2027-01-08' }),
    tarefa('ddd444', 'Publicar painel', { status: 'done', doneAt: '2026-12-29T15:00:00' }),
  ],
  events: [evento('ev1', 'Reunião de inbound', '2026-12-30', '14:00', '15:00'), evento('ev2', 'Alinhamento com a Paula', '2027-01-04', '16:00', '16:30')],
  projects: [], notes: [{ id: 'n1', title: 'Contatos', body: 'TransSul: Helena, ramal 3307', tags: [], updatedAt: '2026-12-01' }, { id: 'n2', title: 'Segredo da Rodovale', body: 'x', privada: true, tags: [], updatedAt: '2026-12-01' }],
  settings: { userName: 'Ana', weekStart: 1, kaiFatos: ['minha chefe é a Paula'] },
} as unknown as Data
const acao = (q: string) => { const refs = contextoPara(d, q, agora).refs, p = prepararAcao(d, q, refs, agora); return p?.pronta ? cleanActions(p.pronta, d, refs) : p }
const responder = (q: string) => { const r = kai(d, q, [], agora); return respostaDoApp(d, q, r, agora) ?? r }

describe('contexto do cérebro', () => {
  it('leva os atrasos já calculados e o que mais tem a ver no fim', () => {
    const { texto } = contextoPara(d, 'o que falta no relatório de OTIF?', agora)
    expect(texto).toContain('ATRASADA há 2 dias'); expect(texto.slice(texto.indexOf('O QUE MAIS TEM A VER'))).toContain('falta a base da Rodovale')
  })
  it('"a Rodovale me deve algo?" lista o que está aberto com ela', () => { expect(respostaCitacao(d, 'a Rodovale me deve alguma coisa?', agora)).toContain('Relatório de OTIF') })
  it('avisa quando um nome não existe, para o modelo não inventar', () => { expect(contextoPara(d, 'quando é a visita do Otávio?', agora).texto).toMatch(/não existe nada com "Otávio"/) })
  it('página privada não vai para o modelo nem para a lista', () => {
    expect(contextoPara(d, 'o que tem sobre a Rodovale?', agora).texto).not.toContain('Segredo'); expect(respostaCitacao(d, 'o que tenho com a Rodovale?', agora)).not.toContain('Segredo')
  })
  it('pergunta de conhecimento geral não leva as tarefas', () => { expect(contextoPara(d, 'o que é picking?', agora).texto).not.toContain('TAREFAS ABERTAS') })
  it('correção de texto não vira prazo', () => { const t = contextoPara(d, 'corrige: nós vai entregar amanhã', agora).texto; expect(t).toContain('PEDIDO DE CORREÇÃO'); expect(t).not.toContain('Data citada') })
  it('"dá tempo?" já vai com a conta', () => { expect(contextoPara(d, 'dá tempo de fazer o relatório de OTIF antes da reunião de inbound?', agora).texto).toMatch(/há 2h40 livres.*NÃO dá tempo/) })
  it('contas prontas', () => { expect(contaPronta('quanto é 15% de 18 mil?')).toContain('2.700'); expect(contaPronta('1.250 x 12')).toContain('15.000'); expect(contaPronta('reunião 30/12')).toBeNull() })
})

describe('ações pedidas em frase livre', () => {
  it('duração e horas', () => { expect(duracao('bloqueia duas horas')).toBe(120); expect(duracao('30 minutos')).toBe(30); expect(horasCitadas('às 9h até as 4 da tarde')).toEqual(['09:00', '16:00']) })
  it.each([
    ['o inventário da doca ficou pra dia 12', { tipo: 'mover_prazo', id: 'ccc333', prazo: '2027-01-12' }],
    ['prorroga a cotação do frete pra terça', { tipo: 'mover_prazo', id: 'bbb222', prazo: '2027-01-05' }],
    ['cancela a reunião com a Paula', { tipo: 'apagar_evento', id: 'ev2', data: '2027-01-04' }],
    ['já mandei a cotação do frete', { tipo: 'concluir', id: 'bbb222' }],
    ['adiaram o alinhamento com a Paula pra terça às 11h', { tipo: 'mover_evento', id: 'ev2', data: '2027-01-05', inicio: '11:00', fim: '11:30' }],
  ])('%s', (q, a) => { expect(acao(q)).toMatchObject([a]) })
  it('o que falta decidir vira formulário com dia e hora já fixos', () => {
    const e = JSON.stringify((acao('separa uma hora na segunda de manhã pra eu montar a apresentação') as { esquema: object }).esquema)
    expect(e).toContain('"const":"2027-01-04"'); expect(e).toContain('"const":"09:00"'); expect(e).toContain('"const":"10:00"')
  })
  it('pergunta ou texto não vira ação', () => { expect(acao('como eu cancelo uma reunião?')).toBeNull(); expect(acao('escreve um e-mail pra Paula sobre o prazo')).toBeNull() })
  it('os valores fixos do formulário mandam sobre o que o modelo escreveu', () => {
    const esquema = { properties: { acoes: { items: { properties: { data: { const: '2027-01-04' }, titulo: { type: 'string' } } } } } }
    expect(comFixos([{ titulo: 'x', data: '2020-01-01' }], esquema)).toEqual([{ titulo: 'x', data: '2027-01-04' }])
  })
})

describe('conferência do que o modelo propõe', () => {
  it('descarta tarefa, data e hora que não existem', () => {
    expect(cleanActions([{ tipo: 'concluir', id: 'zzz999' }, { tipo: 'mover_prazo', id: 'T1', prazo: '2026-02-31' }, { tipo: 'criar_evento', titulo: 'x', data: '2027-01-04', inicio: '25:00' }], d, { T1: 'aaa111' })).toEqual([])
  })
  it('data brasileira sem ano vai para o próximo janeiro', () => {
    const y = new Date().getFullYear(), m = new Date().getMonth()
    if (m >= 3) expect(cleanActions([{ tipo: 'mover_prazo', id: 'aaa111', prazo: '05/01' }], d)).toMatchObject([{ prazo: `${y + 1}-01-05` }])
    expect(cleanActions([{ tipo: 'mover_prazo', id: 'aaa111', prazo: '05/01/2027' }], d)).toMatchObject([{ prazo: '2027-01-05' }])
  })
  it('apelido vira a tarefa certa e o fim do evento é corrigido', () => {
    expect(cleanActions([{ tipo: 'concluir', id: 'T1' }], d, { T1: 'aaa111' })).toMatchObject([{ id: 'aaa111' }])
    expect(cleanActions([{ tipo: 'criar_evento', titulo: 'x', data: '2027-01-04', inicio: '10:00', fim: '09:00' }], d)).toMatchObject([{ fim: '11:00' }])
  })
  it('conserta a primeira chave perdida e esconde os apelidos', () => {
    expect(parseReply('"acoes":[{"tipo":"concluir","id":"T1"}]}', d, { T1: 'aaa111' }).acoes).toHaveLength(1)
    expect(semCodigos('Faça o relatório (T1) hoje', { T1: 'aaa111' })).toBe('Faça o relatório hoje')
  })
})

describe('a conversa cabe na memória do modelo', () => {
  it('corta o antigo e guarda a pergunta e as instruções', () => {
    const hist = Array.from({ length: 9 }, (_, i) => ({ role: i % 2 ? 'assistant' as const : 'user' as const, content: `m${i} ` + 'x'.repeat(3000) }))
    const r = caber('sistema', hist, 6000)
    expect(r.reduce((n, m) => n + m.content.length, 0)).toBeLessThanOrEqual(6100); expect(r[0].content).toBe('sistema'); expect(r[r.length - 1].content).toMatch(/^m8/); expect(r[1].role).toBe('user')
  })
  it('monta o pedido com a parte fixa na frente', async () => {
    const p = await montarPedido(d, [{ role: 'user', content: 'como está o relatório de OTIF?' }], 'pc', agora)
    expect(p.msgs[0].content.startsWith(instrucoes(d))).toBe(true); expect(p.msgs[0].content.length).toBeLessThan(20000)
  })
})

describe('quem responde', () => {
  it('o que as regras sabem não vai para o cérebro', () => { for (const q of ['o que está atrasado?', 'o que tenho hoje?', 'me dá um resumo do meu dia']) expect(precisaDoCerebro(kai(d, q, [], agora), q)).toBe(false) })
  it('pergunta com assunto próprio vai', () => { const q = 'o que falta no relatório de OTIF?'; expect(precisaDoCerebro(kai(d, q, [], agora), q)).toBe(true) })
  it('dúvida de uso sai da Central de ajuda', () => {
    expect(respostaDaAjuda('como faço pra esconder o que já terminei?')).toContain('olho'); expect(respostaDaAjuda('onde vejo meus gráficos?')).toContain('Insights')
    expect(respostaDaAjuda('onde eu recupero uma tarefa que apaguei?')).toContain('Lixeira'); expect(respostaDaAjuda('como está a cotação?')).toBeNull()
  })
  it('termo de logística', () => { expect(conceito('o que quer dizer SLA?')).toMatch(/nível de serviço/) })
  it('"não me deixa esquecer" vira lembrete com o assunto limpo', () => { expect(responder('preciso mandar a base pro Marcos amanhã, não me deixa esquecer').acoes).toMatchObject([{ tipo: 'lembrete', texto: 'Mandar a base pro Marcos' }]) })
  it('"bota como urgente" muda a tarefa que existe', () => { expect(responder('bota a cotação do frete como urgente').acoes).toMatchObject([{ tipo: 'mudar_tarefa', id: 'bbb222', prioridade: 'alta' }]) })
  it('se já está urgente, só avisa', () => { const r = responder('bota o relatório de OTIF como urgente'); expect(r.acoes).toEqual([]); expect(r.texto).toContain('já está assim: prioridade alta') })
  it('lista de tarefas cria uma para cada item', () => { expect(responder('cria três tarefas: comprar etiquetas, ligar pro seguro e revisar a rota sul').acoes).toHaveLength(3) })
})
