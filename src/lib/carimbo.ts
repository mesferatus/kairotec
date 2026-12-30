/*
 * Carimbo de edição por item: cada tarefa, evento, projeto, gasto, meta ou indicador que muda
 * ganha `editadoEm`. A sincronização usa isso para ficar com a edição mais recente de cada item,
 * em vez de sempre preferir a do aparelho atual.
 */
import type { Data } from './types'

const COLECOES = ['projects', 'tasks', 'events', 'gastos', 'metas', 'kpis'] as const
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
  if (depois.settings !== antes.settings) {
    const a = antes.settings as unknown as Record<string, unknown>, d = depois.settings as unknown as Record<string, unknown>
    const mud = [...new Set([...Object.keys(a ?? {}), ...Object.keys(d ?? {})])].filter(k => a?.[k] !== d?.[k])
    if (mud.length) out = { ...out, ajustesEm: { ...depois.ajustesEm, ...Object.fromEntries(mud.map(k => [k, agora])) } }
  }
  return out
}

/** Junta os ajustes de dois aparelhos: de cada um fica o mudado por último (sem carimbo ou empate: o local). */
export function juntarAjustes(local: Data, remote: Data): Pick<Data, 'settings' | 'ajustesEm'> {
  const l = local.ajustesEm ?? {}, r = remote.ajustesEm ?? {}, em: Record<string, string> = { ...r, ...l }
  const s = { ...remote.settings, ...local.settings } as unknown as Record<string, unknown>
  for (const k of Object.keys(em)) {
    const doOutro = (r[k] ?? '') > (l[k] ?? '')
    if (doOutro) em[k] = r[k]
    const v = ((doOutro ? remote : local).settings as unknown as Record<string, unknown>)[k]
    if (v === undefined) delete s[k]; else s[k] = v // desligado por último também vale
  }
  return { settings: s as unknown as Data['settings'], ...(Object.keys(em).length ? { ajustesEm: em } : {}) }
}

/** Entre duas versões do mesmo item, fica a editada por último (empate: a local). */
export const maisRecente = <T extends { editadoEm?: string }>(l: T, r: T): T => ((r.editadoEm ?? '') > (l.editadoEm ?? '') ? r : l)


