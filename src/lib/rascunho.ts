/*
 * Recuperação depois de travar ou fechar no meio da edição: o texto da página aberta é guardado
 * à parte (no máximo 1×/s). Na próxima abertura, se ele for mais novo e diferente do que ficou salvo,
 * o app oferece trazer de volta.
 */
const K = 'kairotec:rascunho'
export interface Rascunho { id: string; body: string; at: string }
let ultimo = 0, pendente: Rascunho | undefined, timer: number | undefined

const gravar = () => { timer = undefined; if (!pendente) return; try { localStorage.setItem(K, JSON.stringify(pendente)) } catch { /* cheio */ } ultimo = Date.now(); pendente = undefined }
export function guardarRascunho(id: string, body: string) {
  pendente = { id, body, at: new Date().toISOString() }
  if (Date.now() - ultimo > 1000) gravar(); else if (timer === undefined) timer = window.setTimeout(gravar, 1000)
}
export function lerRascunho(): Rascunho | null { try { return JSON.parse(localStorage.getItem(K) ?? 'null') } catch { return null } }
export function esquecerRascunho() { pendente = undefined; try { localStorage.removeItem(K) } catch { /* ignore */ } }

/** O rascunho vale a pena oferecer? (mais novo que a página salva e com texto diferente) */
export function rascunhoPerdido(r: Rascunho | null, nota?: { body: string; updatedAt: string; editadoEm?: string }): boolean {
  if (!r || !nota) return false
  const salvo = nota.editadoEm ?? nota.updatedAt
  return r.body.trim() !== nota.body.trim() && r.at > salvo && r.body.trim().length > 0
}
