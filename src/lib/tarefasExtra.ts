/** Tarefas: "minhas 3 do dia", campos personalizados e filtros salvos. */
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
export function corEtiqueta(tag: string, minhas?: Record<string, string>) {
  if (minhas?.[tag]) return minhas[tag]
  let h = 0; for (const c of tag.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) | 0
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
