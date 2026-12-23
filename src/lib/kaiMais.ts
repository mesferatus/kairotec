/* Habilidades extras da Kai que funcionam sem o cérebro: planejar o dia, fórmulas do Excel e perguntas sobre números. */
import type { Action } from './ai'
import type { Data } from './types'
import { planoFoco } from './livre'
import { iso, MONTHS } from './date'

export type Grafico = { titulo: string; barras: { l: string; v: number; destaque?: boolean }[]; suf?: string }

/** Encaixa blocos de foco nos horários livres de hoje para as tarefas que vencem logo. */
export function planejarDia(d: Data, now: Date): { texto: string; acoes: Action[] } {
  const plano = planoFoco(d.tasks, d.events, now, 1)
  if (!plano.length) return { acoes: [], texto: 'Hoje não sobrou horário livre entre 8h e 18h, ou não tem tarefa com prazo perto 🌿' }
  return {
    acoes: plano.map(p => ({ tipo: 'criar_evento' as const, titulo: `🎯 Foco: ${p.task.title}`, data: p.vaga.date, inicio: p.vaga.start, fim: p.vaga.end })),
    texto: `Montei seu dia encaixando ${plano.length} ${plano.length === 1 ? 'bloco' : 'blocos'} de foco nos horários livres:\n${plano.map(p => `• ${p.vaga.start}–${p.vaga.end} · ${p.task.title}`).join('\n')}\n\nMarco na agenda?`,
  }
}

const FORMULAS: { k: RegExp; nome: string; sint: string; ex: string; o: string }[] = [
  { k: /\b(procv|vlookup)\b/, nome: 'PROCV', sint: '=PROCV(valor; tabela; nº da coluna; 0)', ex: '=PROCV(A2; Fornecedores!A:D; 3; 0)', o: 'procura o valor na 1ª coluna da tabela e devolve a coluna pedida. Use 0 no fim para achar exato.' },
  { k: /\b(procx|xlookup)\b/, nome: 'PROCX', sint: '=PROCX(valor; onde procurar; o que devolver; "se não achar")', ex: '=PROCX(A2; Pedidos!B:B; Pedidos!F:F; "sem pedido")', o: 'versão moderna do PROCV: procura em qualquer coluna e devolve de qualquer outra.' },
  { k: /\b(somases|somase|sumifs?)\b/, nome: 'SOMASES', sint: '=SOMASES(o que somar; critério 1 onde; critério 1; ...)', ex: '=SOMASES(D:D; B:B; "Doca 2"; C:C; ">="&DATA(2026;12;1))', o: 'soma só as linhas que batem com todos os critérios.' },
  { k: /\b(cont\s*ses|cont\s*se|countifs?|contar)\b/, nome: 'CONT.SES', sint: '=CONT.SES(onde; critério; ...)', ex: '=CONT.SES(E:E; "Atrasado"; B:B; "Doca 2")', o: 'conta as linhas que batem com os critérios.' },
  { k: /\b(indice|corresp|index|match)\b/, nome: 'ÍNDICE + CORRESP', sint: '=ÍNDICE(coluna do resultado; CORRESP(valor; coluna de busca; 0))', ex: '=ÍNDICE(D:D; CORRESP(A2; B:B; 0))', o: 'busca flexível (antes do PROCX): CORRESP acha a linha e ÍNDICE pega o valor.' },
  { k: /\b(seerro|iferror)\b/, nome: 'SEERRO', sint: '=SEERRO(fórmula; "se der erro")', ex: '=SEERRO(PROCV(A2; B:C; 2; 0); "-")', o: 'troca #N/D e outros erros por um valor seu.' },
  { k: /\b(otif|no prazo|pontualidade)\b/, nome: 'OTIF', sint: '=CONT.SES(entregue no prazo; "Sim"; completo; "Sim") / CONT.VALORES(pedidos)', ex: '=CONT.SES(F:F; "Sim"; G:G; "Sim") / CONT.VALORES(A2:A1000)', o: '% de pedidos entregues no prazo e completos. Formate a célula como %.' },
  { k: /\b(dias uteis|diatrabalho|networkdays)\b/, nome: 'DIATRABALHOTOTAL', sint: '=DIATRABALHOTOTAL(início; fim; [feriados])', ex: '=DIATRABALHOTOTAL(B2; C2; Feriados!A:A)', o: 'conta dias úteis entre duas datas (lead time em dias úteis).' },
  { k: /\b(se|if)\b/, nome: 'SE', sint: '=SE(teste; "se verdadeiro"; "se falso")', ex: '=SE(D2>HOJE(); "No prazo"; "Atrasado")', o: 'decide entre dois resultados.' },
]
const EXPLICA: Record<string, string> = { PROCV: 'busca vertical', PROCX: 'busca em qualquer direção', SOMASES: 'soma com critérios', SOMASE: 'soma com um critério', 'CONT.SES': 'conta com critérios', 'CONT.SE': 'conta com um critério', SE: 'condição', SEERRO: 'troca erro por valor', ÍNDICE: 'pega um valor pela posição', INDICE: 'pega um valor pela posição', CORRESP: 'acha a posição', HOJE: 'data de hoje', DATA: 'monta uma data', SOMA: 'soma', MÉDIA: 'média', MEDIA: 'média', 'CONT.VALORES': 'conta células preenchidas', DIATRABALHOTOTAL: 'dias úteis entre datas', E: 'todas as condições', OU: 'qualquer condição', TEXTO: 'formata como texto', ARRED: 'arredonda', MÁXIMO: 'maior valor', MÍNIMO: 'menor valor' }

/** Explica uma fórmula colada ou sugere a fórmula certa para o pedido. */
export function formulaExcel(texto: string, n: string): string {
  const colada = texto.match(/=[A-ZÀ-Ú.]+\(.*$/i)?.[0]
  if (colada) {
    const fs = [...new Set([...colada.toUpperCase().matchAll(/([A-ZÀ-Ú.]+)\(/g)].map(m => m[1]))]
    return `Essa fórmula usa:\n${fs.map(f => `• **${f}**: ${EXPLICA[f] ?? 'função do Excel'}`).join('\n')}\n\nLendo de dentro para fora: ${fs.slice().reverse().map(f => EXPLICA[f] ?? f.toLowerCase()).join(' → ')}.`
  }
  const f = FORMULAS.find(x => x.k.test(n))
  if (!f) return `Me diz o que você quer calcular (ex.: “fórmula para somar por doca”, “procv do fornecedor”) ou cole a fórmula que eu explico.\nAs que mais uso: ${FORMULAS.map(x => x.nome).join(', ')}.`
  return `**${f.nome}**: ${f.o}\n\n\`${f.sint}\`\n\nExemplo: \`${f.ex}\`\n\n(No Excel em inglês os nomes mudam e o separador é vírgula.)`
}

/** "Quanto entreguei no prazo em novembro?": responde com número e gráfico dos últimos 6 meses. */
export function perguntaNumeros(d: Data, n: string, now: Date): { texto: string; grafico: Grafico } {
  const mi = MONTHS.findIndex(m => n.includes(m.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')))
  const alvo = new Date(now.getFullYear(), mi >= 0 ? mi : n.includes('passado') ? now.getMonth() - 1 : now.getMonth(), 1)
  if (alvo > now) alvo.setFullYear(alvo.getFullYear() - 1)
  const prazo = /\bprazo\b/.test(n), horas = /\bhoras?\b|\bfoco\b/.test(n)
  const meses = Array.from({ length: 6 }, (_, i) => new Date(alvo.getFullYear(), alvo.getMonth() - 5 + i, 1))
  const valor = (m: Date) => {
    const k = iso(m).slice(0, 7)
    if (horas) return Math.round(d.tasks.reduce((s, t) => s + (t.timeLog ?? []).filter(l => l.start.slice(0, 7) === k).reduce((a, l) => a + (new Date(l.end).getTime() - new Date(l.start).getTime()) / 36e5, 0), 0) * 10) / 10
    const feitas = d.tasks.filter(t => t.status === 'done' && t.doneAt?.slice(0, 7) === k)
    if (!prazo) return feitas.length
    const com = feitas.filter(t => t.due); return com.length ? Math.round(com.filter(t => t.doneAt! <= t.due!).length / com.length * 100) : 0
  }
  const barras = meses.map(m => ({ l: MONTHS[m.getMonth()].slice(0, 3), v: valor(m), destaque: m.getMonth() === alvo.getMonth() }))
  const v = barras[barras.length - 1].v, nome = MONTHS[alvo.getMonth()].toLowerCase()
  const media = Math.round(barras.slice(0, -1).reduce((s, b) => s + b.v, 0) / 5 * 10) / 10
  const suf = prazo ? '%' : horas ? 'h' : ''
  const texto = horas ? `Em ${nome} você registrou **${v}h** de foco (média dos 5 meses antes: ${media}h).`
    : prazo ? `Em ${nome}, **${v}%** das entregas com prazo saíram no prazo (média antes: ${media}%).`
      : `Em ${nome} você concluiu **${v}** ${v === 1 ? 'tarefa' : 'tarefas'} (média dos 5 meses antes: ${media}).`
  return { texto, grafico: { titulo: horas ? 'Horas de foco por mês' : prazo ? '% no prazo por mês' : 'Entregas por mês', barras, suf } }
}

/** Resumo do dia para a Kai falar em voz alta. */
export function resumoFalado(d: Data, now: Date): string {
  const hoje = iso(now)
  const feitas = d.tasks.filter(t => t.status === 'done' && t.doneAt === hoje)
  const abertas = d.tasks.filter(t => t.status !== 'done' && t.due && t.due <= hoje)
  const amanha = d.tasks.filter(t => t.status !== 'done' && t.due === iso(new Date(now.getTime() + 864e5)))
  const partes = [feitas.length ? `Hoje você concluiu ${feitas.length} ${feitas.length === 1 ? 'tarefa' : 'tarefas'}${feitas.length <= 3 ? `: ${feitas.map(t => t.title).join(', ')}` : ''}.` : 'Hoje não teve tarefa concluída, e tudo bem.',
    abertas.length ? `Ficaram ${abertas.length} para trás, a mais importante é ${abertas[0].title}.` : 'Nada ficou atrasado.',
    amanha.length ? `Amanhã vence ${amanha.length === 1 ? amanha[0].title : `${amanha.length} tarefas`}.` : 'Amanhã está tranquilo.', 'Bom descanso!']
  return partes.join(' ')
}
