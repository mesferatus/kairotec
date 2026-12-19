/** Modelos de projeto, dependências entre tarefas e desvio de estimativa. */
import type { Data, Task, Project, ModeloProjeto } from './types'
import { iso, addDays, parse } from './date'

export type ProjTemplate = ModeloProjeto

export const PROJ_TEMPLATES: ProjTemplate[] = [
  { id: 'fechamento', name: 'Fechamento do mês', icon: '📅', color: '#e6a87c', tasks: [
    { title: 'Conferir lançamentos do mês', dia: 0, horas: 2 }, { title: 'Conciliar estoque físico x sistema', dia: 1, horas: 3, prioridade: 'alta' },
    { title: 'Atualizar indicadores (OTIF, lead time)', dia: 2, horas: 2 }, { title: 'Montar relatório do mês', dia: 3, horas: 2 },
    { title: 'Enviar relatório para o gestor', dia: 4, horas: .5, prioridade: 'alta' }] },
  { id: 'inventario', name: 'Inventário', icon: '📦', color: '#9fcf9a', tasks: [
    { title: 'Planejar contagem e equipes', dia: 0, horas: 2 }, { title: 'Congelar movimentações', dia: 2, horas: 1, prioridade: 'alta' },
    { title: 'Contagem', dia: 3, horas: 6, prioridade: 'alta' }, { title: 'Recontagem das divergências', dia: 4, horas: 3 }, { title: 'Ajustes e relatório final', dia: 5, horas: 2 }] },
  { id: 'dashboard', name: 'Novo painel de BI', icon: '📊', color: '#b9c7e8', tasks: [
    { title: 'Levantar perguntas com o gestor', dia: 0, horas: 1 }, { title: 'Mapear fontes de dados', dia: 1, horas: 2 },
    { title: 'Modelar dados', dia: 3, horas: 4 }, { title: 'Construir visuais', dia: 5, horas: 4 }, { title: 'Validar com usuários', dia: 7, horas: 1 }, { title: 'Publicar e documentar', dia: 8, horas: 1 }] },
  { id: 'fornecedor', name: 'Novo fornecedor', icon: '🤝', color: '#f0c27a', tasks: [
    { title: 'Cotação com 3 fornecedores', dia: 0, horas: 2 }, { title: 'Avaliar propostas', dia: 3, horas: 1 }, { title: 'Cadastro no sistema', dia: 5, horas: 1 },
    { title: 'Primeiro pedido piloto', dia: 7, horas: 1 }, { title: 'Avaliar entrega do piloto (OTIF)', dia: 14, horas: 1 }] },
  { id: 'auditoria', name: 'Auditoria de processo', icon: '🔍', color: '#e8a0a0', tasks: [
    { title: 'Definir escopo e checklist da auditoria', dia: 0, horas: 2 }, { title: 'Coletar evidências (registros, fotos, sistema)', dia: 2, horas: 4, prioridade: 'alta' },
    { title: 'Entrevistar operação', dia: 3, horas: 2 }, { title: 'Listar não conformidades', dia: 4, horas: 2 }, { title: 'Plano de ação com responsáveis', dia: 5, horas: 2, prioridade: 'alta' }, { title: 'Verificar eficácia das ações', dia: 30, horas: 1 }] },
  { id: 'implantacao', name: 'Implantação de processo', icon: '🏗️', color: '#8fc1d4', tasks: [
    { title: 'Mapear processo atual (AS-IS)', dia: 0, horas: 3 }, { title: 'Desenhar processo novo (TO-BE)', dia: 3, horas: 3 }, { title: 'Validar com áreas envolvidas', dia: 5, horas: 1, prioridade: 'alta' },
    { title: 'Treinar equipe', dia: 8, horas: 2 }, { title: 'Piloto', dia: 10, horas: 4 }, { title: 'Ajustes e procedimento final (POP)', dia: 14, horas: 2 }, { title: 'Acompanhar indicadores do novo processo', dia: 21, horas: 1 }] },
  { id: 'fup', name: 'Follow-up de pedido atrasado', icon: '🚚', color: '#f2b36b', tasks: [
    { title: 'Levantar pedidos atrasados (ME2N/relatório)', dia: 0, horas: 1, prioridade: 'alta' }, { title: 'Cobrar nova data dos fornecedores', dia: 0, horas: 1, prioridade: 'alta' },
    { title: 'Avisar planejamento/produção do impacto', dia: 1, horas: .5 }, { title: 'Atualizar datas no sistema', dia: 1, horas: .5 }, { title: 'Conferir recebimento', dia: 5, horas: .5 }] },
  { id: 'kaizen', name: 'Melhoria contínua (Kaizen)', icon: '♻️', color: '#a9d18e', tasks: [
    { title: 'Escolher o problema e medir o hoje', dia: 0, horas: 2 }, { title: 'Causa raiz (5 porquês / Ishikawa)', dia: 2, horas: 2 }, { title: 'Testar a melhoria', dia: 5, horas: 3 },
    { title: 'Medir o resultado', dia: 12, horas: 1 }, { title: 'Padronizar e compartilhar', dia: 14, horas: 1 }] },
  { id: 'frete', name: 'Cotação de frete / transportadora', icon: '🚛', color: '#9fc4e8', tasks: [
    { title: 'Levantar volumes e rotas', dia: 0, horas: 2 }, { title: 'Pedir cotação para 3 transportadoras', dia: 1, horas: 1, prioridade: 'alta' },
    { title: 'Comparar preço, prazo e OTIF histórico', dia: 4, horas: 2 }, { title: 'Aprovar com o gestor', dia: 5, horas: .5 }, { title: 'Formalizar contrato e tabela', dia: 7, horas: 1 }] },
  { id: 'obsoletos', name: 'Revisão de estoque parado', icon: '🧊', color: '#b8d8e0', tasks: [
    { title: 'Extrair itens sem giro há 180 dias', dia: 0, horas: 1 }, { title: 'Classificar: usar, vender, sucatear', dia: 2, horas: 3 },
    { title: 'Validar com engenharia e compras', dia: 4, horas: 1, prioridade: 'alta' }, { title: 'Executar baixas e ajustes', dia: 7, horas: 2 }, { title: 'Registrar economia no relatório', dia: 8, horas: 1 }] },
  { id: 'layout', name: 'Mudança de layout do armazém', icon: '🗺️', color: '#d9c3a0', tasks: [
    { title: 'Mapear fluxo atual e gargalos', dia: 0, horas: 3 }, { title: 'Desenhar layout novo', dia: 3, horas: 4 }, { title: 'Validar segurança (rotas e extintores)', dia: 5, horas: 1, prioridade: 'alta' },
    { title: 'Planejar a mudança por etapas', dia: 6, horas: 2 }, { title: 'Atualizar endereços no sistema', dia: 10, horas: 2 }, { title: 'Medir produtividade depois', dia: 20, horas: 1 }] },
  { id: 'treinamento', name: 'Treinamento da equipe', icon: '🎓', color: '#f0b7c9', tasks: [
    { title: 'Definir o que treinar e para quem', dia: 0, horas: 1 }, { title: 'Preparar material (POP / slides)', dia: 2, horas: 3 },
    { title: 'Agendar turmas', dia: 3, horas: .5 }, { title: 'Aplicar treinamento', dia: 7, horas: 2, prioridade: 'alta' }, { title: 'Registrar lista de presença e avaliação', dia: 8, horas: .5 }] },
  { id: 'onboarding', name: 'Novo colaborador', icon: '👋', color: '#a8d8b9', tasks: [
    { title: 'Pedir acessos (sistemas, e-mail, crachá)', dia: 0, horas: .5, prioridade: 'alta' }, { title: 'Preparar plano da primeira semana', dia: 1, horas: 1 },
    { title: 'Apresentar a equipe e o processo', dia: 5, horas: 1 }, { title: 'Acompanhar na operação', dia: 7, horas: 2 }, { title: 'Conversa de 30 dias', dia: 35, horas: .5 }] },
  { id: 'viagem', name: 'Viagem / evento', icon: '✈️', color: '#c9a7ff', tasks: [
    { title: 'Reservar passagem e hotel', dia: 0, horas: 1 }, { title: 'Preparar materiais', dia: 3, horas: 2 }, { title: 'Confirmar agenda', dia: 5, horas: .5 }, { title: 'Relatório da viagem', dia: 9, horas: 1 }] },
]

/** Transforma um projeto seu em modelo: as tarefas viram "dia N" contado a partir do primeiro prazo. */
export function modeloDoProjeto(d: Data, p: Project, id: string): ModeloProjeto {
  const ts = d.tasks.filter(t => t.projectId === p.id)
  const datas = ts.map(t => t.due ?? t.start).filter(Boolean).sort() as string[]
  const base = datas[0] ? parse(datas[0]) : new Date()
  const dia = (x?: string) => x ? Math.max(0, Math.round((parse(x).getTime() - base.getTime()) / 86400000)) : 0
  return { id, name: p.name, icon: '⭐', color: p.color, meu: true,
    tasks: ts.map(t => ({ title: t.title, dia: dia(t.due ?? t.start), horas: t.estimate, prioridade: t.priority })).sort((a, b) => a.dia - b.dia) }
}

/** Cria projeto + tarefas encadeadas (cada uma depende da anterior) a partir do modelo. */
export function applyTemplate(d: Data, t: ProjTemplate, start: string, uid: () => string): Data {
  const p: Project = { id: uid(), name: t.name, color: t.color }
  const now = new Date().toISOString(); let prev: string | undefined
  const tasks: Task[] = t.tasks.map(x => { const id = uid(); const due = iso(addDays(parse(start), x.dia))
    const task: Task = { id, title: x.title, projectId: p.id, status: 'todo', priority: x.prioridade ?? 'media', due, estimate: x.horas, tags: [], createdAt: now, ...(prev ? { dependeDe: [prev] } : {}) }
    prev = id; return task })
  return { ...d, projects: [...d.projects, p], tasks: [...d.tasks, ...tasks] }
}

/* ---------- dependências ---------- */

/** Tarefas bloqueadas (esperando outra) e riscos (a anterior atrasou e empurra esta). */
export function dependencyIssues(d: Data, today = iso(new Date())) {
  const byId = new Map(d.tasks.map(t => [t.id, t]))
  const bloqueadas: { t: Task; espera: Task[] }[] = [], riscos: { t: Task; por: Task }[] = []
  for (const t of d.tasks) {
    if (t.status === 'done' || !t.dependeDe?.length) continue
    const esp = t.dependeDe.map(id => byId.get(id)).filter((x): x is Task => !!x && x.status !== 'done')
    if (esp.length) bloqueadas.push({ t, espera: esp })
    const late = esp.find(x => x.due && (x.due < today || (t.due && x.due >= t.due)))
    if (late) riscos.push({ t, por: late })
  }
  return { bloqueadas, riscos }
}

/* ---------- procrastinação ---------- */

/** Tarefas adiadas 3+ vezes: a Kai sugere quebrar em partes menores. */
export const procrastinated = (d: Data) => d.tasks.filter(t => t.status !== 'done' && (t.adiamentos ?? 0) >= 3 && !(t.checklist?.length))
  .sort((a, b) => (b.adiamentos ?? 0) - (a.adiamentos ?? 0))

export function estimateBias(d: Data): number | null {
  const xs = d.tasks.filter(t => t.status === 'done' && t.estimate && t.timeLog?.length).map(t => {
    const h = (t.timeLog ?? []).reduce((a, l) => a + (Date.parse(l.end) - Date.parse(l.start)) / 36e5, 0); return h / t.estimate! }).filter(r => r > .1 && r < 10)
  if (xs.length < 3) return null
  const s = [...xs].sort((a, b) => a - b); return Math.round(s[Math.floor(s.length / 2)] * 10) / 10
}

/* ---------- valor fora do normal num indicador (mesmo sem meta) ---------- */
