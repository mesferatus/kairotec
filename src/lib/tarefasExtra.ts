/** Tarefas: "minhas 3 do dia", campos personalizados e filtros salvos. */
import { addDays, iso, startOfWeek, today } from './date'
import type { Task } from './types'

export const LIMITE_DIA = 3
/** As prioridades marcadas para hoje (no máximo 3, abertas). */
export const minhas3 = (tasks: Task[], hoje: string) => tasks.filter(t => t.estrelaDia === hoje && t.status !== 'done').slice(0, LIMITE_DIA)
/** Pode marcar mais uma como prioridade de hoje? */
export const cabeMaisUma = (tasks: Task[], hoje: string, id?: string) => tasks.filter(t => t.estrelaDia === hoje && t.status !== 'done' && t.id !== id).length < LIMITE_DIA
/** Ordem nas listas: fixadas, depois as de hoje, depois o prazo. */
export const pesoTopo = (t: Task, hoje: string) => (t.estrela ? 2 : 0) + (t.estrelaDia === hoje ? 1 : 0)

export interface CampoTarefa { id: string; nome: string; tipo: 'texto' | 'numero' | 'data' }
export interface FiltroSalvo { nome: string; q: string; proj: string }

/** Texto de busca de uma tarefa: título, responsável, área, tags e campos extras. */
export function textoBusca(t: Task): string {
  return [t.title, t.resp, t.area, ...(t.tags ?? []), ...Object.values(t.campos ?? {}), ...(t.anexos ?? []).map(a => `${a.nome} ${a.texto ?? ''}`)].filter(Boolean).join(' ').toLowerCase()
}
/** Filtro: palavras soltas precisam aparecer todas (em qualquer campo). */
export const passaFiltro = (t: Task, q: string) => q.trim().toLowerCase().split(/\s+/).filter(Boolean).every(w => textoBusca(t).includes(w))

/** Cor da etiqueta: a que você escolheu ou uma fixa pelo nome. */
const PALETA = ['#e6a87c', '#8fd19e', '#8fb8ff', '#c9a7ff', '#f0a0b8', '#f0c27a', '#7fd6bd', '#ff9f80']
/** Etiquetas agrupadas: "cliente:Volks" → grupo "cliente", valor "Volks". */
export const grupoEtiqueta = (tag: string): { grupo?: string; valor: string } => { const i = tag.indexOf(':'); return i > 0 && i < tag.length - 1 ? { grupo: tag.slice(0, i).trim(), valor: tag.slice(i + 1).trim() } : { valor: tag } }
export const textoEtiqueta = (tag: string) => { const g = grupoEtiqueta(tag); return g.grupo ? `${g.grupo} · ${g.valor}` : `#${tag}` }
/** Etiquetas por grupo (as sem grupo ficam em "outras"). */
export function etiquetasPorGrupo(tasks: Task[]): Record<string, string[]> {
  const out: Record<string, Set<string>> = {}
  for (const t of tasks) for (const g of t.tags ?? []) { if (!g || g === 'rotina') continue; const k = grupoEtiqueta(g).grupo ?? 'outras'; (out[k] ??= new Set()).add(g) }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a === 'outras' ? 1 : b === 'outras' ? -1 : a.localeCompare(b)).map(([k, v]) => [k, [...v].sort()]))
}
export function corEtiqueta(tag: string, minhas?: Record<string, string>) {
  if (minhas?.[tag]) return minhas[tag]
  // do mesmo grupo, mesma cor (cliente:Volks e cliente:Audi juntas)
  const g = grupoEtiqueta(tag).grupo; if (g && minhas?.[g + ':']) return minhas[g + ':']
  let h = 0; for (const c of (g ?? tag).toLowerCase()) h = (h * 31 + c.charCodeAt(0)) | 0
  return PALETA[Math.abs(h) % PALETA.length]
}

const normaliza = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').trim()
const PEQUENAS = new Set(['a', 'o', 'e', 'de', 'da', 'do', 'das', 'dos', 'para', 'pra', 'com', 'no', 'na', 'em', 'um', 'uma'])
const palavras = (s: string) => new Set(normaliza(s).split(/\s+/).filter(w => w && !PEQUENAS.has(w)))

/** tarefa aberta com título quase igual (para avisar de duplicata ao criar) */
export function tarefaParecida(titulo: string, tasks: Task[]): Task | undefined {
  const a = palavras(titulo); if (!a.size || normaliza(titulo).length < 4) return
  let melhor: Task | undefined, nota = 0
  for (const t of tasks) {
    if (t.status === 'done') continue
    const b = palavras(t.title); if (!b.size) continue
    let comum = 0; a.forEach(w => { if (b.has(w)) comum++ })
    const j = comum / (a.size + b.size - comum)
    if (j > nota) { nota = j; melhor = t }
  }
  return nota >= 0.75 ? melhor : undefined
}

/** Horas que tarefas parecidas (já concluídas, com cronômetro) levaram: a mediana, se houver pelo menos 2. */
export function estimativaParecidas(titulo: string, tasks: Task[]): { horas: number; n: number } | undefined {
  const a = palavras(titulo); if (a.size < 1 || normaliza(titulo).length < 4) return
  const hs: number[] = []
  for (const t of tasks) {
    if (t.status !== 'done' || !t.timeLog?.length) continue
    const b = palavras(t.title); let comum = 0; a.forEach(w => { if (b.has(w)) comum++ })
    if (comum / (a.size + b.size - comum) < .34) continue
    const h = t.timeLog.reduce((s, l) => s + (Date.parse(l.end) - Date.parse(l.start)) / 36e5, 0)
    if (h > .05) hs.push(h)
  }
  if (hs.length < 2) return
  hs.sort((x, y) => x - y)
  const m = hs.length % 2 ? hs[(hs.length - 1) / 2] : (hs[hs.length / 2 - 1] + hs[hs.length / 2]) / 2
  return { horas: Math.max(.5, Math.round(m * 2) / 2), n: hs.length }
}

/** Passos sugeridos para quebrar uma tarefa grande (funciona sem IA, pelo tipo de tarefa). */
export function passosSugeridos(titulo: string): string[] {
  const t = titulo.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (/relatorio|report|dashboard|indicador|kpi/.test(t)) return ['Juntar os dados', 'Conferir números estranhos', 'Montar gráficos e tabelas', 'Escrever o resumo', 'Revisar e enviar']
  if (/apresenta|slide|deck|ppt/.test(t)) return ['Definir a mensagem principal', 'Fazer o roteiro dos slides', 'Montar os slides', 'Ensaiar uma vez', 'Enviar ou apresentar']
  if (/reuniao|workshop|alinhamento/.test(t)) return ['Definir objetivo e pauta', 'Convidar as pessoas', 'Preparar material', 'Fazer a reunião', 'Mandar a ata com próximos passos']
  if (/planilha|excel|base|cadastro/.test(t)) return ['Entender o que a planilha precisa responder', 'Puxar e limpar os dados', 'Montar fórmulas', 'Testar com casos reais', 'Compartilhar']
  if (/estud|curso|prova|aprender|ler/.test(t)) return ['Separar o material', 'Dividir em partes pequenas', 'Estudar a 1ª parte', 'Revisar com exercícios', 'Resumo final']
  if (/process|procedimento|fluxo|melhoria/.test(t)) return ['Mapear como é hoje', 'Achar os gargalos', 'Propor a mudança', 'Validar com quem usa', 'Documentar e treinar']
  if (/entrega|enviar|envio|embarque|frete|coleta/.test(t)) return ['Confirmar o que vai e para quem', 'Separar documentos', 'Combinar data e transporte', 'Despachar', 'Acompanhar até chegar']
  return ['Entender o que precisa ser entregue', 'Fazer um primeiro rascunho', 'Completar a parte principal', 'Revisar', 'Entregar e avisar quem precisa']
}

/** Quanto já está marcado para um dia: tarefas abertas e horas estimadas. */
export function cargaDoDia(tasks: Task[], dia: string, ignorar?: string) {
  const l = tasks.filter(t => t.due === dia && t.status !== 'done' && t.id !== ignorar)
  return { n: l.length, horas: l.reduce((s, t) => s + (t.estimate ?? 0), 0) / 60 }
}

/** Modo "fim de expediente": depois do horário (e no fim de semana) as tarefas dos projetos de trabalho somem da tela. */
export interface FimExpediente { hora: string; projetos: string[]; fds?: boolean }
export function foraDoExpediente(cfg: FimExpediente | undefined, now = new Date()) {
  if (!cfg?.projetos.length) return false
  const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return hm >= cfg.hora || hm < '06:00' || (cfg.fds !== false && (now.getDay() === 0 || now.getDay() === 6))
}
export const escondeNoDescanso = (t: Task, cfg: FimExpediente | undefined, now = new Date()) => !!t.projectId && !!cfg?.projetos.includes(t.projectId) && foraDoExpediente(cfg, now)

/** Áreas da vida (projetos): filtro e cor em todo o app. */
export const AREAS_VIDA = ['Trabalho', 'Pessoal', 'Saúde', 'Estudos'] as const
export const COR_AREA: Record<string, string> = { Trabalho: '#4f7fe8', Pessoal: '#e8749a', 'Saúde': '#2fa37a', Estudos: '#f0a43a' }

/** Caixa de entrada: tarefa aberta sem projeto e sem prazo (o que entrou sem destino: ditado, compartilhado, rápido). */
export const naEntrada = (t: Task) => t.status !== 'done' && !t.projectId && !t.due && !t.paiId
/** Semana no formato AAAA-Sss (para "as 3 da semana"). */
export function semanaAtual(now = new Date()) {
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())), dia = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dia); const ano = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return `${d.getUTCFullYear()}-S${String(Math.ceil(((+d - +ano) / 864e5 + 1) / 7)).padStart(2, '0')}`
}

/** Separa a lista em Atrasadas, Hoje, Amanhã, Esta semana, Depois, Sem prazo e Concluídas. */
export function gruposPorDia(ts: Task[], hoje = today()) {
  const amanha = iso(addDays(new Date(hoje + 'T12:00'), 1)), fimSemana = iso(addDays(startOfWeek(new Date(hoje + 'T12:00')), 6))
  const g: [string, (t: Task) => boolean][] = [
    ['⚠️ Atrasadas', t => !!t.due && t.due < hoje], ['📍 Hoje', t => t.due === hoje], ['🌅 Amanhã', t => t.due === amanha],
    ['🗓️ Esta semana', t => !!t.due && t.due > amanha && t.due <= fimSemana], ['➡️ Depois', t => !!t.due && t.due > fimSemana], ['Sem prazo', t => !t.due]]
  const abertas = ts.filter(t => t.status !== 'done')
  return [...g.map(([nome, f]) => ({ nome, ts: abertas.filter(f) })), { nome: '✓ Concluídas', ts: ts.filter(t => t.status === 'done') }].filter(x => x.ts.length)
}

