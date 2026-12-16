/*
 * Avaliação fixa da Kai (o "conjunto de teste" do MLOps): frases que ela NUNCA viu no treino,
 * com a intenção certa. Roda a cada mudança — se a precisão cair abaixo do piso, o build falha
 * e nenhuma atualização piora a Kai sem a gente perceber.
 */
import { describe, it, expect } from 'vitest'
import { detect } from '../lib/kai'

const CASOS: [string, string][] = [
  ['cria uma tarefa de mandar o inventário amanhã', 'criar'], ['anota pra mim revisar contrato sexta', 'criar'], ['nova tarefa: ligar pro transportador', 'criar'],
  ['adia o inventário pra quinta', 'mover'], ['joga o relatório de OTIF pra semana que vem', 'mover'], ['muda o prazo do dashboard para dia 20', 'mover'],
  ['terminei o relatório de estoque', 'concluir'], ['finalizei a planilha de custos', 'concluir'], ['pode marcar como feito o inventário', 'concluir'],
  ['o que eu tenho amanhã', 'dia'], ['qual minha agenda de sexta', 'dia'], ['tenho reunião hoje?', 'dia'],
  ['como tá minha semana', 'semana'], ['resumo da semana por favor', 'semana'],
  ['o que tá atrasado', 'atrasadas'], ['tem coisa vencida?', 'atrasadas'], ['quais entregas passaram do prazo', 'atrasadas'],
  ['por onde começo hoje', 'prioridade'], ['o que faço primeiro', 'prioridade'],
  ['tem algo em risco essa semana', 'risco'],
  ['como estou indo', 'progresso'], ['quantas tarefas eu concluí', 'progresso'],
  ['faz um resumo pro meu chefe', 'resumo'], ['monta um relatório pro gestor', 'resumo'],
  ['planeja minha semana', 'planejar'], ['organiza blocos de foco pra mim', 'planejar'],
  ['procura nas notas sobre fornecedor', 'buscar'], ['acha minhas anotações de estoque', 'buscar'],
  ['me lembra de ligar pro João às 16h', 'lembrete'], ['me avisa amanhã às 9 de pagar o boleto', 'lembrete'],
  ['começar reunião com o time de compras', 'reuniao'],
  ['imprime meu dia', 'recibo'], ['quero o recibo de hoje', 'recibo'],
  ['gastei 50 reais no almoço', 'gasto'], ['paguei 120 de uber', 'gasto'],
  ['quanto eu gastei esse mês', 'gastos'], ['meus gastos da semana', 'gastos'],
  ['minha meta é correr 3 vezes por semana', 'meta'],
  ['faz minha revisão semanal', 'revisao'],
  ['quero focar 25 minutos', 'foco'], ['liga o pomodoro', 'foco'],
  ['muda o tema pra morango', 'tema'], ['troca a cor do app', 'tema'],
  ['oi kai', 'oi'], ['bom dia', 'oi'], ['obrigada kai', 'valeu'], ['valeu demais', 'valeu'],
  ['o que você sabe fazer', 'ajuda'],
]

describe('avaliação da Kai', () => {
  it('acerta pelo menos 85% de frases novas', () => {
    const erros = CASOS.filter(([f, i]) => detect(f).intent?.id !== i).map(([f, i]) => `${f} → ${detect(f).intent?.id ?? '∅'} (esperado ${i})`)
    const acc = 1 - erros.length / CASOS.length
    if (erros.length) console.log(`Kai: ${Math.round(acc * 100)}% · erros:\n  ` + erros.join('\n  '))
    expect(acc).toBeGreaterThanOrEqual(.85)
  })
})
