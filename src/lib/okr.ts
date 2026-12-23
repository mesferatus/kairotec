import type { Data, Okr } from './types'

/** "2026-T4" para a data dada. */
export const trimestreDe = (d = new Date()) => `${d.getFullYear()}-T${Math.floor(d.getMonth() / 3) + 1}`
export const nomeTrimestre = (t: string) => { const [a, q] = t.split('-T'); return `${q}º trimestre de ${a}` }
export const outroTrimestre = (t: string, n: number) => { const [a, q] = t.split('-T').map(Number); const i = a * 4 + (q - 1) + n; return `${Math.floor(i / 4)}-T${(i % 4) + 1}` }

/** Progresso de um resultado-chave (0–100). Ligado a projeto: % das tarefas do projeto concluídas. */
export function progressoKr(kr: Okr['krs'][number], d: Data): number {
  if (kr.projectId) { const ts = d.tasks.filter(t => t.projectId === kr.projectId); return ts.length ? Math.round(ts.filter(t => t.status === 'done').length / ts.length * 100) : 0 }
  return kr.meta > 0 ? Math.max(0, Math.min(100, Math.round(kr.atual / kr.meta * 100))) : 0
}
export const progressoOkr = (o: Okr, d: Data) => o.krs.length ? Math.round(o.krs.reduce((s, k) => s + progressoKr(k, d), 0) / o.krs.length) : 0
