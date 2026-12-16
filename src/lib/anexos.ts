/*
 * Anexos de tarefas (arquivos e prints). O arquivo fica no IndexedDB deste aparelho; na tarefa vai só
 * a ficha (nome, tipo, tamanho). Assim os dados continuam leves para sincronizar e exportar.
 */
import { kvDel, kvGet, kvSet } from './idb'
import type { Anexo } from './types'

export const LIMITE_MB = 15
const chave = (id: string) => `anexo:${id}`
const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

export async function guardarAnexo(arq: Blob, nome: string): Promise<Anexo> {
  if (arq.size > LIMITE_MB * 1024 * 1024) throw new Error(`Arquivo maior que ${LIMITE_MB} MB`)
  const a: Anexo = { id: novoId(), nome: nome || 'arquivo', tipo: arq.type || 'application/octet-stream', tam: arq.size, at: new Date().toISOString() }
  await kvSet(chave(a.id), arq)
  return a
}
/** O arquivo, se estiver neste aparelho. */
export const lerAnexo = (id: string) => kvGet<Blob>(chave(id))
export const apagarAnexo = (id: string) => kvDel(chave(id))

export function tamanho(b: number) {
  return b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}
