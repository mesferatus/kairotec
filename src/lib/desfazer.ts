/*
 * Desfazer uma ação só: volta o que ela mudou e deixa em paz o que veio depois
 * (outra tarefa concluída, uma nota escrita, algo que chegou do outro aparelho).
 */
import type { Data } from './types'

const COLECOES = ['projects', 'tasks', 'events', 'notes'] as const
type Item = { id: string } & Record<string, unknown>

/** `antes` e `depois` são os dados em volta da ação; `atual`, os de agora. */
export function desfazerSo(atual: Data, antes: Data, depois: Data): Data {
  const out = { ...atual } as Data, voltou = new Set<string>()
  for (const c of COLECOES) {
    const a = antes[c] as unknown as Item[], d = depois[c] as unknown as Item[]
    if (a === d) continue
    const md = new Map(d.map(x => [x.id, x])), lista = [...atual[c] as unknown as Item[]]
    a.forEach((x, pos) => {
      const y = md.get(x.id); if (y === x) return
      const i = lista.findIndex(k => k.id === x.id)
      if (!y) { // a ação apagou: põe de volta no mesmo lugar
        voltou.add(x.id)
        if (i < 0) lista.splice(Math.min(pos, lista.length), 0, c === 'notes' ? { ...x, updatedAt: new Date().toISOString() } : { ...x })
      } else if (i >= 0) { // a ação mudou campos: volta só esses
        const campos = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(k => x[k] !== y[k])
        lista[i] = { ...lista[i], ...Object.fromEntries(campos.map(k => [k, x[k]])), ...(c === 'notes' ? { updatedAt: new Date().toISOString() } : {}) }
      }
    })
    ;(out as unknown as Record<string, unknown>)[c] = lista
  }
  if (voltou.size) {
    out.apagados = (atual.apagados ?? []).filter(x => !voltou.has(x.id))
    out.lixeira = (atual.lixeira ?? []).filter(x => !voltou.has(x.item.id))
  }
  if (antes.timer && !depois.timer && !atual.timer) out.timer = antes.timer
  if (antes.settings !== depois.settings) {
    const s = antes.settings as unknown as Record<string, unknown>, n = depois.settings as unknown as Record<string, unknown>
    out.settings = { ...atual.settings, ...Object.fromEntries(Object.keys(n).filter(k => s[k] !== n[k]).map(k => [k, s[k]])) }
  }
  return out
}
