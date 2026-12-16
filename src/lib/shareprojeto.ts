/*
 * Projeto compartilhado SÓ LEITURA (ex.: mostrar o andamento para o gestor ou um colega).
 * Usa a conta do GitHub da sincronização: o projeto vira um Gist secreto com o resumo
 * (entregas, status, prazos, marcos). Quem tem o link vê a página atualizando sozinha, sem login.
 * Notas, anexos e o resto dos seus dados não vão.
 */
import { gh } from './cloudsync'
import type { Data, Project } from './types'
import { STATUS_LABEL } from './types'

const FILE = 'kairotec-projeto.json'
export interface ProjetoPublico {
  nome: string; cor: string; desc?: string; por?: string; at: string; pct: number
  entregas: { titulo: string; status: string; prazo?: string; feita: boolean }[]
  marcos: { titulo: string; data?: string; feito: boolean }[]
}

export function resumo(d: Data, p: Project, por?: string): ProjetoPublico {
  const ts = d.tasks.filter(t => t.projectId === p.id).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'))
  const feitas = ts.filter(t => t.status === 'done').length
  return { nome: p.name, cor: p.color, desc: p.desc, por, at: new Date().toISOString(), pct: ts.length ? Math.round(feitas / ts.length * 100) : 0,
    entregas: ts.map(t => ({ titulo: t.title, status: STATUS_LABEL[t.status], prazo: t.due, feita: t.status === 'done' })),
    marcos: (p.milestones ?? []).map(m => ({ titulo: m.title, data: m.date, feito: !!m.done })) }
}
/** Assinatura do que vai no resumo (para só reenviar quando algo muda). */
export const assinatura = (d: Data, p: Project) => JSON.stringify({ ...resumo(d, p), at: '' })

export async function compartilharProjeto(d: Data, p: Project, por?: string): Promise<string> {
  const g = await gh('/gists', { method: 'POST', body: JSON.stringify({ description: `Kairotec · projeto “${p.name}”`, public: false, files: { [FILE]: { content: JSON.stringify(resumo(d, p, por)) } } }) })
  return g.id as string
}
export async function atualizarProjeto(id: string, d: Data, p: Project, por?: string) {
  await gh(`/gists/${id}`, { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(resumo(d, p, por)) } } }) })
}
export async function pararProjeto(id: string) { await gh(`/gists/${id}`, { method: 'DELETE' }).catch(() => {}) }

/** Para quem abriu o link (sem login). */
export async function lerProjeto(id: string): Promise<ProjetoPublico | null> {
  const r = await fetch(`https://api.github.com/gists/${encodeURIComponent(id)}`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })
  if (!r.ok) return null
  const g = await r.json(); const f = g.files?.[FILE]; if (!f) return null
  return JSON.parse(f.truncated ? await (await fetch(f.raw_url)).text() : f.content)
}
export const linkProjeto = (base: string, id: string) => `${base}?projeto=${id}`
