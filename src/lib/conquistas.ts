/** Conquistas (medalhas) e como cada uma é contada. */
import type { Data } from './types'
const done = (d: Data) => d.tasks.filter(t => t.status === 'done').length
const focoH = (d: Data) => d.tasks.reduce((s, t) => s + (t.timeLog ?? []).reduce((a, l) => a + (Date.parse(l.end) - Date.parse(l.start)) / 36e5, 0), 0)

export interface Conquista { id: string; nome: string; icon: string; meta: number; conta: (d: Data) => number; tipo: 'tarefas' | 'foco' | 'habito' | 'notas' | 'kai' | 'bi' }

export const CONQUISTAS: Conquista[] = [
  { id: 'c10', nome: 'Dez entregas', icon: '🎯', meta: 10, conta: done, tipo: 'tarefas' },
  { id: 'c100', nome: 'Cem entregas', icon: '🏆', meta: 100, conta: done, tipo: 'tarefas' },
  { id: 'f10', nome: '10h de foco', icon: '⏱️', meta: 10, conta: focoH, tipo: 'foco' },
  { id: 'f50', nome: '50h de foco', icon: '🧘', meta: 50, conta: focoH, tipo: 'foco' },
  { id: 'h30', nome: 'Hábito de ferro', icon: '🔥', meta: 30, conta: d => Math.max(0, ...(d.habitos ?? []).map(h => h.days.length)), tipo: 'habito' },
  { id: 'n25', nome: 'Caderno cheio', icon: '📚', meta: 25, conta: d => d.notes.filter(n => !n.trashed).length, tipo: 'notas' },
  { id: 'k100', nome: 'Melhores amigas', icon: '💖', meta: 100, conta: d => d.settings.kaiXp ?? 0, tipo: 'kai' },
  { id: 'b30', nome: 'Analista de dados', icon: '📈', meta: 30, conta: d => (d.kpis ?? []).reduce((s, k) => s + k.pontos.length, 0), tipo: 'bi' },
  { id: 'd7', nome: 'Diário de 7 dias', icon: '📔', meta: 7, conta: d => (d.diario ?? []).length, tipo: 'habito' },
]

/* ---------- alertas de indicador ---------- */
