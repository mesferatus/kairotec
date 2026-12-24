/*
 * Diário: uma tela só (views/Diario.tsx) com todos os dias. Aqui fica o que é guardado de cada dia (Data.diarioDias)
 * e a mudança das páginas antigas de diário, que antes se espalhavam pelo caderno.
 */
import type { Data, DiaDiario, Note } from './types'

export const PASTA_DIARIO = 'diario'
const br = (dia: string) => dia.split('-').reverse().join('/')

/** Muda um dia do diário (cria se ainda não existe). */
export function comDia(d: Data, dia: string, p: Partial<Omit<DiaDiario, 'id' | 'editadoEm'>>, agora = new Date().toISOString()): Data {
  const dias = d.diarioDias ?? [], ja = dias.find(x => x.id === dia)
  return { ...d, diarioDias: [...dias.filter(x => x.id !== dia), { ...ja, ...p, id: dia, editadoEm: agora }] }
}

/** Sincronização: vale o que foi escrito por último; o texto das páginas antigas não se perde, a não ser que tenha sido limpo. */
export function juntarDias(l: DiaDiario, r: DiaDiario): DiaDiario {
  const [novo, velho] = (r.editadoEm ?? '') > (l.editadoEm ?? '') ? [r, l] : [l, r]
  const antigo = novo.antigo === '' ? '' : (velho.antigo?.length ?? 0) > (novo.antigo?.length ?? 0) ? velho.antigo : novo.antigo
  return { ...velho, ...novo, antigo, kai: novo.kai ?? velho.kai }
}

/** Texto do dia, na ordem em que aparece na tela (sem o parágrafo da Kai). */
export const escritoDoDia = (x: DiaDiario) => [x.antigo, x.texto, x.plano?.length && `**Plano para o dia seguinte**\n${x.plano.map(p => `- ${p}`).join('\n')}`, x.fechamento].filter(Boolean).join('\n\n')

/** Os dias escritos no formato de páginas, para a busca, a Kai e as exportações. */
export const diarioComoNotas = (d: Data): Note[] => (d.diarioDias ?? []).map(x => ({ x, body: escritoDoDia(x) })).filter(o => o.body).sort((a, b) => b.x.id.localeCompare(a.x.id))
  .map(({ x, body }) => ({ id: 'dia:' + x.id, title: `Diário · ${br(x.id)}`, body, folder: 'Diário', pasta: PASTA_DIARIO, tags: ['diario'], icon: '📔', updatedAt: x.editadoEm ?? `${x.id}T12:00:00.000Z` }))

// ---------------- páginas antigas ----------------

/** Dia de uma página antiga de diário (rotina da noite, "Página de hoje" ou "Fechamento do dia"). */
export function diaDaPagina(n: Note): string | undefined {
  const m = /^Diário (?:—|·) (\d{2})\/(\d{2})\/(\d{4})$/.exec(n.title.trim())
  if (m) return `${m[3]}-${m[2]}-${m[1]}`
  const f = n.tags?.includes('diario') && /^Fechamento (\d{2})\/(\d{2})$/.exec(n.title.trim()); if (!f) return
  // o título não tem o ano: é o da última edição, ou o anterior se a data ainda não tinha chegado
  const ano = Number(n.updatedAt.slice(0, 4)), md = `${f[2]}-${f[1]}`
  return `${Date.parse(`${ano}-${md}T00:00:00Z`) > Date.parse(n.updatedAt) + 864e5 ? ano - 1 : ano}-${md}`
}

const SIMPLES = new Set(['paragraph', 'heading', 'bulletListItem', 'numberedListItem', 'checkListItem', 'toggleListItem', 'quote', 'divider'])
type Bloco = { type?: string; children?: Bloco[] }
const soTexto = (bs: Bloco[]): boolean => bs.every(b => SIMPLES.has(b.type ?? '') && soTexto(b.children ?? []))

/** Página com algo que não cabe no diário (imagem, desenho, subpágina, senha, link compartilhado…): continua no caderno. */
function temMais(n: Note, d: Data): boolean {
  return !!(n.privada || n.cofre || n.shareId || n.db || n.pinned || n.comments?.length) || !soTexto((n.doc ?? []) as Bloco[]) || /!\[[^\]]*\]\(/.test(n.body) || d.notes.some(x => x.parentId === n.id && !x.trashed)
}

/** Páginas de diário que ficaram no caderno, para o dia mostrar um atalho até elas. */
export const paginasDoDia = (d: Data, dia: string) => d.notes.filter(n => !n.trashed && !n.diarioKai && diaDaPagina(n) === dia)

/** Tira do texto o que ficou em branco do modelo (perguntas sem resposta, tópicos vazios, títulos sem nada embaixo). */
export function semVazios(md: string): string {
  const nivel = (l: string) => /^#+ /.test(l) ? l.indexOf(' ') : /^\*\*[^*]+\*\*\s*$/.test(l) ? 9 : 0
  const ls = md.split('\n').filter(l => !/^\s*[-*]\s*(\[ ?\]\s*)?$/.test(l) && !/^\s*- \(?nada marcado como/.test(l) && !/^# Fechamento · /.test(l) && !/^_[a-zç]+(-feira)?, \d+ de [a-zç]+_\s*$/i.test(l))
  for (let i = ls.length - 1; i >= 0; i--) { const n = nivel(ls[i]); if (!n) continue
    const prox = ls.slice(i + 1).find(l => l.trim()); if (prox === undefined || (nivel(prox) && nivel(prox) <= n)) ls.splice(i, 1) }
  return ls.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** Parágrafos da Kai numa página mensal antiga: dia → texto. */
function diasDaKai(n: Note): [string, string][] {
  return n.body.split(/^### /m).slice(1).map(p => { const [t, ...r] = p.split('\n'), dia = /(\d{1,2})(?: \(até agora\))?\s*$/.exec(t)?.[1]
    return [dia ? `${n.diarioKai}-${dia.padStart(2, '0')}` : '', r.join('\n').trim()] as [string, string] }).filter(([dia, txt]) => dia && txt)
}

/**
 * Leva as páginas antigas para o Diário e manda as páginas para a lixeira. Devolve null se não há nada a fazer.
 * Uma página que você tirar da lixeira depois disso fica no caderno.
 */
export function guardarPaginasNoDiario(d: Data, agora = new Date().toISOString()): { data: Data; paginas: number } | null {
  const vao = d.notes.filter(n => !n.trashed && !n.noDiario && (n.diarioKai || diaDaPagina(n)) && !temMais(n, d))
  if (!vao.length) return null
  const dias = new Map((d.diarioDias ?? []).map(x => [x.id, x]))
  const poe = (id: string, p: Partial<DiaDiario>) => dias.set(id, { ...dias.get(id), ...p, id })
  for (const n of vao) {
    if (n.diarioKai) { for (const [dia, txt] of diasDaKai(n)) if (!dias.get(dia)?.kai) poe(dia, { kai: txt }); continue }
    const dia = diaDaPagina(n)!, humor = d.diario?.some(x => x.date === dia)
    // o humor da rotina da noite já está guardado à parte
    const txt = semVazios(humor ? n.body.replace(/^\*\*Humor:\*\*.*\n?(>.*\n?)?/, '') : n.body.replace(/^\*\*Humor:\*\* —\s*\n?/, '')), ja = dias.get(dia)?.antigo ?? ''
    if (txt && !ja.includes(txt)) poe(dia, { antigo: [ja, txt].filter(Boolean).join('\n\n') })
  }
  const ids = new Set(vao.map(n => n.id)), notes = d.notes.map(n => ids.has(n.id) ? { ...n, trashed: true, noDiario: true, updatedAt: agora } : n)
  // a pasta "Diário" some junto se ficou vazia
  const pastasNotas = d.settings.pastasNotas?.filter(p => !(p.nome === 'Diário' && vao.some(n => n.pasta === p.id) && !notes.some(n => n.pasta === p.id && !n.trashed)))
  return { data: { ...d, notes, diarioDias: [...dias.values()], settings: { ...d.settings, ...(pastasNotas ? { pastasNotas } : {}) } }, paginas: vao.length }
}
