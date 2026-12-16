/*
 * Carimbo de edição por item: cada tarefa, evento, projeto, gasto, meta ou indicador que muda
 * ganha `editadoEm`. A sincronização usa isso para ficar com a edição mais recente de cada item,
 * em vez de sempre preferir a do aparelho atual.
 */
import type { Data } from './types'

export const COLECOES = ['projects', 'tasks', 'events', 'gastos', 'metas', 'kpis'] as const
type Col = typeof COLECOES[number]
type Item = { id: string; editadoEm?: string }

/** Marca com `agora` os itens que mudaram de `antes` para `depois` (comparação por referência). */
export function carimbar(antes: Data, depois: Data, agora = new Date().toISOString()): Data {
  let out = depois
  for (const c of COLECOES) {
    const novos = depois[c] as Item[] | undefined, velhos = antes[c] as Item[] | undefined
    if (!novos || novos === velhos) continue
    const m = new Map((velhos ?? []).map(x => [x.id, x]))
    let mudou = false
    const lista = novos.map(x => {
      if (m.get(x.id) === x) return x
      mudou = true
      return { ...x, editadoEm: agora }
    })
    if (mudou) out = { ...out, [c]: lista } as Data
  }
  return out
}

/** Entre duas versões do mesmo item, fica a editada por último (empate: a local). */
export const maisRecente = <T extends { editadoEm?: string }>(l: T, r: T): T => ((r.editadoEm ?? '') > (l.editadoEm ?? '') ? r : l)

export type { Col }
