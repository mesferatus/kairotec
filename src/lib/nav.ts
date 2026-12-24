/** Pedido de "abrir esta página" vindo da busca, consumido pela tela de Notas (mesmo se ela ainda não montou). */
let pending: string | undefined
export const requestNote = (id: string) => { pending = id; window.dispatchEvent(new CustomEvent('kairotec:open-note', { detail: id })) }
export const takeNote = () => { const p = pending; pending = undefined; return p }
/** Página aberta agora no caderno (para as abas do PC lembrarem). */
export const EV_NOTA_ABERTA = 'kairotec:nota-aberta'
export const avisarNotaAberta = (id?: string) => window.dispatchEvent(new CustomEvent(EV_NOTA_ABERTA, { detail: id }))
/** Aba da Kai pedida por outra tela (Rotinas mora dentro da Kai), consumida quando a Kai abre. */
export type AbaKai = 'conversa' | 'rotinas' | 'config'
let abaKai: 'conversa' | 'config' = 'conversa'
export const pedirAbaKai = (a: 'conversa' | 'config') => { abaKai = a }
export const pegarAbaKai = () => { const a = abaKai; abaKai = 'conversa'; return a }
/** Dia do Diário pedido pela busca (AAAA-MM-DD), consumido pela tela do Diário (mesmo se ela ainda não montou). */
let dia: string | undefined
export const pedirDia = (d: string) => { dia = d; window.dispatchEvent(new Event('kairotec:abrir-dia')) }
export const pegarDia = () => { const d = dia; dia = undefined; return d }
