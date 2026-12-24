/*
 * RAG — a Kai consulta o CONTEÚDO das suas notas (inclui PDFs importados, áudios transcritos e
 * legendas de desenhos) antes de responder, e cita de onde tirou.
 *
 *  • Sempre: busca por palavras (BM25), instantânea e sem download.
 *  • "Busca por significado" (opcional): um modelo pequeno de embeddings (multilingual-e5-small,
 *    ~30 MB, roda no aparelho) entende sinônimos — "análise de compras" acha "relatório de fornecedor".
 *    Os vetores ficam guardados no aparelho (IndexedDB) e só são recalculados quando a nota muda.
 */
import type { Data, Note } from './types'
import { diarioComoNotas } from './diario'
import { kvGet, kvSet } from './idb'

export interface Chunk { id: string; noteId: string; title: string; text: string }
export interface Hit extends Chunk { score: number }

const strip = (s: string) => s.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/[#>*_`|[\]()-]+/g, ' ').replace(/\s+/g, ' ').trim()
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const STOP = new Set('a o as os de da do das dos e em no na nos nas um uma para pra por com que se sua seu suas seus eu voce como qual quais quando onde foi ser ter tem mais muito meu minha'.split(' '))
const words = (s: string) => fold(s).split(/[^a-z0-9]+/).filter(w => w.length > 2 && !STOP.has(w))

/** Quebra cada nota em pedaços de ~600 caracteres (com o título junto, para dar contexto). */
export function chunksOf(notes: Note[]): Chunk[] {
  const out: Chunk[] = []
  for (const n of notes) {
    if (n.trashed || n.locked || n.privada) continue
    const t = strip(n.body ?? ''); if (!t && !n.title) continue
    const parts = t.match(/[\s\S]{1,600}(?=\s|$)/g) ?? ['']
    parts.slice(0, 40).forEach((p, i) => out.push({ id: `${n.id}#${i}`, noteId: n.id, title: n.title || 'Sem título', text: p.trim() }))
  }
  return out
}

/** Busca por palavras (BM25). */
export function keywordSearch(chunks: Chunk[], q: string, k = 4): Hit[] {
  const qs = [...new Set(words(q))]; if (!qs.length) return []
  const docs = chunks.map(c => words(c.title + ' ' + c.title + ' ' + c.text))
  const avg = docs.reduce((s, d) => s + d.length, 0) / (docs.length || 1)
  const df = new Map(qs.map(w => [w, docs.filter(d => d.some(x => x === w || (w.length > 5 && x.startsWith(w.slice(0, 5))))).length]))
  return chunks.map((c, i) => {
    const d = docs[i]; let s = 0
    for (const w of qs) {
      const tf = d.filter(x => x === w || (w.length > 5 && x.startsWith(w.slice(0, 5)))).length; if (!tf) continue
      const idf = Math.log(1 + (chunks.length - df.get(w)! + .5) / (df.get(w)! + .5))
      s += idf * (tf * 2.2) / (tf + 1.2 * (.25 + .75 * d.length / avg))
    }
    return { ...c, score: s }
  }).filter(h => h.score > 0).sort((a, b) => b.score - a.score).slice(0, k)
}

// ---------------- busca por significado (embeddings) ----------------
const K_ON = 'kairotec:rag-sem'
export const semanticOn = () => { try { return localStorage.getItem(K_ON) === '1' } catch { return false } }
export const setSemantic = (on: boolean) => { try { if (on) localStorage.setItem(K_ON, '1'); else localStorage.removeItem(K_ON) } catch { /* ignore */ } }

type Embed = (texts: string[], query?: boolean) => Promise<number[][]>
let embedder: Promise<Embed> | null = null
function loadEmbedder(onProg?: (p: number) => void): Promise<Embed> {
  embedder ??= (async () => {
    const { pipeline } = await import('@huggingface/transformers')
    const files = new Map<string, number>()
    const fx = await pipeline('feature-extraction', 'Xenova/multilingual-e5-small', { dtype: 'q8', progress_callback: (x: { status: string; file?: string; progress?: number }) => {
      if (x.status === 'progress' && x.file) { files.set(x.file, x.progress ?? 0); onProg?.([...files.values()].reduce((a, b) => a + b, 0) / files.size / 100) } } })
    return async (texts: string[], query = false) => {
      const r = await fx(texts.map(t => (query ? 'query: ' : 'passage: ') + t.slice(0, 1200)), { pooling: 'mean', normalize: true })
      return r.tolist() as number[][]
    }
  })()
  embedder.catch(() => { embedder = null })
  return embedder
}

type Store = Record<string, { h: string; v: number[] }>
const KEY = 'rag-vectors'
const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return String(h) }
const cos = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s }

/** Calcula (só o que mudou) e guarda os vetores das notas. */
export async function indexNotes(d: Data, onProg?: (done: number, total: number) => void): Promise<number> {
  const emb = await loadEmbedder(), chunks = chunksOf([...d.notes, ...diarioComoNotas(d)])
  const old = (await kvGet<Store>(KEY).catch(() => undefined)) ?? {}, store: Store = {}
  const todo = chunks.filter(c => { const h = hash(c.title + c.text), o = old[c.id]; if (o && o.h === h) { store[c.id] = o; return false } return true })
  for (let i = 0; i < todo.length; i += 8) {
    const part = todo.slice(i, i + 8), vs = await emb(part.map(c => `${c.title}: ${c.text}`))
    part.forEach((c, j) => { store[c.id] = { h: hash(c.title + c.text), v: vs[j] } })
    onProg?.(Math.min(i + 8, todo.length), todo.length)
  }
  await kvSet(KEY, store)
  return chunks.length
}

/** Busca híbrida: palavras + significado (quando ligado), com fusão por posição (RRF). */
export async function retrieve(d: Data, q: string, k = 4): Promise<Hit[]> {
  const chunks = chunksOf([...d.notes, ...diarioComoNotas(d)]); if (!chunks.length) return []
  const kw = keywordSearch(chunks, q, 8)
  if (!semanticOn()) return kw.slice(0, k)
  try {
    const emb = await loadEmbedder(), [qv] = await emb([q], true)
    const store = (await kvGet<Store>(KEY).catch(() => undefined)) ?? {}
    const sem = chunks.filter(c => store[c.id]).map(c => ({ ...c, score: cos(qv, store[c.id].v) })).filter(h => h.score > .78).sort((a, b) => b.score - a.score).slice(0, 8)
    const rank = new Map<string, { h: Hit; s: number }>()
    ;[kw, sem].forEach(list => list.forEach((h, i) => { const r = rank.get(h.id) ?? { h, s: 0 }; r.s += 1 / (60 + i); rank.set(h.id, r) }))
    return [...rank.values()].sort((a, b) => b.s - a.s).slice(0, k).map(r => ({ ...r.h, score: r.s }))
  } catch { return kw.slice(0, k) }
}

/** Texto para o modelo de linguagem: trechos numerados com o título da nota. */
export const hitsContext = (hs: Hit[]) => hs.length ? `Trechos das notas dela que podem ajudar (cite o título da nota quando usar):\n${hs.map((h, i) => `[${i + 1}] Nota "${h.title}": ${h.text}`).join('\n')}` : ''
