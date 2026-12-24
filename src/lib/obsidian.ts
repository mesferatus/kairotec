/** Exporta o caderno no formato do Obsidian: um .md por página, pastas e subpáginas viram pastas, [[links]] mantidos. */
import type { Data, Note } from './types'
import { diarioComoNotas, PASTA_DIARIO } from './diario'
import { bnToMd, type BnBlock } from './bn'

const limpo = (s: string) => (s || 'Sem título').replace(/[\\/:*?"<>|#^[\]]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Sem título'

export function paginasObsidian(d: Data): { nome: string; texto: string }[] {
  const notas = [...d.notes.filter(n => !n.trashed && !n.cofre), ...diarioComoNotas(d)], porId = new Map(notas.map(n => [n.id, n]))
  const pastas = new Map([...(d.settings.pastasNotas ?? []).map(p => [p.id, p.nome] as const), [PASTA_DIARIO, 'Diário'] as const])
  const caminho = (n: Note, k = 0): string => { const pai = n.parentId ? porId.get(n.parentId) : undefined
    if (pai && k < 20) return `${caminho(pai, k + 1)}/${limpo(pai.title)}`
    return n.pasta && pastas.has(n.pasta) ? limpo(pastas.get(n.pasta)!) : '' }
  const usados = new Set<string>()
  return notas.map(n => {
    const corpo = (n.doc as BnBlock[] | undefined)?.length ? bnToMd(n.doc as BnBlock[]) : n.body
    const fm = ['---', `criado: ${n.updatedAt.slice(0, 10)}`, ...(n.tags.length ? [`tags: [${n.tags.map(t => JSON.stringify(t)).join(', ')}]`] : []), ...(n.icon ? [`icone: "${n.icon}"`] : []), '---', '']
    let nome = `Kairotec/${[caminho(n), limpo(n.title)].filter(Boolean).join('/')}.md`.replace(/\/+/g, '/')
    for (let k = 2; usados.has(nome); k++) nome = nome.replace(/( \d+)?\.md$/, ` ${k}.md`)
    usados.add(nome)
    return { nome, texto: fm.join('\n') + `# ${n.title || 'Sem título'}\n\n` + corpo }
  })
}
