import type { Data } from './types'

/**
 * Loja da Kai: você junta estrelinhas usando o app e troca por enfeites.
 * Estrelinhas = XP da Kai + 2 por tarefa concluída − o que já foi gasto.
 */
export type CategoriaLoja = 'festa' | 'pet' | 'aura' | 'som' | 'fundo'
export interface ItemLoja { id: string; cat: CategoriaLoja; nome: string; icone: string; preco: number; desc: string }
export const ITENS_LOJA: ItemLoja[] = [
  { id: 'festa-coracoes', cat: 'festa', nome: 'Chuva de corações', icone: '💖', preco: 20, desc: 'Comemorações com corações caindo' },
  { id: 'festa-estrelas', cat: 'festa', nome: 'Chuva de estrelas', icone: '⭐', preco: 30, desc: 'Comemorações com estrelinhas' },
  { id: 'festa-flores', cat: 'festa', nome: 'Chuva de flores', icone: '🌸', preco: 40, desc: 'Comemorações com flores' },
  { id: 'festa-fogos', cat: 'festa', nome: 'Fogos de artifício', icone: '🎆', preco: 60, desc: 'Comemorações com fogos' },
  { id: 'pet-gato', cat: 'pet', nome: 'Gatinho', icone: '🐱', preco: 50, desc: 'Um gatinho fica do lado da Kai' },
  { id: 'pet-passaro', cat: 'pet', nome: 'Passarinho', icone: '🐦', preco: 50, desc: 'Um passarinho voa perto da Kai' },
  { id: 'pet-peixe', cat: 'pet', nome: 'Peixinho', icone: '🐟', preco: 70, desc: 'Um peixinho nada perto da Kai' },
  { id: 'pet-dino', cat: 'pet', nome: 'Dinossaurinho', icone: '🦖', preco: 120, desc: 'Um dino de estimação' },
  { id: 'aura-brilho', cat: 'aura', nome: 'Brilho dourado', icone: '✨', preco: 80, desc: 'A Kai brilha no canto da tela' },
  { id: 'aura-arco', cat: 'aura', nome: 'Aura arco-íris', icone: '🌈', preco: 150, desc: 'Uma aura colorida que gira' },
  { id: 'som-coin', cat: 'som', nome: 'Moedinha', icone: '🪙', preco: 25, desc: 'Concluir tarefa faz som de moeda' },
  { id: 'som-chime', cat: 'som', nome: 'Sininho', icone: '🔔', preco: 35, desc: 'Concluir tarefa toca um sininho' },
  { id: 'som-ding', cat: 'som', nome: 'Cristal', icone: '💎', preco: 45, desc: 'Concluir tarefa faz um “ding” de cristal' },
  { id: 'fundo-neve', cat: 'fundo', nome: 'Neve caindo', icone: '❄️', preco: 90, desc: 'Flocos de neve leves no fundo' },
  { id: 'fundo-estrelas', cat: 'fundo', nome: 'Estrelas cadentes', icone: '🌠', preco: 110, desc: 'Estrelinhas piscando no fundo' },
  { id: 'fundo-folhas', cat: 'fundo', nome: 'Folhas ao vento', icone: '🍃', preco: 110, desc: 'Folhinhas passando no fundo' },
  { id: 'fundo-bolhas', cat: 'fundo', nome: 'Bolhas', icone: '🫧', preco: 130, desc: 'Bolhas subindo devagar' },
]
export const NOMES_CAT: Record<CategoriaLoja, string> = { festa: '🎉 Comemoração', pet: '🐾 Bichinho', aura: '✨ Brilho', som: '🔊 Som de concluir', fundo: '🌌 Fundo animado' }

export function estrelinhas(d: Data) {
  const feitas = d.tasks.filter(t => t.status === 'done').length
  return Math.max(0, (d.settings.kaiXp ?? 0) + feitas * 2 - (d.settings.lojaGasto ?? 0))
}
export const temItem = (d: Data, id: string) => (d.settings.lojaItens ?? []).includes(id)
/** O item em uso numa categoria (ou nada). */
export const itemEmUso = (d: Data, cat: CategoriaLoja): ItemLoja | undefined => {
  const id = d.settings.lojaUso?.[cat]
  return id && temItem(d, id) ? ITENS_LOJA.find(i => i.id === id) : undefined
}
/** Compra: devolve as mudanças de settings, ou null se não dá. */
export function comprar(d: Data, id: string) {
  const it = ITENS_LOJA.find(i => i.id === id)
  if (!it || temItem(d, id) || estrelinhas(d) < it.preco) return null
  return { lojaGasto: (d.settings.lojaGasto ?? 0) + it.preco, lojaItens: [...(d.settings.lojaItens ?? []), id], lojaUso: { ...d.settings.lojaUso, [it.cat]: id } }
}
