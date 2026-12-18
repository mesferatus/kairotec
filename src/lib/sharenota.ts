/*
 * Página do caderno compartilhada SÓ LEITURA, por link. Usa a conta do GitHub da sincronização:
 * a página vira um Gist secreto com título, ícone e texto (markdown). Quem tem o link lê sem login,
 * e a página se atualiza sozinha quando você edita. Subpáginas, anexos e o resto dos dados não vão.
 */
import { gh } from './cloudsync'
import type { Note } from './types'

const FILE = 'kairotec-pagina.json'
export interface PaginaPublica { titulo: string; icone?: string; texto: string; por?: string; at: string }

const resumo = (n: Note, por?: string): PaginaPublica => ({ titulo: n.title || 'Sem título', icone: n.icon, texto: n.body, por, at: new Date().toISOString() })
export const assinaturaNota = (n: Note) => `${n.title}|${n.icon ?? ''}|${n.body}`

export async function compartilharNota(n: Note, por?: string): Promise<string> {
  const g = await gh('/gists', { method: 'POST', body: JSON.stringify({ description: `Kairotec · página “${n.title}”`, public: false, files: { [FILE]: { content: JSON.stringify(resumo(n, por)) } } }) })
  return g.id as string
}
export async function atualizarNota(id: string, n: Note, por?: string) {
  await gh(`/gists/${id}`, { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(resumo(n, por)) } } }) })
}
export async function pararNota(id: string) { await gh(`/gists/${id}`, { method: 'DELETE' }).catch(() => {}) }

export async function lerNota(id: string): Promise<PaginaPublica | null> {
  const r = await fetch(`https://api.github.com/gists/${encodeURIComponent(id)}`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })
  if (!r.ok) return null
  const g = await r.json(); const f = g.files?.[FILE]; if (!f) return null
  return JSON.parse(f.truncated ? await (await fetch(f.raw_url)).text() : f.content)
}
export const linkNota = (base: string, id: string) => `${base}?pagina=${id}`
